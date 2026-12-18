import "server-only";
import { prisma } from "@/lib/db";
import { serieCierres, type CierreDiarioComputed } from "@/lib/calc";
import { saldosInicialesHasta } from "@/lib/saldos";
import { aperturasPorDefecto as calcularAperturasPorDefecto } from "@/lib/cierre";
import { toISODate } from "@/lib/dates";

export async function cargarCierreDelPeriodo(
  tiendaId: string,
  desde: Date,
  hasta: Date,
): Promise<{
  serie: CierreDiarioComputed[];
  pendientes: string[];
  aperturasPorDefecto: Record<string, number>;
  anotadoPor: Record<string, string>;
  /** Por día: por qué no cuadró y quién contó. Solo los días con constancia. */
  constancias: Record<string, { motivo: string | null; revisadoPor: string | null }>;
}> {
  const [gastos, retiros, transferencia, cierres] = await Promise.all([
    prisma.gasto.findMany({
      where: { tiendaId, fecha: { gte: desde, lte: hasta } },
      include: { proveedor: { select: { nombre: true } } },
    }),
    prisma.retiro.findMany({
      where: { tiendaId, fecha: { gte: desde, lte: hasta } },
    }),
    prisma.transferenciaDia.findMany({
      where: { tiendaId, fecha: { gte: desde, lte: hasta } },
    }),
    prisma.cierreDiario.findMany({
      where: { tiendaId, fecha: { gte: desde, lte: hasta } },
      include: { user: { select: { nombre: true } } },
    }),
  ]);

  const [saldoInicial, cierrePrevio] = await Promise.all([
    saldosInicialesHasta(tiendaId, desde),
    prisma.cierreDiario.findFirst({
      where: {
        tiendaId,
        fecha: { lt: desde },
        OR: [
          { cajaCierre: { not: 0 } },
          { efectivoGuardado: { not: 0 } },
          { efectivoRealContado: { not: null } },
        ],
      },
      orderBy: { fecha: "desc" },
      select: {
        fecha: true,
        cajaApertura: true,
        cajaCierre: true,
        efectivoGuardado: true,
        efectivoRealContado: true,
      },
    }),
  ]);

  const serie = serieCierres({
    desde,
    saldoInicial,
    hasta,
    cierres: cierres.map((c) => ({
      fecha: c.fecha,
      cajaApertura: c.cajaApertura,
      cajaCierre: c.cajaCierre,
      efectivoGuardado: c.efectivoGuardado,
      efectivoRealContado: c.efectivoRealContado,
    })),
    gastos: gastos.map((g) => ({
      fecha: g.fecha,
      proveedor: g.proveedor.nombre,
      valor: g.valor,
      pagadoCon: g.pagadoCon,
    })),
    retiros: retiros.map((r) => ({
      fecha: r.fecha,
      concepto: r.concepto,
      valor: r.valor,
      saleDe: r.saleDe,
    })),
    transferencia: transferencia.map((n) => ({
      fecha: n.fecha,
      total: n.total,
    })),
  });

  const fechasConCierre = new Set(cierres.map((c) => toISODate(c.fecha)));
  const fechasConMovimiento = new Set<string>();
  for (const g of gastos) fechasConMovimiento.add(toISODate(g.fecha));
  for (const r of retiros) fechasConMovimiento.add(toISODate(r.fecha));
  for (const n of transferencia) fechasConMovimiento.add(toISODate(n.fecha));
  const pendientes = [...fechasConMovimiento]
    .filter((f) => !fechasConCierre.has(f))
    .sort()
    .reverse();

  const aperturas = calcularAperturasPorDefecto({
    dias: serie.map((s) => s.fecha),
    cierres: [...(cierrePrevio ? [cierrePrevio] : []), ...cierres],
  });

  const anotadoPor: Record<string, string> = {};
  const constancias: Record<
    string,
    { motivo: string | null; revisadoPor: string | null }
  > = {};
  for (const cierre of cierres) {
    const key = toISODate(cierre.fecha);
    anotadoPor[key] = cierre.user.nombre;
    if (cierre.motivoDescuadre || cierre.revisadoPor) {
      constancias[key] = {
        motivo: cierre.motivoDescuadre,
        revisadoPor: cierre.revisadoPor,
      };
    }
  }

  return {
    serie,
    pendientes,
    aperturasPorDefecto: aperturas,
    anotadoPor,
    constancias,
  };
}
