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
 */
export async function marcarAvisosLeidos(
  claves: string[],
): Promise<{ ok?: true; error?: string }> {
  if (claves.length === 0) return { ok: true };

  try {
    const [user, tiendaId] = await Promise.all([
      requireValidUser(),
      requireTiendaId(),
    ]);

    await prisma.avisoLeido.createMany({
      data: claves.map((clave) => ({ clave, tiendaId, userId: user.id })),
      skipDuplicates: true,
    });

    revalidatePath("/", "layout");
    return { ok: true };
  } catch (error) {
    return {
      error:
        error instanceof Error
          ? error.message
          : "No se pudieron marcar los avisos como leídos.",
    };
  }
}
