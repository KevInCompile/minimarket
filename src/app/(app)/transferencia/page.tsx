import { prisma } from "@/lib/db";
import { requireTienda } from "@/lib/auth-guard";
import {
  fechaPorDefectoPara,
  parseFiltrosComunes,
} from "@/lib/search-params";
import { hrefExportar } from "@/lib/paginacion";
import { DescargarCsv } from "@/components/descargar-csv";
import { TransferenciaTable } from "./transferencia-table";
import { TransferenciaFilters } from "./transferencia-filters";
import {
  TransferenciaRegistroFab,
  TransferenciaRegistroToolbar,
} from "./transferencia-form";

type Props = {
  searchParams: Promise<{
    desde?: string;
    hasta?: string;
    mes?: string;
  }>;
};

export default async function TransferenciaPage({ searchParams }: Props) {
  const params = await searchParams;
  const { id: tiendaId, diaCorte } = await requireTienda();
  const filtros = await parseFiltrosComunes(
    Promise.resolve(params),
    undefined,
    diaCorte,
  );
  const fechaInicial = fechaPorDefectoPara(filtros.hasta);

  const [transferencia] = await Promise.all([
    prisma.transferenciaDia.findMany({
      where: { tiendaId, fecha: { gte: filtros.desde, lte: filtros.hasta } },
      orderBy: { fecha: "desc" },
      include: { user: { select: { nombre: true } } },
    }),
  ]);

  return (
    <div className="max-w-3xl space-y-6 p-6 lg:p-10">
      <TransferenciaFilters
        subtitulo="Un solo registro por día de lo recibido por Nequi u otra transferencia."
        actions={
          <>
            <DescargarCsv href={hrefExportar("transferencia", params)} />
            <TransferenciaRegistroToolbar fechaInicial={fechaInicial} />
          </>
        }
      />

      <TransferenciaTable
        entries={transferencia.map((n) => ({
          id: n.id,
          fecha: n.fecha.toISOString(),
          total: n.total,
          anotadoPor: n.user.nombre,
        }))}
      />

      {/* Mobile: FAB que abre la hoja inferior con el mismo formulario. */}
      <TransferenciaRegistroFab fechaInicial={fechaInicial} />
    </div>
  );
}
