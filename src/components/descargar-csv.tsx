import { Download } from "lucide-react";

export function DescargarCsv({ href }: { href: string }) {
  return (
    <a
      href={href}
      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-border bg-card px-4 text-sm font-medium whitespace-nowrap hover:bg-muted"
    >
      <Download className="size-4" />
      Descargar CSV
    </a>
  );
}
