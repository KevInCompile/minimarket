export function AnotadoPor({ nombre }: { nombre: string | null | undefined }) {
  if (!nombre) return <span className="text-muted-foreground">—</span>;
  return <span className="text-sm text-muted-foreground">{nombre}</span>;
}
