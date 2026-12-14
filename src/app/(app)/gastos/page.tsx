import { prisma } from "@/lib/db";
import { requireTienda } from "@/lib/auth-guard";
import {
  fechaPorDefectoPara,
  parseFiltrosComunes,
  parseMultiParam,
  pickTextParam,
} from "@/lib/search-params";
import { whereGastos } from "@/lib/consulta-listas";
import {
  TAMANO_PAGINA,
  clampPagina,
  hrefConPagina,
  hrefExportar,
  paginasDe,
  parsePagina,
} from "@/lib/paginacion";
import { GastosView } from "./gastos-view";

type Props = {
  searchParams: Promise<{
    desde?: string;
    hasta?: string;
    mes?: string;
    proveedores?: string | string[];
    pagadoCon?: string | string[];
    q?: string | string[];
    agrupar?: string;
    pagina?: string;
  }>;
};

export default async function GastosPage({ searchParams }: Props) {
  const params = await searchParams;
  const { id: tiendaId, diaCorte } = await requireTienda();

  const filtros = await parseFiltrosComunes(
    Promise.resolve(params),
    undefined,
    diaCorte,
  );
  const fechaInicial = fechaPorDefectoPara(filtros.hasta);

  // Filtros específicos de /gastos
  const proveedoresIds = parseMultiParam(params.proveedores);
  const pagadoConList = parseMultiParam(params.pagadoCon);
  const q = pickTextParam(params.q).trim();
  const agruparPorMes = params.agrupar === "1";

  const where = whereGastos({
    tiendaId,
    desde: filtros.desde,
    hasta: filtros.hasta,
    proveedoresIds,
    pagadoCon: pagadoConList,
    q,
  });

  const [conteo, suma, diasFiltro, proveedores] = await Promise.all([
    prisma.gasto.count({ where }),
    prisma.gasto.aggregate({ where, _sum: { valor: true } }),
    prisma.gasto.findMany({
      where,
      distinct: ["fecha"],
      select: { fecha: true },
    }),
    prisma.proveedor.findMany({
      where: { tiendaId, activo: true },
      orderBy: { nombre: "asc" },
      select: { id: true, nombre: true },
    }),
  ]);
  const paginas = paginasDe(conteo);
  const pagina = clampPagina(parsePagina(params.pagina), conteo);
  const gastos = await prisma.gasto.findMany({
    where,
    orderBy: [{ fecha: "desc" }, { createdAt: "desc" }],
    include: {
      proveedor: { select: { nombre: true } },
      user: { select: { nombre: true } },
    },
    skip: (pagina - 1) * TAMANO_PAGINA,
    take: TAMANO_PAGINA,
  });

  return (
    <div className="p-4 md:p-10 max-w-7xl">
      <GastosView
        gastos={gastos.map((g) => ({
          id: g.id,
          fecha: g.fecha.toISOString().slice(0, 10),
          proveedor: g.proveedor.nombre,
          proveedorId: g.proveedorId,
          valor: g.valor,
          pagadoCon: g.pagadoCon,
          nota: g.nota,
          anotadoPor: g.user.nombre,
        }))}
        proveedores={proveedores}
        filtros={{
          desde: filtros.desde,
          hasta: filtros.hasta,
          mes: filtros.mes,
          proveedoresSeleccionados: proveedoresIds,
          pagadoConSeleccionados: pagadoConList as ("CAJA" | "EFECTIVO" | "TRANSFERENCIA")[],
          q,
          agruparPorMes,
        }}
        fechaInicial={fechaInicial}
        resumen={{
          total: suma._sum.valor ?? 0,
          cantidad: conteo,
          dias: diasFiltro.length,
        }}
        paginacion={{
          pagina,
          paginas,
          desde: conteo === 0 ? 0 : (pagina - 1) * TAMANO_PAGINA + 1,
          hasta: Math.min(pagina * TAMANO_PAGINA, conteo),
          total: conteo,
          hrefAnterior:
            pagina > 1 ? hrefConPagina("/gastos", params, pagina - 1) : null,
          hrefSiguiente:
            pagina < paginas
              ? hrefConPagina("/gastos", params, pagina + 1)
              : null,
        }}
        hrefCsv={hrefExportar("gastos", params)}
      />
    </div>
  );
}
