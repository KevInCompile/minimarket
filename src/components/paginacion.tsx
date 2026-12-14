import Link from "next/link";

export function Paginacion({
  pagina,
  paginas,
  desde,
  hasta,
  total,
  hrefAnterior,
  hrefSiguiente,
}: {
  pagina: number;
  paginas: number;
  desde: number;
  hasta: number;
  total: number;
  hrefAnterior: string | null;
  hrefSiguiente: string | null;
}) {
  if (paginas <= 1) return null;
  return (
    <nav
      aria-label="Páginas"
      className="flex flex-wrap items-center justify-between gap-3 pt-3 text-sm"
    >
      <p className="text-muted-foreground">
        {desde}–{hasta} de {total}
      </p>
      <div className="flex items-center gap-2">
        {hrefAnterior ? (
          <Link
            href={hrefAnterior}
            className="rounded-lg border border-border px-3 py-1.5 hover:bg-muted"
          >
            Anterior
          </Link>
        ) : (
          <span className="rounded-lg border border-border px-3 py-1.5 text-muted-foreground">
            Anterior
          </span>
        )}
        <span className="font-numeric tabular-nums text-muted-foreground">
          Página {pagina} de {paginas}
        </span>
        {hrefSiguiente ? (
          <Link
            href={hrefSiguiente}
            className="rounded-lg border border-border px-3 py-1.5 hover:bg-muted"
          >
            Siguiente
          </Link>
        ) : (
          <span className="rounded-lg border border-border px-3 py-1.5 text-muted-foreground">
            Siguiente
          </span>
        )}
      </div>
    </nav>
  );
}
