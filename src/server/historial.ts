import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import {
  unificaMovimientos,
  type Movimiento,
} from "@/lib/historial";

/**
 * Trae los movimientos de una tienda para el historial.
 *
 * Cuatro consultas, cada una con su `tiendaId`: sacarlo de una sola filtraría
 * datos entre tiendas.
 *
 * El rol decide qué se trae, no qué se esconde después. Los retiros son solo
 * de administración (`ADMIN_ONLY_PREFIXES` en `src/proxy.ts`), así que a un
 * cajero no se le consultan: si se trajeran y se filtraran en la pantalla,
 * habrían viajado igual al navegador.
 */
export async function movimientosDeTienda(args: {
  tiendaId: string;
  role: Role;
  desde: Date;
  hasta: Date;
}): Promise<Movimiento[]> {
  const { tiendaId, desde, hasta } = args;
  const rango = { gte: desde, lte: hasta };
  const esAdmin = args.role === "ADMIN";

  const [gastos, retiros, transferencias, cierres] = await Promise.all([
    prisma.gasto.findMany({
      where: { tiendaId, fecha: rango },
      select: {
        id: true,
        fecha: true,
        valor: true,
        nota: true,
        pagadoCon: true,
        proveedor: { select: { nombre: true } },
        user: { select: { nombre: true } },
      },
      orderBy: { fecha: "desc" },
    }),
    esAdmin
      ? prisma.retiro.findMany({
          where: { tiendaId, fecha: rango },
          select: {
            id: true,
            fecha: true,
            concepto: true,
            nota: true,
            valor: true,
            saleDe: true,
            user: { select: { nombre: true } },
          },
          orderBy: { fecha: "desc" },
        })
      : [],
    prisma.transferenciaDia.findMany({
      where: { tiendaId, fecha: rango },
      select: {
        id: true,
        fecha: true,
        total: true,
        user: { select: { nombre: true } },
      },
      orderBy: { fecha: "desc" },
    }),
    prisma.cierreDiario.findMany({
      where: { tiendaId, fecha: rango },
      select: {
        id: true,
        fecha: true,
        cajaCierre: true,
        efectivoRealContado: true,
        user: { select: { nombre: true } },
      },
      orderBy: { fecha: "desc" },
    }),
  ]);

  return unificaMovimientos({
    gastos: gastos.map((g) => ({
      id: g.id,
      fecha: g.fecha,
      proveedor: g.proveedor.nombre,
      nota: g.nota,
      valor: g.valor,
      pagadoCon: g.pagadoCon,
      usuario: g.user?.nombre ?? null,
    })),
    retiros: retiros.map((r) => ({
      id: r.id,
      fecha: r.fecha,
      concepto: r.concepto,
      nota: r.nota,
      valor: r.valor,
      saleDe: r.saleDe,
      usuario: r.user?.nombre ?? null,
    })),
    transferencias: transferencias.map((t) => ({
      id: t.id,
      fecha: t.fecha,
      total: t.total,
      usuario: t.user?.nombre ?? null,
    })),
    cierres: cierres.map((c) => ({
      id: c.id,
      fecha: c.fecha,
      // El descuadre del historial es el conteo físico contra la caja al
      // cierre del propio registro. No es el mismo cálculo que `/cierre`,
      // que rearma la serie del período con `computeCierreDiario`: eso es
      // caro para una lista y acá alcanza para decir si cuadró o no.
      descuadre:
        c.efectivoRealContado == null
          ? null
          : c.efectivoRealContado - c.cajaCierre,
      usuario: c.user?.nombre ?? null,
    })),
  });
}
