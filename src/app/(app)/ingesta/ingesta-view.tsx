"use client";

import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/page-heading";
import type {
  EstadoIngesta,
  OrigenIngesta,
  PagadoCon,
  SaleDe,
  TipoRetiro,
} from "@prisma/client";
import { BorradorCard } from "./borrador-card";
import { SubirFoto } from "./subir-foto";

export type LineaView = {
  id: string;
  orden: number;
  tipo: "GASTO" | "RETIRO" | "TRANSFERENCIA" | "CIERRE";
  efectivoGuardado: number | null;
  cajaApertura: number | null;
  /** ISO `YYYY-MM-DD`, o null si el modelo no la leyó. */
  fecha: string | null;
  descripcion: string;
  valor: number | null;
  pagadoCon: PagadoCon | null;
  saleDe: SaleDe | null;
  tipoRetiro: TipoRetiro | null;
  nota: string | null;
  confianza: number;
  incluir: boolean;
};

export type BorradorView = {
  id: string;
  origen: OrigenIngesta;
  estado: EstadoIngesta;
  resumen: string;
  preguntas: string[];
  error: string | null;
  creado: string;
  lineas: LineaView[];
};

const ABIERTOS: EstadoIngesta[] = ["PENDIENTE", "NECESITA_DATOS", "ERROR"];

export function IngestaView({ borradores }: { borradores: BorradorView[] }) {
  const abiertos = borradores.filter((b) => ABIERTOS.includes(b.estado));
  const cargadas = borradores.filter((b) => b.estado === "CONFIRMADO");

  return (
    <div className="p-4 md:p-10 max-w-4xl space-y-6">
      <PageHeading
        kicker="Del papel a su caja"
        title="Cargar por foto"
        description="Tome la foto. Revise lo que se leyó. Usted confirma."
      />

      <ol className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        {["Tomar foto", "Revisar borrador", "Confirmar"].map((paso, i, pasos) => (
          <li key={paso} className="flex items-center gap-2">
            <span
              className={
                i === 0
                  ? "flex size-6 items-center justify-center rounded-full bg-primary text-xs text-primary-foreground"
                  : "flex size-6 items-center justify-center rounded-full bg-muted text-xs"
              }
            >
              {i + 1}
            </span>
            {paso}
            {i < pasos.length - 1 ? <span aria-hidden>→</span> : null}
          </li>
        ))}
      </ol>

      <div className="rounded-xl bg-success-soft px-4 py-3 text-sm">
        <p className="font-semibold">La misma revisión, aquí y en Telegram</p>
        <p className="text-muted-foreground">
          Su foto genera un borrador. No duplica los movimientos.
        </p>
      </div>

      <Card>
        <CardContent className="pt-6">
          <SubirFoto />
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="font-heading text-xl font-medium">
          {abiertos.length === 0
            ? "Por confirmar"
            : `Revise antes de cargar (${abiertos.length})`}
        </h2>
        {abiertos.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            Aquí aparecen las fotos que todavía no ha cargado.
          </p>
        ) : (
          abiertos.map((b) => <BorradorCard key={b.id} borrador={b} />)
        )}
      </section>

      {cargadas.length > 0 && (
        <details className="space-y-3">
          <summary className="text-muted-foreground cursor-pointer text-sm font-medium">
            Ya cargadas ({cargadas.length})
          </summary>
          <div className="space-y-3 pt-2 opacity-80">
            {cargadas.map((b) => (
              <BorradorCard key={b.id} borrador={b} />
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
