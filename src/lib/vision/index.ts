/**
 * Punto único de entrada al lector de fotos.
 *
 * El resto de la app importa `lectorActivo()` y nunca un proveedor concreto:
 * así cambiar de modelo es tocar solo este archivo.
 */

import { creaLectorAnthropic } from "./anthropic";
import type { LectorDeFotos } from "./lector";

export type { LectorDeFotos, ContextoLectura } from "./lector";
export { PROMPT_LECTURA, extraeJSON } from "./lector";

export function lectorActivo(): LectorDeFotos {
  return creaLectorAnthropic();
}
