import type { Role } from "@prisma/client";

/**
 * Reglas puras del centro de avisos.
 *
 * Los avisos no se guardan en la base: se derivan de los datos vigentes cada
 * vez que se piden (un día con movimiento sin cierre, un borrador sin
 * confirmar, un descuadre, una deuda vencida). Por eso un aviso desaparece
 * solo, sin que nadie lo borre, cuando el hecho deja de ser cierto.
 *
 * Lo único que persiste es la lectura (`AvisoLeido`), identificada por la
 * `clave` que arma `claveAviso`. Esa clave tiene que ser estable para el mismo
 * hecho: si cambiara entre dos consultas, un aviso ya leído volvería a
 * aparecer como nuevo.
 *
 * Este módulo no toca Prisma ni la sesión: recibe datos y devuelve datos. Las
 * consultas viven en `src/server/avisos.ts`.
 */

/** Tipos de hecho que la campanita sabe avisar. */
export type TipoAviso =
  | "CIERRE_ABIERTO"
  | "DESCUADRE"
  | "BORRADORES"
  | "DEUDA_VENCIDA"
  | "DEUDA_POR_VENCER";

/** Un aviso ya derivado, listo para mostrar. */
export type Aviso = {
  /** Clave estable del hecho. Ver `claveAviso`. */
  clave: string;
  tipo: TipoAviso;
  titulo: string;
  detalle: string;
  /** Día del hecho, en UTC. Ordena la lista. */
  fecha: Date;
  /** Adónde lleva el aviso al tocarlo. */
  href: string;
  leido: boolean;
};

/**
 * Días de anticipación con los que se avisa una deuda por vencer.
 *
 * Tres días es lo que da margen a conseguir la plata sin que el aviso viva
 * semanas en la campanita perdiendo sentido.
 */
export const DIAS_AVISO_VENCIMIENTO = 3;

/**
 * Clave estable de un aviso: el tipo del hecho más la identidad de ese hecho.
 *
 * La identidad tiene que distinguir hechos distintos del mismo tipo, o un
 * aviso nuevo nacería ya leído. Por eso es el id del registro que lo origina
 * (el cierre que descuadró, la deuda que vence, el borrador más nuevo) y no
 * un dato que se repite, como una cantidad o una fecha: dos conteos del mismo
 * día, o dos borradores distintos que suman la misma cantidad, son hechos
 * distintos y merecen avisos distintos.
 *
 * La única excepción es el día sin cerrar, cuya identidad **es** su fecha.
 */
export function claveAviso(tipo: TipoAviso, identidad: string): string {
  return `${tipo}:${identidad}`;
}

/**
 * Forma que tiene que tener una clave para que el servidor la guarde.
 *
 * La identidad admite letras, dígitos y guiones: alcanza para un `cuid()`
 * (minúsculas y dígitos) y para una fecha ISO. Vive acá, junto a
 * `claveAviso`, para que el que valida y el que arma no se separen; un test
 * comprueba que toda clave producida pase esta validación.
 */
const FORMA_CLAVE = /^[A-Z_]{1,32}:[A-Za-z0-9-]{1,64}$/;

/** `true` si la clave tiene la forma que produce `claveAviso`. */
export function esClaveValida(clave: unknown): boolean {
  return typeof clave === "string" && FORMA_CLAVE.test(clave);
}

/**
 * Tipos que cada rol puede recibir.
 *
 * El cajero solo ve lo operativo: los borradores que él mismo carga. El resto
 * son datos financieros de páginas que `ADMIN_ONLY_PREFIXES` (`src/proxy.ts`)
 * ya le prohíbe abrir; mostrárselos en la campanita sería filtrarlos por la
 * puerta de atrás.
 */
const TIPOS_POR_ROL: Record<Role, readonly TipoAviso[]> = {
  ADMIN: [
    "CIERRE_ABIERTO",
    "DESCUADRE",
    "BORRADORES",
    "DEUDA_VENCIDA",
    "DEUDA_POR_VENCER",
  ],
  CAJERO: ["BORRADORES"],
};

/** `true` si ese rol puede recibir ese tipo de aviso. */
export function avisoVisiblePara(tipo: TipoAviso, role: Role): boolean {
  return TIPOS_POR_ROL[role].includes(tipo);
}

/** Deja solo los avisos que ese rol puede recibir. */
export function filtraPorRol(avisos: readonly Aviso[], role: Role): Aviso[] {
  return avisos.filter((a) => avisoVisiblePara(a.tipo, role));
}

/** Situación de una deuda frente a su fecha de vencimiento. */
export type EstadoVencimiento = "sin-fecha" | "vencida" | "por-vencer" | "lejos";

/**
 * Clasifica una deuda por su vencimiento.
 *
 * - `sin-fecha`: nadie prometió una fecha, así que no hay nada que avisar.
 * - `vencida`: la fecha ya pasó.
 * - `por-vencer`: vence hoy o dentro de los próximos `DIAS_AVISO_VENCIMIENTO`.
 * - `lejos`: falta demasiado; avisar hoy sería ruido.
 *
 * Compara en UTC, como todas las fechas del proyecto, para que un cambio de
 * zona horaria no corra un vencimiento un día.
 */
export function estadoVencimiento(
  fechaVencimiento: Date | null,
  hoy: Date,
): EstadoVencimiento {
  if (!fechaVencimiento) return "sin-fecha";

  const dias = diasUTCEntre(hoy, fechaVencimiento);
  if (dias < 0) return "vencida";
  if (dias <= DIAS_AVISO_VENCIMIENTO) return "por-vencer";
  return "lejos";
}

/** Días completos entre dos fechas, contando solo el día UTC. */
function diasUTCEntre(desde: Date, hasta: Date): number {
  const a = Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth(), desde.getUTCDate());
  const b = Date.UTC(hasta.getUTCFullYear(), hasta.getUTCMonth(), hasta.getUTCDate());
  return Math.round((b - a) / 86_400_000);
}

/** Copia los avisos marcando como leídos los que están en `clavesLeidas`. */
export function marcaLeidos(
  avisos: readonly Aviso[],
  clavesLeidas: ReadonlySet<string>,
): Aviso[] {
  return avisos.map((a) => ({ ...a, leido: clavesLeidas.has(a.clave) }));
}

/**
 * Orden de la campanita: primero lo que todavía no vio, y dentro de cada
 * grupo lo más reciente arriba. Devuelve una lista nueva.
 */
export function ordenaAvisos(avisos: readonly Aviso[]): Aviso[] {
  return [...avisos].sort((a, b) => {
    if (a.leido !== b.leido) return a.leido ? 1 : -1;
    return b.fecha.getTime() - a.fecha.getTime();
  });
}

/** Cuántos avisos siguen sin leer. Es el número de la campanita. */
export function cuentaNoLeidos(avisos: readonly Aviso[]): number {
  return avisos.reduce((n, a) => (a.leido ? n : n + 1), 0);
}

// ---------------------------------------------------------------------------
// Derivación
// ---------------------------------------------------------------------------

/** Los datos vigentes de los que salen los avisos. Los trae `src/server/avisos.ts`. */
export type DatosAvisos = {
  /**
   * Tal como lo devuelve `detalleAlertaCierre`: las dos señales de la caja,
   * cada una por separado. Se usa su misma forma a propósito, para que nadie
   * tenga que traducir entre dos representaciones del mismo hecho.
   */
  cierre: {
    descuadre: { cierreId: string; fecha: Date; valor: number } | null;
    diasAbiertos: { fecha: Date; cantidad: number } | null;
  };
  /**
   * Borradores sin confirmar, uno por uno.
   *
   * Cada borrador es un hecho propio, igual que cada deuda: así confirmar uno
   * no cambia la identidad del aviso de los otros, y leer el aviso de uno no
   * silencia al que llegue después.
   */
  borradores: readonly { id: string; creadoEn: Date }[];
  /** Deudas pendientes. Las que no tienen vencimiento no avisan. */
  deudas: readonly {
    id: string;
    acreedor: string;
    valor: number;
    fechaVencimiento: Date | null;
  }[];
  hoy: Date;
};

/**
 * Arma los avisos vigentes a partir de los datos.
 *
 * Función pura y testeable: las consultas viven en `src/server/avisos.ts`, que
 * solo le pasa lo que leyó. Devuelve todos los avisos sin leer; filtrar por
 * rol y marcar lecturas son pasos aparte.
 *
 * El dinero se formatea afuera (`formatearValor`) para no atar estas reglas a
 * la presentación.
 */
export function construyeAvisos(
  datos: DatosAvisos,
  formatearValor: (valor: number) => string = (v) => String(v),
): Aviso[] {
  const avisos: Aviso[] = [];

  if (datos.cierre.descuadre) {
    const { cierreId, fecha, valor } = datos.cierre.descuadre;
    const falta = valor < 0;
    avisos.push({
      clave: claveAviso("DESCUADRE", cierreId),
      tipo: "DESCUADRE",
      titulo: falta ? "Falta plata en la caja" : "Sobra plata en la caja",
      detalle: `El último conteo dio ${formatearValor(
        Math.abs(valor),
      )} ${falta ? "menos" : "más"} de lo esperado.`,
      fecha,
      href: "/cierre",
      leido: false,
    });
  }

  // Un descuadre y un día sin cerrar son hechos distintos y pueden convivir:
  // esconder uno detrás del otro dejaría días abiertos sin avisar.
  if (datos.cierre.diasAbiertos) {
    const { fecha, cantidad } = datos.cierre.diasAbiertos;
    const varios = cantidad > 1;
    avisos.push({
      clave: claveAviso("CIERRE_ABIERTO", isoUTC(fecha)),
      tipo: "CIERRE_ABIERTO",
      titulo: varios ? "Hay días sin cerrar" : "La caja quedó sin cerrar",
      detalle: varios
        ? `${cantidad} días del período tienen movimiento y no tienen cierre.`
        : "Ese día tuvo movimiento y todavía no tiene cierre.",
      fecha,
      href: "/cierre",
      leido: false,
    });
  }

  // Un aviso por borrador. Con un solo aviso para todos, su identidad tenía
  // que salir de algo compartido (la cantidad, o el id del más nuevo) y
  // cualquiera de las dos cambiaba al confirmar un borrador: o el aviso
  // reaparecía sin que llegara nada nuevo, o uno nuevo nacía ya leído.
  for (const borrador of datos.borradores) {
    avisos.push({
      clave: claveAviso("BORRADORES", borrador.id),
      tipo: "BORRADORES",
      titulo: `Foto sin confirmar del ${fechaCorta(borrador.creadoEn)}`,
      detalle: "Nada entra a la caja hasta que usted lo confirme.",
      fecha: borrador.creadoEn,
      href: "/ingesta",
      leido: false,
    });
  }

  for (const deuda of datos.deudas) {
    // `estadoVencimiento` solo devuelve vencida o por-vencer cuando la fecha
    // existe: por eso más abajo se puede afirmar que no es null.
    const estado = estadoVencimiento(deuda.fechaVencimiento, datos.hoy);
    if (estado !== "vencida" && estado !== "por-vencer") continue;

    const vencida = estado === "vencida";
    const tipo: TipoAviso = vencida ? "DEUDA_VENCIDA" : "DEUDA_POR_VENCER";
    avisos.push({
      clave: claveAviso(tipo, deuda.id),
      tipo,
      titulo: vencida
        ? `Deuda vencida con ${deuda.acreedor}`
        : `Deuda por vencer con ${deuda.acreedor}`,
      detalle: `${formatearValor(deuda.valor)}, con fecha ${fechaCorta(
        deuda.fechaVencimiento!,
      )}.`,
      fecha: deuda.fechaVencimiento!,
      href: "/deudas",
      leido: false,
    });
  }

  return avisos;
}

/** La fecha como clave: el día UTC, sin hora. */
function isoUTC(fecha: Date): string {
  return fecha.toISOString().slice(0, 10);
}

const MES_CORTO = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
];

/** `14 dic` — la fecha como la diría alguien en el mostrador. */
function fechaCorta(fecha: Date): string {
  return `${fecha.getUTCDate()} ${MES_CORTO[fecha.getUTCMonth()]}`;
}
