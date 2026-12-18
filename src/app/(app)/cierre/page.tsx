import { CierreView } from "./cierre-view";
import { requireTienda } from "@/lib/auth-guard";
import { fechaPorDefectoPara, parseFiltrosComunes } from "@/lib/search-params";
import { hrefExportar } from "@/lib/paginacion";
import { cargarCierreDelPeriodo } from "@/server/cierre-periodo";

type Props = {
  searchParams: Promise<{
    desde?: string;
    hasta?: string;
    mes?: string;
  }>;
};

export default async function CierrePage({ searchParams }: Props) {
  const params = await searchParams;
  const { id: tiendaId, diaCorte } = await requireTienda();
  const filtros = await parseFiltrosComunes(
    Promise.resolve(params),
    undefined,
    diaCorte,
  );
  const fechaInicial = fechaPorDefectoPara(filtros.hasta);
  const periodo = await cargarCierreDelPeriodo(
    tiendaId,
    filtros.desde,
    filtros.hasta,
  );

  return (
    <div className="max-w-6xl space-y-4 p-4 md:p-10">
      <CierreView
        serie={periodo.serie}
        pendientes={periodo.pendientes}
        aperturasPorDefecto={periodo.aperturasPorDefecto}
        anotadoPor={periodo.anotadoPor}
        constancias={periodo.constancias}
        desde={filtros.desde}
        hasta={filtros.hasta}
        fechaInicial={fechaInicial}
        hrefCsv={hrefExportar("cierre", params)}
      />
    </div>
  );
}
