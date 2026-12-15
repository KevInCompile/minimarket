import { describe, expect, it } from "vitest";
import { filasDeBotones } from "../src/server/telegram-api";

const a = { texto: "✅ Cargar", data: "cargar:1" };
const b = { texto: "🗑️ Descartar", data: "descartar:1" };

describe("filasDeBotones", () => {
  it("sin botones no manda teclado", () => {
    expect(filasDeBotones()).toEqual([]);
    expect(filasDeBotones([])).toEqual([]);
  });

  it("una fila suelta sigue funcionando como antes", () => {
    // Es la forma que ya usaban los mensajes del bot: si esto cambia, el bot
    // deja de mostrar sus botones.
    expect(filasDeBotones([a, b])).toEqual([[a, b]]);
  });

  it("varias filas se respetan tal cual", () => {
    expect(filasDeBotones([[a], [b]])).toEqual([[a], [b]]);
  });
});
