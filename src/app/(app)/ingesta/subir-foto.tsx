"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Camera, Loader2 } from "lucide-react";
import { subirFotoAction, type IngestaState } from "@/server/actions/ingesta";

const INITIAL: IngestaState = { ok: true, ts: 0 };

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
        toast.success("Listo, revise abajo y toque Cargar");
        formRef.current?.reset();
      }
    }
  }, [state]);

  return (
    <form ref={formRef} action={action}>
      <label
        htmlFor="foto"
        className="border-border hover:border-emerald-500/60 hover:bg-emerald-500/5 flex min-h-40 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors"
      >
        {pending ? (
          <>
            <Loader2 className="size-8 animate-spin text-emerald-600 dark:text-emerald-400" />
            <span className="font-medium">Leyendo la foto…</span>
            <span className="text-muted-foreground text-sm">
              Un momento, no cierres esta pantalla.
            </span>
          </>
        ) : (
          <>
            <Camera className="size-8 text-emerald-600 dark:text-emerald-400" />
            <span className="font-medium">Tome una foto o elija una imagen</span>
            <span className="text-muted-foreground text-sm">
              Factura, recibo o comprobante. JPG, PNG o WebP.
            </span>
          </>
        )}
        <input
          id="foto"
          name="foto"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/*"
          capture="environment"
          required
          disabled={pending}
          className="sr-only"
          onChange={(e) => {
            if (e.target.files?.length) formRef.current?.requestSubmit();
          }}
        />
      </label>
    </form>
  );
}
