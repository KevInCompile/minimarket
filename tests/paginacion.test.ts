import { describe, expect, it } from "vitest";
import {
  clampPagina,
  hrefConPagina,
  hrefExportar,
  parsePagina,
} from "../src/lib/paginacion";

describe("paginación", () => {
  it("ignora una página que no es un entero positivo", () => {
    expect(parsePagina(undefined)).toBe(1);
    expect(parsePagina("0")).toBe(1);
    expect(parsePagina("3")).toBe(3);
    expect(parsePagina(["4", "9"])).toBe(4);
  });

  it("no se pasa de la última página", () => {
    expect(clampPagina(9, 100, 40)).toBe(3);
    expect(clampPagina(1, 0, 40)).toBe(1);
  });

  it("arma el enlace sin perder los otros filtros", () => {
    expect(
      hrefConPagina("/gastos", { mes: "2026-12", pagina: "4", q: "pan" }, 2),
    ).toBe("/gastos?mes=2026-12&q=pan&pagina=2");
    expect(hrefConPagina("/gastos", { mes: "2026-12" }, 1)).toBe(
      "/gastos?mes=2026-12",
    );
  });

  it("el CSV usa el mismo periodo y no la página", () => {
    expect(hrefExportar("gastos", { mes: "2026-12", pagina: "2" })).toBe(
      "/api/exportar?mes=2026-12&archivo=gastos",
    );
  });
});
