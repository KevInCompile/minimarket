import type { EstadoSuscripcion } from "@prisma/client";

/**
 * Reglas de la suscripción a Mi Caja.
 *
 * Hay un solo plan: $15.000 al mes por tienda, con todos los beneficios.
 *
 * Lo que decide si una tienda puede cargar movimientos es la **fecha**
 * (`vigenteHasta`), no el estado: el estado cuenta por qué está así, la fecha
 * dice hasta cuándo. Esto evita el defecto clásico de estos sistemas, donde un
 * estado quedó sin actualizar y la tienda sigue trabajando gratis, o al revés,
 * pagó y el estado viejo la deja afuera.
 *
 * Módulo puro: sin Prisma, sin sesión, sin reloj propio. El «hoy» siempre
 * entra por parámetro para que las reglas se puedan probar.
 */

/** Precio mensual en pesos enteros, como todo el dinero del proyecto. */
export const VALOR_MENSUAL = 15000;

/** Días de prueba de una tienda recién creada. */
export const DIAS_PRUEBA = 14;

/** Con esta cantidad de días o menos, se le avisa al administrador. */
export const DIAS_AVISO_VENCIMIENTO_SUSCRIPCION = 3;

/** Lo mínimo que hace falta saber de una suscripción para decidir. */
export type SuscripcionVigencia = {
  estado: EstadoSuscripcion;
  vigenteHasta: Date;
};

/** Último día de la prueba de una tienda dada de alta en `desde`. */
export function finDePrueba(desde: Date): Date {
  return sumaDiasUTC(desde, DIAS_PRUEBA);
}

/**
 * ¿La vigencia todavía alcanza a `hoy`?
 *
 * El último día cuenta entero: quien paga hasta el 20 trabaja todo el 20.
 */
export function estaVigente(vigenteHasta: Date, hoy: Date): boolean {
  return diaUTC(vigenteHasta) >= diaUTC(hoy);
}

/**
 * ¿Puede la tienda registrar movimientos?
 *
 * `null` es «no sé»: una tienda sin suscripción no debería existir, y ante la
 * duda no se escribe, en vez de regalar la plataforma por un dato faltante.
 *
 * Una suscripción cancelada no escribe aunque le queden días pagos: dar de
 * baja es dejar de usar el servicio, no seguir hasta que se acabe el mes.
 */
export function puedeEscribir(
  suscripcion: SuscripcionVigencia | null,
  hoy: Date,
): boolean {
  if (!suscripcion) return false;
  if (suscripcion.estado === "CANCELADA") return false;
  return estaVigente(suscripcion.vigenteHasta, hoy);
}

/** Días que faltan contando hoy. Nunca negativo: vencida es cero. */
export function diasRestantes(vigenteHasta: Date, hoy: Date): number {
  const dias = Math.round(
    (diaUTC(vigenteHasta) - diaUTC(hoy)) / 86_400_000,
  );
  return dias < 0 ? 0 : dias + 1;
}

/**
 * Hasta cuándo corre el mes que se acaba de pagar.
 *
 * Si la tienda estaba al día, el mes nuevo se encadena con el anterior y no
 * pierde los días que le quedaban. Si estaba vencida, corre desde hoy: no se
 * le cobran los días que estuvo sin poder trabajar.
 */
export function proximoVencimiento(vigenteHasta: Date, hoy: Date): Date {
  const base = estaVigente(vigenteHasta, hoy) ? vigenteHasta : hoy;
  return sumaUnMesUTC(base);
}

/** ¿Hay que avisarle al administrador que se le vence? */
export function necesitaAvisoVencimiento(
  suscripcion: SuscripcionVigencia | null,
  hoy: Date,
): boolean {
  if (!suscripcion || suscripcion.estado === "CANCELADA") return false;
  if (!estaVigente(suscripcion.vigenteHasta, hoy)) return true;
  return (
    diasRestantes(suscripcion.vigenteHasta, hoy) <=
    DIAS_AVISO_VENCIMIENTO_SUSCRIPCION
  );
}

// ---------------------------------------------------------------------------
// Fechas, siempre en UTC, como el resto del proyecto.
// ---------------------------------------------------------------------------

/** El día UTC de una fecha, sin hora, como número comparable. */
function diaUTC(fecha: Date): number {
  return Date.UTC(
    fecha.getUTCFullYear(),
    fecha.getUTCMonth(),
    fecha.getUTCDate(),
  );
}

function sumaDiasUTC(fecha: Date, dias: number): Date {
  return new Date(
    Date.UTC(
      fecha.getUTCFullYear(),
      fecha.getUTCMonth(),
      fecha.getUTCDate() + dias,
    ),
  );
}

/**
 * Un mes después, sin saltar de mes.
 *
 * `Date.UTC(2027, 1, 31)` rueda al 3 de marzo: un vencimiento el 31 de enero
 * pasaría a marzo y se regalaría un mes. Se recorta al último día que el mes
 * destino tenga.
 */
function sumaUnMesUTC(fecha: Date): Date {
  const anio = fecha.getUTCFullYear();
  const mes = fecha.getUTCMonth();
  const dia = fecha.getUTCDate();
  const ultimoDiaDestino = new Date(Date.UTC(anio, mes + 2, 0)).getUTCDate();
  return new Date(Date.UTC(anio, mes + 1, Math.min(dia, ultimoDiaDestino)));
}
