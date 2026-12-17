import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Prueba estructural del filtro por rol del historial.
 *
 * La propiedad que importa es que un cajero nunca reciba retiros: su página
 * los tiene prohibidos. Eso se cumple no consultándolos, no escondiéndolos
 * después, porque lo que se consulta viaja al navegador.
 *
 * Este test lee el código y falla si esa condición desaparece o si alguna de
 * las cuatro consultas deja de filtrar por tienda.
 */
const FUENTE = readFileSync(
  join(import.meta.dirname, "..", "src", "server", "historial.ts"),
  "utf8",
);

describe("historial · filtro por rol", () => {
  it("los retiros se consultan solo si es administrador", () => {
    expect(FUENTE).toMatch(/esAdmin[\s\S]{0,80}prisma\.retiro\.findMany/);
  });

  it("no hay otra consulta de retiros sin esa condición", () => {
    const consultas = FUENTE.match(/prisma\.retiro\./g) ?? [];
    expect(consultas).toHaveLength(1);
  });

  it("las cuatro consultas filtran por tienda", () => {
    for (const modelo of [
      "gasto",
      "retiro",
      "transferenciaDia",
      "cierreDiario",
    ]) {
      const i = FUENTE.indexOf(`prisma.${modelo}.findMany`);
      expect(i, `falta la consulta de ${modelo}`).toBeGreaterThan(-1);
      // El where de cada consulta tiene que nombrar la tienda.
      expect(FUENTE.slice(i, i + 120)).toContain("tiendaId");
    }
  });
});
