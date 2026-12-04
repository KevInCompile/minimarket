/**
 * Contrato del lector de fotos.
 *
 * La app nunca habla con un proveedor de IA directamente: pide un
 * `LectorDeFotos` y listo. Cambiar de modelo es escribir otro adaptador.
 */

import type { LecturaCruda } from "../ingesta";

export type ContextoLectura = {
  /** Fecha de hoy en ISO (`2026-12-04`), para que el modelo resuelva "hoy". */
  hoy: string;
  /** Proveedores que ya existen en la tienda, para no crear duplicados. */
  proveedoresConocidos: string[];
};

export type LectorDeFotos = {
  nombre: string;
  leer(args: {
    imagen: Buffer | Uint8Array;
    mimeType: string;
    contexto: ContextoLectura;
  }): Promise<LecturaCruda>;
};

/**
 * Instrucción del sistema. Es la parte más delicada del módulo: define que
 * el modelo prefiera preguntar antes que inventar.
 */
export const PROMPT_LECTURA = `Sos el asistente de carga de un minimarket colombiano.
Recibís la foto de una factura, un recibo, un comprobante de transferencia o una
anotación a mano, y tenés que proponer los registros que habría que cargar.

Respondé SOLO con un objeto JSON válido, sin texto alrededor, con esta forma:

{
  "resumen": "una frase de qué es la foto",
  "lineas": [
    {
      "tipo": "gasto" | "retiro" | "transferencia",
      "fecha": "DD/MM/AAAA",
      "descripcion": "proveedor del gasto o concepto del retiro",
      "valor": "45.000",
      "pagadoCon": "caja" | "efectivo" | "transferencia",
      "saleDe": "efectivo" | "caja" | "transferencia",
      "tipoRetiro": "arriendo" | "nomina" | "servicios" | "impuestos" | "prestamo" | "retiro_personal" | "otro",
      "nota": "texto corto opcional",
      "confianza": 0
    }
  ],
  "preguntas": ["preguntas en español para la persona"]
}

Reglas:
- NO INVENTES NADA. Si un dato no se ve claro en la foto, omití ese campo y agregá
  una pregunta corta en "preguntas". Es mejor preguntar que adivinar.
- "confianza" es un número de 0 a 100: qué tan seguro estás de esa línea completa.
- Los valores son pesos colombianos; copialos tal como aparecen en la foto.
- "pagadoCon" aplica solo a gastos; "saleDe" y "tipoRetiro" solo a retiros.
- Si el nombre del proveedor coincide con uno de los proveedores conocidos que te
  paso, usá exactamente ese nombre.
- Una foto puede tener varios registros: devolvé una línea por cada uno.
- Si la foto no tiene nada cargable, devolvé "lineas": [] y explicá por qué en
  "resumen".`;

/** Arma el mensaje con el contexto de la tienda para esta foto. */
export function contextoATexto(contexto: ContextoLectura): string {
  const proveedores = contexto.proveedoresConocidos.length
    ? contexto.proveedoresConocidos.join(", ")
    : "(ninguno registrado todavía)";
  return `Hoy es ${contexto.hoy}.\nProveedores conocidos de la tienda: ${proveedores}.`;
}

/**
 * Saca el objeto JSON de la respuesta del modelo.
 *
 * Tolera bloques ```json y prosa alrededor, que es lo que suele pasar aunque
 * el prompt pida JSON pelado.
 */
export function extraeJSON(texto: string): unknown {
  const limpio = (texto ?? "").trim();
  if (!limpio) {
    throw new Error("El modelo no devolvió nada: no hay JSON que leer.");
  }

  const candidatos: string[] = [];

  const cerca = limpio.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (cerca) candidatos.push(cerca[1]);

  candidatos.push(limpio);

  const primerLlave = limpio.indexOf("{");
  const ultimaLlave = limpio.lastIndexOf("}");
  if (primerLlave !== -1 && ultimaLlave > primerLlave) {
    candidatos.push(limpio.slice(primerLlave, ultimaLlave + 1));
  }

  for (const c of candidatos) {
    try {
      return JSON.parse(c.trim());
    } catch {
      // Se prueba el siguiente candidato.
    }
  }

  throw new Error(
    "La respuesta del modelo no es JSON válido, no se pudo leer la foto.",
  );
}
