export function celdaCsv(valor: string | number | null | undefined): string {
  if (valor == null) return "";
  const texto = String(valor);
  if (/[";\r\n]/.test(texto)) return `"${texto.replace(/"/g, '""')}"`;
  return texto;
}

export function filaCsv(
  celdas: Array<string | number | null | undefined>,
): string {
  return celdas.map(celdaCsv).join(";");
}

/** CSV con separador `;` y BOM, para que Excel en español abra los acentos. */
export function documentoCsv(
  filas: Array<Array<string | number | null | undefined>>,
): string {
  return `\uFEFF${filas.map(filaCsv).join("\r\n")}\r\n`;
}
