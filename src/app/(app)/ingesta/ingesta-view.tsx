"use client";

import { Camera } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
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
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-bold tracking-tight md:text-3xl">
          <Camera className="size-7 text-emerald-600 dark:text-emerald-400" />
          Cargar por foto
        </h1>
        <p className="text-muted-foreground text-sm">
          Tome la foto, complete lo que falte y toque Cargar. Nada entra a la
          caja hasta que usted lo confirme.
        </p>
      </header>

      <Card>
        <CardContent className="pt-6">
          <SubirFoto />
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">
          {abiertos.length === 0
            ? "Por confirmar"
            : `Por confirmar (${abiertos.length})`}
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
