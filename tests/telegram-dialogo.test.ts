import { describe, expect, it } from "vitest";
import {
  botonesDeCampos,
  botonesDeCierre,
  botonesDeLineas,
  leerAccion,
  mensajeLeido,
  pasoDeDuda,
  type Boton,
} from "../src/lib/telegram-dialogo";
import type { LineaNormalizada } from "../src/lib/ingesta";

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

const ID = "cmx9aw30p0001ofat1cr0g7ez";
const planos = (filas: Boton[][]) => filas.flat();

describe("leerAccion", () => {
  it("entiende cada botón que el bot manda", () => {
    expect(leerAccion(`cargar:${ID}`)).toEqual({ tipo: "cargar", borradorId: ID });
    expect(leerAccion(`linea:${ID}:2`)).toEqual({
      tipo: "linea",
      borradorId: ID,
      linea: 2,
    });
    expect(leerAccion(`campo:${ID}:2:valor`)).toEqual({
      tipo: "campo",
      borradorId: ID,
      linea: 2,
      campo: "valor",
    });
    expect(leerAccion(`opcion:${ID}:TRANSFERENCIA`)).toEqual({
      tipo: "opcion",
      borradorId: ID,
      valor: "TRANSFERENCIA",
    });
  });

  it("rechaza basura en vez de adivinar", () => {
    expect(leerAccion("")).toBeNull();
    expect(leerAccion("cargar")).toBeNull();
    expect(leerAccion(`campo:${ID}:2:inventado`)).toBeNull();
    expect(leerAccion(`linea:${ID}:cero`)).toBeNull();
  });
});

describe("todo botón que se manda se puede leer de vuelta", () => {
  // Un botón que el bot dibuja y después no entiende es un callejón: el
  // tendero toca y no pasa nada.
  const casos: Boton[][] = [
    planos(botonesDeCierre(ID)),
    planos(botonesDeLineas(ID, [linea(), linea({ orden: 2 })])),
    planos(botonesDeCampos(ID, linea(), 1)),
    planos(botonesDeCampos(ID, linea({ tipo: "RETIRO" }), 1)),
    planos(botonesDeCampos(ID, linea({ tipo: "CIERRE" }), 1)),
    planos(pasoDeDuda(ID, linea({ pagadoCon: null }), { linea: 1, campo: "pagadoCon" }).botones),
    planos(pasoDeDuda(ID, linea({ valor: null }), { linea: 1, campo: "valor" }).botones),
  ];

  it.each(casos.map((c, i) => [i, c] as const))("grupo %i", (_i, botones) => {
    expect(botones.length).toBeGreaterThan(0);
    for (const b of botones) {
      expect(leerAccion(b.data)).not.toBeNull();
      // Telegram corta el callback_data a 64 bytes.
      expect(Buffer.byteLength(b.data, "utf8")).toBeLessThanOrEqual(64);
      expect(b.texto.trim().length).toBeGreaterThan(0);
    }
  });
});

describe("pasoDeDuda", () => {
  it("un campo con opciones se resuelve tocando, sin escribir", () => {
    const paso = pasoDeDuda(ID, linea({ pagadoCon: null }), {
      linea: 1,
      campo: "pagadoCon",
    });
    const datas = planos(paso.botones).map((b) => b.data);
    expect(datas).toContain(`opcion:${ID}:CAJA`);
    expect(datas).toContain(`opcion:${ID}:TRANSFERENCIA`);
    expect(paso.texto).not.toContain("Escriba");
  });

  it("un valor se escribe, pero sin número de línea ni formato", () => {
    const paso = pasoDeDuda(ID, linea({ valor: null }), { linea: 1, campo: "valor" });
    expect(paso.texto).toContain("Escriba solo el dato.");
    expect(paso.texto).not.toMatch(/2 45000|número de la línea/);
  });

  it("las opciones se leen en español, no como enum", () => {
    const paso = pasoDeDuda(ID, linea({ tipo: "RETIRO", tipoRetiro: null }), {
      linea: 1,
      campo: "tipoRetiro",
    });
    const textos = planos(paso.botones).map((b) => b.texto);
    expect(textos).toContain("Retiro personal");
    expect(textos).toContain("Nómina");
    expect(textos).not.toContain("RETIRO_PERSONAL");
  });

  it("reparte las opciones en varias filas", () => {
    const paso = pasoDeDuda(ID, linea({ tipo: "RETIRO", tipoRetiro: null }), {
      linea: 1,
      campo: "tipoRetiro",
    });
    expect(paso.botones.length).toBeGreaterThan(2);
    for (const fila of paso.botones) expect(fila.length).toBeLessThanOrEqual(2);
  });
});

describe("mensajeLeido", () => {
  it("es corto y dice cuánto falta", () => {
    expect(mensajeLeido(4, 2)).toBe("Leí 4 renglones. Me faltan 2 datos.");
    expect(mensajeLeido(1, 1)).toBe("Leí 1 renglón. Me falta un dato.");
    expect(mensajeLeido(3, 0)).toBe("Leí 3 renglones. No me falta ningún dato.");
  });

  it("nunca vuelca instrucciones de formato", () => {
    expect(mensajeLeido(9, 3)).not.toMatch(/Ejemplo|línea y el dato/);
    expect(mensajeLeido(9, 3).length).toBeLessThan(80);
  });
});
