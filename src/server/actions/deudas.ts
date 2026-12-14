"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { requireAdmin, requireTiendaId } from "@/lib/auth-guard";
import { validaDeuda } from "@/lib/deudas";
import { startOfDayUTC } from "@/lib/dates";
import { okState, errState, type ActionState } from "./_state";
import { requirePuedeEscribir } from "@/server/suscripcion-guard";

export type DeudaState = ActionState;

/**
 * Registra una deuda nueva.
 *
 * El módulo es solo ADMIN (la ruta está en `ADMIN_ONLY_PREFIXES` del
 * proxy) y las acciones lo vuelven a exigir: el proxy protege la URL, la
 * acción protege el write.
 *
 * El `tiendaId` que se escribe es SIEMPRE el de la sesión: nunca se confía
 * en un id que venga del cliente.
 */
export async function crearDeudaAction(
  _prev: DeudaState,
  formData: FormData,
): Promise<DeudaState> {
  const user = await requireAdmin();
  const tiendaId = await requireTiendaId();
  await requirePuedeEscribir(tiendaId);

  const parsed = validaDeuda(
    {
      fecha: formData.get("fecha")?.toString() ?? "",
      acreedor: formData.get("acreedor")?.toString() ?? "",
      valor: formData.get("valor")?.toString() ?? "",
      nota: formData.get("nota")?.toString() ?? "",
      fechaVencimiento: formData.get("fechaVencimiento")?.toString() ?? "",
    },
    new Date(),
  );
  if (!parsed.ok) return errState(parsed.error, parsed.campo);

  await prisma.deuda.create({
    data: {
      fecha: parsed.data.fecha,
      acreedor: parsed.data.acreedor,
      valor: parsed.data.valor,
      nota: parsed.data.nota,
      fechaVencimiento: parsed.data.fechaVencimiento,
      userId: user.id,
      tiendaId,
    },
  });

  revalidatePath("/deudas");
  return okState();
}

/**
 * Marca la deuda como pagada o la vuelve a pendiente.
 *
 * Una deuda pagada guarda la fecha de pago; al volverla a pendiente esa
 * fecha se borra.
 */
export async function alternarPagoDeudaAction(
  formData: FormData,
): Promise<void> {
  await requireAdmin();
  const tiendaId = await requireTiendaId();
  await requirePuedeEscribir(tiendaId);

  const id = formData.get("id")?.toString();
  if (!id) return;

  const deuda = await prisma.deuda.findUnique({ where: { id } });
  if (!deuda) return;
  // Un id de otra tienda no existe para esta sesión: no se toca.
  if (deuda.tiendaId !== tiendaId) return;

  await prisma.deuda.update({
    where: { id },
    data: deuda.pagado
      ? { pagado: false, fechaPago: null }
      : { pagado: true, fechaPago: startOfDayUTC(new Date()) },
  });

  revalidatePath("/deudas");
}

/** Borra una deuda de la tienda de la sesión. */
export async function eliminarDeudaAction(
  formData: FormData,
): Promise<void> {
  await requireAdmin();
  const tiendaId = await requireTiendaId();
  await requirePuedeEscribir(tiendaId);

  const id = formData.get("id")?.toString();
  if (!id) return;

  const deuda = await prisma.deuda.findUnique({ where: { id } });
  if (!deuda) return;
  if (deuda.tiendaId !== tiendaId) return;

  await prisma.deuda.delete({ where: { id } });

  revalidatePath("/deudas");
}
