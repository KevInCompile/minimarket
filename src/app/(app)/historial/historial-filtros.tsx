"use client";

import { useRef } from "react";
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
  const form = useRef<HTMLFormElement>(null);
  // Los valores de la maqueta, tal cual: radio de 6px, 11px de relleno
  // vertical y letra chica. Lo que yo tenia era bastante mas grande, y por
  // eso se veia otra cosa. El fondo es el papel y no el blanco del panel,
  // asi el campo se recorta contra la tarjeta.
  const caja =
    "rounded-[6px] border border-border bg-background px-3 py-[11px] text-[11px] text-foreground";
  const cajaFecha =
    "rounded-[6px] border border-border bg-background px-2.5 py-[9px] text-[11px] text-foreground";

  // Sin botón: cambiar un filtro lo aplica. El buscador espera a que se
  // termine de escribir (Enter o salir del campo) para no recargar en cada
  // tecla.
  const aplicar = () => form.current?.requestSubmit();

  return (
    <form method="GET" ref={form} className="space-y-3">
      <div className="flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            name="q"
            defaultValue={texto}
            placeholder="Buscar concepto, detalle o usuario"
            aria-label="Buscar en el historial"
            onBlur={aplicar}
            className={`${caja} w-full pl-9`}
          />
        </div>

        <select
          name="tipo"
          defaultValue={tipo}
          aria-label="Tipo de movimiento"
          onChange={aplicar}
          className={`${caja} text-[10px] sm:w-40`}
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
          onChange={aplicar}
          className={`${caja} text-[10px] sm:w-36`}
        >
          <option value="">Forma de pago</option>
          <option value="CAJA">Caja</option>
          <option value="EFECTIVO">Efectivo</option>
          <option value="TRANSFERENCIA">Transferencia</option>
        </select>
      </div>

      <div className="flex flex-wrap items-center gap-2.5 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-2">
          <SlidersHorizontal className="size-4" />
          Afinar por fecha
        </span>
        <label className="flex items-center gap-2">
          Desde
          <input
            type="date"
            name="desde"
            defaultValue={desde}
            onChange={aplicar}
            className={`${cajaFecha} w-[128px]`}
          />
        </label>
        <label className="flex items-center gap-2">
          Hasta
          <input
            type="date"
            name="hasta"
            defaultValue={hasta}
            onChange={aplicar}
            className={`${cajaFecha} w-[128px]`}
          />
        </label>
        {/* Sin JavaScript no hay submit automático: este botón queda como
            respaldo y no se ve cuando el navegador puede aplicar solo. */}
        <noscript>
          <button
            type="submit"
            className="inline-flex min-h-10 items-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground"
          >
            Aplicar
          </button>
        </noscript>
      </div>
    </form>
  );
}
