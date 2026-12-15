import { describe, expect, it } from "vitest";
import {
  faltantesDeLinea,
  camposFaltantes,
  proximaDuda,
  textoDeDuda,
  type LineaNormalizada,
} from "../src/lib/ingesta";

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

describe("camposFaltantes", () => {
  it("una línea completa no tiene faltantes", () => {
    expect(camposFaltantes(linea())).toEqual([]);
  });

  it("pide el valor cuando no se leyó", () => {
    expect(camposFaltantes(linea({ valor: null }))).toContain("valor");
  });

  it("un valor en cero cuenta como faltante", () => {
    expect(camposFaltantes(linea({ valor: 0 }))).toContain("valor");
  });

  it("a un gasto le pide con qué se pagó", () => {
    expect(camposFaltantes(linea({ pagadoCon: null }))).toContain("pagadoCon");
  });

  it("a un retiro le pide de dónde sale", () => {
    expect(
      camposFaltantes(linea({ tipo: "RETIRO", saleDe: null })),
    ).toContain("saleDe");
  });

  it("a un cierre le pide el efectivo guardado", () => {
    expect(
      camposFaltantes(linea({ tipo: "CIERRE", efectivoGuardado: null })),
    ).toContain("efectivoGuardado");
  });

  it("coincide con faltantesDeLinea: las dos ven lo mismo", () => {
    // Si una pregunta y la otra no, el bot pide un dato que la validación no
    // exige, o carga algo que después rebota al confirmar.
    const casos = [
      linea(),
      linea({ valor: null }),
      linea({ fecha: null }),
      linea({ pagadoCon: null }),
      linea({ tipo: "RETIRO", saleDe: null }),
      linea({ tipo: "RETIRO", descripcion: "" }),
      linea({ tipo: "CIERRE", efectivoGuardado: null }),
    ];
    for (const l of casos) {
      expect(camposFaltantes(l).length).toBe(faltantesDeLinea(l).length);
    }
  });
});

describe("proximaDuda", () => {
  it("sin faltantes no hay duda", () => {
    expect(proximaDuda([linea()])).toBeNull();
  });

  it("devuelve la primera línea con un hueco, con su campo", () => {
    const d = proximaDuda([linea(), linea({ orden: 2, valor: null })]);
    expect(d).toEqual({ linea: 2, campo: "valor" });
  });

  it("una duda a la vez, aunque falten varias", () => {
    const d = proximaDuda([linea({ valor: null, pagadoCon: null })]);
    expect(d?.linea).toBe(1);
    // Devuelve una sola: el bot pregunta de a una.
    expect(typeof d?.campo).toBe("string");
  });

  it("salta las líneas excluidas", () => {
    const d = proximaDuda([
      linea({ valor: null, incluir: false }),
      linea({ orden: 2, pagadoCon: null }),
    ]);
    expect(d).toEqual({ linea: 2, campo: "pagadoCon" });
  });
});

describe("textoDeDuda", () => {
  it("pregunta corto y en español neutro", () => {
    const t = textoDeDuda(linea({ valor: null }), "valor");
    expect(t.length).toBeLessThan(120);
    expect(t).not.toMatch(/\bvos\b|tocá|escribí/);
  });

  it("nombra de qué línea habla", () => {
    expect(textoDeDuda(linea({ orden: 3, valor: null }), "valor")).toContain("3");
  });
});
