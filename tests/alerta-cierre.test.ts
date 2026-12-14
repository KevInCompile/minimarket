import { describe, expect, it } from "vitest";
import {
  conteoDescuadra,
  diaDespuesUTC,
  diasAbiertos,
  hayDiaAbierto,
} from "../src/lib/alerta-cierre";

describe("aviso de cierre", () => {
  it("marca descuadre solo cuando el conteo no es el efectivo acumulado", () => {
    expect(conteoDescuadra(100, 100)).toBe(false);
    expect(conteoDescuadra(90, 100)).toBe(true);
    expect(conteoDescuadra(null, 100)).toBe(false);
  });

  it("un día con movimiento y sin cierre queda abierto", () => {
    expect(hayDiaAbierto(["2026-12-02", "2026-12-04"], ["2026-12-04"])).toBe(
      true,
    );
    expect(hayDiaAbierto(["2026-12-04"], ["2026-12-04"])).toBe(false);
  });

  it("el día siguiente cae en la medianoche UTC", () => {
    const siguiente = diaDespuesUTC(new Date("2026-12-04T00:00:00.000Z"));
    expect(siguiente.toISOString()).toBe("2026-12-05T00:00:00.000Z");
  });
});

describe("diasAbiertos", () => {
  it("devuelve los dias con movimiento que no tienen cierre", () => {
    expect(
      diasAbiertos(["2026-12-01", "2026-12-02", "2026-12-03"], ["2026-12-02"]),
    ).toEqual(["2026-12-03", "2026-12-01"]);
  });

  it("no repite un dia que aparece en varios movimientos", () => {
    expect(diasAbiertos(["2026-12-01", "2026-12-01"], [])).toEqual([
      "2026-12-01",
    ]);
  });

  it("los devuelve del mas reciente al mas viejo", () => {
    expect(diasAbiertos(["2026-12-01", "2026-12-10"], [])).toEqual([
      "2026-12-10",
      "2026-12-01",
    ]);
  });

  it("sin dias abiertos devuelve vacio", () => {
    expect(diasAbiertos(["2026-12-01"], ["2026-12-01"])).toEqual([]);
  });

  it("hayDiaAbierto sigue coincidiendo con diasAbiertos", () => {
    const casos: [string[], string[]][] = [
      [["2026-12-01"], []],
      [["2026-12-01"], ["2026-12-01"]],
      [[], []],
    ];
    for (const [mov, cerrados] of casos) {
      expect(hayDiaAbierto(mov, cerrados)).toBe(diasAbiertos(mov, cerrados).length > 0);
    }
  });
});
