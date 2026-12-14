"use client";

import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { PuntoMovimiento } from "@/lib/calc";
import { formatCOP } from "@/lib/format";

const COMPACTO = new Intl.NumberFormat("es-CO", {
  notation: "compact",
  maximumFractionDigits: 0,
});

/**
 * Entradas y salidas del periodo. El grano (día o semana) solo agrupa
 * puntos que ya calculó el motor: no crea otra cuenta.
 */
export function MovimientoCaja({ puntos }: { puntos: PuntoMovimiento[] }) {
  const [grano, setGrano] = useState<"dia" | "semana">("dia");
  const data = useMemo(
    () => (grano === "dia" ? puntos : agruparPorSemana(puntos)),
    [grano, puntos],
  );
  const entradas = data.reduce((s, p) => s + p.entradas, 0);
  const salidas = data.reduce((s, p) => s + p.salidas, 0);
  const vacio = entradas === 0 && salidas === 0;

  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-heading text-lg font-bold">Así se ha movido su caja</h2>
          <p className="text-sm text-muted-foreground">
            Entradas y salidas del periodo
          </p>
        </div>
        <div className="flex rounded-lg bg-muted p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setGrano("dia")}
            className={
              grano === "dia"
                ? "rounded-md bg-card px-3 py-1 font-medium shadow-sm"
                : "px-3 py-1 text-muted-foreground"
            }
          >
            Por día
          </button>
          <button
            type="button"
            onClick={() => setGrano("semana")}
            className={
              grano === "semana"
                ? "rounded-md bg-card px-3 py-1 font-medium shadow-sm"
                : "px-3 py-1 text-muted-foreground"
            }
          >
            Por semana
          </button>
        </div>
      </div>
      <div className="mb-3 flex gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-primary" />
          Entradas
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-2 rounded-full bg-danger" />
          Salidas
        </span>
      </div>
      {vacio ? (
        <p className="py-16 text-center text-sm text-muted-foreground">
          Sin movimiento en este periodo.
        </p>
      ) : (
        <div className="h-64">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={data} margin={{ left: 0, right: 8, top: 8, bottom: 0 }}>
              <CartesianGrid stroke="var(--border)" vertical={false} />
              <XAxis
                dataKey="label"
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
              />
              <YAxis
                tickFormatter={(v) => COMPACTO.format(Number(v))}
                tick={{ fontSize: 11, fill: "var(--muted-foreground)" }}
                axisLine={false}
                tickLine={false}
                width={56}
              />
              <Tooltip
                formatter={(value, name) => [
                  formatCOP(Number(value)),
                  name === "entradas" ? "Entradas" : "Salidas",
                ]}
              />
              <Area
                type="monotone"
                dataKey="entradas"
                stroke="var(--primary)"
                fill="var(--primary)"
                fillOpacity={0.12}
                strokeWidth={2}
              />
              <Area
                type="monotone"
                dataKey="salidas"
                stroke="var(--danger)"
                fill="var(--danger)"
                fillOpacity={0.08}
                strokeWidth={2}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}
      {!vacio && (
        <p className="mt-3 text-xs text-muted-foreground">
          {entradas >= salidas
            ? "Las entradas superan las salidas en este periodo."
            : "Las salidas superan las entradas en este periodo."}
        </p>
      )}
    </section>
  );
}

function agruparPorSemana(puntos: PuntoMovimiento[]): PuntoMovimiento[] {
  const grupos = new Map<string, PuntoMovimiento>();
  for (const punto of puntos) {
    const fecha = new Date(`${punto.key}T00:00:00.000Z`);
    const dia = fecha.getUTCDay() || 7;
    fecha.setUTCDate(fecha.getUTCDate() - dia + 1);
    const key = fecha.toISOString().slice(0, 10);
    const actual = grupos.get(key);
    if (actual) {
      actual.entradas += punto.entradas;
      actual.salidas += punto.salidas;
    } else {
      grupos.set(key, {
        key,
        label: `sem ${fecha.getUTCDate()}`,
        entradas: punto.entradas,
        salidas: punto.salidas,
      });
    }
  }
  return [...grupos.values()];
}
