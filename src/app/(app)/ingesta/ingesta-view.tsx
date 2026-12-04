"use client";

import { Camera } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
  tipo: "GASTO" | "RETIRO" | "TRANSFERENCIA";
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
  /** ISO completo: solo se muestra. */
  creado: string;
  lineas: LineaView[];
};

const ABIERTOS: EstadoIngesta[] = ["PENDIENTE", "NECESITA_DATOS", "ERROR"];

/**
 * Bandeja de cargue por foto.
 *
 * Arriba se sube la foto; abajo quedan los borradores abiertos (lo que el
 * modelo propuso y todavía nadie confirmó) y, más abajo, el historial.
 */
export function IngestaView({ borradores }: { borradores: BorradorView[] }) {
  const abiertos = borradores.filter((b) => ABIERTOS.includes(b.estado));
  const historial = borradores.filter((b) => !ABIERTOS.includes(b.estado));

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Camera className="size-5 text-emerald-600 dark:text-emerald-400" />
            Cargar por foto
          </CardTitle>
          <CardDescription>
            Subí la foto y te propongo los registros. Nada se guarda hasta que
            vos lo confirmes; si no entiendo algo, te lo pregunto.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <SubirFoto />
        </CardContent>
      </Card>

      <section className="space-y-3">
        <h2 className="text-sm font-medium">Por confirmar ({abiertos.length})</h2>
        {abiertos.length === 0 ? (
          <p className="text-muted-foreground text-sm">
            No hay nada esperando confirmación.
          </p>
        ) : (
          abiertos.map((b) => <BorradorCard key={b.id} borrador={b} />)
        )}
      </section>

      {historial.length > 0 && (
        <section className="space-y-3 opacity-80">
          <h2 className="text-sm font-medium">Historial</h2>
          {historial.map((b) => (
            <BorradorCard key={b.id} borrador={b} />
          ))}
        </section>
      )}
    </div>
  );
}
