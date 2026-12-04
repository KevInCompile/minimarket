"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Loader2, Send, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  generarCodigoTelegramAction,
  desvincularTelegramAction,
  type TelegramState,
} from "@/server/actions/telegram";

const INITIAL: TelegramState = { ok: true, ts: 0 };

export type VinculoView = {
  id: string;
  chatId: string;
  vinculado: string;
};

function useToastDeAction(state: TelegramState, mensajeOk: string) {
  const lastTs = useRef(0);
  useEffect(() => {
    if (state.ts && state.ts !== lastTs.current) {
      lastTs.current = state.ts;
      if (state.error) toast.error(state.error);
      else if (state.ok) toast.success(mensajeOk);
    }
  }, [state, mensajeOk]);
}

/**
 * Vinculación del bot de Telegram.
 *
 * El código se genera acá y se canjea mandándoselo al bot: ningún chat
 * puede cargar nada sin pasar por este paso.
 */
export function TelegramCard({
  codigo,
  vinculos,
}: {
  /** Código vigente sin canjear, si lo hay. */
  codigo: string | null;
  vinculos: VinculoView[];
}) {
  const [generar, accionGenerar, generando] = useActionState(
    generarCodigoTelegramAction,
    INITIAL,
  );
  const [quitar, accionQuitar, quitando] = useActionState(
    desvincularTelegramAction,
    INITIAL,
  );
  useToastDeAction(generar, "Código generado");
  useToastDeAction(quitar, "Chat desvinculado");

  return (
    <div className="space-y-4">
      {codigo ? (
        <div className="bg-muted/40 rounded-lg px-3 py-2">
          <p className="text-muted-foreground text-sm">
            Mandale este código al bot desde el chat (vence en pocos minutos):
          </p>
          <p className="font-mono text-2xl font-bold tracking-widest">{codigo}</p>
        </div>
      ) : (
        <p className="text-muted-foreground text-sm">
          No hay ningún código esperando. Generá uno y mandáselo al bot.
        </p>
      )}

      <form action={accionGenerar}>
        <Button type="submit" disabled={generando}>
          {generando ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          Generar código
        </Button>
      </form>

      {vinculos.length > 0 && (
        <ul className="space-y-2">
          {vinculos.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-2 text-sm">
              <span>
                Chat <span className="font-mono">{v.chatId}</span>
                <span className="text-muted-foreground"> · desde {v.vinculado}</span>
              </span>
              <form action={accionQuitar}>
                <input type="hidden" name="vinculoId" value={v.id} />
                <Button type="submit" variant="ghost" size="sm" disabled={quitando}>
                  <Trash2 className="size-4" />
                  Desvincular
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
