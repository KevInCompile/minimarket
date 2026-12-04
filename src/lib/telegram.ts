/**
 * Reglas puras del bot de Telegram: códigos de vinculación y lectura de los
 * updates que manda Telegram. Sin red y sin Prisma, para poder testearlas.
 *
 * El bot no confía en nadie: un chat solo puede cargar algo si antes canjeó
 * un código generado desde la app (S8).
 */

/** Sin letras y números que se confunden al dictarlos (0/O, 1/I). */
const ALFABETO = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const LARGO_CODIGO = 6;
/** Un código vive 15 minutos: es para usarlo al momento. */
export const MINUTOS_VIGENCIA_CODIGO = 15;

/**
 * Genera un código de vinculación. El azar entra por parámetro para poder
 * testear el formato sin depender de `Math.random`.
 */
export function generaCodigo(rand: () => number = Math.random): string {
  let codigo = "";
  for (let i = 0; i < LARGO_CODIGO; i++) {
    const idx = Math.min(ALFABETO.length - 1, Math.floor(rand() * ALFABETO.length));
    codigo += ALFABETO[idx];
  }
  return codigo;
}

/** Normaliza lo que escribió la persona en el chat ("abc 123" → "ABC123"). */
export function normalizaCodigo(texto: unknown): string | null {
  if (typeof texto !== "string") return null;
  const limpio = texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return limpio.length === LARGO_CODIGO ? limpio : null;
}

/** Vencimiento de un código recién generado. */
export function expiracionCodigo(ahora: Date): Date {
  return new Date(ahora.getTime() + MINUTOS_VIGENCIA_CODIGO * 60_000);
}

/** ¿El código sigue sirviendo? Sin fecha de vencimiento, no. */
export function codigoVigente(
  expiraAt: Date | null | undefined,
  ahora: Date,
): boolean {
  if (!expiraAt) return false;
  return expiraAt.getTime() > ahora.getTime();
}

export type ComandoTelegram =
  | { tipo: "ayuda" }
  | { tipo: "vincular"; codigo: string }
  | { tipo: "foto" }
  | { tipo: "desconocido"; texto: string };

/**
 * Interpreta el texto de un mensaje.
 *
 * Un código suelto vale igual que `/vincular CODIGO`: la persona copia y
 * pega lo que le mostró la app y listo.
 */
export function parseComandoTelegram(texto: unknown): ComandoTelegram {
  if (typeof texto !== "string" || !texto.trim()) {
    return { tipo: "desconocido", texto: "" };
  }
  const limpio = texto.trim();

  if (/^\/(start|ayuda|help)\b/i.test(limpio)) return { tipo: "ayuda" };

  const conComando = limpio.match(/^\/vincular\s+(.+)$/i);
  const candidato = normalizaCodigo(conComando ? conComando[1] : limpio);
  if (candidato) return { tipo: "vincular", codigo: candidato };

  return { tipo: "desconocido", texto: limpio };
}

export type FotoDeUpdate = {
  chatId: string;
  fileId: string;
  /** Texto que vino con la foto, si lo hubo. */
  caption: string | null;
};

type UpdateDesconocido = Record<string, unknown>;

function mensajeDeUpdate(update: UpdateDesconocido): UpdateDesconocido | null {
  const m = (update.message ?? update.edited_message) as UpdateDesconocido | undefined;
  return m && typeof m === "object" ? m : null;
}

/** Chat del que vino el update, como string (los ids de Telegram son grandes). */
export function chatIdDeUpdate(update: unknown): string | null {
  if (typeof update !== "object" || update === null) return null;
  const m = mensajeDeUpdate(update as UpdateDesconocido);
  const chat = m?.chat as { id?: unknown } | undefined;
  if (chat && (typeof chat.id === "number" || typeof chat.id === "string")) {
    return String(chat.id);
  }
  return null;
}

/** Texto del update, si es un mensaje de texto. */
export function textoDeUpdate(update: unknown): string | null {
  if (typeof update !== "object" || update === null) return null;
  const m = mensajeDeUpdate(update as UpdateDesconocido);
  return typeof m?.text === "string" ? m.text : null;
}

/**
 * Foto del update, eligiendo la versión más grande que mandó Telegram (la
 * última del arreglo `photo`), que es la que mejor se lee.
 *
 * Una imagen mandada "como archivo" llega en `document`: también se acepta
 * si su mime es de imagen.
 */
export function fotoDeUpdate(update: unknown): FotoDeUpdate | null {
  if (typeof update !== "object" || update === null) return null;
  const m = mensajeDeUpdate(update as UpdateDesconocido);
  if (!m) return null;

  const chatId = chatIdDeUpdate(update);
  if (!chatId) return null;

  const caption = typeof m.caption === "string" ? m.caption : null;

  const fotos = m.photo as Array<{ file_id?: unknown }> | undefined;
  if (Array.isArray(fotos) && fotos.length > 0) {
    const grande = fotos[fotos.length - 1];
    if (typeof grande?.file_id === "string") {
      return { chatId, fileId: grande.file_id, caption };
    }
  }

  const doc = m.document as { file_id?: unknown; mime_type?: unknown } | undefined;
  if (
    doc &&
    typeof doc.file_id === "string" &&
    typeof doc.mime_type === "string" &&
    doc.mime_type.startsWith("image/")
  ) {
    return { chatId, fileId: doc.file_id, caption };
  }

  return null;
}
