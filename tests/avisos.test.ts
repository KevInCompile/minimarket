import { describe, expect, it } from "vitest";
import {
  DIAS_AVISO_VENCIMIENTO,
  type Aviso,
  avisoVisiblePara,
  claveAviso,
  construyeAvisos,
  cuentaNoLeidos,
  esClaveValida,
  estadoVencimiento,
  marcaLeidos,
  ordenaAvisos,
  filtraPorRol,
} from "../src/lib/avisos";

const utc = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

function aviso(parcial: Partial<Aviso> & Pick<Aviso, "clave" | "tipo">): Aviso {
  return {
    titulo: "Título",
    detalle: "Detalle",
    fecha: utc("2026-12-01"),
    href: "/",
    leido: false,
    ...parcial,
  };
}

describe("claveAviso", () => {
  it("es determinista: el mismo hecho da la misma clave", () => {
    expect(claveAviso("DESCUADRE", "cierre-123")).toBe(
      claveAviso("DESCUADRE", "cierre-123"),
    );
  });

  it("distingue hechos distintos del mismo tipo", () => {
    expect(claveAviso("DESCUADRE", "cierre-123")).not.toBe(
      claveAviso("DESCUADRE", "cierre-456"),
    );
  });

  it("distingue tipos distintos sobre el mismo id", () => {
    expect(claveAviso("DEUDA_VENCIDA", "deuda-1")).not.toBe(
      claveAviso("DEUDA_POR_VENCER", "deuda-1"),
    );
  });
});

describe("avisoVisiblePara", () => {
  it("el cajero solo ve los borradores sin confirmar", () => {
    expect(avisoVisiblePara("BORRADORES", "CAJERO")).toBe(true);
    expect(avisoVisiblePara("CIERRE_ABIERTO", "CAJERO")).toBe(false);
    expect(avisoVisiblePara("DESCUADRE", "CAJERO")).toBe(false);
    expect(avisoVisiblePara("DEUDA_VENCIDA", "CAJERO")).toBe(false);
    expect(avisoVisiblePara("DEUDA_POR_VENCER", "CAJERO")).toBe(false);
  });

  it("el admin ve todos los tipos", () => {
    for (const tipo of [
      "BORRADORES",
      "CIERRE_ABIERTO",
      "DESCUADRE",
      "DEUDA_VENCIDA",
      "DEUDA_POR_VENCER",
    ] as const) {
      expect(avisoVisiblePara(tipo, "ADMIN")).toBe(true);
    }
  });
});

describe("filtraPorRol", () => {
  it("le saca al cajero lo que el proxy ya le prohíbe ver", () => {
    const lista = [
      aviso({ clave: "a", tipo: "BORRADORES" }),
      aviso({ clave: "b", tipo: "DESCUADRE" }),
      aviso({ clave: "c", tipo: "DEUDA_VENCIDA" }),
    ];
    expect(filtraPorRol(lista, "CAJERO").map((a) => a.clave)).toEqual(["a"]);
    expect(filtraPorRol(lista, "ADMIN")).toHaveLength(3);
  });
});

describe("estadoVencimiento", () => {
  const hoy = utc("2026-12-14");

  it("una deuda sin fecha de vencimiento nunca avisa", () => {
    expect(estadoVencimiento(null, hoy)).toBe("sin-fecha");
  });

  it("vencida cuando la fecha ya pasó", () => {
    expect(estadoVencimiento(utc("2026-12-13"), hoy)).toBe("vencida");
  });

  it("por vencer dentro de la ventana de aviso", () => {
    expect(estadoVencimiento(utc("2026-12-15"), hoy)).toBe("por-vencer");
  });

  it("el último día de la ventana todavía avisa", () => {
    const limite = new Date(hoy);
    limite.setUTCDate(limite.getUTCDate() + DIAS_AVISO_VENCIMIENTO);
    expect(estadoVencimiento(limite, hoy)).toBe("por-vencer");
  });

  it("un día después de la ventana no avisa", () => {
    const lejos = new Date(hoy);
    lejos.setUTCDate(lejos.getUTCDate() + DIAS_AVISO_VENCIMIENTO + 1);
    expect(estadoVencimiento(lejos, hoy)).toBe("lejos");
  });

  it("el mismo día vence hoy y avisa", () => {
    expect(estadoVencimiento(hoy, hoy)).toBe("por-vencer");
  });
});

describe("marcaLeidos", () => {
  it("marca solo las claves leídas", () => {
    const lista = [
      aviso({ clave: "a", tipo: "BORRADORES" }),
      aviso({ clave: "b", tipo: "DESCUADRE" }),
    ];
    const marcados = marcaLeidos(lista, new Set(["b"]));
    expect(marcados.find((a) => a.clave === "a")?.leido).toBe(false);
    expect(marcados.find((a) => a.clave === "b")?.leido).toBe(true);
  });

  it("no muta la lista original", () => {
    const lista = [aviso({ clave: "a", tipo: "BORRADORES" })];
    marcaLeidos(lista, new Set(["a"]));
    expect(lista[0].leido).toBe(false);
  });
});

describe("ordenaAvisos", () => {
  it("los no leídos van primero", () => {
    const lista = [
      aviso({ clave: "vieja-leida", tipo: "DESCUADRE", leido: true, fecha: utc("2026-12-10") }),
      aviso({ clave: "nueva-sin-leer", tipo: "DESCUADRE", fecha: utc("2026-12-01") }),
    ];
    expect(ordenaAvisos(lista).map((a) => a.clave)).toEqual([
      "nueva-sin-leer",
      "vieja-leida",
    ]);
  });

  it("dentro del mismo estado, el más reciente primero", () => {
    const lista = [
      aviso({ clave: "vieja", tipo: "DESCUADRE", fecha: utc("2026-12-01") }),
      aviso({ clave: "nueva", tipo: "DESCUADRE", fecha: utc("2026-12-10") }),
    ];
    expect(ordenaAvisos(lista).map((a) => a.clave)).toEqual(["nueva", "vieja"]);
  });

  it("no muta la lista original", () => {
    const lista = [
      aviso({ clave: "vieja", tipo: "DESCUADRE", fecha: utc("2026-12-01") }),
      aviso({ clave: "nueva", tipo: "DESCUADRE", fecha: utc("2026-12-10") }),
    ];
    ordenaAvisos(lista);
    expect(lista.map((a) => a.clave)).toEqual(["vieja", "nueva"]);
  });
});

describe("cuentaNoLeidos", () => {
  it("cuenta solo los no leídos", () => {
    expect(
      cuentaNoLeidos([
        aviso({ clave: "a", tipo: "BORRADORES" }),
        aviso({ clave: "b", tipo: "DESCUADRE", leido: true }),
        aviso({ clave: "c", tipo: "DEUDA_VENCIDA" }),
      ]),
    ).toBe(2);
  });

  it("sin avisos es cero", () => {
    expect(cuentaNoLeidos([])).toBe(0);
  });
});

describe("construyeAvisos", () => {
  const hoy = utc("2026-12-14");
  const sinNada = {
    cierre: { descuadre: null, diasAbiertos: null },
    borradores: [],
    deudas: [],
    hoy,
  };

  it("sin hechos vigentes no hay avisos", () => {
    expect(construyeAvisos(sinNada)).toEqual([]);
  });

  it("un borrador nuevo trae su propia clave, sin tocar la de los demás", () => {
    // El caso que rompía: 2 pendientes leídos, se confirma uno, llega otro.
    // Con una sola clave compartida el nuevo nacía leído.
    const antes = construyeAvisos({
      ...sinNada,
      borradores: [
        { id: "borrador-a", creadoEn: utc("2026-12-10") },
        { id: "borrador-b", creadoEn: utc("2026-12-11") },
      ],
    });
    const despues = construyeAvisos({
      ...sinNada,
      borradores: [
        { id: "borrador-a", creadoEn: utc("2026-12-10") },
        { id: "borrador-c", creadoEn: utc("2026-12-13") },
      ],
    });
    const clavesAntes = antes.map((a) => a.clave);
    const clavesDespues = despues.map((a) => a.clave);
    // El que sigue pendiente conserva su clave; el nuevo trae una distinta.
    expect(clavesDespues).toContain(clavesAntes[0]);
    expect(clavesDespues).not.toContain(clavesAntes[1]);
  });

  it("la clave del descuadre distingue dos conteos del mismo día", () => {
    const primero = construyeAvisos({
      ...sinNada,
      cierre: {
        descuadre: {
          cierreId: "cierre-1",
          fecha: utc("2026-12-13"),
          valor: -5000,
        },
        diasAbiertos: null,
      },
    });
    const segundo = construyeAvisos({
      ...sinNada,
      cierre: {
        descuadre: {
          cierreId: "cierre-2",
          fecha: utc("2026-12-13"),
          valor: -9000,
        },
        diasAbiertos: null,
      },
    });
    expect(primero[0].clave).not.toBe(segundo[0].clave);
  });

  it("una deuda sin fecha de vencimiento no genera aviso", () => {
    expect(
      construyeAvisos({
        ...sinNada,
        deudas: [
          { id: "d1", acreedor: "Banco", valor: 1000, fechaVencimiento: null },
        ],
      }),
    ).toEqual([]);
  });

  it("una deuda que vence lejos todavía no avisa", () => {
    expect(
      construyeAvisos({
        ...sinNada,
        deudas: [
          {
            id: "d1",
            acreedor: "Banco",
            valor: 1000,
            fechaVencimiento: utc("2027-01-30"),
          },
        ],
      }),
    ).toEqual([]);
  });

  it("distingue una deuda vencida de una por vencer", () => {
    const [vencida] = construyeAvisos({
      ...sinNada,
      deudas: [
        { id: "d1", acreedor: "Banco", valor: 1000, fechaVencimiento: utc("2026-12-01") },
      ],
    });
    const [porVencer] = construyeAvisos({
      ...sinNada,
      deudas: [
        { id: "d1", acreedor: "Banco", valor: 1000, fechaVencimiento: utc("2026-12-15") },
      ],
    });
    expect(vencida.tipo).toBe("DEUDA_VENCIDA");
    expect(porVencer.tipo).toBe("DEUDA_POR_VENCER");
    expect(vencida.clave).not.toBe(porVencer.clave);
  });

  it("un descuadre no esconde los días sin cerrar", () => {
    const avisos = construyeAvisos({
      ...sinNada,
      cierre: {
        descuadre: {
          cierreId: "cierre-1",
          fecha: utc("2026-12-13"),
          valor: -5000,
        },
        diasAbiertos: { fecha: utc("2026-12-12"), cantidad: 2 },
      },
    });
    expect(avisos.map((a) => a.tipo).sort()).toEqual([
      "CIERRE_ABIERTO",
      "DESCUADRE",
    ]);
  });
});

describe("esClaveValida", () => {
  it("acepta las claves que arma claveAviso", () => {
    // El formato que valida el servidor y el que produce la librería tienen
    // que ser el mismo, o se descartarían lecturas legítimas.
    const claves = construyeAvisos({
      cierre: {
        descuadre: {
          cierreId: "cmx99pmv8023doffhjk9pn5wl",
          fecha: utc("2026-12-04"),
          valor: -5000,
        },
        diasAbiertos: { fecha: utc("2026-12-02"), cantidad: 3 },
      },
      borradores: [{ id: "cmxab12340001oftj", creadoEn: utc("2026-12-13") }],
      deudas: [
        {
          id: "cmxcd56780002oftj",
          acreedor: "Banco",
          valor: 1000,
          fechaVencimiento: utc("2026-12-01"),
        },
      ],
      hoy: utc("2026-12-14"),
    }).map((a) => a.clave);

    expect(claves).toHaveLength(4);
    for (const clave of claves) {
      expect(esClaveValida(clave)).toBe(true);
    }
  });

  it("rechaza basura", () => {
    expect(esClaveValida("")).toBe(false);
    expect(esClaveValida("sin-dos-puntos")).toBe(false);
    expect(esClaveValida("minusculas:abc")).toBe(false);
    expect(esClaveValida(`BORRADORES:${"x".repeat(200)}`)).toBe(false);
  });
});

describe("construyeAvisos · un aviso por borrador", () => {
  const hoy = utc("2026-12-14");
  const vacio = {
    cierre: { descuadre: null, diasAbiertos: null },
    borradores: [],
    deudas: [],
    hoy,
  };

  it("confirmar un borrador no cambia la clave de los otros", () => {
    const antes = construyeAvisos({
      ...vacio,
      borradores: [
        { id: "b-nuevo", creadoEn: utc("2026-12-13") },
        { id: "b-viejo", creadoEn: utc("2026-12-10") },
      ],
    });
    const despues = construyeAvisos({
      ...vacio,
      borradores: [{ id: "b-viejo", creadoEn: utc("2026-12-10") }],
    });

    const claveViejo = antes.find((a) => a.clave.includes("b-viejo"))?.clave;
    expect(despues[0].clave).toBe(claveViejo);
    expect(antes).toHaveLength(2);
    expect(despues).toHaveLength(1);
  });
});
