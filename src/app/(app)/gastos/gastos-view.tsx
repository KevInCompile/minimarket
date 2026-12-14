"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { Plus, X } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { PageToolbar } from "@/components/page-toolbar";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { GastosTable } from "./gastos-table";
import { GastoForm } from "./gasto-form";
import { FiltrosBar } from "@/components/filtros/filtros-bar";
import { GastosFiltrosExtra } from "./gastos-filtros-extra";
import { formatCOP } from "@/lib/format";
import { Paginacion } from "@/components/paginacion";
import { DescargarCsv } from "@/components/descargar-csv";

type Proveedor = { id: string; nombre: string };
type PagadoCon = "CAJA" | "EFECTIVO" | "TRANSFERENCIA";
type GastoView = {
  id: string;
  fecha: string;
  proveedor: string;
  proveedorId: string;
  valor: number;
  pagadoCon: PagadoCon;
  nota: string | null;
  anotadoPor: string;
};

type FiltrosEfectivos = {
  desde: Date;
  hasta: Date;
  mes: string | null;
  proveedoresSeleccionados: string[];
  pagadoConSeleccionados: PagadoCon[];
  q: string;
  agruparPorMes: boolean;
};

export function GastosView({
  gastos,
  proveedores,
  filtros,
  fechaInicial,
  resumen,
  paginacion,
  hrefCsv,
}: {
  gastos: GastoView[];
  proveedores: Proveedor[];
  filtros: FiltrosEfectivos;
  /** Fecha por defecto del formulario: la del mes que se está viendo. */
  fechaInicial?: string;
  /** Totales del filtro completo, no de la página visible. */
  resumen: { total: number; cantidad: number; dias: number };
  paginacion: {
    pagina: number;
    paginas: number;
    desde: number;
    hasta: number;
    total: number;
    hrefAnterior: string | null;
    hrefSiguiente: string | null;
  };
  hrefCsv: string;
}) {
  // El panel de escritorio y la hoja inferior de mobile son DOS formularios
  // distintos, así que cada uno lleva su propio estado de apertura: con un
  // solo `open` los dos se abrian al tiempo y quedaban superpuestos.
  const [openPanel, setOpenPanel] = useState(false);
  const [openHoja, setOpenHoja] = useState(false);

  const [estadoFiltros, setEstadoFiltros] = useState(filtros);

  const filtrosKey = JSON.stringify(filtros);
  const lastKeyRef = useRef(filtrosKey);
  useEffect(() => {
    if (lastKeyRef.current !== filtrosKey) {
      lastKeyRef.current = filtrosKey;
      setEstadoFiltros(filtros);
    }
  }, [filtrosKey, filtros]);

  const cerrar = () => {
    setOpenPanel(false);
    setOpenHoja(false);
  };

  // Solo los filtros NO temporales cuentan para el badge del toolbar: el
  // período (mes / desde / hasta) es el estado por defecto de la lista.
  const filtrosActivos =
    estadoFiltros.proveedoresSeleccionados.length +
    estadoFiltros.pagadoConSeleccionados.length +
    (estadoFiltros.q.trim() ? 1 : 0) +
    (estadoFiltros.agruparPorMes ? 1 : 0);

  return (
    <div className="space-y-4">
      <PageToolbar
        title="Gastos"
        kicker="Lo que sale, bien anotado"
        subtitle="Compras y pagos de su tienda, sin perder un peso."
        activeFilters={filtrosActivos}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DescargarCsv href={hrefCsv} />
          <Sheet open={openPanel} onOpenChange={setOpenPanel}>
            <SheetTrigger className="hidden md:inline-flex h-9 px-4 py-2 items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary-hover">
              <Plus className="size-4" />
              Anotar gasto
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-full sm:max-w-xl p-0 gap-0"
            >
              <SheetHeader className="px-6 py-4 border-b bg-amber-50/50 dark:bg-amber-950/20">
                <SheetTitle>Nuevo gasto</SheetTitle>
                <SheetDescription>
                  Registre una compra de mercancía.
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-6 py-4">
                <GastoForm
                  proveedores={proveedores}
                  fechaInicial={fechaInicial}
                  desde={estadoFiltros.desde}
                  hasta={estadoFiltros.hasta}
                  onClose={cerrar}
                  onSuccess={cerrar}
                />
              </div>
            </SheetContent>
          </Sheet>
          </div>
        }
      >
        <FiltrosBar
          desde={estadoFiltros.desde}
          hasta={estadoFiltros.hasta}
          mes={estadoFiltros.mes}
        >
          <GastosFiltrosExtra
            proveedores={proveedores}
            proveedoresSeleccionados={estadoFiltros.proveedoresSeleccionados}
            onProveedoresChange={(v) =>
              setEstadoFiltros((f) => ({ ...f, proveedoresSeleccionados: v }))
            }
            pagadoConSeleccionados={estadoFiltros.pagadoConSeleccionados}
            onPagadoConChange={(v) =>
              setEstadoFiltros((f) => ({ ...f, pagadoConSeleccionados: v }))
            }
            q={estadoFiltros.q}
            onQChange={(v) => setEstadoFiltros((f) => ({ ...f, q: v }))}
            agruparPorMes={estadoFiltros.agruparPorMes}
            onAgruparChange={(v) =>
              setEstadoFiltros((f) => ({ ...f, agruparPorMes: v }))
            }
          />
        </FiltrosBar>
      </PageToolbar>

      <section className="flex items-center justify-between gap-4 rounded-xl border border-border bg-card px-5 py-4">
        <div>
          <p className="text-sm text-muted-foreground">
            {estadoFiltros.proveedoresSeleccionados.length > 0 ||
            estadoFiltros.pagadoConSeleccionados.length > 0 ||
            estadoFiltros.q.trim()
              ? "Gastos de este filtro"
              : "Gastos del periodo"}
          </p>
          <p className="text-3xl font-bold font-numeric tabular-nums">{formatCOP(resumen.total)}</p>
        </div>
        <p className="text-right text-sm text-muted-foreground">
          {resumen.cantidad} registro{resumen.cantidad === 1 ? "" : "s"}
          <span className="mt-1 block text-xs">
            {resumen.dias} día{resumen.dias === 1 ? "" : "s"}
          </span>
        </p>
      </section>

      <Card className="border-border shadow-sm">
        <CardHeader>
          <CardTitle>Listado de gastos</CardTitle>
          <CardDescription>
            {estadoFiltros.agruparPorMes ? "Agrupados por mes" : "Agrupados por día"}
            {paginacion.paginas > 1
              ? ". Los subtotales de la lista son de esta página."
              : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <GastosTable
            gastos={gastos.map((g) => ({
              id: g.id,
              fecha: g.fecha,
              proveedor: g.proveedor,
              valor: g.valor,
              pagadoCon: g.pagadoCon,
              nota: g.nota,
              anotadoPor: g.anotadoPor,
            }))}
            agruparPorMes={estadoFiltros.agruparPorMes}
          />
          <Paginacion {...paginacion} />
        </CardContent>
      </Card>

      <p className="text-sm text-muted-foreground">
        Los gastos indican cómo se pagaron.{" "}
        <Link href="/ingesta" className="font-medium text-link underline-offset-4 hover:underline">
          ¿Tiene la factura en papel? Cargue una foto y revísela antes de confirmar.
        </Link>
      </p>

      {/* ── Mobile: FAB + panel inferior (un solo toque) ── */}
      <Sheet open={openHoja} onOpenChange={setOpenHoja}>
        <SheetTrigger
          className="md:hidden fixed bottom-6 right-6 z-30 size-14 rounded-full shadow-lg bg-primary text-primary-foreground hover:bg-primary-hover inline-flex items-center justify-center"
          aria-label="Nuevo gasto"
        >
          <Plus className="size-6" />
        </SheetTrigger>
        <SheetContent
          side="bottom"
          className="w-full max-h-[90vh] p-0 gap-0 rounded-t-2xl"
        >
          <SheetHeader className="px-6 py-4 border-b bg-amber-50/50 dark:bg-amber-950/20">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1">
                <SheetTitle>Nuevo gasto</SheetTitle>
                <SheetDescription>
                  Registre una compra de mercancía.
                </SheetDescription>
              </div>
              <SheetCloseButton onClick={cerrar} />
            </div>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-6 py-4">
            <GastoForm
              proveedores={proveedores}
              fechaInicial={fechaInicial}
              desde={estadoFiltros.desde}
              hasta={estadoFiltros.hasta}
              onClose={cerrar}
              onSuccess={cerrar}
            />
          </div>
        </SheetContent>
      </Sheet>
    </div>
  );
}

/** Botón de cierre explícito (el Sheet ya trae uno, pero lo posicionamos
 *  junto al título en mobile para evitar el gesto de barrer para cerrar). */
function SheetCloseButton({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label="Cerrar"
      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted transition-colors"
    >
      <X className="size-4" />
    </button>
  );
}