import { describe, expect, it } from "vitest";
import {
  MOTIVOS_DESCUADRE,
  esMotivoValido,
  etiquetaMotivo,
  exigeConstancia,
  validaConstancia,
} from "../src/lib/cierre-constancia";

describe("motivos", () => {
  it("son los cuatro del diseño", () => {
    expect(MOTIVOS_DESCUADRE).toEqual([
      "CONTEO",
      "GASTO_OMITIDO",
      "ENTRADA_NO_REGISTRADA",
      "OTRO",
    ]);
  });

  it("cada uno se lee en español", () => {
    expect(etiquetaMotivo("CONTEO")).toBe("Error en el conteo");
    expect(etiquetaMotivo("GASTO_OMITIDO")).toBe("Gasto omitido");
    expect(etiquetaMotivo("ENTRADA_NO_REGISTRADA")).toBe("Entrada no registrada");
    expect(etiquetaMotivo("OTRO")).toBe("Otro motivo");
  });

  it("rechaza un motivo inventado", () => {
    expect(esMotivoValido("CONTEO")).toBe(true);
    expect(esMotivoValido("ROBO")).toBe(false);
    expect(esMotivoValido("")).toBe(false);
    expect(esMotivoValido(null)).toBe(false);
  });
});

describe("exigeConstancia", () => {
  it("un cierre que cuadra no debe explicar nada", () => {
    expect(exigeConstancia(0)).toBe(false);
  });

  it("sin conteo todavía no hay nada que explicar", () => {
    expect(exigeConstancia(null)).toBe(false);
  });

  it("falte o sobre, hay que explicar", () => {
    expect(exigeConstancia(-20000)).toBe(true);
    expect(exigeConstancia(20000)).toBe(true);
  });
});

describe("validaConstancia", () => {
  it("si cuadra, se confirma sin motivo ni responsable", () => {
    expect(validaConstancia({ descuadre: 0, motivo: null, revisadoPor: null }).ok).toBe(true);
  });

  it("con descuadre pide el motivo", () => {
    const r = validaConstancia({ descuadre: -20000, motivo: null, revisadoPor: "Rosa" });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/motivo/i);
  });

  it("con descuadre pide quién revisó", () => {
    const r = validaConstancia({ descuadre: -20000, motivo: "CONTEO", revisadoPor: "  " });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/revis/i);
  });

  it("con motivo y responsable, se confirma", () => {
    const r = validaConstancia({
      descuadre: -20000,
      motivo: "GASTO_OMITIDO",
      revisadoPor: "  Rosa Castillo  ",
    });
    expect(r.ok).toBe(true);
    // El nombre se guarda sin los espacios de los costados.
    if (r.ok) expect(r.data.revisadoPor).toBe("Rosa Castillo");
  });

  it("rechaza un motivo que no está en la lista", () => {
    const r = validaConstancia({ descuadre: -1, motivo: "ROBO", revisadoPor: "Rosa" });
    expect(r.ok).toBe(false);
  });

  it("si cuadra, no guarda motivo aunque lo manden", () => {
    // Un motivo sobre un cierre que cuadra no significa nada y confundiría
    // después, al revisar por qué se explicó algo que estaba bien.
    const r = validaConstancia({ descuadre: 0, motivo: "CONTEO", revisadoPor: "Rosa" });
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.motivo).toBeNull();
      expect(r.data.revisadoPor).toBeNull();
    }
  });

  it("un nombre larguísimo se rechaza en vez de recortarse", () => {
    const r = validaConstancia({
      descuadre: -1,
      motivo: "OTRO",
      revisadoPor: "x".repeat(200),
    });
    expect(r.ok).toBe(false);
  });
});
