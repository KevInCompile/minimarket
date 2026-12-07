import { creaLectorGrok } from "./grok";
import type { LectorDeFotos } from "./lector";

export type { LectorDeFotos, ContextoLectura } from "./lector";
export { PROMPT_LECTURA, extraeJSON } from "./lector";

export function lectorActivo(): LectorDeFotos {
  return creaLectorGrok();
}
