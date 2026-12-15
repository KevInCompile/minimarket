const TIMEOUT_MS = 20_000;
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

/**
 * Normaliza los botones a filas.
 *
 * Acepta una fila suelta (como se usaba) o varias: siete motivos de retiro en
 * una sola fila quedan ilegibles en un teléfono. Está aparte para poder
 * probarla sin red, porque de esta forma depende que el bot siga contestando.
 */
export function filasDeBotones(
  botones?: BotonInline[] | BotonInline[][],
): BotonInline[][] {
  if (!botones?.length) return [];
  return Array.isArray(botones[0])
    ? (botones as BotonInline[][])
    : [botones as BotonInline[]];
}

export async function enviarMensaje(
  chatId: string,
  texto: string,
  botones?: BotonInline[] | BotonInline[][],
): Promise<void> {
  const filas = filasDeBotones(botones);

  await llamar("sendMessage", {
    chat_id: chatId,
    text: texto,
    reply_markup: filas.length
      ? {
          inline_keyboard: filas.map((fila) =>
            fila.map((b) => ({ text: b.texto, callback_data: b.data })),
          ),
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

function mimeDeRuta(ruta: string): string {
  const ext = ruta.split(".").pop()?.toLowerCase();
  if (ext === "png") return "image/png";
  if (ext === "webp") return "image/webp";
  if (ext === "gif") return "image/gif";
  return "image/jpeg";
}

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
    throw new Error("La foto pesa más de 8 MB. Envíela más liviana.");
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
      throw new Error("La foto pesa más de 8 MB. Envíela más liviana.");
    }
    return { bytes, mimeType: mimeDeRuta(info.file_path) };
  } finally {
    clearTimeout(corte);
  }
}
