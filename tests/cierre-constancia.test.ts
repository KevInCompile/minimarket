import { describe, expect, it } from "vitest";
import { computeCierreDiario } from "../src/lib/calc";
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

describe("la etiqueta de un motivo desconocido", () => {
  it("lo dice en vez de quedar en blanco", () => {
    // La columna es texto libre en la base: un valor viejo o escrito a mano
    // no puede dejar el renglón vacío.
    expect(etiquetaMotivo("ROBO")).toBe("Motivo no reconocido");
    expect(etiquetaMotivo("")).toBe("Motivo no reconocido");
  });
});

describe("el descuadre que decide la constancia", () => {
  // La app tiene UNA definición de descuadre: la de computeCierreDiario. La
  // pantalla la usa para mostrar los campos y el servidor para exigirlos. Si
  // midieran distinto, el cierre se rechazaría pidiendo un motivo que nunca
  // se mostró. Por eso se llama a la función real y no a una copia.
  const descuadreReal = (efectivoRealContado: number | null) =>
    computeCierreDiario({
      cierre: {
        fecha: new Date("2026-12-13T00:00:00.000Z"),
        cajaApertura: 350000,
        cajaCierre: 860000,
        efectivoGuardado: 200000,
        efectivoRealContado,
      },
      // Un gasto de 20.000 pagado en efectivo: por eso el efectivo acumulado
      // del día no coincide con la caja al cierre.
      gastosDelDia: [
        {
          fecha: new Date("2026-12-13T00:00:00.000Z"),
          valor: 20000,
          pagadoCon: "EFECTIVO",
          proveedor: "Panadería",
        },
      ],
      retirosDelDia: [],
      transferenciaDia: 0,
      prevEfectivoAcumulado: 660000,
      prevTransferenciaAcumulado: 0,
    }).descuadre;

  it("un día con gastos no genera un falso faltante", () => {
    // El efectivo acumulado es 660.000 + 200.000 − 20.000 = 840.000. Contar
    // 840.000 cuadra, aunque la caja al cierre diga 860.000.
    expect(descuadreReal(840000)).toBe(0);
    expect(exigeConstancia(descuadreReal(840000))).toBe(false);
    // Medido contra la caja al cierre habría dado un faltante inventado.
    expect(840000 - 860000).not.toBe(0);
  });

  it("un faltante real sí pide constancia", () => {
    expect(descuadreReal(820000)).toBe(-20000);
    expect(exigeConstancia(descuadreReal(820000))).toBe(true);
  });

  it("sin conteo no se exige nada", () => {
    expect(descuadreReal(null)).toBeNull();
    expect(exigeConstancia(descuadreReal(null))).toBe(false);
  });
});
