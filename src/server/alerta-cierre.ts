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
export type DetalleAlertaCierre = {
  /** El conteo que no cuadró, si lo hay. */
  descuadre: {
    /** Id del cierre que descuadró: identifica el hecho mejor que su fecha. */
    cierreId: string;
    /** Día del conteo. */
    fecha: Date;
    /** Contado menos acumulado: negativo falta, positivo sobra. */
    valor: number;
  } | null;
  /** Los días con movimiento y sin cierre, si quedaron. */
  diasAbiertos: {
    /** El más reciente. */
    fecha: Date;
    /** Cuántos quedaron abiertos en el período. */
    cantidad: number;
  } | null;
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
  return detalle.descuadre !== null || detalle.diasAbiertos !== null;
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
      select: { id: true, fecha: true, efectivoRealContado: true },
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

  // Las dos señales se calculan siempre. Antes se devolvía el descuadre y se
  // dejaba de mirar los días abiertos: eso escondía días sin cerrar detrás de
  // un descuadre, y son hechos distintos que hay que avisar por separado.
  let descuadre: DetalleAlertaCierre["descuadre"] = null;
  if (ultimo?.efectivoRealContado != null) {
    const saldo = await saldosInicialesHasta(
      tiendaId,
      diaDespuesUTC(ultimo.fecha),
    );
    if (conteoDescuadra(ultimo.efectivoRealContado, saldo.efectivo)) {
      descuadre = {
        cierreId: ultimo.id,
        fecha: ultimo.fecha,
        valor: ultimo.efectivoRealContado - saldo.efectivo,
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

  return {
    descuadre,
    diasAbiertos:
      abiertos.length > 0
        ? {
            fecha: startOfDayUTC(new Date(`${abiertos[0]}T00:00:00.000Z`)),
            cantidad: abiertos.length,
          }
        : null,
  };
}
