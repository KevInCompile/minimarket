import "server-only";
import { prisma } from "@/lib/db";
import { saldosInicialesHasta } from "@/lib/saldos";
import {
  mesRange,
  periodoKeyDe,
  startOfDayUTC,
  toISODate,
} from "@/lib/dates";
import {
  conteoDescuadra,
  diaDespuesUTC,
  diasAbiertos,
} from "@/lib/alerta-cierre";

/**
 * Qué encendió el aviso de Cierre.
 *
 * El punto rojo del menú solo necesita saber si hay algo (`hayAlertaCierre`).
 * El centro de avisos necesita además de qué habla y de qué día es, para
 * poder escribirlo y llevar a esa fecha.
 */
export type DetalleAlertaCierre =
  | { motivo: "ninguno" }
  | {
      motivo: "descuadre";
      /** Día del conteo que no cuadró. */
      fecha: Date;
      /** Contado menos acumulado: negativo falta, positivo sobra. */
      descuadre: number;
    }
  | {
      motivo: "dia-abierto";
      /** Día con movimiento y sin cierre más reciente. */
      fecha: Date;
      /** Cuántos días quedaron abiertos en el período. */
      cantidad: number;
    };

/**
 * Enciende el aviso de Cierre.
 *
 * Dos señales, sin armar la serie día por día:
 * el último conteo físico no cuadra con el efectivo acumulado, o el
 * período en curso tiene un día con movimiento y sin cierre.
 *
 * Delega en `detalleAlertaCierre` para que el punto rojo y el aviso de la
 * campanita no puedan discrepar: una sola consulta decide las dos cosas.
 */
export async function hayAlertaCierre(
  tiendaId: string,
  diaCorte: number,
): Promise<boolean> {
  const detalle = await detalleAlertaCierre(tiendaId, diaCorte);
  return detalle.motivo !== "ninguno";
}

/** La misma señal que `hayAlertaCierre`, con el motivo y la fecha del hecho. */
export async function detalleAlertaCierre(
  tiendaId: string,
  diaCorte: number,
): Promise<DetalleAlertaCierre> {
  const hoy = startOfDayUTC(new Date());
  const rango = mesRange(periodoKeyDe(hoy, diaCorte), diaCorte);
  const dondePeriodo = rango
    ? { tiendaId, fecha: { gte: rango.desde, lte: rango.hasta } }
    : null;

  const [ultimo, gastos, retiros, transferencias, cierres] = await Promise.all([
    prisma.cierreDiario.findFirst({
      where: { tiendaId, efectivoRealContado: { not: null } },
      orderBy: { fecha: "desc" },
      select: { fecha: true, efectivoRealContado: true },
    }),
    dondePeriodo
      ? prisma.gasto.findMany({
          where: dondePeriodo,
          distinct: ["fecha"],
          select: { fecha: true },
        })
      : [],
    dondePeriodo
      ? prisma.retiro.findMany({
          where: dondePeriodo,
          distinct: ["fecha"],
          select: { fecha: true },
        })
      : [],
    dondePeriodo
      ? prisma.transferenciaDia.findMany({
          where: dondePeriodo,
          select: { fecha: true },
        })
      : [],
    dondePeriodo
      ? prisma.cierreDiario.findMany({
          where: dondePeriodo,
          select: { fecha: true },
        })
      : [],
  ]);

  if (ultimo?.efectivoRealContado != null) {
    const saldo = await saldosInicialesHasta(
      tiendaId,
      diaDespuesUTC(ultimo.fecha),
    );
    if (conteoDescuadra(ultimo.efectivoRealContado, saldo.efectivo)) {
      return {
        motivo: "descuadre",
        fecha: ultimo.fecha,
        descuadre: ultimo.efectivoRealContado - saldo.efectivo,
      };
    }
  }

  const movimiento = [...gastos, ...retiros, ...transferencias].map((fila) =>
    toISODate(fila.fecha),
  );
  const abiertos = diasAbiertos(
    movimiento,
    cierres.map((cierre) => toISODate(cierre.fecha)),
  );
  if (abiertos.length > 0) {
    return {
      motivo: "dia-abierto",
      fecha: startOfDayUTC(new Date(`${abiertos[0]}T00:00:00.000Z`)),
      cantidad: abiertos.length,
    };
  }

  return { motivo: "ninguno" };
}
