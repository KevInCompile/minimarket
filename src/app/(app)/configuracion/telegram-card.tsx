"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { Check, Copy, ExternalLink, Loader2, Send, Trash2 } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { MINUTOS_VIGENCIA_CODIGO } from "@/lib/telegram";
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

function urlDelBot(username: string | null): string | null {
  if (!username) return null;
  const limpio = username.replace(/^@/, "");
  if (!limpio) return null;
  return `https://t.me/${limpio}`;
}

export function TelegramCard({
  codigo,
  vinculos,
  botUsername,
}: {
  codigo: string | null;
  vinculos: VinculoView[];
  botUsername: string | null;
}) {
  const [generar, accionGenerar, generando] = useActionState(
    generarCodigoTelegramAction,
    INITIAL,
  );
  const [quitar, accionQuitar, quitando] = useActionState(
    desvincularTelegramAction,
    INITIAL,
  );
  useToastDeAction(generar, "Código listo. Cópielo y envíelo al bot");
  useToastDeAction(quitar, "Ese chat ya no puede cargar fotos");

  const botUrl = urlDelBot(botUsername);

  return (
    <div className="space-y-5">
      <ol className="text-muted-foreground list-decimal space-y-1 pl-5 text-sm">
        <li>Genere un código aquí.</li>
        <li>
          {botUrl ? (
            <>
              Abra{" "}
              <a
                href={botUrl}
                target="_blank"
                rel="noreferrer"
                className="text-foreground font-medium underline-offset-4 hover:underline"
              >
                @{botUsername?.replace(/^@/, "")}
              </a>{" "}
              en Telegram.
            </>
          ) : (
            "Abra el bot en Telegram."
          )}
        </li>
        <li>Pegue el código en el chat. Listo: ya puede enviar fotos.</li>
      </ol>

      {codigo ? (
        <div className="bg-muted/40 flex flex-wrap items-center justify-between gap-3 rounded-lg px-3 py-3">
          <div>
            <p className="text-muted-foreground text-sm">
              Válido {MINUTOS_VIGENCIA_CODIGO} minutos. Envíelo tal cual:
            </p>
            <p className="font-mono text-2xl font-bold tracking-widest">{codigo}</p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(codigo);
                toast.success("Código copiado");
              } catch {
                toast.error("No se pudo copiar. Seleccione el código a mano");
              }
            }}
          >
            <Copy className="size-4" />
            Copiar
          </Button>
        </div>
      ) : vinculos.length === 0 ? (
        <p className="text-sm">Todavía no hay ningún teléfono vinculado.</p>
      ) : null}

      <div className="flex flex-wrap items-center gap-2">
        <form action={accionGenerar}>
          <Button type="submit" disabled={generando}>
            {generando ? <Loader2 className="size-4 animate-spin" /> : codigo ? <Check className="size-4" /> : <Send className="size-4" />}
            {codigo ? "Otro código" : "Generar código"}
          </Button>
        </form>
        {botUrl && (
          <a
            href={botUrl}
            target="_blank"
            rel="noreferrer"
            className={buttonVariants({ variant: "outline" })}
          >
            <ExternalLink className="size-4" />
            Abrir el bot
          </a>
        )}
      </div>

      {vinculos.length > 0 && (
        <ul className="space-y-2">
          {vinculos.map((v) => (
            <li key={v.id} className="flex items-center justify-between gap-2 text-sm">
              <span>
                Vinculado el {v.vinculado}
                <span className="text-muted-foreground"> · listo para fotos</span>
              </span>
              <form action={accionQuitar}>
                <input type="hidden" name="vinculoId" value={v.id} />
                <Button type="submit" variant="ghost" size="sm" disabled={quitando}>
                  <Trash2 className="size-4" />
                  Quitar
                </Button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
