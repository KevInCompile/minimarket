"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, Loader2, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { faltantesDeLinea, UMBRAL_CONFIANZA } from "@/lib/ingesta";
import { formatCOP } from "@/lib/format";
import {
  confirmarBorradorAction,
  descartarBorradorAction,
  editarLineaAction,
  type IngestaState,
} from "@/server/actions/ingesta";
import type { BorradorView, LineaView } from "./ingesta-view";

const INITIAL: IngestaState = { ok: true, ts: 0 };

const ETIQUETA_TIPO: Record<LineaView["tipo"], string> = {
  GASTO: "Gasto",
  RETIRO: "Retiro",
  TRANSFERENCIA: "Transferencia",
};

/** Avisa por toast cada vez que la action devuelve un resultado nuevo. */
function useToastDeAction(state: IngestaState, mensajeOk: string) {
  const lastTs = useRef(0);
  useEffect(() => {
    if (state.ts && state.ts !== lastTs.current) {
      lastTs.current = state.ts;
      if (state.error) toast.error(state.error);
      else if (state.ok) toast.success(mensajeOk);
    }
  }, [state, mensajeOk]);
}

/** Qué le falta a la línea para poder cargarse, calculado igual que en el server. */
function faltantes(linea: LineaView): string[] {
  return faltantesDeLinea({
    orden: linea.orden,
    tipo: linea.tipo,
    fecha: linea.fecha ? new Date(`${linea.fecha}T00:00:00Z`) : null,
    descripcion: linea.descripcion,
    valor: linea.valor,
    pagadoCon: linea.pagadoCon,
    saleDe: linea.saleDe,
    incluir: linea.incluir,
  });
}

function LineaForm({ linea, soloLectura }: { linea: LineaView; soloLectura: boolean }) {
  const [state, action, pending] = useActionState(editarLineaAction, INITIAL);
  useToastDeAction(state, "Línea actualizada");

  const falta = faltantes(linea);
  const dudosa = linea.confianza < UMBRAL_CONFIANZA;

  if (soloLectura) {
    return (
      <li className="flex flex-wrap items-center gap-2 border-t py-2 text-sm">
        <span className="font-medium">{ETIQUETA_TIPO[linea.tipo]}</span>
        <span>{linea.descripcion || "sin descripción"}</span>
        <span className="tabular-nums">
          {linea.valor === null ? "sin valor" : formatCOP(linea.valor)}
        </span>
        <span className="text-muted-foreground">{linea.fecha ?? "sin fecha"}</span>
        {!linea.incluir && <Badge variant="outline">no cargada</Badge>}
      </li>
    );
  }

  return (
    <li className="space-y-2 border-t py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{ETIQUETA_TIPO[linea.tipo]}</Badge>
        {dudosa && (
          <Badge variant="outline" className="text-amber-600 dark:text-amber-400">
            revisar
          </Badge>
        )}
        {falta.length > 0 && (
          <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
            <AlertTriangle className="size-3.5" />
            Falta {falta.join(", ")}
          </span>
        )}
      </div>

      <form action={action} className="grid grid-cols-2 gap-2 sm:grid-cols-6 sm:items-end">
        <input type="hidden" name="lineaId" value={linea.id} />

        <div className="space-y-1">
          <Label htmlFor={`fecha-${linea.id}`} className="text-xs">
            Fecha
          </Label>
          <Input
            id={`fecha-${linea.id}`}
            name="fecha"
            type="date"
            defaultValue={linea.fecha ?? ""}
          />
        </div>

        <div className="col-span-2 space-y-1">
          <Label htmlFor={`descripcion-${linea.id}`} className="text-xs">
            {linea.tipo === "GASTO" ? "Proveedor" : "Descripción"}
          </Label>
          <Input
            id={`descripcion-${linea.id}`}
            name="descripcion"
            defaultValue={linea.descripcion}
            placeholder={linea.tipo === "GASTO" ? "Proveedor" : "Concepto"}
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor={`valor-${linea.id}`} className="text-xs">
            Valor
          </Label>
          <Input
            id={`valor-${linea.id}`}
            name="valor"
            inputMode="numeric"
            className="tabular-nums"
            defaultValue={linea.valor ?? ""}
          />
        </div>

        {linea.tipo === "GASTO" && (
          <div className="space-y-1">
            <Label htmlFor={`pagadoCon-${linea.id}`} className="text-xs">
              Pagado con
            </Label>
            <select
              id={`pagadoCon-${linea.id}`}
              name="pagadoCon"
              defaultValue={linea.pagadoCon ?? ""}
              className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
            >
              <option value="">—</option>
              <option value="CAJA">Caja</option>
              <option value="EFECTIVO">Efectivo</option>
              <option value="TRANSFERENCIA">Transferencia</option>
            </select>
          </div>
        )}

        {linea.tipo === "RETIRO" && (
          <div className="space-y-1">
            <Label htmlFor={`saleDe-${linea.id}`} className="text-xs">
              Sale de
            </Label>
            <select
              id={`saleDe-${linea.id}`}
              name="saleDe"
              defaultValue={linea.saleDe ?? ""}
              className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
            >
              <option value="">—</option>
              <option value="CAJA">Caja</option>
              <option value="EFECTIVO">Efectivo</option>
              <option value="TRANSFERENCIA">Transferencia</option>
            </select>
          </div>
        )}

        <div className="flex items-center gap-4">
          <label className="flex items-center gap-2 text-xs">
            <input type="hidden" name="incluir" value="false" />
            <input
              type="checkbox"
              name="incluir"
              value="true"
              defaultChecked={linea.incluir}
              className="size-4"
            />
            Cargar
          </label>
          <Button type="submit" variant="outline" size="sm" disabled={pending}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : "Guardar"}
          </Button>
        </div>
      </form>
    </li>
  );
}

function BotonesBorrador({
  borradorId,
  conFaltantes,
  soloDescartar,
}: {
  borradorId: string;
  conFaltantes: boolean;
  soloDescartar: boolean;
}) {
  const [cargar, accionCargar, cargando] = useActionState(
    confirmarBorradorAction,
    INITIAL,
  );
  const [descartar, accionDescartar, descartando] = useActionState(
    descartarBorradorAction,
    INITIAL,
  );
  useToastDeAction(cargar, "Registros cargados");
  useToastDeAction(descartar, "Borrador descartado");

  return (
    <div className="flex flex-wrap items-center gap-2 pt-2">
      {!soloDescartar && (
        <form action={accionCargar}>
          <input type="hidden" name="borradorId" value={borradorId} />
          <Button type="submit" disabled={cargando}>
            {cargando ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}
            Cargar
          </Button>
        </form>
      )}

      <form action={accionDescartar}>
        <input type="hidden" name="borradorId" value={borradorId} />
        <Button type="submit" variant="ghost" disabled={descartando}>
          <Trash2 className="size-4" />
          Descartar
        </Button>
      </form>

      {!soloDescartar && conFaltantes && (
        <span className="text-xs text-amber-600 dark:text-amber-400">
          Hay líneas incompletas: completalas antes de cargar.
        </span>
      )}
    </div>
  );
}

/**
 * Un borrador: lo que el modelo leyó, lo que no entendió (preguntas) y los
 * registros que propone. Nada entra a la base hasta tocar "Cargar".
 */
export function BorradorCard({ borrador }: { borrador: BorradorView }) {
  const soloLectura = borrador.estado === "CONFIRMADO" || borrador.estado === "DESCARTADO";
  const esError = borrador.estado === "ERROR";
  const conFaltantes = borrador.lineas.some(
    (l) => l.incluir && faltantes(l).length > 0,
  );

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base">{borrador.resumen}</CardTitle>
          <Badge variant={soloLectura ? "outline" : "secondary"}>
            {borrador.estado.toLowerCase().replace("_", " ")}
          </Badge>
          <Badge variant="outline">{borrador.origen.toLowerCase()}</Badge>
        </div>
        <CardDescription>
          {new Date(borrador.creado).toLocaleString("es-CO")}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        {esError && (
          <p className="text-destructive text-sm">{borrador.error}</p>
        )}

        {borrador.preguntas.length > 0 && (
          <div className="bg-muted/50 rounded-md p-3">
            <p className="mb-1 text-sm font-medium">Necesito que me confirmes:</p>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {borrador.preguntas.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </div>
        )}

        {borrador.lineas.length > 0 ? (
          <ul>
            {borrador.lineas.map((l) => (
              <LineaForm key={l.id} linea={l} soloLectura={soloLectura} />
            ))}
          </ul>
        ) : (
          !esError && (
            <p className="text-muted-foreground text-sm">
              No encontré registros para cargar en esta foto.
            </p>
          )
        )}

        {!soloLectura && (
          <BotonesBorrador
            borradorId={borrador.id}
            conFaltantes={conFaltantes}
            soloDescartar={esError || borrador.lineas.length === 0}
          />
        )}
      </CardContent>
    </Card>
  );
}
