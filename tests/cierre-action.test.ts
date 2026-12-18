import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

// La acción corre dentro de Next: pide sesión y revalida rutas. Acá se
// reemplazan esas dos piezas para poder probar lo que importa, que es la
// regla: un día que no cuadra no se guarda sin constancia.
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const sesion = { id: "", tiendaId: "" };
vi.mock("@/lib/auth-guard", () => ({
  requireValidUser: async () => ({ id: sesion.id, role: "ADMIN" }),
  requireAdmin: async () => ({ id: sesion.id, role: "ADMIN" }),
  requireTiendaId: async () => sesion.tiendaId,
}));

const hayBase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hayBase)("guardarCierreAction y la constancia", () => {
  let prisma: import("@prisma/client").PrismaClient;
  // Un día lejano, propio de la prueba, para no tocar datos reales.
  const fecha = new Date("2030-03-04T00:00:00.000Z");
  const fechaStr = "2030-03-04";

  beforeAll(async () => {
    const { PrismaClient } = await import("@prisma/client");
    prisma = new PrismaClient();
    const tienda = await prisma.tienda.findFirst();
    const user = await prisma.user.findFirst({ where: { tiendaId: tienda!.id } });
    sesion.tiendaId = tienda!.id;
    sesion.id = user!.id;
    await prisma.cierreDiario.deleteMany({ where: { fecha, tiendaId: tienda!.id } });
  });

  afterAll(async () => {
    await prisma.cierreDiario.deleteMany({ where: { fecha, tiendaId: sesion.tiendaId } });
    await prisma.$disconnect();
  });

  async function guardar(campos: Record<string, string>) {
    const { guardarCierreAction } = await import("@/server/actions/cierre");
    const fd = new FormData();
    fd.append("fecha", fechaStr);
    for (const [k, v] of Object.entries(campos)) fd.append(k, v);
    return guardarCierreAction({ ok: true, ts: 0 }, fd);
  }

  const leer = () =>
    prisma.cierreDiario.findFirst({ where: { fecha, tiendaId: sesion.tiendaId } });

  it("un día sin conteo se guarda como siempre", async () => {
    const r = await guardar({
      cajaApertura: "100000",
      cajaCierre: "100000",
      efectivoGuardado: "0",
      efectivoRealContado: "",
    });
    expect(r.ok).toBe(true);
    expect((await leer())?.motivoDescuadre).toBeNull();
  });

  it("un día que no cuadra se rechaza sin motivo, y no se guarda el conteo", async () => {
    const antes = await leer();
    const r = await guardar({
      cajaApertura: "100000",
      cajaCierre: "100000",
      efectivoGuardado: "0",
      efectivoRealContado: "40000",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.field).toBe("motivoDescuadre");
    // Lo importante: el rechazo no dejó el conteo a medias en la base.
    expect((await leer())?.efectivoRealContado).toBe(antes?.efectivoRealContado ?? null);
  });

  it("el error de quién revisó apunta a su propio campo", async () => {
    const r = await guardar({
      cajaApertura: "100000",
      cajaCierre: "100000",
      efectivoGuardado: "0",
      efectivoRealContado: "40000",
      motivoDescuadre: "CONTEO",
      revisadoPor: "   ",
    });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.field).toBe("revisadoPor");
  });

  it("con la constancia completa se guarda", async () => {
    const r = await guardar({
      cajaApertura: "100000",
      cajaCierre: "100000",
      efectivoGuardado: "0",
      efectivoRealContado: "40000",
      motivoDescuadre: "GASTO_OMITIDO",
      revisadoPor: "Rosa Castillo",
    });
    expect(r.ok).toBe(true);
    const fila = await leer();
    expect(fila?.motivoDescuadre).toBe("GASTO_OMITIDO");
    expect(fila?.revisadoPor).toBe("Rosa Castillo");
  });

  it("si después cuadra, la constancia se borra", async () => {
    // El conteo que cuadra lo dice el propio servidor: el efectivo que ya
    // tenía menos el faltante que él mismo calculó.
    const { descuadreDelDia } = await import("@/server/descuadre");
    const faltante = await descuadreDelDia({
      tiendaId: sesion.tiendaId,
      fecha,
      cajaApertura: 100000,
      cajaCierre: 100000,
      efectivoGuardado: 0,
      efectivoRealContado: 40000,
    });
    const contadoQueCuadra = 40000 - (faltante ?? 0);

    const r = await guardar({
      cajaApertura: "100000",
      cajaCierre: "100000",
      efectivoGuardado: "0",
      efectivoRealContado: String(contadoQueCuadra),
      motivoDescuadre: "GASTO_OMITIDO",
      revisadoPor: "Rosa Castillo",
    });
    expect(r.ok).toBe(true);

    // Un motivo sobre un día que cuadró confundiría a quien revise después.
    const fila = await leer();
    expect(fila?.motivoDescuadre).toBeNull();
    expect(fila?.revisadoPor).toBeNull();
  });
});
