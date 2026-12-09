import { describe, it, expect } from "vitest";
import {
  generaCodigo,
  normalizaCodigo,
  expiracionCodigo,
  codigoVigente,
  comandoEnChatVinculado,
  parseComandoTelegram,
  chatIdDeUpdate,
  textoDeUpdate,
  fotoDeUpdate,
  LARGO_CODIGO,
  MINUTOS_VIGENCIA_CODIGO,
} from "../src/lib/telegram";

describe("generaCodigo", () => {
  it("devuelve un código del largo esperado, sin caracteres confundibles", () => {
    const c = generaCodigo(() => 0.5);
    expect(c).toHaveLength(LARGO_CODIGO);
    expect(c).toMatch(/^[A-HJ-NP-Z2-9]+$/);
  });

  it("nunca se sale del alfabeto aunque el azar devuelva 1", () => {
    expect(generaCodigo(() => 1)).toMatch(/^[A-HJ-NP-Z2-9]+$/);
    expect(generaCodigo(() => 0)).toMatch(/^A+$/);
  });
});

describe("normalizaCodigo", () => {
  it("limpia espacios y mayúsculas", () => {
    expect(normalizaCodigo("abc 234")).toBe("ABC234");
    expect(normalizaCodigo("ABC-234")).toBe("ABC234");
  });

  it("rechaza lo que no tiene el largo exacto", () => {
    expect(normalizaCodigo("ABC23")).toBeNull();
    expect(normalizaCodigo("ABC2345")).toBeNull();
    expect(normalizaCodigo("")).toBeNull();
    expect(normalizaCodigo(null)).toBeNull();
  });
});

describe("vigencia del código", () => {
  const ahora = new Date("2026-12-04T10:00:00Z");

  it("vence a los 15 minutos", () => {
    const expira = expiracionCodigo(ahora);
    expect(expira.getTime() - ahora.getTime()).toBe(MINUTOS_VIGENCIA_CODIGO * 60_000);
    expect(codigoVigente(expira, ahora)).toBe(true);
    expect(codigoVigente(expira, new Date("2026-12-04T10:14:59Z"))).toBe(true);
    expect(codigoVigente(expira, new Date("2026-12-04T10:15:01Z"))).toBe(false);
  });

  it("sin fecha de vencimiento no vale", () => {
    expect(codigoVigente(null, ahora)).toBe(false);
    expect(codigoVigente(undefined, ahora)).toBe(false);
  });
});

describe("parseComandoTelegram", () => {
  it("reconoce los comandos de ayuda", () => {
    expect(parseComandoTelegram("/start")).toEqual({ tipo: "ayuda" });
    expect(parseComandoTelegram("/ayuda")).toEqual({ tipo: "ayuda" });
  });

  it("reconoce la vinculación con y sin comando", () => {
    expect(parseComandoTelegram("/vincular abc234")).toEqual({
      tipo: "vincular",
      codigo: "ABC234",
    });
    expect(parseComandoTelegram("ABC234")).toEqual({
      tipo: "vincular",
      codigo: "ABC234",
    });
  });

  it("todo lo demás es desconocido", () => {
    expect(parseComandoTelegram("hola")).toEqual({ tipo: "desconocido", texto: "hola" });
    expect(parseComandoTelegram("")).toEqual({ tipo: "desconocido", texto: "" });
    expect(parseComandoTelegram(undefined)).toEqual({ tipo: "desconocido", texto: "" });
  });
});

describe("comandoEnChatVinculado", () => {
  it("trata como corrección lo que parece un código de 6 caracteres", () => {
    for (const texto of ["2 45000", "210000", "Alpina"]) {
      const leido = parseComandoTelegram(texto);
      expect(leido.tipo).toBe("vincular");
      expect(comandoEnChatVinculado(texto, leido)).toEqual({
        tipo: "desconocido",
        texto,
      });
    }
  });

  it("el comando /vincular sigue siendo vinculación", () => {
    const leido = parseComandoTelegram("/vincular abc234");
    expect(comandoEnChatVinculado("/vincular abc234", leido)).toEqual({
      tipo: "vincular",
      codigo: "ABC234",
    });
  });

  it("deja igual un texto que no es código", () => {
    const leido = parseComandoTelegram("hola");
    expect(comandoEnChatVinculado("hola", leido)).toEqual(leido);
  });
});

const UPDATE_FOTO = {
  update_id: 1,
  message: {
    message_id: 10,
    chat: { id: 123456789 },
    caption: "factura de hoy",
    photo: [
      { file_id: "chico", width: 90, height: 90 },
      { file_id: "grande", width: 1280, height: 720 },
    ],
  },
};

describe("lectura de updates", () => {
  it("saca el chat id como string", () => {
    expect(chatIdDeUpdate(UPDATE_FOTO)).toBe("123456789");
    expect(chatIdDeUpdate({})).toBeNull();
    expect(chatIdDeUpdate(null)).toBeNull();
  });

  it("saca el texto solo de los mensajes de texto", () => {
    expect(textoDeUpdate({ message: { chat: { id: 1 }, text: "hola" } })).toBe("hola");
    expect(textoDeUpdate(UPDATE_FOTO)).toBeNull();
  });

  it("elige la foto más grande", () => {
    expect(fotoDeUpdate(UPDATE_FOTO)).toEqual({
      chatId: "123456789",
      fileId: "grande",
      caption: "factura de hoy",
    });
    expect(
      fotoDeUpdate({
        update_id: 2,
        message: {
          message_id: 11,
          chat: { id: 123456789 },
          photo: [
            { file_id: "grande", width: 1280, height: 720 },
            { file_id: "chico", width: 90, height: 90 },
          ],
        },
      }),
    ).toEqual({
      chatId: "123456789",
      fileId: "grande",
      caption: null,
    });
  });

  it("acepta una imagen mandada como archivo", () => {
    const update = {
      message: {
        chat: { id: 7 },
        document: { file_id: "doc1", mime_type: "image/jpeg" },
      },
    };
    expect(fotoDeUpdate(update)).toEqual({ chatId: "7", fileId: "doc1", caption: null });
  });

  it("ignora un archivo que no es imagen y un mensaje sin foto", () => {
    expect(
      fotoDeUpdate({
        message: { chat: { id: 7 }, document: { file_id: "d", mime_type: "application/pdf" } },
      }),
    ).toBeNull();
    expect(fotoDeUpdate({ message: { chat: { id: 7 }, text: "hola" } })).toBeNull();
    expect(fotoDeUpdate(null)).toBeNull();
  });

  it("también lee un mensaje editado", () => {
    expect(chatIdDeUpdate({ edited_message: { chat: { id: 55 }, text: "x" } })).toBe("55");
  });
});
