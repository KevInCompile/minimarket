import { prisma } from "@/lib/db";
import { requireTiendaId, requireValidUser } from "@/lib/auth-guard";
import { toISODate } from "@/lib/dates";
import { IngestaView, type BorradorView } from "./ingesta-view";

const MAX_BORRADORES = 30;

export default async function IngestaPage() {
  await requireValidUser();
  const tiendaId = await requireTiendaId();

  const borradores = await prisma.ingestaBorrador.findMany({
    where: { tiendaId, estado: { not: "DESCARTADO" } },
    include: { lineas: { orderBy: { orden: "asc" } } },
    orderBy: { createdAt: "desc" },
    take: MAX_BORRADORES,
  });

  const rows: BorradorView[] = borradores.map((b) => ({
    id: b.id,
    origen: b.origen,
    estado: b.estado,
    resumen: b.resumen,
    preguntas: b.preguntas,
    error: b.error,
    creado: b.createdAt.toISOString(),
    lineas: b.lineas.map((l) => ({
      id: l.id,
      orden: l.orden,
      tipo: l.tipo,
      fecha: l.fecha ? toISODate(l.fecha) : null,
      descripcion: l.descripcion,
      valor: l.valor,
      efectivoGuardado: l.efectivoGuardado,
      cajaApertura: l.cajaApertura,
      pagadoCon: l.pagadoCon,
      saleDe: l.saleDe,
      tipoRetiro: l.tipoRetiro,
      nota: l.nota,
      confianza: l.confianza,
      incluir: l.incluir,
    })),
  }));

  return <IngestaView borradores={rows} />;
}
