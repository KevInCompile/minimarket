import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Prueba estructural del candado de la suscripción.
 *
 * El candado se llama a mano en cada punto que escribe un movimiento, así que
 * el riesgo real no es que esté mal escrito: es que mañana alguien agregue
 * una escritura nueva y se olvide de ponerlo. Entonces la tienda vencida
 * vuelve a cargar por ahí y nadie se entera.
 *
 * Este test lee el código y falla si aparece una escritura de movimientos sin
 * su candado. No prueba comportamiento; prueba que no haya puertas abiertas.
 */

const RAIZ = join(import.meta.dirname, "..", "src", "server");

/** Modelos cuya escritura es un movimiento de caja y exige suscripción. */
const MODELOS_DE_MOVIMIENTO = [
  "gasto",
  "retiro",
  "transferenciaDia",
  "cierreDiario",
  "deuda",
  "pedidoNota",
  "proveedor",
  "ingestaBorrador",
  "ingestaLinea",
];

/**
 * Archivos que escriben pero no son movimientos de caja: marcar un aviso como
 * leído, configurar la tienda, vincular Telegram o administrar usuarios se
 * pueden hacer con la suscripción vencida.
 */
const EXENTOS = new Set([
  "actions/avisos.ts",
  "actions/configuracion.ts",
  "actions/telegram.ts",
  "actions/usuarios.ts",
  "actions/registro.ts",
  "actions/auth.ts",
  "suscripcion-guard.ts",
]);

const ESCRITURA = new RegExp(
  `(?:prisma|tx)\\.(${MODELOS_DE_MOVIMIENTO.join("|")})\\.(create|update|delete|upsert|createMany|updateMany|deleteMany)\\b`,
);

function archivosDeServidor(dir: string, prefijo = ""): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const rel = prefijo ? `${prefijo}/${e.name}` : e.name;
    if (e.isDirectory()) return archivosDeServidor(join(dir, e.name), rel);
    return e.name.endsWith(".ts") ? [rel] : [];
  });
}

describe("candado de la suscripción", () => {
  const archivos = archivosDeServidor(RAIZ);

  const conEscrituras = archivos.filter((rel) => {
    if (EXENTOS.has(rel)) return false;
    return ESCRITURA.test(readFileSync(join(RAIZ, rel), "utf8"));
  });

  it("encuentra los archivos que escriben movimientos", () => {
    // Si este número baja sin motivo, alguien movió una escritura a un lugar
    // que este test no mira.
    expect(conEscrituras.length).toBeGreaterThanOrEqual(7);
  });

  it("cada archivo que escribe movimientos pide la suscripción", () => {
    const sinCandado = conEscrituras.filter(
      (rel) => !readFileSync(join(RAIZ, rel), "utf8").includes("requirePuedeEscribir"),
    );
    expect(sinCandado).toEqual([]);
  });

  it("el webhook de Telegram escribe a través del núcleo, que sí tiene candado", () => {
    // El webhook está fuera del matcher del proxy: su única protección es que
    // el núcleo de ingesta exija la suscripción.
    const nucleo = readFileSync(join(RAIZ, "ingesta-core.ts"), "utf8");
    expect(nucleo).toContain("requirePuedeEscribir");
  });
});
