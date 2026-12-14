import type { Role } from "@prisma/client";

export type TipoAviso =
  | "CIERRE_ABIERTO"
  | "DESCUADRE"
  | "BORRADORES"
  | "DEUDA_VENCIDA"
  | "DEUDA_POR_VENCER";

export type Aviso = {

  clave: string;
  tipo: TipoAviso;
  titulo: string;
  detalle: string;

  fecha: Date;

  href: string;
  leido: boolean;
};

export const DIAS_AVISO_VENCIMIENTO = 3;

export function claveAviso(tipo: TipoAviso, identidad: string): string {
  return `${tipo}:${identidad}`;
}

const FORMA_CLAVE = /^[A-Z_]{1,32}:[A-Za-z0-9-]{1,64}$/;

export function esClaveValida(clave: unknown): boolean {
  return typeof clave === "string" && FORMA_CLAVE.test(clave);
}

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

export function avisoVisiblePara(tipo: TipoAviso, role: Role): boolean {
  return TIPOS_POR_ROL[role].includes(tipo);
}

export function filtraPorRol(avisos: readonly Aviso[], role: Role): Aviso[] {
  return avisos.filter((a) => avisoVisiblePara(a.tipo, role));
}

export type EstadoVencimiento = "sin-fecha" | "vencida" | "por-vencer" | "lejos";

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

function diasUTCEntre(desde: Date, hasta: Date): number {
  const a = Date.UTC(desde.getUTCFullYear(), desde.getUTCMonth(), desde.getUTCDate());
  const b = Date.UTC(hasta.getUTCFullYear(), hasta.getUTCMonth(), hasta.getUTCDate());
  return Math.round((b - a) / 86_400_000);
}

export function marcaLeidos(
  avisos: readonly Aviso[],
  clavesLeidas: ReadonlySet<string>,
): Aviso[] {
  return avisos.map((a) => ({ ...a, leido: clavesLeidas.has(a.clave) }));
}

export function ordenaAvisos(avisos: readonly Aviso[]): Aviso[] {
  return [...avisos].sort((a, b) => {
    if (a.leido !== b.leido) return a.leido ? 1 : -1;
    return b.fecha.getTime() - a.fecha.getTime();
  });
}

export function cuentaNoLeidos(avisos: readonly Aviso[]): number {
  return avisos.reduce((n, a) => (a.leido ? n : n + 1), 0);
}

export type DatosAvisos = {

  cierre: {
    descuadre: { cierreId: string; fecha: Date; valor: number } | null;
    diasAbiertos: { fecha: Date; cantidad: number } | null;
  };

  borradores: readonly { id: string; creadoEn: Date }[];

  deudas: readonly {
    id: string;
    acreedor: string;
    valor: number;
    fechaVencimiento: Date | null;
  }[];
  hoy: Date;
};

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
    const vence = deuda.fechaVencimiento;
    if (!vence) continue;
    const estado = estadoVencimiento(vence, datos.hoy);
    if (estado !== "vencida" && estado !== "por-vencer") continue;

    const vencida = estado === "vencida";
    const tipo: TipoAviso = vencida ? "DEUDA_VENCIDA" : "DEUDA_POR_VENCER";
    avisos.push({
      clave: claveAviso(tipo, deuda.id),
      tipo,
      titulo: vencida
        ? `Deuda vencida con ${deuda.acreedor}`
        : `Deuda por vencer con ${deuda.acreedor}`,
      detalle: `${formatearValor(deuda.valor)}, con fecha ${fechaCorta(vence)}.`,
      fecha: vence,
      href: "/deudas",
      leido: false,
    });
  }

  return avisos;
}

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

function fechaCorta(fecha: Date): string {
  return `${fecha.getUTCDate()} ${MES_CORTO[fecha.getUTCMonth()]}`;
}
