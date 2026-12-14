"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { crearDeudaAction, type DeudaState } from "@/server/actions/deudas";
import { toISODateLocal } from "@/lib/dates";

const INITIAL: DeudaState = { ok: true, ts: 0 };

/**
 * Alta de una deuda.
 *
 * El formulario no decide nada: la validación vive en
 * `src/lib/deudas.ts` (que es testeada) y la action devuelve el error
 * con el campo al que apunta.
 */
export function DeudaForm({
  onClose,
  onSuccess,
}: {
  onClose?: () => void;
  onSuccess?: () => void;
}) {
  const [state, action, pending] = useActionState(crearDeudaAction, INITIAL);
  const lastTs = useRef(0);
  const hoy = toISODateLocal(new Date());

  useEffect(() => {
    if (state.ts && state.ts !== lastTs.current) {
      lastTs.current = state.ts;
      if (state.error) {
        toast.error(state.error);
      } else if (state.ok) {
        toast.success("Deuda registrada");
        onSuccess?.();
        onClose?.();
      }
    }
  }, [state, onSuccess, onClose]);

  return (
    <form action={action} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="fecha">Fecha de la deuda</Label>
        <Input id="fecha" name="fecha" type="date" max={hoy} defaultValue={hoy} required />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="acreedor">A quién se le debe</Label>
        <Input
          id="acreedor"
          name="acreedor"
          placeholder="Persona o entidad (un banco, un socio…)"
          maxLength={120}
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="valor">Valor</Label>
        <Input
          id="valor"
          name="valor"
          inputMode="numeric"
          placeholder="0"
          className="font-numeric tabular-nums"
          required
        />
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="fechaVencimiento">Fecha de vencimiento (opcional)</Label>
        <Input id="fechaVencimiento" name="fechaVencimiento" type="date" />
        <p className="text-xs text-muted-foreground">
          Si la deja vacía, esta deuda no genera avisos.
        </p>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="nota">Nota (opcional)</Label>
        <Input
          id="nota"
          name="nota"
          placeholder="Motivo, cómo se va a pagar, etc."
          maxLength={500}
        />
      </div>

      <p className="text-xs text-muted-foreground">
        Las deudas son un registro de control: no suman ni restan en el
        balance.
      </p>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending ? "Guardando…" : "Registrar deuda"}
        </Button>
      </div>
    </form>
  );
}
