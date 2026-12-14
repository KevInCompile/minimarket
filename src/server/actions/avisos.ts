"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireTiendaId, requireValidUser } from "@/lib/auth-guard";
import { esClaveValida } from "@/lib/avisos";

const MAX_CLAVES = 200;

export async function marcarAvisosLeidos(
  claves: string[],
): Promise<{ ok?: true; error?: string }> {
  if (!Array.isArray(claves) || claves.length === 0) return { ok: true };

  const reconocidas = [...new Set(claves.filter(esClaveValida))];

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
