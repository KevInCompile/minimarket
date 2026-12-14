"use client";

import { useState, useEffect, useRef } from "react";
import { Wallet, Plus } from "lucide-react";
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
import { RetirosTable } from "./retiros-table";
import { RetiroForm } from "./retiro-form";
import { FiltrosBar } from "@/components/filtros/filtros-bar";
import { RetirosFiltrosExtra } from "./retiros-filtros-extra";
import { Paginacion } from "@/components/paginacion";
import { DescargarCsv } from "@/components/descargar-csv";

type RetiroView = {
  id: string;
  fecha: string;
  tipo:
    | "ARRIENDO"
    | "NOMINA"
    | "SERVICIOS"
    | "IMPUESTOS"
    | "PRESTAMO"
    | "RETIRO_PERSONAL"
    | "OTRO";
  concepto: string;
  valor: number;
  saleDe: "EFECTIVO" | "TRANSFERENCIA" | "CAJA";
  nota: string | null;
  anotadoPor: string;
};

type FiltrosActivos = {
  desde: Date;
  hasta: Date;
  mes: string | null;
  tiposSeleccionados: string[];
  saleDeSeleccionados: ("EFECTIVO" | "TRANSFERENCIA" | "CAJA")[];
  q: string;
  agruparPorMes: boolean;
};

export function RetirosView({
  retiros,
  filtros,
  fechaInicial,
  resumen,
  paginacion,
  hrefCsv,
}: {
  retiros: RetiroView[];
  filtros: FiltrosActivos;
  /** Fecha por defecto del formulario: la del mes que se está viendo. */
  fechaInicial?: string;
  resumen: {
    cantidad: number;
    total: number;
    porSaleDe: { EFECTIVO: number; TRANSFERENCIA: number; CAJA: number };
  };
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
  const [open, setOpen] = useState(false);
  const [estadoFiltros, setEstadoFiltros] = useState(filtros);

  const filtrosKey = JSON.stringify(filtros);
  const lastKeyRef = useRef(filtrosKey);
  useEffect(() => {
    if (lastKeyRef.current !== filtrosKey) {
      lastKeyRef.current = filtrosKey;
      setEstadoFiltros(filtros);
    }
  }, [filtrosKey, filtros]);

  const { total, porSaleDe } = resumen;

  // Solo los filtros NO temporales cuentan para el badge del toolbar: el
  // período (mes / desde / hasta) es el estado por defecto de la lista.
  const filtrosActivos =
    estadoFiltros.tiposSeleccionados.length +
    estadoFiltros.saleDeSeleccionados.length +
    (estadoFiltros.q.trim() ? 1 : 0) +
    (estadoFiltros.agruparPorMes ? 1 : 0);

  return (
    <div className="space-y-4">
      <PageToolbar
        title="Retiros"
        kicker="Lo que sale de la caja"
        icon={Wallet}
        iconClassName="text-rose-600 dark:text-rose-400"
        subtitle={
          <>
            {resumen.cantidad} retiros · Total{" "}
            <span className="font-semibold font-numeric tabular-nums text-foreground">
              {total.toLocaleString("es-CO", {
                style: "currency",
                currency: "COP",
                maximumFractionDigits: 0,
              })}
            </span>
          </>
        }
        activeFilters={filtrosActivos}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DescargarCsv href={hrefCsv} />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="hidden md:inline-flex h-9 px-4 py-2 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary-hover">
              <Plus className="size-4" />
              Nuevo retiro
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-full sm:max-w-xl p-0 gap-0"
            >
              <SheetHeader className="px-6 py-4 border-b bg-rose-50/50 dark:bg-rose-950/20">
                <SheetTitle>Nuevo retiro</SheetTitle>
                <SheetDescription>
                  Plata que sale del negocio y no es compra.
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-6 py-4">
                <RetiroForm
                  fechaInicial={fechaInicial}
                  desde={estadoFiltros.desde}
                  hasta={estadoFiltros.hasta}
                  onClose={() => setOpen(false)}
                  onSuccess={() => setOpen(false)}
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
          <RetirosFiltrosExtra
            tiposSeleccionados={estadoFiltros.tiposSeleccionados}
            onTiposChange={(v) =>
              setEstadoFiltros((f) => ({ ...f, tiposSeleccionados: v }))
            }
            saleDeSeleccionados={estadoFiltros.saleDeSeleccionados}
            onSaleDeChange={(v) =>
              setEstadoFiltros((f) => ({ ...f, saleDeSeleccionados: v }))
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

      {resumen.cantidad > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <StatCard
            label="Descontado del efectivo acumulado"
            value={porSaleDe.EFECTIVO}
            color="border-border bg-card"
            iconColor="bg-primary text-primary-foreground"
          />
          <StatCard
            label="Descontado del saldo Transferencia"
            value={porSaleDe.TRANSFERENCIA}
            color="border-border bg-card"
            iconColor="bg-primary-hover text-primary-foreground"
          />
          <StatCard
            label="Salido de la caja del día"
            value={porSaleDe.CAJA}
            color="border-border bg-card"
            iconColor="bg-primary text-primary-foreground"
          />
        </div>
      )}

      <Card className="border-border shadow-sm">
        <CardHeader>
          <CardTitle>Listado de retiros</CardTitle>
          <CardDescription>
            {paginacion.paginas > 1
              ? `${retiros.length} de ${resumen.cantidad} en esta página. Los subtotales de la lista son de esta página.`
              : `${resumen.cantidad} registro${resumen.cantidad === 1 ? "" : "s"}`}
            {estadoFiltros.agruparPorMes ? " Agrupados por mes." : ""}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <RetirosTable
            retiros={retiros.map((r) => ({
              id: r.id,
              fecha: r.fecha,
              tipo: r.tipo,
              concepto: r.concepto,
              valor: r.valor,
              saleDe: r.saleDe,
              nota: r.nota,
              anotadoPor: r.anotadoPor,
            }))}
            agruparPorMes={estadoFiltros.agruparPorMes}
          />
          <Paginacion {...paginacion} />
        </CardContent>
      </Card>

      {/* FAB para mobile */}
      <div className="md:hidden fixed bottom-6 right-6 z-30">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Nuevo retiro"
          className="size-14 rounded-full shadow-lg bg-rose-600 hover:bg-rose-700 text-white inline-flex items-center justify-center min-h-11 min-w-11"
        >
          <Plus className="size-6" />
        </button>
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
  iconColor,
}: {
  label: string;
  value: number;
  color: string;
  iconColor: string;
}) {
  return (
    <div className={`rounded-lg p-4 ${color}`}>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs uppercase tracking-wide font-medium text-muted-foreground">
          {label}
        </span>
        <div
          className={`size-8 rounded-lg ${iconColor} flex items-center justify-center`}
        >
          <svg
            className="size-4"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <rect x="2" y="6" width="20" height="12" rx="2" />
            <circle cx="12" cy="12" r="2" />
            <path d="M6 12h.01M18 12h.01" />
          </svg>
        </div>
      </div>
      <div className="text-xl font-bold font-numeric tabular-nums">
        {value === 0 ? (
          <span className="text-muted-foreground text-base">$ 0</span>
        ) : (
          value.toLocaleString("es-CO", {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 0,
          })
        )}
      </div>
    </div>
  );
}
