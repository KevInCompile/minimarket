"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireTiendaId, requireValidUser } from "@/lib/auth-guard";
import { esClaveValida } from "@/lib/avisos";

/**
 * Marca avisos como leídos para el usuario de la sesión.
 *
 * El aviso en sí no se guarda: se deriva de los datos vigentes. Lo que se
 * persiste acá es solo que este usuario ya lo vio, con la clave estable del
 * hecho. Por eso `skipDuplicates`: leer dos veces el mismo aviso no es un
 * error, es la misma lectura.
 *
 * El `tiendaId` sale de la sesión, nunca del cliente: si viniera en los
 * argumentos, cualquiera podría escribir lecturas en otra tienda.
 *
 * La lista llega del cliente, así que no se confía en ella: un usuario
 * autenticado puede llamar esta acción a mano. Se acota la cantidad y se
 * exige la forma que produce `claveAviso` (validada por `esClaveValida`, que
 * vive junto a ella para que las dos no se separen).
 */

/**
 * Tope de claves por llamada.
 *
 * Trunca, no rechaza: la cantidad de avisos no tiene techo (una tienda puede
 * tener muchas deudas vencidas a la vez), y rechazar la llamada entera
 * dejaría el contador imposible de limpiar justo en la tienda más cargada.
 * Lo que no entra se marca en la próxima apertura.
 */
const MAX_CLAVES = 200;

export async function marcarAvisosLeidos(
  claves: string[],
): Promise<{ ok?: true; error?: string }> {
  if (!Array.isArray(claves) || claves.length === 0) return { ok: true };

  const reconocidas = [...new Set(claves.filter(esClaveValida))];
  // Si llegó algo con otra forma, es un error de programación o una llamada
  // a mano: decirlo en vez de contestar que se guardó todo.
  if (reconocidas.length !== new Set(claves).size) {
    return { error: "Hay avisos que no se reconocen." };
  }
  const validas = reconocidas.slice(0, MAX_CLAVES);
  if (validas.length === 0) return { ok: true };

  try {
    const [user, tiendaId] = await Promise.all([
      requireValidUser(),
      requireTiendaId(),
    ]);

    await prisma.avisoLeido.createMany({
      data: validas.map((clave) => ({ clave, tiendaId, userId: user.id })),
      skipDuplicates: true,
    });

    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    // El mensaje crudo de Prisma describe modelos, campos y restricciones:
    // no es algo que deba viajar al navegador.
    console.error("marcarAvisosLeidos", error);
    return { error: "No se pudieron marcar los avisos como leídos." };
  }
}
