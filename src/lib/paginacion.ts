export const TAMANO_PAGINA = 40;

export function parsePagina(raw: string | string[] | undefined): number {
  const valor = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1) return 1;
  return n;
}

export function paginasDe(total: number, tamano = TAMANO_PAGINA): number {
  if (total <= 0) return 1;
  return Math.ceil(total / tamano);
}

export function clampPagina(
  pagina: number,
  total: number,
  tamano = TAMANO_PAGINA,
): number {
  return Math.min(Math.max(1, pagina), paginasDe(total, tamano));
}

type Params = Record<string, string | string[] | undefined>;

export function paramsSinPagina(params: Params): URLSearchParams {
  const q = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (key === "pagina" || value == null) continue;
    if (Array.isArray(value)) {
      for (const item of value) q.append(key, item);
    } else {
      q.set(key, value);
    }
  }
  return q;
}

export function hrefConPagina(
  pathname: string,
  params: Params,
  pagina: number,
): string {
  const q = paramsSinPagina(params);
  if (pagina > 1) q.set("pagina", String(pagina));
  const s = q.toString();
  return s ? `${pathname}?${s}` : pathname;
}

export function hrefExportar(
  tipo: "gastos" | "retiros" | "transferencia" | "cierre",
  params: Params,
): string {
  const q = paramsSinPagina(params);
  q.set("archivo", tipo);
  return `/api/exportar?${q.toString()}`;
}
