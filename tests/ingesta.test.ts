import { describe, it, expect } from "vitest";
import {
  parsearValorCOP,
  parsearFechaIngesta,
  normalizaTipo,
  normalizaPagadoCon,
  normalizaSaleDe,
  normalizaTipoRetiro,
  normalizaLectura,
  resumenLineas,
  UMBRAL_CONFIANZA,
} from "../src/lib/ingesta";
import { PROMPT_LECTURA, extraeJSON } from "../src/lib/vision/lector";
import { toISODate } from "../src/lib/dates";

const HOY = new Date(Date.UTC(2026, 11, 4)); // 4 de diciembre de 2026

describe("parsearValorCOP", () => {
  it("lee los formatos que aparecen en una factura colombiana", () => {
    expect(parsearValorCOP("45.000")).toBe(45000);
    expect(parsearValorCOP("$ 45.000")).toBe(45000);
    expect(parsearValorCOP("45,000")).toBe(45000);
    expect(parsearValorCOP("45000")).toBe(45000);
    expect(parsearValorCOP("COP 45.000")).toBe(45000);
    expect(parsearValorCOP(45000)).toBe(45000);
  });

  it("redondea los centavos a pesos enteros", () => {
    expect(parsearValorCOP("45.000,50")).toBe(45001);
    expect(parsearValorCOP("45.000,20")).toBe(45000);
  });

  it("devuelve null cuando no se pudo leer, para no confundirlo con cero", () => {
    expect(parsearValorCOP("")).toBeNull();
    expect(parsearValorCOP(null)).toBeNull();
    expect(parsearValorCOP(undefined)).toBeNull();
    expect(parsearValorCOP("abc")).toBeNull();
    expect(parsearValorCOP("$")).toBeNull();
    expect(parsearValorCOP(0)).toBeNull();
    expect(parsearValorCOP("0")).toBeNull();
    expect(parsearValorCOP(-500)).toBeNull();
  });
});

describe("parsearFechaIngesta", () => {
  it("acepta ISO y el formato día/mes/año colombiano", () => {
    expect(toISODate(parsearFechaIngesta("2026-12-04", HOY)!)).toBe("2026-12-04");
    expect(toISODate(parsearFechaIngesta("04/12/2026", HOY)!)).toBe("2026-12-04");
    expect(toISODate(parsearFechaIngesta("4-12-2026", HOY)!)).toBe("2026-12-04");
    expect(toISODate(parsearFechaIngesta("04/12/26", HOY)!)).toBe("2026-12-04");
  });

  it("devuelve null cuando no hay fecha legible", () => {
    expect(parsearFechaIngesta("", HOY)).toBeNull();
    expect(parsearFechaIngesta(null, HOY)).toBeNull();
    expect(parsearFechaIngesta("ayer", HOY)).toBeNull();
    expect(parsearFechaIngesta("31/02/2026", HOY)).toBeNull();
  });

  it("rechaza una fecha muy futura (más de un día)", () => {
    expect(parsearFechaIngesta("05/12/2026", HOY)).not.toBeNull(); // mañana pasa
    expect(parsearFechaIngesta("10/12/2026", HOY)).toBeNull();
  });
});

describe("normalizadores de enums", () => {
  it("mapea el tipo de registro", () => {
    expect(normalizaTipo("gasto")).toBe("GASTO");
    expect(normalizaTipo("Compra")).toBe("GASTO");
    expect(normalizaTipo("RETIRO")).toBe("RETIRO");
    expect(normalizaTipo("transferencia")).toBe("TRANSFERENCIA");
    expect(normalizaTipo("nequi")).toBe("TRANSFERENCIA");
    expect(normalizaTipo("cualquier cosa")).toBeNull();
    expect(normalizaTipo(undefined)).toBeNull();
  });

  it("mapea pagadoCon aunque venga con acentos o frases", () => {
    expect(normalizaPagadoCon("caja")).toBe("CAJA");
    expect(normalizaPagadoCon("Caja del día")).toBe("CAJA");
    expect(normalizaPagadoCon("efectivo")).toBe("EFECTIVO");
    expect(normalizaPagadoCon("transferencia")).toBe("TRANSFERENCIA");
    expect(normalizaPagadoCon("nequi")).toBe("TRANSFERENCIA");
    expect(normalizaPagadoCon("tarjeta")).toBeNull();
  });

  it("mapea saleDe", () => {
    expect(normalizaSaleDe("efectivo")).toBe("EFECTIVO");
    expect(normalizaSaleDe("caja")).toBe("CAJA");
    expect(normalizaSaleDe("nequi")).toBe("TRANSFERENCIA");
    expect(normalizaSaleDe("")).toBeNull();
  });

  it("mapea el tipo de retiro y cae en OTRO cuando no reconoce el texto", () => {
    expect(normalizaTipoRetiro("arriendo")).toBe("ARRIENDO");
    expect(normalizaTipoRetiro("Nómina")).toBe("NOMINA");
    expect(normalizaTipoRetiro("servicios públicos")).toBe("SERVICIOS");
    expect(normalizaTipoRetiro("impuestos")).toBe("IMPUESTOS");
    expect(normalizaTipoRetiro("algo raro")).toBe("OTRO");
    expect(normalizaTipoRetiro("")).toBeNull();
    expect(normalizaTipoRetiro(undefined)).toBeNull();
  });
});

const CRUDA_LIMPIA = {
  resumen: "Factura de Bavaria",
  lineas: [
    {
      tipo: "gasto",
      fecha: "04/12/2026",
      descripcion: "Bavaria",
      valor: "45.000",
      pagadoCon: "caja",
      confianza: 95,
    },
  ],
  preguntas: [],
};

describe("normalizaLectura", () => {
  it("deja una lectura completa lista para confirmar, sin preguntas", () => {
    const n = normalizaLectura(CRUDA_LIMPIA, HOY);

    expect(n.estado).toBe("PENDIENTE");
    expect(n.preguntas).toEqual([]);
    expect(n.lineas).toHaveLength(1);
    expect(n.lineas[0]).toMatchObject({
      orden: 0,
      tipo: "GASTO",
      descripcion: "Bavaria",
      valor: 45000,
      pagadoCon: "CAJA",
      saleDe: null,
      tipoRetiro: null,
      confianza: 95,
      incluir: true,
    });
    expect(toISODate(n.lineas[0].fecha!)).toBe("2026-12-04");
  });

  it("descarta la línea cuyo tipo no reconoce y lo pregunta", () => {
    const n = normalizaLectura(
      { ...CRUDA_LIMPIA, lineas: [{ tipo: "donación", valor: "1000", confianza: 90 }] },
      HOY,
    );

    expect(n.lineas).toHaveLength(0);
    expect(n.estado).toBe("NECESITA_DATOS");
    expect(n.preguntas.join(" ")).toContain("donación");
  });

  it("un gasto sin forma de pago queda en CAJA pero lo pregunta, nunca en silencio", () => {
    const n = normalizaLectura(
      {
        ...CRUDA_LIMPIA,
        lineas: [{ tipo: "gasto", fecha: "04/12/2026", descripcion: "Bavaria", valor: "45.000", confianza: 95 }],
      },
      HOY,
    );

    expect(n.lineas[0].pagadoCon).toBe("CAJA");
    expect(n.estado).toBe("NECESITA_DATOS");
    expect(n.preguntas.some((p) => /pag/i.test(p))).toBe(true);
  });

  it("un retiro sin saleDe queda en null y lo pregunta; el tipo cae en OTRO", () => {
    const n = normalizaLectura(
      {
        ...CRUDA_LIMPIA,
        lineas: [{ tipo: "retiro", fecha: "04/12/2026", descripcion: "Pago arriendo", valor: "900.000", confianza: 90 }],
      },
      HOY,
    );

    expect(n.lineas[0]).toMatchObject({
      tipo: "RETIRO",
      saleDe: null,
      tipoRetiro: "ARRIENDO",
      pagadoCon: null,
    });
    expect(n.preguntas.some((p) => /de d[óo]nde sale/i.test(p))).toBe(true);
  });

  it("una transferencia solo conserva fecha, valor y nota", () => {
    const n = normalizaLectura(
      {
        ...CRUDA_LIMPIA,
        lineas: [
          {
            tipo: "transferencia",
            fecha: "04/12/2026",
            descripcion: "Nequi del día",
            valor: "120.000",
            pagadoCon: "caja",
            saleDe: "efectivo",
            nota: "comprobante",
            confianza: 90,
          },
        ],
      },
      HOY,
    );

    expect(n.lineas[0]).toMatchObject({
      tipo: "TRANSFERENCIA",
      valor: 120000,
      pagadoCon: null,
      saleDe: null,
      tipoRetiro: null,
      nota: "comprobante",
    });
  });

  it("mantiene la línea sin valor y pregunta cuánto fue", () => {
    const n = normalizaLectura(
      {
        ...CRUDA_LIMPIA,
        lineas: [{ tipo: "gasto", fecha: "04/12/2026", descripcion: "Bavaria", pagadoCon: "caja", confianza: 90 }],
      },
      HOY,
    );

    expect(n.lineas).toHaveLength(1);
    expect(n.lineas[0].valor).toBeNull();
    expect(n.preguntas.some((p) => /valor/i.test(p))).toBe(true);
  });

  it("pregunta por la fecha y por la descripción faltantes, sin inventarlas", () => {
    const n = normalizaLectura(
      { ...CRUDA_LIMPIA, lineas: [{ tipo: "gasto", valor: "45.000", pagadoCon: "caja", confianza: 90 }] },
      HOY,
    );

    expect(n.lineas[0].fecha).toBeNull();
    expect(n.lineas[0].descripcion).toBe("");
    expect(n.preguntas.some((p) => /fecha/i.test(p))).toBe(true);
    expect(n.preguntas.some((p) => /proveedor|descripci[óo]n/i.test(p))).toBe(true);
  });

  it("pregunta cuando la confianza del modelo está por debajo del umbral", () => {
    const baja = normalizaLectura(
      {
        ...CRUDA_LIMPIA,
        lineas: [{ ...CRUDA_LIMPIA.lineas[0], confianza: UMBRAL_CONFIANZA - 1 }],
      },
      HOY,
    );
    expect(baja.estado).toBe("NECESITA_DATOS");
    expect(baja.preguntas.some((p) => /seguro|revis/i.test(p))).toBe(true);

    const justo = normalizaLectura(
      { ...CRUDA_LIMPIA, lineas: [{ ...CRUDA_LIMPIA.lineas[0], confianza: UMBRAL_CONFIANZA }] },
      HOY,
    );
    expect(justo.preguntas).toEqual([]);
  });

  it("acota la confianza a 0..100 y usa 0 cuando el modelo no la informó", () => {
    const n = normalizaLectura(
      {
        ...CRUDA_LIMPIA,
        lineas: [
          { ...CRUDA_LIMPIA.lineas[0], confianza: 999 },
          { ...CRUDA_LIMPIA.lineas[0], confianza: -5 },
          { ...CRUDA_LIMPIA.lineas[0], confianza: undefined },
        ],
      },
      HOY,
    );

    expect(n.lineas.map((l) => l.confianza)).toEqual([100, 0, 0]);
  });

  it("numera las preguntas por línea (1-based) y no las repite", () => {
    const n = normalizaLectura(
      {
        ...CRUDA_LIMPIA,
        lineas: [
          { tipo: "gasto", descripcion: "Bavaria", pagadoCon: "caja", fecha: "04/12/2026", confianza: 90 },
          { tipo: "gasto", descripcion: "Postobón", pagadoCon: "caja", fecha: "04/12/2026", confianza: 90 },
        ],
      },
      HOY,
    );

    expect(n.preguntas.some((p) => p.startsWith("Línea 1:"))).toBe(true);
    expect(n.preguntas.some((p) => p.startsWith("Línea 2:"))).toBe(true);
    expect(new Set(n.preguntas).size).toBe(n.preguntas.length);
  });

  it("arrastra las preguntas que trajo el modelo", () => {
    const n = normalizaLectura({ ...CRUDA_LIMPIA, preguntas: ["¿La foto es de hoy?"] }, HOY);
    expect(n.preguntas).toContain("¿La foto es de hoy?");
    expect(n.estado).toBe("NECESITA_DATOS");
  });

  it("sin líneas usables el estado es NECESITA_DATOS", () => {
    const n = normalizaLectura({ resumen: "borroso", lineas: [], preguntas: [] }, HOY);
    expect(n.lineas).toEqual([]);
    expect(n.estado).toBe("NECESITA_DATOS");
  });
});

describe("resumenLineas", () => {
  it("arma una línea por registro propuesto", () => {
    const n = normalizaLectura(CRUDA_LIMPIA, HOY);
    const texto = resumenLineas(n.lineas);

    expect(texto).toContain("1.");
    expect(texto).toContain("Bavaria");
    expect(texto).toContain("45.000");
  });

  it("marca el valor pendiente en vez de mostrar cero", () => {
    const n = normalizaLectura(
      { ...CRUDA_LIMPIA, lineas: [{ tipo: "retiro", descripcion: "Arriendo", saleDe: "efectivo", confianza: 90 }] },
      HOY,
    );

    expect(resumenLineas(n.lineas)).toContain("pendiente");
  });
});

describe("prompt de lectura", () => {
  it("le prohíbe al modelo inventar datos y le exige preguntar", () => {
    expect(PROMPT_LECTURA.toLowerCase()).toContain("no inventes");
    expect(PROMPT_LECTURA.toLowerCase()).toContain("pregunta");
    expect(PROMPT_LECTURA).toContain("JSON");
  });
});

describe("extraeJSON", () => {
  it("lee un JSON pelado", () => {
    expect(extraeJSON('{"a":1}')).toEqual({ a: 1 });
  });

  it("tolera bloques de código y prosa alrededor", () => {
    expect(extraeJSON('Claro:\n```json\n{"a":1}\n```\nListo')).toEqual({ a: 1 });
    expect(extraeJSON('Esto es lo que vi: {"a":[1,2]} y nada más')).toEqual({ a: [1, 2] });
  });

  it("falla con un mensaje en español cuando no hay JSON", () => {
    expect(() => extraeJSON("no pude leer la foto")).toThrowError(/JSON/i);
  });
});
