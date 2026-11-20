"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Check, Landmark, Plus, Trash2, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { ResponsiveTable } from "@/components/responsive-table";
import { StatusBadge, type EstadoTono } from "@/components/status-badge";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { formatCOP, formatShortDate } from "@/lib/format";
import {
  OPCIONES_ESTADO,
  type DeudaResumen,
  type EstadoDeuda,
} from "@/lib/deudas";
import {
  alternarPagoDeudaAction,
  eliminarDeudaAction,
} from "@/server/actions/deudas";
import { DeudaForm } from "./deuda-form";

type DeudaView = DeudaResumen;

type Totales = {
  total: number;
  pendiente: number;
  pagado: number;
  cantidad: number;
  cantidadPendientes: number;
  cantidadPagadas: number;
};

/**
 * Vista de deudas.
 *
 * Es un Client Component porque `ResponsiveTable` recibe callbacks
 * (`rowKey`, `cell`) que no pueden cruzar el límite Server → Client.
 * La page (server) carga los datos y los pasa como props serializables.
 */
export function DeudasView({
  deudas,
  estado,
  totales,
}: {
  deudas: DeudaView[];
  estado: EstadoDeuda;
  totales: Totales;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-4 p-4 md:p-10">
      <header className="flex items-end justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold tracking-tight flex items-center gap-2">
            <Landmark className="size-7 text-amber-600 dark:text-amber-400" />
            Deudas
          </h1>
          <p className="text-sm text-muted-foreground mt-1">
            {totales.cantidad} deuda{totales.cantidad === 1 ? "" : "s"} ·{" "}
            {totales.cantidadPendientes} pendiente
            {totales.cantidadPendientes === 1 ? "" : "s"} ·{" "}
            {totales.cantidadPagadas} pagada
            {totales.cantidadPagadas === 1 ? "" : "s"}. No suman en el balance.
          </p>
        </div>

        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="hidden md:inline-flex h-9 px-4 py-2 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="size-4" />
            Nueva deuda
          </SheetTrigger>
          <SheetContent side="right" className="w-full sm:max-w-xl p-0 gap-0">
            <SheetHeader className="px-6 py-4 border-b bg-amber-50/50 dark:bg-amber-950/20">
              <SheetTitle>Nueva deuda</SheetTitle>
              <SheetDescription>
                Registrá la plata que tomaste prestada y que todavía debés
                devolver.
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <DeudaForm
                onClose={() => setOpen(false)}
                onSuccess={() => setOpen(false)}
              />
            </div>
          </SheetContent>
        </Sheet>
      </header>

      <FiltroEstado estado={estado} />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <TarjetaTotal
          titulo="A pagar"
          valor={totales.pendiente}
          detalle={`${totales.cantidadPendientes} pendiente${
            totales.cantidadPendientes === 1 ? "" : "s"
          }`}
        />
        <TarjetaTotal
          titulo="Ya pagado"
          valor={totales.pagado}
          detalle={`${totales.cantidadPagadas} pagada${
            totales.cantidadPagadas === 1 ? "" : "s"
          }`}
        />
        <TarjetaTotal
          titulo="Total de deudas"
          valor={totales.total}
          detalle={`${totales.cantidad} en la lista`}
        />
      </div>

      <Card className="border-border shadow-sm">
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Deudas</CardTitle>
            <CardDescription>
              Las pendientes arriba. Marcá &quot;Pagada&quot; cuando la
              devuelvas.
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <DeudasTable deudas={deudas} />
        </CardContent>
      </Card>

      <div className="md:hidden fixed bottom-6 right-6 z-30">
        <Button
          type="button"
          onClick={() => setOpen(true)}
          size="icon"
          className="size-14 rounded-full shadow-lg bg-amber-600 hover:bg-amber-700 text-white"
          aria-label="Nueva deuda"
        >
          <Plus className="size-6" />
        </Button>
      </div>
    </div>
  );
}

/** Filtro por estado: vive en la URL para que la vista se pueda compartir. */
function FiltroEstado({ estado }: { estado: EstadoDeuda }) {
  return (
    <nav className="flex items-center gap-1 text-sm" aria-label="Filtrar deudas">
      {OPCIONES_ESTADO.map((opcion) => {
        const activo = opcion.valor === estado;
        return (
          <Link
            key={opcion.valor}
            href={`/deudas?estado=${opcion.valor}`}
            aria-current={activo ? "page" : undefined}
            className={
              activo
                ? "rounded-md bg-secondary px-3 py-1.5 font-medium text-secondary-foreground"
                : "rounded-md px-3 py-1.5 text-muted-foreground hover:bg-secondary/60 hover:text-secondary-foreground"
            }
          >
            {opcion.label}
          </Link>
        );
      })}
    </nav>
  );
}

function TarjetaTotal({
  titulo,
  valor,
  detalle,
}: {
  titulo: string;
  valor: number;
  detalle: string;
}) {
  return (
    <div className="rounded-lg border border-border bg-card p-4">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">
        {titulo}
      </div>
      <div className="text-xl font-bold tabular-nums mt-1">{formatCOP(valor)}</div>
      <div className="text-xs text-muted-foreground mt-0.5">{detalle}</div>
    </div>
  );
}

function DeudasTable({ deudas }: { deudas: DeudaView[] }) {
  return (
    <ResponsiveTable
      rows={deudas}
      rowKey={(d) => d.id}
      emptyMessage="No hay deudas en esta vista."
      columns={[
        {
          key: "fecha",
          header: "Fecha",
          cell: (d) => <span className="tabular-nums">{formatShortDate(d.fecha)}</span>,
        },
        {
          key: "acreedor",
          header: "A quién se le debe",
          cell: (d) => (
            <div className="min-w-0">
              <div className="font-medium">{d.acreedor}</div>
              {d.nota && (
                <div className="text-xs text-muted-foreground">{d.nota}</div>
              )}
            </div>
          ),
        },
        {
          key: "valor",
          header: "Valor",
          align: "right",
          cell: (d) => (
            <span className="tabular-nums font-semibold">{formatCOP(d.valor)}</span>
          ),
        },
        {
          key: "estado",
          header: "Estado",
          cell: (d) => <EstadoDeudaBadge deuda={d} />,
        },
        {
          key: "acciones",
          header: "",
          align: "right",
          cell: (d) => (
            <div className="flex justify-end gap-1">
              <AlternarPagoButton deuda={d} />
              <EliminarDeudaButton deuda={d} />
            </div>
          ),
        },
      ]}
      fields={[
        {
          key: "fecha",
          label: "Fecha",
          render: (d) => <span className="tabular-nums">{formatShortDate(d.fecha)}</span>,
        },
        {
          key: "acreedor",
          label: "A quién se le debe",
          render: (d) => (
            <div className="min-w-0">
              <div className="font-medium">{d.acreedor}</div>
              {d.nota && (
                <div className="text-xs text-muted-foreground">{d.nota}</div>
              )}
            </div>
          ),
        },
        {
          key: "valor",
          label: "Valor",
          render: (d) => (
            <span className="tabular-nums font-semibold">{formatCOP(d.valor)}</span>
          ),
        },
        {
          key: "estado",
          label: "Estado",
          render: (d) => <EstadoDeudaBadge deuda={d} />,
        },
        {
          key: "acciones",
          label: "",
          fullWidth: true,
          render: (d) => (
            <div className="flex justify-end gap-1 pt-2">
              <AlternarPagoButton deuda={d} />
              <EliminarDeudaButton deuda={d} />
            </div>
          ),
        },
      ]}
    />
  );
}

const TONO: Record<"pendiente" | "pagada", EstadoTono> = {
  pendiente: "alerta",
  pagada: "exito",
};

function EstadoDeudaBadge({ deuda }: { deuda: DeudaView }) {
  if (deuda.pagado) {
    return (
      <StatusBadge tono={TONO.pagada}>
        Pagada{deuda.fechaPago ? ` el ${formatShortDate(deuda.fechaPago)}` : ""}
      </StatusBadge>
    );
  }
  return <StatusBadge tono={TONO.pendiente}>Pendiente</StatusBadge>;
}

/** Marca la deuda como pagada o la vuelve a pendiente. */
function AlternarPagoButton({ deuda }: { deuda: DeudaView }) {
  const [pending, startTransition] = useTransition();

  function handleClick() {
    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", deuda.id);
      await alternarPagoDeudaAction(fd);
      toast.success(
        deuda.pagado
          ? `La deuda con ${deuda.acreedor} volvió a pendiente`
          : `Deuda con ${deuda.acreedor} marcada como pagada`,
      );
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      onClick={handleClick}
      disabled={pending}
      title={deuda.pagado ? "Volver a pendiente" : "Marcar como pagada"}
    >
      {deuda.pagado ? (
        <>
          <Undo2 className="size-4" />
          Pendiente
        </>
      ) : (
        <>
          <Check className="size-4" />
          Pagada
        </>
      )}
    </Button>
  );
}

/** Borra la deuda (con confirmación). */
function EliminarDeudaButton({ deuda }: { deuda: DeudaView }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleConfirm() {
    startTransition(async () => {
      const fd = new FormData();
      fd.append("id", deuda.id);
      await eliminarDeudaAction(fd);
      toast.success("Deuda eliminada");
    });
  }

  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => setOpen(true)}
        className="text-muted-foreground hover:text-destructive"
        aria-label={`Eliminar la deuda con ${deuda.acreedor}`}
      >
        <Trash2 className="size-4" />
      </Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title="Eliminar deuda"
        description={`¿Eliminar la deuda de ${formatCOP(deuda.valor)} con ${deuda.acreedor}? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        variant="destructive"
        onConfirm={handleConfirm}
        pending={pending}
      />
    </>
  );
}
