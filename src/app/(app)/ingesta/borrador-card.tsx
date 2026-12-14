"use client";

import { useActionState, useEffect, useRef, useState } from "react";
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
import { ETIQUETA_TIPO_RETIRO } from "@/components/status-badge";
import {
  confirmarBorradorAction,
  descartarBorradorAction,
  type IngestaState,
} from "@/server/actions/ingesta";
import type { BorradorView, LineaView } from "./ingesta-view";

const INITIAL: IngestaState = { ok: true, ts: 0 };

const ETIQUETA_TIPO: Record<LineaView["tipo"], string> = {
  GASTO: "Gasto",
  RETIRO: "Retiro",
  TRANSFERENCIA: "Transferencia",
  CIERRE: "Cierre",
};

const TIPOS_RETIRO = Object.entries(ETIQUETA_TIPO_RETIRO) as [
  LineaView["tipoRetiro"] & string,
  string,
][];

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

function faltantes(linea: LineaView): string[] {
  return faltantesDeLinea({
    orden: linea.orden,
    tipo: linea.tipo,
    fecha: linea.fecha ? new Date(`${linea.fecha}T00:00:00Z`) : null,
    descripcion: linea.descripcion,
    valor: linea.valor,
    efectivoGuardado: linea.efectivoGuardado,
    pagadoCon: linea.pagadoCon,
    saleDe: linea.saleDe,
    incluir: linea.incluir,
  });
}

function LineaCampos({
  linea,
  onChange,
}: {
  linea: LineaView;
  onChange: (proxima: LineaView) => void;
}) {
  const falta = faltantes(linea);
  const dudosa = linea.confianza < UMBRAL_CONFIANZA;
  const name = (campo: string) => `${campo}:${linea.id}`;

  return (
    <li className="space-y-2 border-t py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{ETIQUETA_TIPO[linea.tipo]}</Badge>
        {dudosa && (
          <Badge variant="outline" className="text-amber-600 dark:text-amber-400">
            revise esta
          </Badge>
        )}
        {falta.length > 0 && (
          <span className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
            <AlertTriangle className="size-3.5" />
            Falta {falta.join(", ")}
          </span>
        )}
      </div>

      <input type="hidden" name="lineaId" value={linea.id} />

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-6 sm:items-end">
        <div className="space-y-1">
          <Label htmlFor={name("fecha")} className="text-xs">
            Fecha
          </Label>
          <Input
            id={name("fecha")}
            name={name("fecha")}
            type="date"
            value={linea.fecha ?? ""}
            onChange={(e) => onChange({ ...linea, fecha: e.target.value || null })}
          />
        </div>

        {linea.tipo !== "CIERRE" && (
        <div className="col-span-2 space-y-1">
          <Label htmlFor={name("descripcion")} className="text-xs">
            {linea.tipo === "GASTO" ? "Proveedor" : "Descripción"}
          </Label>
          <Input
            id={name("descripcion")}
            name={name("descripcion")}
            value={linea.descripcion}
            placeholder={linea.tipo === "GASTO" ? "Proveedor" : "Concepto"}
            onChange={(e) => onChange({ ...linea, descripcion: e.target.value })}
          />
        </div>
        )}

        {linea.tipo === "CIERRE" && (
          <div className="space-y-1">
            <Label htmlFor={name("cajaApertura")} className="text-xs">
              Caja apertura
            </Label>
            <Input
              id={name("cajaApertura")}
              name={name("cajaApertura")}
              inputMode="numeric"
              className="font-numeric tabular-nums"
              value={linea.cajaApertura ?? ""}
              placeholder="Día anterior"
              onChange={(e) => {
                const n = e.target.value.replace(/[^\d]/g, "");
                onChange({
                  ...linea,
                  cajaApertura: n === "" ? null : Number(n),
                });
              }}
            />
            <p className="text-muted-foreground text-xs">
              Si la deja vacía, se usa la caja del día anterior.
            </p>
          </div>
        )}

        <div className="space-y-1">
          <Label htmlFor={name("valor")} className="text-xs">
            {linea.tipo === "CIERRE" ? "Caja al cierre" : "Valor"}
          </Label>
          <Input
            id={name("valor")}
            name={name("valor")}
            inputMode="numeric"
            className="font-numeric tabular-nums"
            value={linea.valor ?? ""}
            onChange={(e) => {
              const n = e.target.value.replace(/[^\d]/g, "");
              onChange({ ...linea, valor: n ? Number(n) : null });
            }}
          />
        </div>

        {linea.tipo === "CIERRE" && (
          <div className="space-y-1">
            <Label htmlFor={name("efectivoGuardado")} className="text-xs">
              Efectivo guardado
            </Label>
            <Input
              id={name("efectivoGuardado")}
              name={name("efectivoGuardado")}
              inputMode="numeric"
              className="font-numeric tabular-nums"
              value={linea.efectivoGuardado ?? ""}
              onChange={(e) => {
                const n = e.target.value.replace(/[^\d]/g, "");
                onChange({
                  ...linea,
                  efectivoGuardado: n === "" ? null : Number(n),
                });
              }}
            />
          </div>
        )}

        {linea.tipo === "GASTO" && (
          <div className="space-y-1">
            <Label htmlFor={name("pagadoCon")} className="text-xs">
              Pagado con
            </Label>
            <select
              id={name("pagadoCon")}
              name={name("pagadoCon")}
              value={linea.pagadoCon ?? ""}
              onChange={(e) =>
                onChange({
                  ...linea,
                  pagadoCon: (e.target.value || null) as LineaView["pagadoCon"],
                })
              }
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
          <>
            <div className="space-y-1">
              <Label htmlFor={name("saleDe")} className="text-xs">
                Sale de
              </Label>
              <select
                id={name("saleDe")}
                name={name("saleDe")}
                value={linea.saleDe ?? ""}
                onChange={(e) =>
                  onChange({
                    ...linea,
                    saleDe: (e.target.value || null) as LineaView["saleDe"],
                  })
                }
                className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
              >
                <option value="">—</option>
                <option value="CAJA">Caja</option>
                <option value="EFECTIVO">Efectivo</option>
                <option value="TRANSFERENCIA">Transferencia</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor={name("tipoRetiro")} className="text-xs">
                Tipo
              </Label>
              <select
                id={name("tipoRetiro")}
                name={name("tipoRetiro")}
                value={linea.tipoRetiro ?? "OTRO"}
                onChange={(e) =>
                  onChange({
                    ...linea,
                    tipoRetiro: e.target.value as LineaView["tipoRetiro"],
                  })
                }
                className="border-input bg-background h-9 w-full rounded-md border px-2 text-sm"
              >
                {TIPOS_RETIRO.map(([valor, etiqueta]) => (
                  <option key={valor} value={valor}>
                    {etiqueta}
                  </option>
                ))}
              </select>
            </div>
          </>
        )}

        <label className="flex h-9 items-center gap-2 text-xs sm:pb-0">
          <input type="hidden" name={name("incluir")} value="false" />
          <input
            type="checkbox"
            name={name("incluir")}
            value="true"
            checked={linea.incluir}
            onChange={(e) => onChange({ ...linea, incluir: e.target.checked })}
            className="size-4"
          />
          Incluir
        </label>
      </div>
    </li>
  );
}

export function BorradorCard({ borrador }: { borrador: BorradorView }) {
  const soloLectura = borrador.estado === "CONFIRMADO";
  const esError = borrador.estado === "ERROR";
  const [lineas, setLineas] = useState(borrador.lineas);

  const [cargar, accionCargar, cargando] = useActionState(
    confirmarBorradorAction,
    INITIAL,
  );
  const [descartar, accionDescartar, descartando] = useActionState(
    descartarBorradorAction,
    INITIAL,
  );
  useToastDeAction(cargar, "Cargado en la caja");
  useToastDeAction(descartar, "Foto descartada");

  const conFaltantes = lineas.some((l) => l.incluir && faltantes(l).length > 0);
  const soloDescartar = esError || lineas.length === 0;
  const etiquetaEstado =
    esError ? "No se pudo leer" : conFaltantes ? "Faltan datos" : "Lista para cargar";

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center gap-2">
          <CardTitle className="text-base">{borrador.resumen || "Foto"}</CardTitle>
          <Badge variant={soloLectura ? "outline" : "secondary"}>
            {soloLectura ? "Cargada" : etiquetaEstado}
          </Badge>
          {borrador.origen === "TELEGRAM" && (
            <Badge variant="outline">Telegram</Badge>
          )}
        </div>
        <CardDescription>
          {new Date(borrador.creado).toLocaleString("es-CO")}
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-3">
        {esError && (
          <p className="text-destructive text-sm">{borrador.error}</p>
        )}

        {soloLectura ? (
          lineas.length > 0 ? (
            <ul>
              {lineas.map((linea) => (
                <li
                  key={linea.id}
                  className="flex flex-wrap items-center gap-2 border-t py-2 text-sm"
                >
                  <span className="font-medium">{ETIQUETA_TIPO[linea.tipo]}</span>
                  <span>{linea.descripcion || "sin descripción"}</span>
                  <span className="font-numeric tabular-nums">
                    {linea.valor === null ? "sin valor" : formatCOP(linea.valor)}
                  </span>
                  {linea.tipo === "CIERRE" && linea.cajaApertura != null && (
                    <span className="text-muted-foreground">
                      apertura {formatCOP(linea.cajaApertura)}
                    </span>
                  )}
                  <span className="text-muted-foreground">
                    {linea.fecha ?? "sin fecha"}
                  </span>
                  {!linea.incluir && <Badge variant="outline">no cargada</Badge>}
                </li>
              ))}
            </ul>
          ) : null
        ) : (
          <>
            {borrador.preguntas.length > 0 && conFaltantes && (
              <p className="text-muted-foreground text-sm">
                Complete lo marcado en ámbar. Si un dato no está en la foto,
                escríbalo.
              </p>
            )}

            {lineas.length > 0 ? (
              <form action={accionCargar} className="space-y-3">
                <input type="hidden" name="borradorId" value={borrador.id} />
                <ul>
                  {lineas.map((linea) => (
                    <LineaCampos
                      key={linea.id}
                      linea={linea}
                      onChange={(proxima) =>
                        setLineas((prev) =>
                          prev.map((l) => (l.id === proxima.id ? proxima : l)),
                        )
                      }
                    />
                  ))}
                </ul>
                <div className="flex flex-wrap items-center gap-2 pt-2">
                  {!soloDescartar && (
                    <Button type="submit" disabled={cargando || conFaltantes}>
                      {cargando ? (
                        <Loader2 className="size-4 animate-spin" />
                      ) : (
                        <Check className="size-4" />
                      )}
                      Cargar
                    </Button>
                  )}
                  {conFaltantes && (
                    <span className="text-xs text-amber-600 dark:text-amber-400">
                      Complete lo que falta para cargar.
                    </span>
                  )}
                </div>
              </form>
            ) : (
              !esError && (
                <p className="text-muted-foreground text-sm">
                  No encontré nada para cargar en esta foto.
                </p>
              )
            )}

            <form action={accionDescartar}>
              <input type="hidden" name="borradorId" value={borrador.id} />
              <Button type="submit" variant="ghost" disabled={descartando}>
                <Trash2 className="size-4" />
                Descartar
              </Button>
            </form>
          </>
        )}
      </CardContent>
    </Card>
  );
}
