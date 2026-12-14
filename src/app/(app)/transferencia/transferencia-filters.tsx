"use client";

import type { ReactNode } from "react";
import { PageToolbar } from "@/components/page-toolbar";

/**
 * Título de /transferencia. El periodo se elige en la barra superior.
 */
export function TransferenciaFilters({
  subtitulo,
  actions,
}: {
  subtitulo?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <PageToolbar
      title="Transferencia"
      kicker="El dinero que llega"
      subtitle={
        subtitulo ??
        "Un solo registro por día de lo recibido por Nequi u otra transferencia."
      }
      actions={actions}
    />
  );
}