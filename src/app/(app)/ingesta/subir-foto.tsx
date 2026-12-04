"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Camera, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { subirFotoAction, type IngestaState } from "@/server/actions/ingesta";

const INITIAL: IngestaState = { ok: true, ts: 0 };

/**
 * Subida de la foto.
 *
 * La lectura tarda varios segundos (es una llamada al modelo), así que el
 * botón muestra el estado y el input se limpia solo cuando sale bien.
 */
export function SubirFoto() {
  const [state, action, pending] = useActionState(subirFotoAction, INITIAL);
  const formRef = useRef<HTMLFormElement>(null);
  const lastTs = useRef(0);

  useEffect(() => {
    if (state.ts && state.ts !== lastTs.current) {
      lastTs.current = state.ts;
      if (state.error) {
        toast.error(state.error);
      } else if (state.ok) {
        toast.success("Foto leída: revisá lo que propuse abajo");
        formRef.current?.reset();
      }
    }
  }, [state]);

  return (
    <form ref={formRef} action={action} className="flex flex-col gap-3 sm:flex-row sm:items-end">
      <div className="flex-1 space-y-1.5">
        <Label htmlFor="foto">Foto de la factura, el recibo o el comprobante</Label>
        <Input
          id="foto"
          name="foto"
          type="file"
          accept="image/*"
          capture="environment"
          required
          disabled={pending}
        />
      </div>

      <Button type="submit" disabled={pending} className="sm:w-48">
        {pending ? (
          <>
            <Loader2 className="size-4 animate-spin" />
            Leyendo la foto…
          </>
        ) : (
          <>
            <Camera className="size-4" />
            Leer la foto
          </>
        )}
      </Button>
    </form>
  );
}
