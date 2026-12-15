const ABC_SIN_0O_1I = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const LARGO_CODIGO = 6;
export const MINUTOS_VIGENCIA_CODIGO = 15;

export function generaCodigo(rand: () => number = Math.random): string {
  let codigo = "";
  for (let i = 0; i < LARGO_CODIGO; i++) {
    const idx = Math.min(
      ABC_SIN_0O_1I.length - 1,
      Math.floor(rand() * ABC_SIN_0O_1I.length),
    );
    codigo += ABC_SIN_0O_1I[idx];
  }
  return codigo;
}

export function normalizaCodigo(texto: unknown): string | null {
  if (typeof texto !== "string") return null;
  const limpio = texto.toUpperCase().replace(/[^A-Z0-9]/g, "");
  return limpio.length === LARGO_CODIGO ? limpio : null;
}

export function expiracionCodigo(ahora: Date): Date {
  return new Date(ahora.getTime() + MINUTOS_VIGENCIA_CODIGO * 60_000);
}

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
  | { tipo: "borradores" }
  | { tipo: "desconocido"; texto: string };

export function parseComandoTelegram(texto: unknown): ComandoTelegram {
  if (typeof texto !== "string" || !texto.trim()) {
    return { tipo: "desconocido", texto: "" };
  }
  const limpio = texto.trim();

  if (/^\/(start|ayuda|help)\b/i.test(limpio)) return { tipo: "ayuda" };
  if (/^\/borradores\b/i.test(limpio)) return { tipo: "borradores" };

  const conComando = limpio.match(/^\/vincular\s+(.+)$/i);
  const candidato = normalizaCodigo(conComando ? conComando[1] : limpio);
  if (candidato) return { tipo: "vincular", codigo: candidato };

  return { tipo: "desconocido", texto: limpio };
}

/**
 * En un chat ya vinculado, un texto de 6 caracteres no es un código nuevo:
 * es una corrección del borrador (`2 45000`, `210000`, `Alpina`).
 * Solo el comando `/vincular` sigue intentando vincular.
 */
export function comandoEnChatVinculado(
  texto: string,
  comando: ComandoTelegram,
): ComandoTelegram {
  if (comando.tipo !== "vincular") return comando;
  if (/^\/vincular\b/i.test(texto.trim())) return comando;
  return { tipo: "desconocido", texto: texto.trim() };
}

export type FotoDeUpdate = {
  chatId: string;
  fileId: string;
  caption: string | null;
};

type UpdateDesconocido = Record<string, unknown>;
type TamanoFoto = {
  file_id?: unknown;
  width?: unknown;
  height?: unknown;
  file_size?: unknown;
};

function mensajeDeUpdate(update: UpdateDesconocido): UpdateDesconocido | null {
  const m = (update.message ?? update.edited_message) as UpdateDesconocido | undefined;
  return m && typeof m === "object" ? m : null;
}

export function chatIdDeUpdate(update: unknown): string | null {
  if (typeof update !== "object" || update === null) return null;
  const m = mensajeDeUpdate(update as UpdateDesconocido);
  const chat = m?.chat as { id?: unknown } | undefined;
  if (chat && (typeof chat.id === "number" || typeof chat.id === "string")) {
    return String(chat.id);
  }
  return null;
}

export function textoDeUpdate(update: unknown): string | null {
  if (typeof update !== "object" || update === null) return null;
  const m = mensajeDeUpdate(update as UpdateDesconocido);
  return typeof m?.text === "string" ? m.text : null;
}

function pixels(foto: TamanoFoto): number {
  const w = typeof foto.width === "number" ? foto.width : 0;
  const h = typeof foto.height === "number" ? foto.height : 0;
  if (w > 0 && h > 0) return w * h;
  return typeof foto.file_size === "number" ? foto.file_size : 0;
}

function fotoMasGrande(fotos: TamanoFoto[]): TamanoFoto {
  return fotos.reduce((mejor, foto) => (pixels(foto) >= pixels(mejor) ? foto : mejor));
}

export function fotoDeUpdate(update: unknown): FotoDeUpdate | null {
  if (typeof update !== "object" || update === null) return null;
  const m = mensajeDeUpdate(update as UpdateDesconocido);
  if (!m) return null;

  const chatId = chatIdDeUpdate(update);
  if (!chatId) return null;

  const caption = typeof m.caption === "string" ? m.caption : null;

  const fotos = m.photo as TamanoFoto[] | undefined;
  if (Array.isArray(fotos) && fotos.length > 0) {
    const grande = fotoMasGrande(fotos);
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
