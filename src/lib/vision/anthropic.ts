/**
 * Adaptador de Anthropic (Claude con visión) para leer fotos.
 *
 * Se habla con la API por `fetch` a propósito: no hace falta un SDK para un
 * solo endpoint, y así el bundle de Vercel no crece.
 */

import type { LecturaCruda } from "../ingesta";
import {
  contextoATexto,
  extraeJSON,
  PROMPT_LECTURA,
  type LectorDeFotos,
} from "./lector";

const URL_MENSAJES = "https://api.anthropic.com/v1/messages";
const VERSION_API = "2023-06-01";
const TIMEOUT_MS = 45_000;
const MAX_TOKENS = 2000;
const MODELO_POR_DEFECTO = "claude-sonnet-4-5";

const MIMES_SOPORTADOS = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);

function aBase64(imagen: Buffer | Uint8Array): string {
  return Buffer.from(imagen).toString("base64");
}

/** Normaliza la respuesta cruda del modelo a la forma que espera la app. */
function aLecturaCruda(datos: unknown): LecturaCruda {
  if (typeof datos !== "object" || datos === null) {
    throw new Error("El modelo devolvió algo que no es un objeto JSON.");
  }
  const obj = datos as Record<string, unknown>;
  return {
    resumen: typeof obj.resumen === "string" ? obj.resumen : "",
    lineas: Array.isArray(obj.lineas) ? (obj.lineas as LecturaCruda["lineas"]) : [],
    preguntas: Array.isArray(obj.preguntas)
      ? obj.preguntas.filter((p): p is string => typeof p === "string")
      : [],
  };
}

export function creaLectorAnthropic(opts?: {
  apiKey?: string;
  modelo?: string;
}): LectorDeFotos {
  const modelo =
    opts?.modelo ?? process.env.ANTHROPIC_MODEL ?? MODELO_POR_DEFECTO;

  return {
    nombre: `anthropic:${modelo}`,

    async leer({ imagen, mimeType, contexto }) {
      const apiKey = opts?.apiKey ?? process.env.ANTHROPIC_API_KEY;
      if (!apiKey) {
        throw new Error(
          "Falta la variable ANTHROPIC_API_KEY: sin ella no se pueden leer las fotos.",
        );
      }
      if (!MIMES_SOPORTADOS.has(mimeType)) {
        throw new Error(
          `Formato de imagen no soportado (${mimeType}). Usá JPG, PNG, GIF o WebP.`,
        );
      }

      const control = new AbortController();
      const corte = setTimeout(() => control.abort(), TIMEOUT_MS);

      let respuesta: Response;
      try {
        respuesta = await fetch(URL_MENSAJES, {
          method: "POST",
          signal: control.signal,
          headers: {
            "content-type": "application/json",
            "x-api-key": apiKey,
            "anthropic-version": VERSION_API,
          },
          body: JSON.stringify({
            model: modelo,
            max_tokens: MAX_TOKENS,
            system: PROMPT_LECTURA,
            messages: [
              {
                role: "user",
                content: [
                  {
                    type: "image",
                    source: {
                      type: "base64",
                      media_type: mimeType,
                      data: aBase64(imagen),
                    },
                  },
                  { type: "text", text: contextoATexto(contexto) },
                ],
              },
            ],
          }),
        });
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") {
          throw new Error("La lectura de la foto tardó demasiado, probá de nuevo.");
        }
        throw new Error(
          `No se pudo contactar al servicio de lectura: ${e instanceof Error ? e.message : "error desconocido"}`,
        );
      } finally {
        clearTimeout(corte);
      }

      if (!respuesta.ok) {
        const detalle = await respuesta.text().catch(() => "");
        throw new Error(
          `El servicio de lectura respondió ${respuesta.status}. ${detalle.slice(0, 300)}`.trim(),
        );
      }

      const cuerpo = (await respuesta.json()) as {
        content?: Array<{ type: string; text?: string }>;
      };
      const texto = (cuerpo.content ?? [])
        .filter((c) => c.type === "text" && typeof c.text === "string")
        .map((c) => c.text as string)
        .join("\n");

      if (!texto.trim()) {
        throw new Error("El modelo no devolvió texto con la lectura de la foto.");
      }

      return aLecturaCruda(extraeJSON(texto));
    },
  };
}
