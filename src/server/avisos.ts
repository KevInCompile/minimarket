import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { startOfDayUTC } from "@/lib/dates";
import { formatCOP } from "@/lib/format";
import {
  type Aviso,
  construyeAvisos,
  filtraPorRol,
  marcaLeidos,
  ordenaAvisos,
} from "@/lib/avisos";
import { detalleAlertaCierre } from "@/server/alerta-cierre";

const ESTADOS_SIN_CONFIRMAR = ["PENDIENTE", "NECESITA_DATOS", "ERROR"] as const;

export type AvisosDeTienda = {
  avisos: Aviso[];
};

export async function avisosDeTienda(
  tiendaId: string,
  userId: string,
  role: Role,
  diaCorte: number,
): Promise<AvisosDeTienda> {
  const hoy = startOfDayUTC(new Date());
  const dondeBorradores = {
    tiendaId,
    estado: { in: [...ESTADOS_SIN_CONFIRMAR] },
  };

  const [cierre, borradores, deudas, leidos] = await Promise.all([
    detalleAlertaCierre(tiendaId, diaCorte),

    prisma.ingestaBorrador.findMany({
      where: dondeBorradores,
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true },
      take: 50,
    }),
    prisma.deuda.findMany({
      where: { tiendaId, pagado: false, fechaVencimiento: { not: null } },
      select: { id: true, acreedor: true, valor: true, fechaVencimiento: true },
    }),
    prisma.avisoLeido.findMany({
      where: { tiendaId, userId },
      select: { clave: true },
    }),
  ]);

  const derivados = construyeAvisos(
    {
      cierre,
      borradores: borradores.map((b) => ({ id: b.id, creadoEn: b.createdAt })),
      deudas,
      hoy,
    },
    formatCOP,
  );

  const clavesLeidas = new Set(leidos.map((l) => l.clave));
  const avisos = ordenaAvisos(
    marcaLeidos(filtraPorRol(derivados, role), clavesLeidas),
  );

  return { avisos };
}
