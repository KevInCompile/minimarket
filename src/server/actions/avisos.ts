"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireTiendaId, requireValidUser } from "@/lib/auth-guard";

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
 * autenticado puede llamar esta acción a mano. Se acota la cantidad, el
 * largo y la forma de cada clave para que nadie engorde la tabla a voluntad.
 */

/** Tantas claves como avisos puede mostrar la campanita, con holgura. */
const MAX_CLAVES = 50;
/** `TIPO:identidad`, con el tipo en mayúsculas y una identidad razonable. */
const FORMA_CLAVE = /^[A-Z_]{1,32}:[A-Za-z0-9-]{1,64}$/;

export async function marcarAvisosLeidos(
  claves: string[],
): Promise<{ ok?: true; error?: string }> {
  if (!Array.isArray(claves) || claves.length === 0) return { ok: true };
  if (claves.length > MAX_CLAVES) {
    return { error: "Demasiados avisos en una sola marca." };
  }

  const validas = [
    ...new Set(
      claves.filter((c) => typeof c === "string" && FORMA_CLAVE.test(c)),
    ),
  ];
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
