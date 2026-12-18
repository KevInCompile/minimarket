import { describe, expect, it } from "vitest";
import { PrismaClient } from "@prisma/client";
import { descuadreDelDia } from "@/server/descuadre";
import { cargarCierreDelPeriodo } from "@/server/cierre-periodo";

/**
 * El servidor decide si hace falta constancia. Si midiera el descuadre
 * distinto que la pantalla, rechazaría cierres pidiendo un motivo que el
 * formulario nunca mostró. Esta prueba compara las dos cuentas sobre los
 * cierres que ya existen en la base.
 */
// Esta prueba mira la base de datos real, así que solo corre cuando hay una
// configurada. En un entorno sin base (otra máquina, integración continua) se
// salta en vez de hacer fallar toda la suite, que por lo demás es pura.
const hayBase = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hayBase)("el descuadre del servidor contra el de la pantalla", () => {
  it("da lo mismo en los cierres reales", async () => {
    const prisma = new PrismaClient();
    try {
      const tienda = await prisma.tienda.findFirst();
      if (!tienda) return; // sin datos no hay nada que comparar

      const cierres = await prisma.cierreDiario.findMany({
        where: { tiendaId: tienda.id, efectivoRealContado: { not: null } },
        orderBy: { fecha: "desc" },
        take: 8,
      });
      expect(cierres.length).toBeGreaterThan(0);

      for (const c of cierres) {
        const periodo = await cargarCierreDelPeriodo(tienda.id, c.fecha, c.fecha);
        const pantalla = periodo.serie[0]?.descuadre ?? null;
        const servidor = await descuadreDelDia({
          tiendaId: tienda.id,
          fecha: c.fecha,
          cajaApertura: c.cajaApertura,
          cajaCierre: c.cajaCierre,
          efectivoGuardado: c.efectivoGuardado,
          efectivoRealContado: c.efectivoRealContado,
        });
        expect(servidor, `día ${c.fecha.toISOString().slice(0, 10)}`).toBe(pantalla);
      }
    } finally {
      await prisma.$disconnect();
    }
  }, 30000);

  it("sin conteo físico no hay descuadre", async () => {
    const prisma = new PrismaClient();
    try {
      const tienda = await prisma.tienda.findFirst();
      if (!tienda) return;
      const r = await descuadreDelDia({
        tiendaId: tienda.id,
        fecha: new Date("2026-12-13T00:00:00.000Z"),
        cajaApertura: 350000,
        cajaCierre: 860000,
        efectivoGuardado: 200000,
        efectivoRealContado: null,
      });
      expect(r).toBeNull();
    } finally {
      await prisma.$disconnect();
    }
  }, 30000);
});
