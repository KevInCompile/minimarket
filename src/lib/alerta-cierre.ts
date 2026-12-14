/**
 * Reglas del punto rojo de Cierre.
 *
 * El efectivo acumulado de un día es la suma histórica
 * guardado − gastos en efectivo − retiros en efectivo, la misma cuenta
 * que `saldosInicialesHasta` deja justo después de ese día. El descuadre
 * es el conteo menos ese acumulado. Un día abierto es un día con
 * movimiento y sin fila de cierre.
 */

export function conteoDescuadra(
  contado: number | null,
  efectivoAcumulado: number,
): boolean {
  return contado != null && contado !== efectivoAcumulado;
}

/**
 * ¿Quedó algún día sin cerrar? Delega en `diasAbiertos` para que la regla
 * viva en un solo lugar: dos copias de la misma cuenta terminan separándose.
 */
export function hayDiaAbierto(
  movimiento: Iterable<string>,
  conCierre: Iterable<string>,
): boolean {
  return diasAbiertos(movimiento, conCierre).length > 0;
}

/**
 * Qué días quedaron abiertos, del más reciente al más viejo y sin repetidos.
 *
 * `hayDiaAbierto` responde si hay alguno, que es lo que necesita el punto
 * rojo del menú. El centro de avisos necesita además *cuál*, para poder decir
 * de qué día habla y llevar a esa fecha.
 */
export function diasAbiertos(
  movimiento: Iterable<string>,
  conCierre: Iterable<string>,
): string[] {
  const cerrados = new Set(conCierre);
  const abiertos = new Set<string>();
  for (const fecha of movimiento) {
    if (!cerrados.has(fecha)) abiertos.add(fecha);
  }
  return [...abiertos].sort((a, b) => b.localeCompare(a));
}

/** Día UTC siguiente, a las 00:00. El saldo «hasta» esa fecha incluye el día anterior. */
export function diaDespuesUTC(fecha: Date): Date {
  return new Date(
    Date.UTC(
      fecha.getUTCFullYear(),
      fecha.getUTCMonth(),
      fecha.getUTCDate() + 1,
    ),
  );
}
