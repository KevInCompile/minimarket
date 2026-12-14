"use client";

import { useEffect } from "react";

const MARGEN_ANTES_DE_ENTRAR = "0px 0px -12% 0px";
const RENGLONES_SEGUIDOS = 5;
const PASO_RENGLON_MS = 60;

function puedeRevelar(): boolean {
  return (
    typeof IntersectionObserver !== "undefined" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

function yaEstaEnPantalla(renglon: HTMLElement): boolean {
  return renglon.getBoundingClientRect().top < window.innerHeight;
}

export function RevelarAlDesplazar() {
  useEffect(() => {
    if (!puedeRevelar()) return;

    const renglones = Array.from(
      document.querySelectorAll<HTMLElement>(".renglon-se-escribe"),
    );
    if (renglones.length === 0) return;

    const observador = new IntersectionObserver(
      (entradas) => {
        for (const entrada of entradas) {
          const el = entrada.target as HTMLElement;
          if (!entrada.isIntersecting) continue;
          el.classList.remove("renglon-oculto");
          el.classList.add("renglon-visible");
          observador.unobserve(el);
        }
      },
      { rootMargin: MARGEN_ANTES_DE_ENTRAR, threshold: 0.01 },
    );

    let previo: Element | null = null;
    let indice = 0;

    for (const renglon of renglones) {
      if (yaEstaEnPantalla(renglon)) continue;

      indice = renglon.parentElement === previo ? indice + 1 : 0;
      previo = renglon.parentElement;

      renglon.style.setProperty(
        "--retraso-renglon",
        `${Math.min(indice, RENGLONES_SEGUIDOS) * PASO_RENGLON_MS}ms`,
      );
      renglon.classList.add("renglon-oculto");
      observador.observe(renglon);
    }

    return () => observador.disconnect();
  }, []);

  return null;
}
