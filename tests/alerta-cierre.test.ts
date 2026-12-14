import { describe, expect, it } from "vitest";
import {
  conteoDescuadra,
  diaDespuesUTC,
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
