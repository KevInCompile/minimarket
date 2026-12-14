"use client";

import { useState } from "react";
import { ArrowDownLeft } from "lucide-react";
import { formatCOP } from "@/lib/format";
import { TransferenciaRow } from "./transferencia-row";

type TransferenciaView = {
  id: string;
  fecha: string;
  total: number;
  anotadoPor: string;
};

const MESES = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

/**
 * Lista de transferencias recibidas, un renglón por día con plata.
 * El día se corrige al tocarlo. Un día nuevo entra por «Anotar transferencia».
 */
export function TransferenciaTable({
  entries,
}: {
  entries: TransferenciaView[];
  desde?: string;
  hasta?: string;
}) {
  const recibidas = entries
    .filter((e) => e.total > 0)
    .sort((a, b) => b.fecha.localeCompare(a.fecha));
  const [abierta, setAbierta] = useState<string | null>(null);

  if (recibidas.length === 0) {
    return (
      <section className="rounded-xl border border-border bg-card px-5 py-10 text-center text-sm text-muted-foreground">
        Todavía no hay transferencias en este periodo.
      </section>
    );
  }

  return (
    <section className="rounded-xl border border-border bg-card">
      <header className="border-b border-border px-5 py-4">
        <h2 className="text-sm font-semibold">Transferencias recibidas</h2>
        <p className="text-xs text-muted-foreground">
          {recibidas.length} día{recibidas.length === 1 ? "" : "s"}
        </p>
      </header>
      <ul className="divide-y divide-border px-3">
        {recibidas.map((entry) => {
          const fecha = entry.fecha.slice(0, 10);
          const abiertaEsta = abierta === fecha;
          return (
            <li key={entry.id}>
              <button
                type="button"
                onClick={() => setAbierta(abiertaEsta ? null : fecha)}
                aria-expanded={abiertaEsta}
                className="flex w-full items-center gap-3 px-2 py-4 text-left"
              >
                <ArrowDownLeft className="size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm">{etiquetaDia(fecha)}</span>
                  <span className="block text-xs text-muted-foreground">
                    Anotó {entry.anotadoPor}
                  </span>
                </span>
                <span className="text-sm font-semibold font-numeric tabular-nums">
                  {formatCOP(entry.total)}
                </span>
              </button>
              {abiertaEsta ? (
                <div className="px-2 pb-4">
                  <TransferenciaRow fecha={fecha} initialTotal={entry.total} />
                </div>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function etiquetaDia(iso: string): string {
  const fecha = new Date(`${iso}T00:00:00.000Z`);
  return `${fecha.getUTCDate()} ${MESES[fecha.getUTCMonth()]} ${fecha.getUTCFullYear()}`;
}
