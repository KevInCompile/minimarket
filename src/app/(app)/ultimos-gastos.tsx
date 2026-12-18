import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { formatCOP } from "@/lib/format";

type GastoView = {
  id: string;
  fecha: string;
  proveedor: string;
  nota: string | null;
  valor: number;
  pagadoCon: "CAJA" | "EFECTIVO" | "TRANSFERENCIA";
};

const MES = [
  "ENE",
  "FEB",
  "MAR",
  "ABR",
  "MAY",
  "JUN",
  "JUL",
  "AGO",
  "SEP",
  "OCT",
  "NOV",
  "DIC",
] as const;

const PAGO: Record<GastoView["pagadoCon"], string> = {
  CAJA: "Caja",
  EFECTIVO: "Efectivo",
  TRANSFERENCIA: "Transferencia",
};

export function UltimosGastos({ gastos }: { gastos: GastoView[] }) {
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="mb-2 flex items-center justify-between gap-3">
        <h2 className="font-heading text-lg font-bold">Últimos gastos</h2>
        <Link href="/gastos" className="inline-flex min-h-11 items-center gap-1 text-sm text-link">
          Ver todos
          <ChevronRight className="size-3.5" />
        </Link>
      </div>
      {gastos.length === 0 ? (
        <p className="py-8 text-center text-sm text-muted-foreground">
          Todavía no se cargaron gastos.
        </p>
      ) : (
        <ul className="divide-y divide-border">
          {gastos.map((g) => {
            const fecha = new Date(g.fecha);
            const titulo = g.nota?.trim() || g.proveedor;
            return (
              <li key={g.id}>
                <Link
                  href="/gastos"
                  className="flex items-center gap-3 py-3"
                >
                  <span className="flex h-[39px] min-w-[34px] shrink-0 flex-col items-center justify-center rounded-md border border-border bg-background text-[7px] leading-tight text-muted-foreground">
                    <span className="text-[13px] font-semibold text-foreground">
                      {fecha.getUTCDate()}
                    </span>
                    <span className="mt-0.5 uppercase">{MES[fecha.getUTCMonth()]}</span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium">
                      {titulo}
                    </span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {g.proveedor} · {PAGO[g.pagadoCon]}
                    </span>
                  </span>
                  <span className="shrink-0 text-sm font-semibold font-numeric tabular-nums">
                    {formatCOP(g.valor)}
                  </span>
                  <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
