"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { marcarAvisosLeidos } from "@/server/actions/avisos";
import { cn } from "cn";

/**
 * Campanita de avisos.
 *
 * Recibe los avisos ya derivados y filtrados por rol desde el layout: este
 * componente no decide qué se ve, solo cómo se ve. Al abrirla, los avisos que
 * estaban sin leer se marcan leídos, porque abrirla es haberlos visto.
 */

/** El aviso tal como viaja al cliente: la fecha llega serializada. */
export type AvisoVista = {
  clave: string;
  titulo: string;
  detalle: string;
  href: string;
  leido: boolean;
};

export function Campanita({
  avisos,
  noLeidos,
}: {
  avisos: AvisoVista[];
  noLeidos: number;
}) {
  const [open, setOpen] = useState(false);
  const [, startTransition] = useTransition();
  // Se recuerda localmente para que el número baje apenas abre, sin esperar
  // al servidor.
  const [vistos, setVistos] = useState(false);

  const pendientes = vistos ? 0 : noLeidos;

  function alAbrir(abierto: boolean) {
    setOpen(abierto);
    if (!abierto) return;

    const sinLeer = avisos.filter((a) => !a.leido).map((a) => a.clave);
    if (sinLeer.length === 0) return;

    setVistos(true);
    startTransition(async () => {
      await marcarAvisosLeidos(sinLeer);
    });
  }

  return (
    <Popover open={open} onOpenChange={alAbrir}>
      <PopoverTrigger
        className="relative flex size-9 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
        aria-label={
          pendientes > 0
            ? `Avisos: ${pendientes} sin leer`
            : "Avisos: no hay nada sin leer"
        }
      >
        <Bell className="size-[18px]" />
        {pendientes > 0 ? (
          <span
            className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-danger px-1 font-numeric text-[10px] leading-4 font-bold tabular-nums text-background"
            aria-hidden="true"
          >
            {pendientes > 9 ? "9+" : pendientes}
          </span>
        ) : null}
      </PopoverTrigger>

      <PopoverContent align="end" className="w-80 gap-0 p-0">
        <p className="border-b border-border px-3.5 py-2.5 text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase">
          Avisos
        </p>

        {avisos.length === 0 ? (
          <p className="px-3.5 py-6 text-center text-sm text-muted-foreground">
            No hay nada pendiente. La caja está al día.
          </p>
        ) : (
          <ul className="max-h-96 overflow-y-auto">
            {avisos.map((aviso) => (
              <li key={aviso.clave}>
                <Link
                  href={aviso.href}
                  onClick={() => setOpen(false)}
                  className={cn(
                    "flex min-h-11 flex-col gap-0.5 border-b border-border px-3.5 py-3 last:border-b-0 hover:bg-accent",
                    aviso.leido ? "opacity-70" : null,
                  )}
                >
                  <span className="flex items-center gap-2 text-[13px] font-semibold">
                    {aviso.leido ? null : (
                      <span
                        className="size-1.5 shrink-0 rounded-full bg-danger"
                        aria-hidden="true"
                      />
                    )}
                    {aviso.titulo}
                  </span>
                  <span className="text-xs leading-relaxed text-muted-foreground">
                    {aviso.detalle}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </PopoverContent>
    </Popover>
  );
}
