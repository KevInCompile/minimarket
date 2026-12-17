import { describe, expect, it } from "vitest";
import {
  filtraMovimientos,
  totalesHistorial,
  unificaMovimientos,
  type Movimiento,
} from "../src/lib/historial";

const utc = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const fuentes = {
  gastos: [
    { id: "g1", fecha: utc("2026-12-13"), proveedor: "Postobón", nota: "Compra de bebidas", valor: 285000, pagadoCon: "EFECTIVO" as const, usuario: "Laura Castillo" },
  ],
  retiros: [
    { id: "r1", fecha: utc("2026-12-12"), concepto: "Arriendo", nota: null, valor: 900000, saleDe: "EFECTIVO" as const, usuario: "Kevin Barón" },
  ],
  transferencias: [
    { id: "t1", fecha: utc("2026-12-13"), total: 737000, usuario: "Kevin Barón" },
  ],
  cierres: [
    { id: "c1", fecha: utc("2026-12-11"), descuadre: -20000, usuario: "Laura Castillo" },
  ],
};

describe("unificaMovimientos", () => {
  it("junta los cuatro tipos en una sola lista", () => {
    expect(unificaMovimientos(fuentes)).toHaveLength(4);
  });

  it("ordena del más nuevo al más viejo", () => {
    const fechas = unificaMovimientos(fuentes).map((m) =>
      m.fecha.toISOString().slice(0, 10),
    );
    expect(fechas).toEqual([...fechas].sort().reverse());
  });

  it("un gasto es una salida y lleva su proveedor como detalle", () => {
    const g = unificaMovimientos(fuentes).find((m) => m.id === "g1")!;
    expect(g.tipo).toBe("GASTO");
    expect(g.direccion).toBe("salida");
    expect(g.concepto).toBe("Compra de bebidas");
    expect(g.detalle).toBe("Postobón");
  });

  it("un retiro sin nota usa su concepto como título", () => {
    const r = unificaMovimientos(fuentes).find((m) => m.id === "r1")!;
    expect(r.direccion).toBe("salida");
    expect(r.concepto).toBe("Arriendo");
  });

  it("una transferencia recibida es una entrada", () => {
    const t = unificaMovimientos(fuentes).find((m) => m.id === "t1")!;
    expect(t.direccion).toBe("entrada");
    expect(t.valor).toBe(737000);
  });

  it("un cierre no suma ni resta: solo cuenta lo que pasó", () => {
    const c = unificaMovimientos(fuentes).find((m) => m.id === "c1")!;
    expect(c.direccion).toBe("neutro");
  });

  it("cada movimiento sabe a qué página lleva", () => {
    for (const m of unificaMovimientos(fuentes)) {
      expect(m.href.startsWith("/")).toBe(true);
    }
  });

  it("sin nada devuelve una lista vacía", () => {
    expect(
      unificaMovimientos({ gastos: [], retiros: [], transferencias: [], cierres: [] }),
    ).toEqual([]);
  });
});

describe("totalesHistorial", () => {
  it("cuenta y separa entradas de salidas", () => {
    const t = totalesHistorial(unificaMovimientos(fuentes));
    expect(t.cantidad).toBe(4);
    expect(t.entradas).toBe(737000);
    // 285.000 del gasto + 900.000 del retiro
    expect(t.salidas).toBe(1185000);
  });

  it("el cierre no entra en ningún total", () => {
    const soloCierre = unificaMovimientos({
      gastos: [], retiros: [], transferencias: [], cierres: fuentes.cierres,
    });
    const t = totalesHistorial(soloCierre);
    expect(t.entradas).toBe(0);
    expect(t.salidas).toBe(0);
    expect(t.cantidad).toBe(1);
  });

  it("sin movimientos, todo en cero", () => {
    expect(totalesHistorial([])).toEqual({ cantidad: 0, entradas: 0, salidas: 0 });
  });
});

describe("filtraMovimientos", () => {
  const todos = unificaMovimientos(fuentes);

  it("sin filtros devuelve todo", () => {
    expect(filtraMovimientos(todos, {})).toHaveLength(4);
  });

  it("busca en el concepto, el detalle y el usuario", () => {
    expect(filtraMovimientos(todos, { texto: "bebidas" })).toHaveLength(1);
    expect(filtraMovimientos(todos, { texto: "postobón" })).toHaveLength(1);
    expect(filtraMovimientos(todos, { texto: "laura" })).toHaveLength(2);
  });

  it("la búsqueda ignora acentos y mayúsculas", () => {
    expect(filtraMovimientos(todos, { texto: "POSTOBON" })).toHaveLength(1);
    expect(filtraMovimientos(todos, { texto: "baron" })).toHaveLength(2);
  });

  it("filtra por tipo", () => {
    expect(filtraMovimientos(todos, { tipos: ["GASTO"] })).toHaveLength(1);
    expect(filtraMovimientos(todos, { tipos: ["GASTO", "RETIRO"] })).toHaveLength(2);
  });

  it("filtra por forma de pago, y lo que no la tiene queda afuera", () => {
    const soloEfectivo = filtraMovimientos(todos, { formasDePago: ["EFECTIVO"] });
    expect(soloEfectivo.map((m) => m.id).sort()).toEqual(["g1", "r1"]);
  });

  it("los filtros se combinan", () => {
    expect(
      filtraMovimientos(todos, { tipos: ["GASTO"], texto: "arriendo" }),
    ).toHaveLength(0);
  });
});
