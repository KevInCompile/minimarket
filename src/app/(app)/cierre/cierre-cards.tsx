"use client";

import { useState, type ReactNode } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  AlertTriangle,
  Check,
  ChevronDown,
  ChevronRight,
  Pencil,
  Save,
  Trash2,
} from "lucide-react";
import { formatCOP, formatShortDate } from "@/lib/format";
import { diaSemana } from "@/lib/dates";
import {
  guardarCierreAction,
  eliminarCierreAction,
} from "@/server/actions/cierre";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { MOTIVOS_DESCUADRE, etiquetaMotivo } from "@/lib/cierre-constancia";

type RowView = {
  fecha: string;
  cajaApertura: number;
  /**
   * `cajaApertura` es una PROPUESTA (no un valor guardado): la caja de
   * cierre del último cierre anterior. El input la pre-carga y el usuario
   * la confirma al guardar.
   */
  cajaAperturaEsSugerida: boolean;
  cajaCierre: number;
  efectivoGuardado: number;
  efectivoRealContado: number | null;
  motivoDescuadre?: string | null;
  revisadoPor?: string | null;
  gastosCaja: number;
  gastosEfectivo: number;
  gastosTransferencia: number;
  totalGastos: number;
  entradaEstimada: number;
  retirosEfectivo: number;
  retirosTransferencia: number;
  transferenciaDia: number;
  efectivoAcumulado: number;
  transferenciaAcumulado: number;
  descuadre: number | null;
  totalVentaDelDia: number;
  anotadoPor: string | null;
};

export function CierreCards({
  rows,
  pendientes,
}: {
  rows: RowView[];
  pendientes: string[];
}) {
  const pendientesSet = new Set(pendientes);
  return (
    <div className="space-y-3">
      {rows.length === 0 && pendientes.length === 0 && (
        <p className="text-sm text-muted-foreground py-6 text-center">
          Sin cierres en el periodo. Use el form de arriba para crear el primero.
        </p>
      )}

      {rows[0] ? (
        <CierreCard
          row={rows[0]}
          hasMovimiento={pendientesSet.has(rows[0].fecha.slice(0, 10))}
          destacado
        />
      ) : null}

      {pendientes.map((fecha) => (
        <PendienteCard key={fecha} fecha={fecha} />
      ))}

      {rows.length > 1 ? (
        <h2 className="pt-2 font-heading text-lg font-bold">Días anteriores</h2>
      ) : null}

      {rows.slice(1).map((r) => (
        <CierreCard
          key={r.fecha}
          row={r}
          hasMovimiento={pendientesSet.has(r.fecha.slice(0, 10))}
        />
      ))}
    </div>
  );
}

function PendienteCard({ fecha }: { fecha: string }) {
  const [open, setOpen] = useState(false);
  const date = new Date(fecha);

  return (
    <Card className="border-pending-border bg-pending-soft">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full text-left px-4 py-3 flex items-center gap-3"
      >
        {open ? (
          <ChevronDown className="size-4 shrink-0" />
        ) : (
          <ChevronRight className="size-4 shrink-0" />
        )}
        <AlertTriangle className="size-4 shrink-0 text-pending" />
        <div className="flex-1">
          <div className="font-medium text-sm">
            {diaSemana(date)} {formatShortDate(date)}
          </div>
          <div className="text-xs text-muted-foreground">
            Hay movimientos pero todavía no se hizo el cierre
          </div>
        </div>
      </button>
      {open && (
        <CardContent className="pt-0 pb-4">
          <Separator className="my-3" />
          <p className="text-sm text-muted-foreground">
            Para hacer el cierre de este día, primero cargue los gastos / retiros /
            Transferencia en sus respectivas páginas. Después regrese acá y cree el cierre
            con el botón de arriba.
          </p>
        </CardContent>
      )}
    </Card>
  );
}

function CierreCard({
  row,
  hasMovimiento,
  destacado = false,
}: {
  row: RowView;
  hasMovimiento: boolean;
  destacado?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const date = new Date(row.fecha);
  const fechaStr = row.fecha.slice(0, 10);
  const tieneDescuadre = row.descuadre != null && row.descuadre !== 0;
  const sinDescuadreYContado =
    row.descuadre === 0 && row.efectivoRealContado != null;

  async function handleSubmit(formData: FormData) {
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("fecha", formData.get("fecha")?.toString() ?? "");
      fd.append(
        "cajaApertura",
        formData.get("cajaApertura")?.toString() ?? "0",
      );
      fd.append("cajaCierre", formData.get("cajaCierre")?.toString() ?? "0");
      fd.append(
        "efectivoGuardado",
        formData.get("efectivoGuardado")?.toString() ?? "0",
      );
      fd.append(
        "efectivoRealContado",
        formData.get("efectivoRealContado")?.toString() ?? "",
      );
      // La constancia viaja siempre: la acción decide si hace falta según el
      // descuadre, y así un cierre que cuadra no manda datos que no van.
      fd.append(
        "motivoDescuadre",
        formData.get("motivoDescuadre")?.toString() ?? "",
      );
      fd.append("revisadoPor", formData.get("revisadoPor")?.toString() ?? "");
      // El efectivo esperado viaja desde la pantalla para que el servidor
      // mida el descuadre igual que ella. Una sola definición, la de
      // calc.ts: conteo físico contra el efectivo acumulado del día.
      fd.append(
        "efectivoEsperado",
        formData.get("efectivoEsperado")?.toString() ?? "",
      );
      const result = await guardarCierreAction({ ok: true, ts: 0 }, fd);
      if (!result.ok) {
        toast.error(result.error);
      } else {
        toast.success("Cierre guardado");
        setEditing(false);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    const fd = new FormData();
    fd.append("fecha", fechaStr);
    await eliminarCierreAction(fd);
    toast.success("Cierre eliminado");
  }

  if (destacado) {
    return (
      <CierreDeHoy
        row={row}
        date={date}
        fechaStr={fechaStr}
        tieneDescuadre={tieneDescuadre}
        sinDescuadreYContado={sinDescuadreYContado}
        editing={editing}
        setEditing={setEditing}
        saving={saving}
        hasMovimiento={hasMovimiento}
        onSubmit={handleSubmit}
        onDelete={() => setDeleteOpen(true)}
        deleteOpen={deleteOpen}
        setDeleteOpen={setDeleteOpen}
        onConfirmDelete={handleDelete}
      />
    );
  }

  return (
    <Card
      className={
        tieneDescuadre
          ? "border-danger-border bg-danger-soft"
          : sinDescuadreYContado
            ? "border-success/40"
            : undefined
      }
    >
      <button
        type="button"
        onClick={() => setOpen(!open)}
        className="w-full text-left px-4 py-3 flex items-center gap-3"
      >
        {open ? (
          <ChevronDown className="size-4 shrink-0" />
        ) : (
          <ChevronRight className="size-4 shrink-0" />
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-baseline gap-2">
            <span className="font-medium">{diaSemana(date)}</span>
            <span className="text-sm text-muted-foreground">
              {formatShortDate(date)}
            </span>
          </div>
          <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-3 flex-wrap">
            <span>
              Caja cierre:{" "}
              <span className="font-semibold text-foreground font-numeric tabular-nums">
                {formatCOP(row.cajaCierre)}
              </span>
            </span>
            <span>
              Guardado:{" "}
              <span className="font-semibold text-foreground font-numeric tabular-nums">
                {formatCOP(row.efectivoGuardado)}
              </span>
            </span>
            <span title="efectivo guardado + retiros del dia (efectivo) + gastos de caja">
              Total venta:{" "}
              <span className="font-semibold text-foreground font-numeric tabular-nums">
                {formatCOP(row.totalVentaDelDia)}
              </span>
            </span>
            {row.anotadoPor ? <span>Anotó {row.anotadoPor}</span> : null}
            {tieneDescuadre && (
              <Badge
                variant="outline"
                className="border-danger-border bg-danger-soft font-normal text-danger"
              >
                Descuadre {formatCOP(row.descuadre!)}
              </Badge>
            )}
            {sinDescuadreYContado && (
              <Badge
                variant="secondary"
                className="bg-success-soft font-normal text-success"
              >
                Cuadra ✓
              </Badge>
            )}
          </div>
        </div>
        <div className="text-right shrink-0">
          <div className="text-xs text-muted-foreground">Acum. efectivo</div>
          <div className="text-base font-bold font-numeric tabular-nums">
            {formatCOP(row.efectivoAcumulado)}
          </div>
        </div>
      </button>

      {open && (
        <CardContent className="pt-0 pb-4 space-y-4">
          <Separator />

          <ol className="divide-y divide-border rounded-xl border border-border">
            <FilaCierre n="01" titulo="Caja de apertura" detalle="Con lo que empezó el día" valor={formatCOP(row.cajaApertura)} />
            <FilaCierre n="02" titulo="Caja al cierre" detalle="Lo que quedó contado en caja" valor={formatCOP(row.cajaCierre)} />
            <FilaCierre n="03" titulo="Efectivo guardado" detalle="Apartado de la caja del día" valor={formatCOP(row.efectivoGuardado)} />
            <FilaCierre
              n="04"
              titulo="Conteo físico"
              detalle="Lo que usted contó"
              valor={row.efectivoRealContado == null ? "Sin conteo" : formatCOP(row.efectivoRealContado)}
            />
            <FilaCierre
              n="05"
              titulo="Descuadre"
              detalle={
                row.descuadre == null
                  ? "Aparece cuando hay conteo"
                  : row.descuadre < 0
                    ? "Falta plata en la caja"
                    : row.descuadre > 0
                      ? "Sobra plata en la caja"
                      : "La caja cuadra"
              }
              valor={row.descuadre == null ? "—" : formatCOP(row.descuadre)}
              alerta={tieneDescuadre}
            />
          </ol>

          <div>
            <h3 className="font-heading text-base font-bold">Cómo llegamos al cierre</h3>
            <p className="mb-2 text-xs text-muted-foreground">Movimientos del día</p>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Metric label="Gastos de caja" value={row.gastosCaja} />
              <Metric label="Gastos en efectivo" value={row.gastosEfectivo} />
              <Metric label="Gastos por transferencia" value={row.gastosTransferencia} />
              <Metric label="Retiros en efectivo" value={row.retirosEfectivo} />
              <Metric label="Retiros por transferencia" value={row.retirosTransferencia} />
              <Metric label="Transferencia recibida" value={row.transferenciaDia} />
              <Metric label="Efectivo esperado" value={row.efectivoAcumulado} bold />
            </div>
          </div>

          {tieneDescuadre && (
            <div className="rounded-md border border-danger-border bg-danger-soft p-3 text-sm">
              <div className="flex items-center gap-2 font-medium text-danger">
                <AlertTriangle className="size-4" />
                Descuadre de {formatCOP(row.descuadre!)}
              </div>
              {/* La constancia, si quedó: por qué no cuadró y quién contó. */}
              {row.motivoDescuadre || row.revisadoPor ? (
                <p className="mt-1.5 text-xs text-danger">
                  {row.motivoDescuadre
                    ? etiquetaMotivo(row.motivoDescuadre)
                    : "Sin motivo anotado"}
                  {row.revisadoPor ? ` · Revisó ${row.revisadoPor}` : null}
                </p>
              ) : null}
              <p className="mt-1 text-xs text-muted-foreground">
                Conteo físico: {formatCOP(row.efectivoRealContado ?? 0)} vs
                acumulado: {formatCOP(row.efectivoAcumulado)}.
                Revise si faltan gastos o retiros con Efectivo.
              </p>
            </div>
          )}

          {!editing ? (
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <div className="text-sm">
                <span className="text-muted-foreground">Caja apertura:</span>{" "}
                <span className="font-numeric tabular-nums font-medium">
                  {formatCOP(row.cajaApertura)}
                </span>
                {row.cajaAperturaEsSugerida && (
                  <Badge
                    variant="outline"
                    className="ml-2 font-normal"
                    title="Propuesta: la caja de cierre del día anterior. Todavía no está guardada."
                  >
                    Sugerido
                  </Badge>
                )}
                {row.efectivoRealContado != null && (
                  <>
                    <span className="text-muted-foreground ml-4">Conteo real:</span>{" "}
                    <span className="font-numeric tabular-nums font-medium">
                      {formatCOP(row.efectivoRealContado)}
                    </span>
                  </>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setEditing(true)}
                >
                  Editar
                </Button>
                {!hasMovimiento && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => setDeleteOpen(true)}
                    className="text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                    Eliminar
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <form
              action={handleSubmit}
              className="space-y-4 rounded-md border-2 border-ring bg-accent p-4"
            >
              <input type="hidden" name="fecha" value={fechaStr} />

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <MoneyField
                  name="cajaApertura"
                  label="01 · Caja de apertura"
                  defaultValue={row.cajaApertura}
                  idKey={fechaStr}
                  help={
                    row.cajaAperturaEsSugerida
                      ? "Propuesta: la caja de cierre del día anterior. Cambiala si el día arrancó con otra plata."
                      : "Plata que se dejó en caja para arrancar el día."
                  }
                />
                <MoneyField
                  name="cajaCierre"
                  label="02 · Caja al cierre"
                  defaultValue={row.cajaCierre}
                  idKey={fechaStr}
                  help="Lo que se contó al final del día."
                  highlight
                />
                <MoneyField
                  name="efectivoGuardado"
                  label="03 · Efectivo guardado"
                  defaultValue={row.efectivoGuardado}
                  idKey={fechaStr}
                  help="Lo que se guardó aparte de la caja."
                  highlight
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor={`real-${fechaStr}`}>
                  04 · Conteo físico
                </Label>
                <Input
                  id={`real-${fechaStr}`}
                  name="efectivoRealContado"
                  type="text"
                  inputMode="numeric"
                  defaultValue={row.efectivoRealContado ?? ""}
                  placeholder="Dejar vacío si no se contó"
                  className="font-numeric tabular-nums max-w-xs"
                />
                <p className="text-xs text-muted-foreground">
                  Si lo completa, se calcula el descuadre vs el acumulado.
                </p>
              </div>

              <div className="flex gap-2 justify-end">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setEditing(false)}
                >
                  Cancelar
                </Button>
                <Button type="submit" size="sm" disabled={saving}>
                  <Save className="size-4" />
                  {saving ? "Guardando…" : "Guardar"}
                </Button>
              </div>
            </form>
          )}
        </CardContent>
      )}

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Eliminar cierre"
        description={
          hasMovimiento
            ? "No se puede eliminar este cierre porque tiene gastos, retiros o Transferencia registrados. Borre los movimientos primero."
            : `¿Eliminar el cierre del ${formatShortDate(date)}? Esta acción no se puede deshacer.`
        }
        confirmLabel="Eliminar"
        variant="destructive"
        onConfirm={handleDelete}
      />
    </Card>
  );
}

function CierreDeHoy({
  row,
  date,
  fechaStr,
  tieneDescuadre,
  sinDescuadreYContado,
  editing,
  setEditing,
  saving,
  hasMovimiento,
  onSubmit,
  onDelete,
  deleteOpen,
  setDeleteOpen,
  onConfirmDelete,
}: {
  row: RowView;
  date: Date;
  fechaStr: string;
  tieneDescuadre: boolean;
  sinDescuadreYContado: boolean;
  editing: boolean;
  setEditing: (v: boolean) => void;
  saving: boolean;
  hasMovimiento: boolean;
  onSubmit: (formData: FormData) => void;
  onDelete: () => void;
  deleteOpen: boolean;
  setDeleteOpen: (v: boolean) => void;
  onConfirmDelete: () => void;
}) {
  const falta = row.descuadre != null && row.descuadre < 0;
  const sobra = row.descuadre != null && row.descuadre > 0;
  const previo =
    row.efectivoAcumulado -
    row.efectivoGuardado +
    row.gastosEfectivo +
    row.retirosEfectivo;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[1.45fr_0.9fr]">
      <section className="rounded-xl border border-border bg-card p-5">
        <div className="mb-2 flex items-start justify-between gap-3">
          <div>
            <h2 className="font-heading text-lg font-bold">La caja del día</h2>
            <p className="text-sm text-muted-foreground">
              Revise el efectivo antes de cerrar.
            </p>
            {row.anotadoPor ? (
              <p className="text-xs text-muted-foreground">Anotó {row.anotadoPor}.</p>
            ) : null}
          </div>
          <span
            className={
              sinDescuadreYContado
                ? "rounded-full bg-success-soft px-2.5 py-1 text-[11px] font-medium text-success"
                : "rounded-full bg-pending-soft px-2.5 py-1 text-[11px] font-medium text-pending"
            }
          >
            {sinDescuadreYContado ? "Cuadra" : "Por revisar"}
          </span>
        </div>

        {editing ? (
          <form action={onSubmit} className="mt-4 space-y-4">
            <input type="hidden" name="fecha" value={fechaStr} />
            <MoneyField
              name="cajaApertura"
              label="01 · Caja de apertura"
              defaultValue={row.cajaApertura}
              idKey={`${fechaStr}-hoy`}
              help={
                row.cajaAperturaEsSugerida
                  ? "Propuesta: la caja de cierre del día anterior. Cámbiela si el día arrancó con otra plata."
                  : "Con lo que empezó el día."
              }
            />
            <MoneyField
              name="cajaCierre"
              label="02 · Caja al cierre"
              defaultValue={row.cajaCierre}
              idKey={`${fechaStr}-hoy`}
              help="Lo que el sistema espera en caja."
            />
            <MoneyField
              name="efectivoGuardado"
              label="03 · Efectivo guardado"
              defaultValue={row.efectivoGuardado}
              idKey={`${fechaStr}-hoy`}
              help="Apartado de la caja del día."
            />
            <div className="space-y-1.5">
              <Label htmlFor={`real-${fechaStr}-hoy`}>04 · Conteo físico</Label>
              <Input
                id={`real-${fechaStr}-hoy`}
                name="efectivoRealContado"
                type="text"
                inputMode="numeric"
                defaultValue={row.efectivoRealContado ?? ""}
                placeholder="Lo que usted contó"
                className="font-numeric tabular-nums"
              />
            </div>

            <input
              type="hidden"
              name="efectivoEsperado"
              value={row.efectivoAcumulado}
            />

            {/*
              La constancia aparece solo cuando el dia no cuadra. Pedirla
              siempre seria pedir explicacion por algo que esta bien.
            */}
            {tieneDescuadre ? (
              <div className="space-y-3 rounded-lg border border-danger-border bg-danger-soft p-4">
                <div>
                  <p className="text-[13px] font-semibold text-danger">
                    Deje constancia antes de confirmar
                  </p>
                  <p className="mt-1 text-[11px] text-muted-foreground">
                    El motivo y el responsable ayudan a revisar este cierre
                    después.
                  </p>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`motivo-${fechaStr}`}>
                    Motivo del descuadre
                  </Label>
                  <select
                    id={`motivo-${fechaStr}`}
                    name="motivoDescuadre"
                    defaultValue={row.motivoDescuadre ?? ""}
                    required
                    className="h-10 w-full rounded-md border border-input bg-card px-3 text-sm"
                  >
                    <option value="">Seleccione un motivo</option>
                    {MOTIVOS_DESCUADRE.map((m) => (
                      <option key={m} value={m}>
                        {etiquetaMotivo(m)}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor={`revisado-${fechaStr}`}>Revisado por</Label>
                  <Input
                    id={`revisado-${fechaStr}`}
                    name="revisadoPor"
                    defaultValue={row.revisadoPor ?? ""}
                    maxLength={80}
                    required
                    placeholder="Quién contó la plata"
                  />
                </div>
              </div>
            ) : null}

            <Button
              type="submit"
              disabled={saving}
              className="h-11 w-full rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              <Check className="size-4" />
              {saving ? "Guardando…" : "Confirmar cierre"}
            </Button>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="w-full text-center text-sm text-muted-foreground"
            >
              Cancelar
            </button>
          </form>
        ) : (
          <>
            <ol className="mt-2 divide-y divide-border">
              <FilaCierre
                n="01"
                titulo="Caja de apertura"
                detalle="Con lo que empezó el día"
                valor={formatCOP(row.cajaApertura)}
                accion={
                  <button
                    type="button"
                    onClick={() => setEditing(true)}
                    aria-label="Corregir caja de apertura"
                    className="text-muted-foreground hover:text-foreground"
                  >
                    <Pencil className="size-3.5" />
                  </button>
                }
              />
              <FilaCierre
                n="02"
                titulo="Caja al cierre"
                detalle="Lo que el sistema espera en caja"
                valor={formatCOP(row.cajaCierre)}
              />
              <FilaCierre
                n="03"
                titulo="Efectivo guardado"
                detalle="Apartado de la caja del día"
                valor={formatCOP(row.efectivoGuardado)}
              />
              <FilaCierre
                n="04"
                titulo="Conteo físico"
                detalle="Lo que usted contó"
                valor={
                  row.efectivoRealContado == null
                    ? "Sin conteo"
                    : formatCOP(row.efectivoRealContado)
                }
              />
              <FilaCierre
                n="05"
                titulo="Descuadre"
                detalle={
                  row.descuadre == null
                    ? "Aparece cuando hay conteo"
                    : falta
                      ? "Falta plata en la caja"
                      : sobra
                        ? "Sobra plata en la caja"
                        : "La caja cuadra"
                }
                valor={row.descuadre == null ? "—" : formatCOP(row.descuadre)}
                alerta={tieneDescuadre}
              />
            </ol>
            <p className="mt-4 text-sm text-muted-foreground">
              Si la apertura no es correcta,{" "}
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="font-medium text-link underline-offset-4 hover:underline"
              >
                corríjala aquí
              </button>
              .
            </p>
            <Button
              type="button"
              onClick={() => setEditing(true)}
              className="mt-3 h-11 w-full rounded-lg bg-primary text-primary-foreground hover:bg-primary-hover"
            >
              <Check className="size-4" />
              Confirmar cierre
            </Button>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              {tieneDescuadre
                ? "La diferencia queda visible aunque confirme el cierre."
                : "Al confirmar, el conteo queda guardado en este día."}
            </p>
            {!hasMovimiento ? (
              <button
                type="button"
                onClick={onDelete}
                className="mt-2 w-full text-center text-xs text-muted-foreground hover:text-destructive"
              >
                Eliminar este cierre
              </button>
            ) : null}
          </>
        )}
      </section>

      <div className="space-y-4">
        {tieneDescuadre && row.descuadre != null ? (
          <section className="rounded-xl border border-danger-border bg-danger-soft p-5">
            <div className="flex items-start gap-2 text-danger">
              <AlertTriangle className="mt-0.5 size-5 shrink-0" />
              <div>
                <h2 className="font-heading text-lg font-bold">
                  {falta ? "Hay un faltante por revisar" : "Hay un sobrante por revisar"}
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Compare el efectivo con la planilla y revise que no falte un gasto.
                </p>
                <p className="mt-3 text-3xl font-bold font-numeric tabular-nums">
                  {formatCOP(Math.abs(row.descuadre))}
                </p>
              </div>
            </div>
          </section>
        ) : null}

        <section className="rounded-xl border border-border bg-card p-5">
          <h2 className="font-heading text-lg font-bold">Cómo llegamos al cierre</h2>
          <p className="mb-3 text-xs text-muted-foreground">
            {diaSemana(date)} {formatShortDate(date)}
          </p>
          <dl className="space-y-2 text-sm">
            <LineaCuenta etiqueta="Efectivo anterior" valor={previo} />
            <LineaCuenta etiqueta="+ Efectivo guardado" valor={row.efectivoGuardado} />
            <LineaCuenta etiqueta="− Gastos en efectivo" valor={row.gastosEfectivo} />
            <LineaCuenta etiqueta="− Retiros en efectivo" valor={row.retirosEfectivo} />
            <LineaCuenta
              etiqueta="Efectivo esperado"
              valor={row.efectivoAcumulado}
              fuerte
            />
          </dl>
          <p className="mt-4 text-xs text-muted-foreground">
            Para el día siguiente se propondrá {formatCOP(row.cajaCierre)} como
            apertura. Usted debe revisarla y confirmarla.
          </p>
        </section>
      </div>

      <ConfirmDialog
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
        title="Eliminar cierre"
        description={`¿Eliminar el cierre del ${formatShortDate(date)}? Esta acción no se puede deshacer.`}
        confirmLabel="Eliminar"
        variant="destructive"
        onConfirm={onConfirmDelete}
      />
    </div>
  );
}

function LineaCuenta({
  etiqueta,
  valor,
  fuerte,
}: {
  etiqueta: string;
  valor: number;
  fuerte?: boolean;
}) {
  return (
    <div
      className={
        fuerte
          ? "flex items-baseline justify-between gap-3 border-t border-border pt-2 font-semibold"
          : "flex items-baseline justify-between gap-3"
      }
    >
      <dt className="text-muted-foreground">{etiqueta}</dt>
      <dd className="font-numeric tabular-nums">{formatCOP(valor)}</dd>
    </div>
  );
}

function FilaCierre({
  n,
  titulo,
  detalle,
  valor,
  alerta,
  accion,
}: {
  n: string;
  titulo: string;
  detalle: string;
  valor: string;
  alerta?: boolean;
  accion?: ReactNode;
}) {
  return (
    <li className={alerta ? "flex items-center gap-3 bg-danger-soft px-1 py-3" : "flex items-center gap-3 px-1 py-3"}>
      <span className="w-6 text-xs font-semibold text-muted-foreground">{n}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-medium">{titulo}</span>
        <span className="block text-xs text-muted-foreground">{detalle}</span>
      </span>
      <span className={alerta ? "font-semibold font-numeric tabular-nums text-danger" : "font-semibold font-numeric tabular-nums"}>
        {valor}
      </span>
      {accion}
    </li>
  );
}

function Metric({
  label,
  value,
  bold,
  muted,
}: {
  label: string;
  value: number;
  bold?: boolean;
  muted?: boolean;
}) {
  return (
    <div className="rounded-md bg-muted/40 px-3 py-2">
      <div className="text-xs uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div
        className={
          "font-numeric tabular-nums " +
          (bold ? "text-base font-bold" : "text-sm font-medium") +
          (muted ? " text-muted-foreground" : "")
        }
      >
        {formatCOP(value)}
      </div>
    </div>
  );
}

function MoneyField({
  name,
  label,
  defaultValue,
  idKey,
  help,
  highlight,
}: {
  name: string;
  label: string;
  defaultValue: number;
  /** Clave única por fila (la fecha): evita ids duplicados en el DOM. */
  idKey: string;
  help: string;
  highlight?: boolean;
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`${name}-${idKey}`} className={highlight ? "font-semibold" : ""}>
        {label}
      </Label>
      <Input
        id={`${name}-${idKey}`}
        name={name}
        type="text"
        inputMode="numeric"
        defaultValue={defaultValue}
        className={
          "font-numeric tabular-nums " + (highlight ? "border-primary font-semibold" : "")
        }
      />
      <p className="text-xs text-muted-foreground">{help}</p>
    </div>
  );
}
