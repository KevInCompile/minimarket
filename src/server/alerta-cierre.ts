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
  hayDiaAbierto,
} from "@/lib/alerta-cierre";

/**
 * Enciende el aviso de Cierre.
 *
 * Dos señales, sin armar la serie día por día:
 * el último conteo físico no cuadra con el efectivo acumulado, o el
 * período en curso tiene un día con movimiento y sin cierre.
 */
export async function hayAlertaCierre(
  tiendaId: string,
  diaCorte: number,
): Promise<boolean> {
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
      return true;
    }
  }

  const movimiento = [...gastos, ...retiros, ...transferencias].map((fila) =>
    toISODate(fila.fecha),
  );
  return hayDiaAbierto(
    movimiento,
    cierres.map((cierre) => toISODate(cierre.fecha)),
  );
}
