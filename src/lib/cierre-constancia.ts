/**
 * Constancia del descuadre.
 *
 * Cuando la caja no cuadra, el cierre guarda por qué y quién contó la plata.
 * Sin eso, dentro de un mes nadie recuerda qué pasó con esos $20.000: el
 * número queda, la explicación no.
 *
 * Guardar la constancia **no corrige nada**. El faltante sigue estando y se
 * sigue viendo igual; lo único que cambia es que ahora se sabe por qué.
 */

/** Los motivos posibles. Lista cerrada: el texto libre no se puede comparar. */
export const MOTIVOS_DESCUADRE = [
  "CONTEO",
  "GASTO_OMITIDO",
  "ENTRADA_NO_REGISTRADA",
  "OTRO",
] as const;

export type MotivoDescuadre = (typeof MOTIVOS_DESCUADRE)[number];

const ETIQUETAS: Record<MotivoDescuadre, string> = {
  CONTEO: "Error en el conteo",
  GASTO_OMITIDO: "Gasto omitido",
  ENTRADA_NO_REGISTRADA: "Entrada no registrada",
  OTRO: "Otro motivo",
};

/**
 * Cómo se lee un motivo en pantalla.
 *
 * La columna es texto libre en la base, así que un valor fuera de la lista es
 * posible. En ese caso se dice que no se reconoce, en vez de dejar el renglón
 * vacío: un descuadre sin explicación visible es justo lo que esto evita.
 */
export function etiquetaMotivo(motivo: string): string {
  return esMotivoValido(motivo) ? ETIQUETAS[motivo] : "Motivo no reconocido";
}

export function esMotivoValido(valor: unknown): valor is MotivoDescuadre {
  return (
    typeof valor === "string" &&
    (MOTIVOS_DESCUADRE as readonly string[]).includes(valor)
  );
}

/** Largo máximo de «Revisado por»: un nombre, no una historia. */
const MAX_REVISADO_POR = 80;

/**
 * ¿Hay que explicar este cierre?
 *
 * Solo cuando el conteo no coincide. Un cierre que cuadra no tiene nada que
 * explicar, y uno sin conteo todavía no sabe si va a cuadrar.
 */
export function exigeConstancia(descuadre: number | null): boolean {
  return descuadre != null && descuadre !== 0;
}

export type ResultadoConstancia =
  | {
      ok: true;
      data: { motivo: MotivoDescuadre | null; revisadoPor: string | null };
    }
  | { ok: false; error: string; campo: "motivoDescuadre" | "revisadoPor" };

/**
 * Valida la constancia antes de confirmar un cierre.
 *
 * Si el cierre cuadra devuelve los dos campos en `null` aunque hayan llegado
 * con algo: un motivo sobre un cierre que cuadró no significa nada y confunde
 * a quien revise después.
 */
export function validaConstancia(args: {
  descuadre: number | null;
  motivo: string | null;
  revisadoPor: string | null;
}): ResultadoConstancia {
  if (!exigeConstancia(args.descuadre)) {
    return { ok: true, data: { motivo: null, revisadoPor: null } };
  }

  if (!esMotivoValido(args.motivo)) {
    return {
      ok: false,
      error: "Elija el motivo del descuadre.",
      campo: "motivoDescuadre",
    };
  }

  const revisadoPor = args.revisadoPor?.trim() ?? "";
  if (!revisadoPor) {
    return {
      ok: false,
      error: "Escriba quién revisó el conteo.",
      campo: "revisadoPor",
    };
  }
  if (revisadoPor.length > MAX_REVISADO_POR) {
    return {
      ok: false,
      error: "El nombre de quien revisó es demasiado largo.",
      campo: "revisadoPor",
    };
  }

  return { ok: true, data: { motivo: args.motivo, revisadoPor } };
}
