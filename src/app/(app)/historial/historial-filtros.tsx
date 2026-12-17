"use client";

import { Search, SlidersHorizontal } from "lucide-react";

/**
 * Filtros del historial.
 *
 * Un `<form method="GET">`, como el resto de las listas del proyecto: el
 * estado vive en la URL, así que un filtro se puede compartir o guardar y la
 * página sigue siendo del servidor.
 */
export function HistorialFiltros({
  texto,
  tipo,
  pago,
  desde,
  hasta,
  mostrarRetiros,
}: {
  texto: string;
  tipo: string;
  pago: string;
  desde: string;
  hasta: string;
  /** Al cajero no se le ofrece filtrar por retiros: no los ve. */
  mostrarRetiros: boolean;
}) {
  const campo =
    "min-h-10 rounded-md border border-input bg-card px-3 text-sm text-foreground";

  return (
    <form method="GET" className="space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            name="q"
            defaultValue={texto}
            placeholder="Buscar concepto, detalle o usuario"
            aria-label="Buscar en el historial"
            className={`${campo} w-full pl-9`}
          />
        </div>

        <select
          name="tipo"
          defaultValue={tipo}
          aria-label="Tipo de movimiento"
          className={`${campo} sm:w-48`}
        >
          <option value="">Todos los tipos</option>
          <option value="GASTO">Gastos</option>
          {mostrarRetiros ? <option value="RETIRO">Retiros</option> : null}
          <option value="TRANSFERENCIA">Transferencias</option>
          <option value="CIERRE">Cierres</option>
        </select>

        <select
          name="pago"
          defaultValue={pago}
          aria-label="Forma de pago"
          className={`${campo} sm:w-44`}
        >
          <option value="">Forma de pago</option>
          <option value="CAJA">Caja</option>
          <option value="EFECTIVO">Efectivo</option>
          <option value="TRANSFERENCIA">Transferencia</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <SlidersHorizontal className="size-3.5" />
          Afinar por fecha
        </span>
        <label className="flex items-center gap-1.5">
          Desde
          <input type="date" name="desde" defaultValue={desde} className={campo} />
        </label>
        <label className="flex items-center gap-1.5">
          Hasta
          <input type="date" name="hasta" defaultValue={hasta} className={campo} />
        </label>
        <button
          type="submit"
          className="ml-auto inline-flex min-h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
        >
          Aplicar
        </button>
      </div>
    </form>
  );
}
