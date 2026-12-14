import { prisma } from "@/lib/db";
import { RetirosView } from "./retiros-view";
import { requireTienda } from "@/lib/auth-guard";
import {
  fechaPorDefectoPara,
  parseFiltrosComunes,
  parseMultiParam,
  pickTextParam,
} from "@/lib/search-params";
import { whereRetiros } from "@/lib/consulta-listas";
import {
  TAMANO_PAGINA,
  clampPagina,
  hrefConPagina,
  hrefExportar,
  paginasDe,
  parsePagina,
} from "@/lib/paginacion";

type Props = {
  searchParams: Promise<{
    desde?: string;
    hasta?: string;
    mes?: string;
    tipo?: string | string[];
    saleDe?: string | string[];
    q?: string | string[];
    agrupar?: string;
    pagina?: string;
  }>;
};

export default async function RetirosPage({ searchParams }: Props) {
  const params = await searchParams;
  const { id: tiendaId, diaCorte } = await requireTienda();
  const filtros = await parseFiltrosComunes(
    Promise.resolve(params),
    undefined,
    diaCorte,
  );
  const fechaInicial = fechaPorDefectoPara(filtros.hasta);

  // Filtros específicos de /retiros
  const tiposList = parseMultiParam(params.tipo);
  const saleDeList = parseMultiParam(params.saleDe);
  const q = pickTextParam(params.q).trim();
  const agruparPorMes = params.agrupar === "1";

  const where = whereRetiros({
    tiendaId,
    desde: filtros.desde,
    hasta: filtros.hasta,
    tipos: tiposList,
    saleDe: saleDeList,
    q,
  });

  const [conteo, grupos] = await Promise.all([
    prisma.retiro.count({ where }),
    prisma.retiro.groupBy({
      by: ["saleDe"],
      where,
      _sum: { valor: true },
    }),
  ]);
  const porSaleDe = { EFECTIVO: 0, TRANSFERENCIA: 0, CAJA: 0 };
  for (const grupo of grupos) {
    porSaleDe[grupo.saleDe] = grupo._sum.valor ?? 0;
  }
  const paginas = paginasDe(conteo);
  const pagina = clampPagina(parsePagina(params.pagina), conteo);
  const retiros = await prisma.retiro.findMany({
    where,
    orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
    include: { user: { select: { nombre: true } } },
    skip: (pagina - 1) * TAMANO_PAGINA,
    take: TAMANO_PAGINA,
  });

  return (
    <div className="p-4 md:p-10 max-w-7xl">
      <RetirosView
        retiros={retiros.map((r) => ({
          id: r.id,
          fecha: r.fecha.toISOString(),
          tipo: r.tipo,
          concepto: r.concepto,
          valor: r.valor,
          saleDe: r.saleDe,
          nota: r.nota,
          anotadoPor: r.user.nombre,
        }))}
        filtros={{
          desde: filtros.desde,
          hasta: filtros.hasta,
          mes: filtros.mes,
          tiposSeleccionados: tiposList,
          saleDeSeleccionados: saleDeList as ("EFECTIVO" | "TRANSFERENCIA" | "CAJA")[],
          q,
          agruparPorMes,
        }}
        fechaInicial={fechaInicial}
        resumen={{
          cantidad: conteo,
          total: porSaleDe.EFECTIVO + porSaleDe.TRANSFERENCIA + porSaleDe.CAJA,
          porSaleDe,
        }}
        paginacion={{
          pagina,
          paginas,
          desde: conteo === 0 ? 0 : (pagina - 1) * TAMANO_PAGINA + 1,
          hasta: Math.min(pagina * TAMANO_PAGINA, conteo),
          total: conteo,
          hrefAnterior:
            pagina > 1 ? hrefConPagina("/retiros", params, pagina - 1) : null,
          hrefSiguiente:
            pagina < paginas
              ? hrefConPagina("/retiros", params, pagina + 1)
              : null,
        }}
        hrefCsv={hrefExportar("retiros", params)}
      />
    </div>
  );
}
