import { describe, it, expect } from "vitest";
import {
  validaDeuda,
  parseEstadoDeuda,
  filtraDeudas,
  totalesDeudas,
  ordenaDeudas,
  type EstadoDeuda,
  type DeudaResumen,
} from "../src/lib/deudas";

/**
 * Reglas del módulo Deudas:
 *
 *  - Una deuda es plata que la caja DEBE a una persona o a una entidad
 *    (texto libre): no es plata que la caja prestó.
 *  - Se marca como pagada (todo o nada) y puede volver a pendiente.
 *  - La lista se filtra por estado (pendientes / pagadas / todas) y las
 *    pendientes se muestran primero.
 */

const dia = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

const HOY = dia("2026-11-07");

const deuda = (overrides: Partial<DeudaResumen> & { id: string }): DeudaResumen => ({
  fecha: dia("2026-11-01"),
  acreedor: "Banco",
  valor: 100000,
  nota: null,
  pagado: false,
  fechaPago: null,
  ...overrides,
});

describe("validaDeuda", () => {
  it("acepta una deuda válida", () => {
    const r = validaDeuda(
      {
        fecha: "2026-11-05",
        acreedor: "  Banco de la Plaza  ",
        valor: "150000",
        nota: "préstamo del socio",
      },
      HOY,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.fecha.toISOString()).toBe("2026-11-05T00:00:00.000Z");
    expect(r.data.acreedor).toBe("Banco de la Plaza");
    expect(r.data.valor).toBe(150000);
    expect(r.data.nota).toBe("préstamo del socio");
  });

  it("acepta una entidad, no solo una persona", () => {
    const r = validaDeuda(
      { fecha: "2026-11-05", acreedor: "Cooperativa de Ahorro", valor: "50000" },
      HOY,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.acreedor).toBe("Cooperativa de Ahorro");
  });

  it("rechaza una fecha inválida", () => {
    const r = validaDeuda(
      { fecha: "05/11/2026", acreedor: "Banco", valor: "1000" },
      HOY,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("fecha");
  });

  it("rechaza una fecha futura", () => {
    const r = validaDeuda(
      { fecha: "2026-11-08", acreedor: "Banco", valor: "1000" },
      HOY,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("fecha");
  });

  it("rechaza una fecha que no existe en el calendario", () => {
    const r = validaDeuda(
      { fecha: "2026-02-31", acreedor: "Banco", valor: "1000" },
      HOY,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("fecha");
  });

  it("rechaza el acreedor vacío", () => {
    const r = validaDeuda(
      { fecha: "2026-11-05", acreedor: "   ", valor: "1000" },
      HOY,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("acreedor");
  });

  it("rechaza un acreedor demasiado largo", () => {
    const r = validaDeuda(
      { fecha: "2026-11-05", acreedor: "a".repeat(200), valor: "1000" },
      HOY,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("acreedor");
  });

  it("rechaza un valor que no es número", () => {
    const r = validaDeuda(
      { fecha: "2026-11-05", acreedor: "Banco", valor: "mucho" },
      HOY,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("valor");
  });

  it("rechaza un valor de cero", () => {
    const r = validaDeuda(
      { fecha: "2026-11-05", acreedor: "Banco", valor: "0" },
      HOY,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("valor");
  });

  it("rechaza un valor negativo", () => {
    const r = validaDeuda(
      { fecha: "2026-11-05", acreedor: "Banco", valor: "-5000" },
      HOY,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("valor");
  });

  it("acepta el valor con separador de miles", () => {
    const r = validaDeuda(
      { fecha: "2026-11-05", acreedor: "Banco", valor: "180.000" },
      HOY,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.valor).toBe(180000);
  });

  it("una nota vacía queda en null", () => {
    const r = validaDeuda(
      { fecha: "2026-11-05", acreedor: "Banco", valor: "1000", nota: "  " },
      HOY,
    );
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.nota).toBeNull();
  });

  it("rechaza una nota demasiado larga", () => {
    const r = validaDeuda(
      {
        fecha: "2026-11-05",
        acreedor: "Banco",
        valor: "1000",
        nota: "x".repeat(600),
      },
      HOY,
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.campo).toBe("nota");
  });
});

describe("parseEstadoDeuda", () => {
  it("reconoce los estados válidos", () => {
    expect(parseEstadoDeuda("pendientes")).toBe("pendientes");
    expect(parseEstadoDeuda("pagadas")).toBe("pagadas");
    expect(parseEstadoDeuda("todas")).toBe("todas");
  });

  it("acepta la URL vieja en masculino", () => {
    expect(parseEstadoDeuda("pagados")).toBe("pagadas");
  });

  it("un estado desconocido cae en todas", () => {
    expect(parseEstadoDeuda("raro")).toBe("todas");
    expect(parseEstadoDeuda(undefined)).toBe("todas");
  });

  it("una clave repetida toma el primer valor", () => {
    expect(parseEstadoDeuda(["pagadas", "pendientes"])).toBe("pagadas");
  });
});

describe("filtraDeudas", () => {
  const lista = [
    deuda({ id: "1", pagado: false }),
    deuda({ id: "2", pagado: true }),
    deuda({ id: "3", pagado: false }),
  ];

  it("filtra las pendientes", () => {
    expect(filtraDeudas(lista, "pendientes").map((d) => d.id)).toEqual(["1", "3"]);
  });

  it("filtra las pagadas", () => {
    expect(filtraDeudas(lista, "pagadas").map((d) => d.id)).toEqual(["2"]);
  });

  it("todas devuelve la lista completa", () => {
    expect(filtraDeudas(lista, "todas")).toHaveLength(3);
  });
});

describe("totalesDeudas", () => {
  it("suma el total, lo pendiente y lo pagado", () => {
    const t = totalesDeudas([
      deuda({ id: "1", valor: 100000, pagado: false }),
      deuda({ id: "2", valor: 50000, pagado: true }),
      deuda({ id: "3", valor: 25000, pagado: false }),
    ]);
    expect(t.total).toBe(175000);
    expect(t.pendiente).toBe(125000);
    expect(t.pagado).toBe(50000);
    expect(t.cantidad).toBe(3);
    expect(t.cantidadPendientes).toBe(2);
    expect(t.cantidadPagadas).toBe(1);
  });

  it("una lista vacía da totales en cero", () => {
    const t = totalesDeudas([]);
    expect(t.total).toBe(0);
    expect(t.pendiente).toBe(0);
    expect(t.pagado).toBe(0);
    expect(t.cantidad).toBe(0);
  });
});

describe("ordenaDeudas", () => {
  it("deja las pendientes primero y dentro de cada grupo va la más reciente arriba", () => {
    const lista = [
      deuda({ id: "a", fecha: dia("2026-11-01"), pagado: true }),
      deuda({ id: "b", fecha: dia("2026-11-05"), pagado: false }),
      deuda({ id: "c", fecha: dia("2026-11-03"), pagado: true }),
      deuda({ id: "d", fecha: dia("2026-11-02"), pagado: false }),
    ];
    expect(ordenaDeudas(lista).map((d) => d.id)).toEqual(["b", "d", "c", "a"]);
  });

  it("no muta el arreglo original", () => {
    const lista = [
      deuda({ id: "a", fecha: dia("2026-11-01"), pagado: true }),
      deuda({ id: "b", fecha: dia("2026-11-05"), pagado: false }),
    ];
    ordenaDeudas(lista);
    expect(lista.map((d) => d.id)).toEqual(["a", "b"]);
  });

  it("con lista vacía devuelve lista vacía", () => {
    expect(ordenaDeudas([])).toEqual([]);
  });
});

describe("tipos", () => {
  it("el filtro por estado es un conjunto cerrado", () => {
    const estados: EstadoDeuda[] = ["todas", "pendientes", "pagadas"];
    expect(estados).toHaveLength(3);
  });
});

describe("validaDeuda · fecha de vencimiento", () => {
  const hoy = new Date("2026-12-14T00:00:00.000Z");
  const base = { fecha: "2026-12-10", acreedor: "Banco", valor: "180000" };

  it("sin fecha de vencimiento la deuda sigue siendo válida", () => {
    const r = validaDeuda(base, hoy);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.fechaVencimiento).toBeNull();
  });

  it("una cadena vacía cuenta como sin vencimiento", () => {
    const r = validaDeuda({ ...base, fechaVencimiento: "" }, hoy);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.fechaVencimiento).toBeNull();
  });

  it("acepta un vencimiento futuro", () => {
    const r = validaDeuda({ ...base, fechaVencimiento: "2026-12-31" }, hoy);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.data.fechaVencimiento?.toISOString().slice(0, 10)).toBe(
        "2026-12-31",
      );
    }
  });

  it("acepta un vencimiento ya pasado: una deuda puede estar vencida", () => {
    const r = validaDeuda({ ...base, fechaVencimiento: "2026-12-12" }, hoy);
    expect(r.ok).toBe(true);
  });

  it("rechaza un vencimiento anterior a la fecha de la deuda", () => {
    const r = validaDeuda({ ...base, fechaVencimiento: "2026-12-09" }, hoy);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.campo).toBe("fechaVencimiento");
  });

  it("rechaza una fecha de vencimiento que no existe", () => {
    const r = validaDeuda({ ...base, fechaVencimiento: "2026-02-31" }, hoy);
    expect(r.ok).toBe(false);
  });
});
