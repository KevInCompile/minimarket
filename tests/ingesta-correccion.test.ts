import { describe, expect, it } from "vitest";
import {
  CAMPOS_CORREGIBLES,
  aplicarCampo,
  camposDeLinea,
  type CampoCorregible,
} from "../src/lib/ingesta";
import type { LineaNormalizada } from "../src/lib/ingesta";

const hoy = new Date("2026-12-14T00:00:00.000Z");

function linea(parcial: Partial<LineaNormalizada> = {}): LineaNormalizada {
  return {
    orden: 1,
    tipo: "GASTO",
    fecha: new Date("2026-12-10T00:00:00.000Z"),
    descripcion: "Panadería del barrio",
    valor: 45000,
    cajaApertura: null,
    efectivoGuardado: null,
    pagadoCon: "CAJA",
    saleDe: null,
    tipoRetiro: null,
    nota: null,
    confianza: 0.9,
    incluir: true,
    ...parcial,
  };
}

describe("aplicarCampo · corregir lo que ya estaba", () => {
  it("cambia un valor que el modelo leyó mal", () => {
    // El caso que hoy es imposible: leyó 45.000 donde decía 54.000.
    const r = aplicarCampo([linea()], 1, "valor", "54000", hoy);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lineas[0].valor).toBe(54000);
  });

  it("acepta el valor escrito como lo escribe un tendero", () => {
    const r = aplicarCampo([linea()], 1, "valor", "$ 54.000", hoy);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lineas[0].valor).toBe(54000);
  });

  it("cambia una fecha ya leída", () => {
    const r = aplicarCampo([linea()], 1, "fecha", "12/12/2026", hoy);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.lineas[0].fecha?.toISOString().slice(0, 10)).toBe("2026-12-12");
    }
  });

  it("cambia la descripción", () => {
    const r = aplicarCampo([linea()], 1, "descripcion", "Panadería La Espiga", hoy);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lineas[0].descripcion).toBe("Panadería La Espiga");
  });

  it("cambia la forma de pago por una opción válida", () => {
    const r = aplicarCampo([linea()], 1, "pagadoCon", "TRANSFERENCIA", hoy);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lineas[0].pagadoCon).toBe("TRANSFERENCIA");
  });

  it("cambia el tipo de la línea: lo que era gasto era retiro", () => {
    const r = aplicarCampo([linea()], 1, "tipo", "RETIRO", hoy);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lineas[0].tipo).toBe("RETIRO");
  });

  it("deja excluir una línea que no va", () => {
    const r = aplicarCampo([linea()], 1, "incluir", "no", hoy);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lineas[0].incluir).toBe(false);
  });

  it("no toca las demás líneas", () => {
    const dos = [linea(), linea({ orden: 2, valor: 12000 })];
    const r = aplicarCampo(dos, 1, "valor", "54000", hoy);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.lineas[1].valor).toBe(12000);
  });

  it("no muta la lista original", () => {
    const original = [linea()];
    aplicarCampo(original, 1, "valor", "54000", hoy);
    expect(original[0].valor).toBe(45000);
  });
});

describe("aplicarCampo · lo que no se puede hacer", () => {
  it("rechaza una línea que no existe", () => {
    const r = aplicarCampo([linea()], 7, "valor", "54000", hoy);
    expect(r.ok).toBe(false);
  });

  it("rechaza un valor que no es un número", () => {
    const r = aplicarCampo([linea()], 1, "valor", "más o menos", hoy);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.error).toMatch(/valor/i);
  });

  it("rechaza un valor que no es mayor a cero", () => {
    const r = aplicarCampo([linea()], 1, "valor", "0", hoy);
    expect(r.ok).toBe(false);
  });

  it("rechaza una fecha que no existe en el calendario", () => {
    const r = aplicarCampo([linea()], 1, "fecha", "31/02/2026", hoy);
    expect(r.ok).toBe(false);
  });

  it("rechaza una forma de pago inventada", () => {
    const r = aplicarCampo([linea()], 1, "pagadoCon", "BITCOIN", hoy);
    expect(r.ok).toBe(false);
  });

  it("rechaza una descripción vacía", () => {
    const r = aplicarCampo([linea()], 1, "descripcion", "   ", hoy);
    expect(r.ok).toBe(false);
  });
});

describe("camposDeLinea · qué se puede corregir en cada tipo", () => {
  it("un gasto ofrece su forma de pago y no de dónde sale", () => {
    const campos = camposDeLinea(linea({ tipo: "GASTO" }));
    expect(campos).toContain("pagadoCon");
    expect(campos).not.toContain("saleDe");
  });

  it("un retiro ofrece de dónde sale y su motivo", () => {
    const campos = camposDeLinea(linea({ tipo: "RETIRO" }));
    expect(campos).toContain("saleDe");
    expect(campos).toContain("tipoRetiro");
    expect(campos).not.toContain("pagadoCon");
  });

  it("un cierre ofrece la caja de apertura y el efectivo guardado", () => {
    const campos = camposDeLinea(linea({ tipo: "CIERRE" }));
    expect(campos).toContain("cajaApertura");
    expect(campos).toContain("efectivoGuardado");
  });

  it("todos los tipos dejan cambiar la fecha y el tipo", () => {
    for (const tipo of ["GASTO", "RETIRO", "CIERRE", "TRANSFERENCIA"] as const) {
      const campos = camposDeLinea(linea({ tipo }));
      expect(campos).toContain("fecha");
      expect(campos).toContain("tipo");
    }
  });

  it("solo ofrece campos que aplicarCampo sabe corregir", () => {
    for (const tipo of ["GASTO", "RETIRO", "CIERRE", "TRANSFERENCIA"] as const) {
      for (const campo of camposDeLinea(linea({ tipo }))) {
        expect(CAMPOS_CORREGIBLES).toContain(campo as CampoCorregible);
      }
    }
  });
});
