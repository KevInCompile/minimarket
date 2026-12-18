"use client";

import { useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { DescargarCsv } from "@/components/descargar-csv";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { CrearCierreForm } from "./crear-cierre-form";
import { CierreCards } from "./cierre-cards";
import { PageHeading } from "@/components/page-heading";
import { ordenarPorFechaDescendente } from "@/lib/cierre";
import { formatLongDate, startOfDayUTC, toISODate } from "@/lib/dates";
import type { CierreDiarioComputed } from "@/lib/calc";

type Pendiente = string;

export function CierreView({
  serie,
  pendientes,
  aperturasPorDefecto,
  desde,
  hasta,
  fechaInicial,
  anotadoPor,
  constancias,
  hrefCsv,
}: {
  serie: CierreDiarioComputed[];
  pendientes: Pendiente[];
  /**
   * Caja de apertura SUGERIDA por día (YYYY-MM-DD), solo para los días que
   * todavía NO tienen cierre: la caja de cierre del cierre anterior. Es un
   * valor inicial editable, no un valor bloqueado.
   */
  aperturasPorDefecto: Record<string, number>;
  desde: Date;
  hasta: Date;
  /** Fecha por defecto del formulario: la del mes que se está viendo. */
  fechaInicial?: string;
  anotadoPor: Record<string, string>;
  constancias: Record<string, { motivo: string | null; revisadoPor: string | null }>;
  hrefCsv: string;
}) {
  const [open, setOpen] = useState(false);
  const ordenada = ordenarPorFechaDescendente(serie);
  const dia = ordenada[0]?.fecha;
  const esHoy = dia != null && toISODate(dia) === toISODate(startOfDayUTC(new Date()));
  const fechaLarga = dia
    ? formatLongDate(dia).replace(/^./, (c) => c.toUpperCase())
    : "Revise el efectivo antes de cerrar.";

  return (
    <div className="space-y-6">
      <PageHeading
        kicker="Cada peso tiene su lugar"
        title={esHoy ? "Cierre de hoy" : "Cierre diario"}
        description={fechaLarga}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DescargarCsv href={hrefCsv} />
            {dia ? (
              <Link
                href={`/cierre/imprimir?fecha=${toISODate(dia)}`}
                className="inline-flex h-10 items-center justify-center rounded-lg border border-border bg-card px-4 text-sm font-medium whitespace-nowrap hover:bg-muted"
              >
                Imprimir día
              </Link>
            ) : null}
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger className="hidden h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium whitespace-nowrap hover:bg-muted md:inline-flex">
              <Plus className="size-4" />
              Crear cierre
            </SheetTrigger>
            <SheetContent
              side="right"
              className="w-full sm:max-w-xl p-0 gap-0"
            >
              <SheetHeader className="border-b bg-accent px-6 py-4">
                <SheetTitle>Crear cierre</SheetTitle>
                <SheetDescription>
                  Útil si quiere registrar un día festivo o con caja inicial $0
                  antes de que lleguen los gastos. La caja de apertura se
                  propone con la caja de cierre del día anterior y queda
                  editable.
                </SheetDescription>
              </SheetHeader>
              <div className="flex-1 overflow-y-auto px-6 py-4">
                <CrearCierreForm
                  fechaInicial={fechaInicial}
                  desde={desde}
                  hasta={hasta}
                  onClose={() => setOpen(false)}
                  onSuccess={() => setOpen(false)}
                />
              </div>
            </SheetContent>
          </Sheet>
          </div>
        }
      />

      <CierreCards
        rows={ordenarPorFechaDescendente(serie).map((s) => {
          const key = toISODate(s.fecha);
          // Un día que todavía no está cerrado usa la caja de cierre del
          // cierre anterior como apertura SUGERIDA. Es un default editable:
          // el usuario puede cambiarla antes de guardar, y no se persiste
          // sola (si se guardara, el resumen del período mostraría una
          // "entrada estimada" negativa).
          const sugerida = aperturasPorDefecto[key];
          const esSugerida = sugerida !== undefined;
          return {
            fecha: s.fecha.toISOString(),
            cajaApertura: esSugerida ? sugerida : s.cajaApertura,
            cajaAperturaEsSugerida: esSugerida,
            cajaCierre: s.cajaCierre,
            efectivoGuardado: s.efectivoGuardado,
            efectivoRealContado: s.efectivoRealContado,
            gastosCaja: s.gastosCaja,
            gastosEfectivo: s.gastosEfectivo,
            gastosTransferencia: s.gastosTransferencia,
            totalGastos: s.totalGastos,
            entradaEstimada: s.entradaEstimada,
            retirosEfectivo: s.retirosEfectivo,
            retirosTransferencia: s.retirosTransferencia,
            transferenciaDia: s.transferenciaDia,
            efectivoAcumulado: s.efectivoAcumulado,
            transferenciaAcumulado: s.transferenciaAcumulado,
            descuadre: s.descuadre,
            totalVentaDelDia: s.totalVentaDelDia,
            anotadoPor: anotadoPor[key] ?? null,
            motivoDescuadre: constancias[key]?.motivo ?? null,
            revisadoPor: constancias[key]?.revisadoPor ?? null,
          };
        })}
        pendientes={pendientes}
      />

      <div className="fixed right-6 bottom-24 z-50 md:hidden">
        <Button
          type="button"
          onClick={() => setOpen(true)}
          size="icon"
          className="size-14 rounded-full bg-primary text-primary-foreground shadow-lg hover:bg-primary-hover"
          aria-label="Crear cierre"
        >
          <Plus className="size-6" />
        </Button>
      </div>
    </div>
  );
}
