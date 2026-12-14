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
 * Clave estable de un aviso: el tipo del hecho más el id del registro que lo
 * origina (un cierre, una deuda). Dos hechos distintos nunca comparten clave,
 * y el mismo hecho la conserva entre consultas.
 */
export function claveAviso(tipo: TipoAviso, id: string): string {
  return `${tipo}:${id}`;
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
