import { describe, expect, it } from "vitest";
import {
  DIAS_AVISO_VENCIMIENTO_SUSCRIPCION,
  DIAS_PRUEBA,
  VALOR_MENSUAL,
  diasRestantes,
  estaVigente,
  finDePrueba,
  proximoVencimiento,
  puedeEscribir,
} from "../src/lib/suscripcion";

const utc = (iso: string) => new Date(`${iso}T00:00:00.000Z`);

describe("constantes del plan", () => {
  it("hay un solo plan de $15.000 y 14 días de prueba", () => {
    expect(VALOR_MENSUAL).toBe(15000);
    expect(DIAS_PRUEBA).toBe(14);
  });
});

describe("finDePrueba", () => {
  it("da 14 días desde el alta", () => {
    expect(finDePrueba(utc("2026-12-01")).toISOString().slice(0, 10)).toBe(
      "2026-12-15",
    );
  });

  it("cruza el fin de mes sin perder días", () => {
    expect(finDePrueba(utc("2026-12-25")).toISOString().slice(0, 10)).toBe(
      "2027-01-08",
    );
  });
});

describe("estaVigente", () => {
  const hoy = utc("2026-12-14");

  it("el último día todavía cuenta", () => {
    expect(estaVigente(hoy, hoy)).toBe(true);
  });

  it("el día siguiente ya no", () => {
    expect(estaVigente(utc("2026-12-13"), hoy)).toBe(false);
  });

  it("una fecha futura está vigente", () => {
    expect(estaVigente(utc("2026-12-31"), hoy)).toBe(true);
  });
});

describe("puedeEscribir", () => {
  const hoy = utc("2026-12-14");

  it("en prueba vigente se puede cargar", () => {
    expect(
      puedeEscribir({ estado: "PRUEBA", vigenteHasta: utc("2026-12-20") }, hoy),
    ).toBe(true);
  });

  it("activa y vigente se puede cargar", () => {
    expect(
      puedeEscribir({ estado: "ACTIVA", vigenteHasta: utc("2027-01-14") }, hoy),
    ).toBe(true);
  });

  it("vencida no se puede cargar", () => {
    expect(
      puedeEscribir({ estado: "VENCIDA", vigenteHasta: utc("2026-12-01") }, hoy),
    ).toBe(false);
  });

  it("una prueba que se pasó de fecha tampoco", () => {
    expect(
      puedeEscribir({ estado: "PRUEBA", vigenteHasta: utc("2026-12-13") }, hoy),
    ).toBe(false);
  });

  it("cancelada no escribe aunque le queden días pagos", () => {
    // Dio de baja: no se le cobra más, y tampoco sigue trabajando con el
    // período que ya había pagado.
    expect(
      puedeEscribir(
        { estado: "CANCELADA", vigenteHasta: utc("2027-01-14") },
        hoy,
      ),
    ).toBe(false);
  });

  it("sin suscripción no se puede escribir", () => {
    // Una tienda sin fila de suscripción es un estado que no debería existir;
    // ante la duda, no se deja escribir en vez de regalar la plataforma.
    expect(puedeEscribir(null, hoy)).toBe(false);
  });
});

describe("diasRestantes", () => {
  const hoy = utc("2026-12-14");

  it("cuenta el día de hoy como uno", () => {
    expect(diasRestantes(hoy, hoy)).toBe(1);
  });

  it("cuenta los días que faltan", () => {
    expect(diasRestantes(utc("2026-12-20"), hoy)).toBe(7);
  });

  it("vencida devuelve cero, nunca negativo", () => {
    expect(diasRestantes(utc("2026-12-01"), hoy)).toBe(0);
  });
});

describe("proximoVencimiento", () => {
  it("estando vigente, el mes se encadena sin perder días", () => {
    // Paga el 10 con vigencia hasta el 20: el mes nuevo corre desde el 20.
    expect(
      proximoVencimiento(utc("2026-12-20"), utc("2026-12-10"))
        .toISOString()
        .slice(0, 10),
    ).toBe("2027-01-20");
  });

  it("estando vencida, el mes corre desde hoy", () => {
    // No se le cobran los días que estuvo sin servicio.
    expect(
      proximoVencimiento(utc("2026-11-30"), utc("2026-12-14"))
        .toISOString()
        .slice(0, 10),
    ).toBe("2027-01-14");
  });

  it("un 31 cae en un mes que no lo tiene sin saltar al mes siguiente", () => {
    expect(
      proximoVencimiento(utc("2027-01-31"), utc("2027-01-20"))
        .toISOString()
        .slice(0, 10),
    ).toBe("2027-02-28");
  });
});

describe("aviso de vencimiento", () => {
  it("avisa con tres días o menos", () => {
    expect(DIAS_AVISO_VENCIMIENTO_SUSCRIPCION).toBe(3);
  });
});
