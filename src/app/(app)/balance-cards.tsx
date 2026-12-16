"use client";

import {
  ArrowDownRight,
  Banknote,
  Receipt,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { cn } from "cn";
import { formatCOP } from "@/lib/format";
import type { BalanceGeneral, MetricaTendencia } from "@/lib/calc";

export type TendenciasFlujos = {
  gastos: MetricaTendencia;
  retiros: MetricaTendencia;
  transferenciaRecibido: MetricaTendencia;
  efectivoGuardado: MetricaTendencia;
};

type Tarjeta = {
  titulo: string;
  valor: string;
  detalle?: string;
  tendencia?: MetricaTendencia;
  /** Si subir es buena noticia (entradas) o mala (salidas). */
  subeEsBueno?: boolean;
  icon: LucideIcon;
  /** Clases Tailwind del chip: fondo tintado + icono en el acento. */
  chip: string;
};

/**
 * Sólo los flujos llevan tendencia: los saldos reinician el acumulador en cada
 * llamada a `balanceGeneral()`, así que compararlos entre periodos mentiría.
 */
function tarjetas(bg: BalanceGeneral, t: TendenciasFlujos): Tarjeta[] {
  return [
    {
      titulo: "Efectivo guardado",
      valor: formatCOP(bg.efectivoGuardadoPeriodo),
      detalle: "Separado de la caja disponible",
      icon: Wallet,
      chip: "bg-success-soft text-primary",
    },
    {
      titulo: "Gastos del periodo",
      valor: formatCOP(bg.totalGastos),
      tendencia: t.gastos,
      subeEsBueno: false,
      icon: Receipt,
      chip: "bg-danger-soft text-outgoing",
    },
    {
      titulo: "Transferencia recibida",
      valor: formatCOP(bg.transferenciaRecibidoPeriodo),
      tendencia: t.transferenciaRecibido,
      subeEsBueno: true,
      icon: ArrowDownRight,
      chip: "bg-success-soft text-primary",
    },
  ];
}

export function BalanceHero({ bg }: { bg: BalanceGeneral }) {
  return (
    <section className="relative h-full overflow-hidden rounded-xl bg-hero px-5 py-5 text-hero-foreground sm:px-7 sm:py-6">
      <span
        aria-hidden
        className="pointer-events-none absolute -right-1 -bottom-6 font-heading text-[200px] leading-[1.1] font-extrabold text-hero-foreground opacity-[0.035] select-none"
        style={{ transform: "rotate(-10deg)" }}
      >
        M
      </span>
      <div className="relative z-10 flex items-start justify-between gap-3">
        <p className="flex items-center gap-2.5 text-xs text-hero-muted">
          <Banknote className="size-4" />
          Total disponible
        </p>
        <span className="rounded border border-hero-line px-2 py-0.5 text-[9px] tracking-[1px] text-hero-muted">
          COP
        </span>
      </div>
      <p className="relative z-10 mt-2.5 font-numeric text-[1.875rem] font-bold leading-none tracking-[-1px] tabular-nums sm:text-[2.5rem] sm:tracking-[-1.5px] md:text-[46px]">
        {formatCOP(bg.totalDisponible)}
      </p>
      <p className="relative z-10 mt-2 mb-6 text-[11px] text-hero-muted">
        El dinero con el que cuenta su tienda.
      </p>
      <div className="relative z-10 flex flex-wrap gap-x-10 gap-y-4 border-t border-hero-line pt-4">
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[10px] text-hero-muted">
            <span className="size-1.5 rounded-full bg-hero-accent" />
            Efectivo en caja
          </p>
          <p className="text-lg font-semibold font-numeric tabular-nums">
            {formatCOP(bg.saldoEfectivoActual)}
          </p>
        </div>
        <div>
          <p className="mb-1.5 flex items-center gap-1.5 text-[10px] text-hero-muted">
            <span className="size-1.5 rounded-full bg-hero-muted" />
            En transferencia
          </p>
          <p className="text-lg font-semibold font-numeric tabular-nums">
            {formatCOP(bg.saldoTransferenciaActual)}
          </p>
        </div>
      </div>
    </section>
  );
}

export function BalanceCards({
  bg,
  tendencias,
  etiquetaComparacion = "vs periodo anterior",
}: {
  bg: BalanceGeneral;
  tendencias: TendenciasFlujos;
  /**
   * Rótulo de la comparación: "vs mes anterior" cuando el periodo visible es
   * un mes de calendario y "vs periodo anterior" cuando es un rango libre.
   */
  etiquetaComparacion?: string;
}) {
  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {tarjetas(bg, tendencias).map((t) => (
        <article
          key={t.titulo}
          className="flex flex-col rounded-lg border border-border bg-card p-5 shadow-[var(--shadow-panel)]"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="text-sm text-muted-foreground">{t.titulo}</span>
            <span
              className={cn(
                "inline-flex size-8 shrink-0 items-center justify-center rounded-lg",
                t.chip,
              )}
            >
              <t.icon className="size-4" />
            </span>
          </div>
          <p className="mt-3 text-2xl font-semibold font-numeric tabular-nums text-foreground">
            {t.valor}
          </p>
          {t.tendencia ? (
            <IndicadorTendencia
              tendencia={t.tendencia}
              subeEsBueno={t.subeEsBueno ?? true}
              etiquetaComparacion={etiquetaComparacion}
            />
          ) : (
            <p className="mt-1 truncate text-xs font-numeric tabular-nums text-muted-foreground">
              {t.detalle}
            </p>
          )}
        </article>
      ))}
    </div>
  );
}

function IndicadorTendencia({
  tendencia,
  subeEsBueno,
  etiquetaComparacion,
}: {
  tendencia: MetricaTendencia;
  subeEsBueno: boolean;
  etiquetaComparacion: string;
}) {
  // Sin datos del periodo anterior el porcentaje no existe: no se renderiza
  // nada en vez de un Infinity/NaN.
  if (tendencia.pct === null) return null;

  const flecha =
    tendencia.direccion === "sube"
      ? "↑"
      : tendencia.direccion === "baja"
        ? "↓"
        : "→";
  const color =
    tendencia.direccion === "igual"
      ? "text-muted-foreground"
      : (tendencia.direccion === "sube") === subeEsBueno
        ? "text-success"
        : "text-danger";

  return (
    <p className="mt-1 flex items-center gap-1 text-xs font-medium font-numeric tabular-nums">
      <span className={color} aria-hidden>
        {flecha} {Math.abs(tendencia.pct).toFixed(1)}%
      </span>
      <span className="font-normal text-muted-foreground">{etiquetaComparacion}</span>
    </p>
  );
}