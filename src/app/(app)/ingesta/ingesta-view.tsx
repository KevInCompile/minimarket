"use client";

import { Card, CardContent } from "@/components/ui/card";
import { PageHeading } from "@/components/page-heading";
import { cn } from "cn";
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

      {/*
        Los tres pasos, como en la maqueta: el que toca ahora va resaltado y
        los otros quedan en gris. Sin flechas: el orden ya lo dice el numero.
      */}
      <ol className="flex flex-wrap items-center gap-x-7 gap-y-2 text-[11px]">
        {["Tomar foto", "Revisar borrador", "Confirmar"].map((paso, i) => {
          // El paso actual es revisar en cuanto hay algo por confirmar.
          const actual = abiertos.length === 0 ? 0 : 1;
          const esActual = i === actual;
          return (
            <li
              key={paso}
              className={cn(
                "flex items-center gap-2.5",
                esActual
                  ? "font-semibold text-foreground"
                  : i < actual
                    ? "text-primary"
                    : "text-muted-foreground",
              )}
            >
              <b
                className={cn(
                  "grid size-[22px] place-items-center rounded-full text-[10px] font-semibold",
                  esActual
                    ? "bg-primary text-primary-foreground"
                    : "border border-border",
                )}
              >
                {i + 1}
              </b>
              {paso}
            </li>
          );
        })}
      </ol>

      <div className="rounded-xl bg-accent px-4 py-3 text-sm">
        <p className="font-semibold">La misma revisión, aquí y en Telegram</p>
        <p className="text-muted-foreground">
          Su foto genera un borrador. No duplica los movimientos.
        </p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[1fr_1.25fr]">
        <Card>
          <CardContent className="pt-1">
            <SubirFoto />
          </CardContent>
        </Card>

        <section className="space-y-3">
          <div>
            <h2 className="text-[13px] font-semibold tracking-[-0.2px]">
              {abiertos.length === 0
                ? "Por confirmar"
                : "Revise antes de cargar"}
            </h2>
            {abiertos.length > 0 ? (
              <p className="mt-1 text-[11px] text-muted-foreground">
                {abiertos.length === 1
                  ? "Una foto por revisar. Esto todavía no mueve su caja."
                  : `${abiertos.length} fotos por revisar. Esto todavía no mueve su caja.`}
              </p>
            ) : null}
          </div>
          {abiertos.length === 0 ? (
            <p className="text-muted-foreground text-sm">
              Aquí aparecen las fotos que todavía no ha cargado.
            </p>
          ) : (
            abiertos.map((b) => <BorradorCard key={b.id} borrador={b} />)
          )}
        </section>
      </div>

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
