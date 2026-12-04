"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin, requireTiendaId } from "@/lib/auth-guard";
import { expiracionCodigo, generaCodigo } from "@/lib/telegram";
import { okState, errState, type ActionState } from "./_state";

export type TelegramState = ActionState;

/**
 * Genera un código de vinculación para el usuario que lo pide.
 *
 * Reemplaza cualquier código anterior suyo que no se haya canjeado: así no
 * quedan códigos vivos dando vueltas.
 */
export async function generarCodigoTelegramAction(
  _prev: TelegramState,
): Promise<TelegramState> {
  const [user, tiendaId] = await Promise.all([requireAdmin(), requireTiendaId()]);

  const ahora = new Date();
  const codigo = generaCodigo();

  await prisma.$transaction([
    prisma.telegramVinculo.deleteMany({
      where: { userId: user.id, tiendaId, chatId: null },
    }),
    prisma.telegramVinculo.create({
      data: {
        codigo,
        codigoExpiraAt: expiracionCodigo(ahora),
        userId: user.id,
        tiendaId,
      },
    }),
  ]);

  revalidatePath("/configuracion");
  return okState();
}

/** Desvincula un chat: el bot deja de aceptarle fotos. */
export async function desvincularTelegramAction(
  _prev: TelegramState,
  formData: FormData,
): Promise<TelegramState> {
  await requireAdmin();
  const tiendaId = await requireTiendaId();

  const id = formData.get("vinculoId")?.toString() ?? "";
  if (!id) return errState("Falta el vínculo.");

  const { count } = await prisma.telegramVinculo.deleteMany({
    where: { id, tiendaId },
  });
  if (count === 0) return errState("Ese vínculo no existe.");

  revalidatePath("/configuracion");
  return okState();
}
