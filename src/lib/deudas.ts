/**
 * Reglas del módulo Deudas (helpers puros, sin Prisma).
 *
 * Una deuda es plata que la CAJA DEBE: a una persona o a una entidad (por
 * ejemplo, un banco o una cooperativa). No es plata que la caja prestó: por
 * eso el campo no es "a quién se le prestó" sino "a quién se le debe".
 *
 * Es un registro de control: no toca el balance. El balance se sigue
 * cerrando con los movimientos reales.
 *
 * Estas funciones son puras a propósito: se testean sin base de datos
 * (`tests/deudas.test.ts`) y las usan tanto la page (server) como la vista
 * (client).
 */

import { z } from "zod";
import { fromISODate, startOfDayUTC } from "./dates";
import { pickTextParam } from "./search-params";

/** Filtro de la lista por estado de la deuda. */
export type EstadoDeuda = "todas" | "pendientes" | "pagadas";

/** Opciones del filtro, en el orden en que se muestran. */
export const OPCIONES_ESTADO: { valor: EstadoDeuda; label: string }[] = [
  { valor: "pendientes", label: "Pendientes" },
  { valor: "pagadas", label: "Pagadas" },
  { valor: "todas", label: "Todas" },
];

/** Una deuda como la ve la vista (serializable, sin Dates de Prisma). */
export type DeudaResumen = {
  id: string;
  fecha: Date;
  /** A quién se le debe: una persona o una entidad. */
  acreedor: string;
  valor: number;
  nota: string | null;
  pagado: boolean;
  fechaPago: Date | null;
};

/** Datos ya validados de una deuda nueva. */
export type DeudaInput = {
  fecha: Date;
  acreedor: string;
  valor: number;
  nota: string | null;
  /** Día prometido de pago. `null` cuando nadie fijó una fecha. */
  fechaVencimiento: Date | null;
};

/** Campo al que apunta un error de validación, para marcar el input. */
export type CampoDeuda =
  | "fecha"
  | "acreedor"
  | "valor"
  | "nota"
  | "fechaVencimiento";

export type ResultadoValidacion =
  | { ok: true; data: DeudaInput }
  | { ok: false; error: string; campo: CampoDeuda };

// ---------------------------------------------------------------------------
// Validación
// ---------------------------------------------------------------------------

/** Dinero: acepta "180.000" o "180000" y descarta lo que no es dígito. */
const dinero = z
  .string()
  .transform((s) => s.replace(/[^0-9-]/g, ""))
  .refine((s) => s === "" || /^-?\d+$/.test(s), { message: "Número inválido." })
  .transform((s) => (s === "" ? 0 : Number(s)));

const deudaSchema = z.object({
  fecha: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida.")
    .refine((s) => esFechaReal(s), "Fecha inválida."),
  acreedor: z
    .string()
    .trim()
    .min(1, "Escribí a quién se le debe.")
    .max(120, "Nombre demasiado largo."),
  valor: dinero.refine((v) => v > 0, "El valor debe ser mayor a cero."),
  nota: z.string().trim().max(500, "Nota demasiado larga.").optional(),
  /**
   * Día en que se prometió pagarla. Opcional: una deuda sin vencimiento es
   * válida y, por no tener fecha, nunca genera avisos.
   */
  fechaVencimiento: z
    .string()
    .trim()
    .refine((s) => s === "" || /^\d{4}-\d{2}-\d{2}$/.test(s), "Fecha inválida.")
    .refine((s) => s === "" || esFechaReal(s), "Fecha inválida.")
    .optional(),
});

/**
 * ¿La fecha existe en el calendario?
 *
 * `new Date("2026-02-31")` no falla: la rueda a marzo 3. Por eso se
 * compara la fecha parseada con la que se pidió.
 */
function esFechaReal(iso: string): boolean {
  const d = fromISODate(iso);
  if (Number.isNaN(d.getTime())) return false;
  return d.toISOString().slice(0, 10) === iso;
}

/**
 * Valida los datos de una deuda nueva.
 *
 * @param raw Datos crudos del formulario.
 * @param hoy "Hoy", para no dejar registrar deudas con fecha futura.
 */
export function validaDeuda(
  raw: {
    fecha: string;
    acreedor: string;
    valor: string;
    nota?: string;
    fechaVencimiento?: string;
  },
  hoy: Date,
): ResultadoValidacion {
  const parsed = deudaSchema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const campo = (issue?.path[0] ?? "acreedor") as CampoDeuda;
    return {
      ok: false,
      error: issue?.message ?? "Datos inválidos.",
      campo,
    };
  }

  const fecha = fromISODate(parsed.data.fecha);
  if (startOfDayUTC(fecha).getTime() > startOfDayUTC(hoy).getTime()) {
    return {
      ok: false,
      error: "No se puede registrar una deuda con fecha futura.",
      campo: "fecha",
    };
  }

  // El vencimiento sí puede estar en el pasado: una deuda vencida es
  // justamente la que hay que avisar. Lo que no tiene sentido es prometer
  // el pago antes de contraerla.
  const vencimientoISO = parsed.data.fechaVencimiento?.trim();
  let fechaVencimiento: Date | null = null;
  if (vencimientoISO) {
    fechaVencimiento = fromISODate(vencimientoISO);
    if (
      startOfDayUTC(fechaVencimiento).getTime() <
      startOfDayUTC(fecha).getTime()
    ) {
      return {
        ok: false,
        error: "El vencimiento no puede ser anterior a la fecha de la deuda.",
        campo: "fechaVencimiento",
      };
    }
  }

  const nota = parsed.data.nota?.trim();
  return {
    ok: true,
    data: {
      fecha,
      acreedor: parsed.data.acreedor,
      valor: parsed.data.valor,
      nota: nota ? nota : null,
      fechaVencimiento,
    },
  };
}

// ---------------------------------------------------------------------------
// Filtro, totales y orden
// ---------------------------------------------------------------------------

/**
 * Estado del filtro desde la URL (`?estado=pendientes|pagadas|todas`).
 *
 * Un valor desconocido (o ausente) cae en "todas": un filtro mal escrito no
 * puede dejar la lista vacía sin avisar. "pagados" (la URL vieja del módulo
 * de préstamos) se acepta como alias de "pagadas".
 */
export function parseEstadoDeuda(
  valor: string | string[] | undefined,
): EstadoDeuda {
  const v = pickTextParam(valor);
  if (v === "pendientes") return "pendientes";
  if (v === "pagadas" || v === "pagados") return "pagadas";
  return "todas";
}

/** Filtra la lista por estado. */
export function filtraDeudas<T extends { pagado: boolean }>(
  deudas: readonly T[],
  estado: EstadoDeuda,
): T[] {
  if (estado === "pendientes") return deudas.filter((d) => !d.pagado);
  if (estado === "pagadas") return deudas.filter((d) => d.pagado);
  return [...deudas];
}

/** Totales de la lista: todo, lo pendiente y lo ya pagado. */
export function totalesDeudas(
  deudas: readonly { valor: number; pagado: boolean }[],
): {
  total: number;
  pendiente: number;
  pagado: number;
  cantidad: number;
  cantidadPendientes: number;
  cantidadPagadas: number;
} {
  let pendiente = 0;
  let pagado = 0;
  let cantidadPendientes = 0;
  let cantidadPagadas = 0;

  for (const d of deudas) {
    if (d.pagado) {
      pagado += d.valor;
      cantidadPagadas++;
    } else {
      pendiente += d.valor;
      cantidadPendientes++;
    }
  }

  return {
    total: pendiente + pagado,
    pendiente,
    pagado,
    cantidad: deudas.length,
    cantidadPendientes,
    cantidadPagadas,
  };
}

/**
 * Orden de la lista: las pendientes primero (lo que hay que pagar) y, dentro
 * de cada grupo, de la deuda más reciente a la más vieja.
 *
 * No muta el arreglo recibido.
 */
export function ordenaDeudas<T extends { fecha: Date; pagado: boolean }>(
  deudas: readonly T[],
): T[] {
  return [...deudas].sort((a, b) => {
    if (a.pagado !== b.pagado) return a.pagado ? 1 : -1;
    return b.fecha.getTime() - a.fecha.getTime();
  });
}
