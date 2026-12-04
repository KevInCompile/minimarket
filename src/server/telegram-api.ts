/**
 * Cliente mínimo de la API de Telegram (solo lo que usa el bot).
 *
 * Sin SDK: son tres endpoints. Todo sale por `fetch` con timeout, para que
 * una caída de Telegram no deje la función colgada en Vercel.
 */

const TIMEOUT_MS = 20_000;
/** Mismo tope que la subida desde la app: una foto más grande no se lee. */
export const MAX_BYTES_FOTO = 8 * 1024 * 1024;

function tokenBot(): string {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  if (!token) {
    throw new Error("Falta la variable TELEGRAM_BOT_TOKEN.");
  }
  return token;
}

async function llamar<T>(metodo: string, cuerpo: unknown): Promise<T> {
  const control = new AbortController();
  const corte = setTimeout(() => control.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(`https://api.telegram.org/bot${tokenBot()}/${metodo}`, {
      method: "POST",
      signal: control.signal,
      headers: { "content-type": "application/json" },
      body: JSON.stringify(cuerpo),
    });
    const datos = (await r.json()) as { ok: boolean; result?: T; description?: string };
    if (!datos.ok) {
      throw new Error(`Telegram respondió error en ${metodo}: ${datos.description ?? r.status}`);
    }
    return datos.result as T;
  } finally {
    clearTimeout(corte);
  }
}

export type BotonInline = { texto: string; data: string };

/** Manda un mensaje al chat, con botones opcionales en una sola fila. */
export async function enviarMensaje(
  chatId: string,
  texto: string,
  botones?: BotonInline[],
): Promise<void> {
  await llamar("sendMessage", {
    chat_id: chatId,
    text: texto,
    reply_markup: botones?.length
      ? {
          inline_keyboard: [
            botones.map((b) => ({ text: b.texto, callback_data: b.data })),
          ],
        }
      : undefined,
  });
}

/** Saca el "reloj" del botón que la persona tocó. */
export async function responderCallback(
  callbackId: string,
  texto?: string,
): Promise<void> {
  await llamar("answerCallbackQuery", {
    callback_query_id: callbackId,
    text: texto,
  });
}

export type ArchivoDescargado = {
  bytes: Buffer;
  mimeType: string;
};

/** Mime a partir de la extensión que devuelve Telegram en `file_path`. */
function mimeDeRuta(ruta: string): string {
  const ext = ruta.split(".").pop()?.toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  return "image/jpeg";
}

/** Baja la foto que mandaron al chat. Se usa en memoria y se descarta (S7). */
export async function descargarArchivo(fileId: string): Promise<ArchivoDescargado> {
  const info = await llamar<{ file_path?: string; file_size?: number }>("getFile", {
    file_id: fileId,
  });
  if (!info.file_path) {
    throw new Error("Telegram no devolvió la ruta del archivo.");
  }
  // Se corta antes de bajar nada: Telegram permite hasta 20 MB por archivo y
  // no hay por qué traer eso a memoria ni mandárselo al modelo.
  if (typeof info.file_size === "number" && info.file_size > MAX_BYTES_FOTO) {
    throw new Error("La foto pesa más de 8 MB, mandala más liviana.");
  }

  const control = new AbortController();
  const corte = setTimeout(() => control.abort(), TIMEOUT_MS);
  try {
    const r = await fetch(
      `https://api.telegram.org/file/bot${tokenBot()}/${info.file_path}`,
      { signal: control.signal },
    );
    if (!r.ok) {
      throw new Error(`No se pudo bajar la foto de Telegram (${r.status}).`);
    }
    const bytes = Buffer.from(await r.arrayBuffer());
    // Segundo control, por si `getFile` no informó el tamaño.
    if (bytes.byteLength > MAX_BYTES_FOTO) {
      throw new Error("La foto pesa más de 8 MB, mandala más liviana.");
    }
    return { bytes, mimeType: mimeDeRuta(info.file_path) };
  } finally {
    clearTimeout(corte);
  }
}
