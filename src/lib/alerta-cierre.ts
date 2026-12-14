

export function conteoDescuadra(
  contado: number | null,
  efectivoAcumulado: number,
): boolean {
  return contado != null && contado !== efectivoAcumulado;
}

export function hayDiaAbierto(
  movimiento: Iterable<string>,
  conCierre: Iterable<string>,
): boolean {
  return diasAbiertos(movimiento, conCierre).length > 0;
}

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

export function diaDespuesUTC(fecha: Date): Date {
  return new Date(
    Date.UTC(
      fecha.getUTCFullYear(),
      fecha.getUTCMonth(),
      fecha.getUTCDate() + 1,
    ),
  );
}
