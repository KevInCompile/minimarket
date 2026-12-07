import type { LecturaCruda } from "../ingesta";
import {
  contextoATexto,
  extraeJSON,
  PROMPT_LECTURA,
  type LectorDeFotos,
} from "./lector";

const URL_RESPUESTAS = "https://api.x.ai/v1/responses";
const TIMEOUT_MS = 90_000;
const MAX_TOKENS = 4000;
const MODELO_POR_DEFECTO = "grok-4.6";
const ESFUERZO_POR_DEFECTO = "low";

const MIMES_SOPORTADOS = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

function aBase64(imagen: Buffer | Uint8Array): string {
  return Buffer.from(imagen).toString("base64");
}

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

function textoDeRespuesta(cuerpo: {
  output_text?: unknown;
  output?: Array<{
    type?: string;
    content?: Array<{ type?: string; text?: string }>;
  }>;
}): string {
  if (typeof cuerpo.output_text === "string" && cuerpo.output_text.trim()) {
    return cuerpo.output_text;
  }
  const partes: string[] = [];
  for (const item of cuerpo.output ?? []) {
    if (item.type === "reasoning") continue;
    for (const bloque of item.content ?? []) {
      if (
        (bloque.type === "output_text" || bloque.type === "text") &&
        typeof bloque.text === "string"
      ) {
        partes.push(bloque.text);
      }
    }
  }
  return partes.join("\n");
}

export function creaLectorGrok(opts?: {
  apiKey?: string;
  modelo?: string;
  esfuerzo?: string;
}): LectorDeFotos {
  const modelo = opts?.modelo ?? process.env.GROK_MODEL ?? MODELO_POR_DEFECTO;
  const esfuerzo =
    opts?.esfuerzo ?? process.env.GROK_REASONING_EFFORT ?? ESFUERZO_POR_DEFECTO;

  return {
    nombre: `grok:${modelo}:${esfuerzo}`,

    async leer({ imagen, mimeType, contexto }) {
      const apiKey = opts?.apiKey ?? process.env.GROK_API_KEY;
      if (!apiKey) {
        throw new Error(
          "Falta la variable GROK_API_KEY: sin ella no se pueden leer las fotos.",
        );
      }
      if (!MIMES_SOPORTADOS.has(mimeType)) {
        throw new Error(
          `Formato de imagen no soportado (${mimeType}). Use JPG, PNG o WebP.`,
        );
      }

      const control = new AbortController();
      const corte = setTimeout(() => control.abort(), TIMEOUT_MS);

      let respuesta: Response;
      try {
        respuesta = await fetch(URL_RESPUESTAS, {
          method: "POST",
          signal: control.signal,
          headers: {
            "content-type": "application/json",
            authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: modelo,
            instructions: PROMPT_LECTURA,
            max_output_tokens: MAX_TOKENS,
            reasoning: { effort: esfuerzo },
            input: [
              {
                role: "user",
                content: [
                  {
                    type: "input_image",
                    image_url: `data:${mimeType};base64,${aBase64(imagen)}`,
                    detail: "high",
                  },
                  { type: "input_text", text: contextoATexto(contexto) },
                ],
              },
            ],
          }),
        });
      } catch (e) {
        if (e instanceof Error && e.name === "AbortError") {
          throw new Error("La lectura de la foto tardó demasiado. Intente de nuevo.");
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
        output_text?: string;
        output?: Array<{
          type?: string;
          content?: Array<{ type?: string; text?: string }>;
        }>;
      };
      const texto = textoDeRespuesta(cuerpo);

      if (!texto.trim()) {
        throw new Error("El modelo no devolvió texto con la lectura de la foto.");
      }

      return aLecturaCruda(extraeJSON(texto));
    },
  };
}
