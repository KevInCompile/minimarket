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

export type DetalleAlertaCierre = {

  descuadre: {

    cierreId: string;

    fecha: Date;

    valor: number;
  } | null;

  diasAbiertos: {

    fecha: Date;

    cantidad: number;
  } | null;
};

export async function hayAlertaCierre(
  tiendaId: string,
  diaCorte: number,
): Promise<boolean> {
  const detalle = await detalleAlertaCierre(tiendaId, diaCorte);
  return detalle.descuadre !== null || detalle.diasAbiertos !== null;
}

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
