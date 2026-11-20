import { prisma } from "@/lib/db";
import { requireTiendaId } from "@/lib/auth-guard";
import { DeudasView } from "./deudas-view";
import {
  filtraDeudas,
  ordenaDeudas,
  parseEstadoDeuda,
  totalesDeudas,
  type DeudaResumen,
} from "@/lib/deudas";

type Props = {
  searchParams: Promise<{
    /** `?estado=pendientes|pagadas|todas`. */
    estado?: string | string[];
  }>;
};

export default async function DeudasPage({ searchParams }: Props) {
  const tiendaId = await requireTiendaId();
  const params = await searchParams;
  const estado = parseEstadoDeuda(params.estado);

  const deudas = await prisma.deuda.findMany({
    where: { tiendaId },
    orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
  });

  const rows: DeudaResumen[] = deudas.map((d) => ({
    id: d.id,
    fecha: d.fecha,
    acreedor: d.acreedor,
    valor: d.valor,
    nota: d.nota,
    pagado: d.pagado,
    fechaPago: d.fechaPago,
  }));

  const visibles = ordenaDeudas(filtraDeudas(rows, estado));
  const totales = totalesDeudas(visibles);

  return <DeudasView deudas={visibles} estado={estado} totales={totales} />;
}
