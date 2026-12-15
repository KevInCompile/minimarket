import { describe, expect, it } from "vitest";
import { LIMITE_TELEGRAM, partirMensaje } from "../src/server/telegram-api";

describe("partirMensaje", () => {
  it("un mensaje corto no se toca", () => {
    expect(partirMensaje("Leí 3 renglones.")).toEqual(["Leí 3 renglones."]);
  });

  it("parte por renglones, sin cortar palabras", () => {
    const renglon = "Panadería del barrio · $48.500";
    const largo = Array.from({ length: 300 }, () => renglon).join("\n");
    const partes = partirMensaje(largo);

    expect(partes.length).toBeGreaterThan(1);
    for (const p of partes) expect(p.length).toBeLessThanOrEqual(LIMITE_TELEGRAM);
    // Nada se pierde ni se duplica.
    expect(partes.join("\n")).toBe(largo);
  });

  it("un solo renglón gigante igual entra", () => {
    const gigante = "x".repeat(LIMITE_TELEGRAM * 2 + 7);
    const partes = partirMensaje(gigante);
    for (const p of partes) expect(p.length).toBeLessThanOrEqual(LIMITE_TELEGRAM);
    expect(partes.join("")).toBe(gigante);
  });

  it("justo en el límite no se parte", () => {
    const justo = "y".repeat(LIMITE_TELEGRAM);
    expect(partirMensaje(justo)).toHaveLength(1);
  });
});
