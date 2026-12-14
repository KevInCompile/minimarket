import type { ReactNode } from "react";

export const PAPEL = {

  escritorio: "bg-[#e7e0d4]",

  hoja: "bg-[#f3efe6]",

  tinta: "text-[#1c1915]",

  renglon: "border-[#d9d0c2]",

  bordeHoja: "border-[#cfc6b6]",

  lapiz: "text-[#6d6458]",

  sello: "text-[#7a4b12]",
} as const;

export const SOMBRA_HOJA = "shadow-[0_18px_50px_rgba(60,42,20,0.12)]";

export const ENLACE_CUADERNO =
  "inline-flex min-h-11 items-center justify-center rounded-md px-4 text-sm font-semibold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1915] disabled:opacity-60";

export const ENLACE_TINTA =
  "bg-[#1c1915] text-[#f3efe6] hover:bg-[#2c261f]";

export const ENLACE_LINEA =
  "border border-[#1c1915] bg-transparent text-[#1c1915] hover:bg-[#1c1915]/5";

export const CAMPO_CUADERNO =
  "min-h-11 w-full rounded-none border-0 border-b border-[#cfc6b6] bg-transparent px-0 pb-1.5 text-base text-[#1c1915] placeholder:text-[#6d6458]/70 focus-visible:border-[#1c1915] focus-visible:outline-none";

export const ROTULO_CUADERNO =
  "font-sans text-[11px] font-semibold tracking-[0.14em] text-[#6d6458] uppercase";

export function Hoja({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <article
      className={`hoja-se-posa border border-[#cfc6b6] bg-[#f3efe6] text-[#1c1915] ${SOMBRA_HOJA} ${className}`}
    >
      {children}
    </article>
  );
}

export function Folio({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <p className={`${ROTULO_CUADERNO} ${className}`}>{children}</p>;
}

export function Sello({ children = "Sin confirmar" }: { children?: ReactNode }) {
  return (
    <span className="ml-2 inline-block -rotate-2 rounded-[2px] border-[1.5px] border-[#7a4b12] px-1.5 py-px align-middle font-sans text-[11px] font-semibold tracking-[0.08em] text-[#7a4b12] uppercase">
      {children}
    </span>
  );
}

export function MarcaCuaderno({ conBajada = true }: { conBajada?: boolean }) {
  return (
    <span className="inline-flex flex-col items-center">
      <span className="font-heading text-[2rem] leading-none font-medium tracking-tight">
        Mi Caja
      </span>
      {conBajada ? (
        <span className="mt-1.5 font-sans text-sm text-[#6d6458]">
          La tienda, en orden.
        </span>
      ) : null}
    </span>
  );
}

export function TintaGirando() {
  return (
    <span
      aria-hidden
      className="tinta-girando mr-2 inline-block size-3.5 rounded-full border-[1.5px] border-current border-t-transparent align-[-2px]"
    />
  );
}

export function AvisoHoja({
  tono = "nota",
  children,
}: {
  tono?: "nota" | "error";
  children: ReactNode;
}) {
  const borde = tono === "error" ? "border-[#1c1915]" : "border-[#7a4b12]";
  const texto = tono === "error" ? "text-[#1c1915]" : "text-[#6d6458]";
  return (
    <p
      role="status"
      className={`border-l-2 ${borde} pl-3 font-sans text-sm leading-relaxed ${texto}`}
    >
      {children}
    </p>
  );
}
