import "server-only";
import { prisma } from "@/lib/db";
import { puedeEscribir } from "@/lib/suscripcion";

/**
 * El candado de la suscripción.
 *
 * Una tienda sin suscripción vigente queda en **solo lectura**: sigue viendo
 * su historial y descargando su CSV, pero no registra movimientos nuevos.
 *
 * Esto vive en el servidor y no en el proxy a propósito. El webhook de
 * Telegram (`src/app/api/telegram/route.ts`) está excluido del matcher del
 * proxy y escribe gastos, retiros y cierres de verdad a través de
 * `src/server/ingesta-core.ts`, sin ninguna sesión HTTP. Un candado puesto
 * solo en la navegación dejaría esa puerta abierta: el bot seguiría cargando
 * para una tienda que no paga.
 *
 * Por eso el control se llama donde se escribe, no donde se navega.
 */

/** Lo que se le dice al tendero cuando la suscripción no está al día. */
export const MENSAJE_SUSCRIPCION_VENCIDA =
  "La suscripción de la tienda está vencida. Puede consultar y descargar su información, pero no registrar movimientos nuevos. Pídale al administrador que ponga la suscripción al día.";

/**
 * ¿Esta tienda puede registrar movimientos ahora?
 *
 * Consulta la base en cada llamada, a propósito: el estado de la suscripción
 * cambia por fuera de la sesión (lo mueve el cobrador mensual y el webhook de
 * la pasarela), y el JWT de Mi Caja no se revalida nunca. Leer de la sesión
 * sería leer una foto vieja.
 */
export async function tiendaPuedeEscribir(tiendaId: string): Promise<boolean> {
  const suscripcion = await prisma.suscripcion.findUnique({
    where: { tiendaId },
    select: { estado: true, vigenteHasta: true },
  });

  return puedeEscribir(suscripcion, new Date());
}

/**
 * Deja pasar solo si la tienda está al día; si no, corta con un error.
 *
 * Las server actions del proyecto devuelven `{ error }` al atrapar un
 * `Error`, así que el mensaje llega al tendero tal cual.
 */
export async function requirePuedeEscribir(tiendaId: string): Promise<void> {
  if (await tiendaPuedeEscribir(tiendaId)) return;
  throw new Error(MENSAJE_SUSCRIPCION_VENCIDA);
}
