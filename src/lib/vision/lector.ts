import type { LecturaCruda } from "../ingesta";

export type ContextoLectura = {
  hoy: string;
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

export const PROMPT_LECTURA = `Es el asistente de carga de un minimarket colombiano.
Recibe la foto de una factura, un recibo, un comprobante de transferencia o una
anotación a mano, y tiene que proponer los registros que habría que cargar.

Responda SOLO con un objeto JSON válido, sin texto alrededor, con esta forma:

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
  "preguntas": ["preguntas en español neutro, de usted, para la persona"]
}

Reglas:
- NO INVENTES NADA. Si un dato no se ve claro en la foto, omita ese campo y agregue
  una pregunta corta en "preguntas". Es mejor preguntar que adivinar.
- Las preguntas van en español neutro, con usted. Sin voseo.
- "confianza" es un número de 0 a 100: qué tan seguro está de esa línea completa.
- Los valores son pesos colombianos; cópielos tal como aparecen en la foto.
- "pagadoCon" aplica solo a gastos; "saleDe" y "tipoRetiro" solo a retiros.
- Si el nombre del proveedor coincide con uno de los proveedores conocidos que le
  paso, use exactamente ese nombre.
- Una foto puede tener varios registros: devuelva una línea por cada uno.
- Si la foto no tiene nada cargable, devuelva "lineas": [] y explique por qué en
  "resumen".`;

export function contextoATexto(contexto: ContextoLectura): string {
  const proveedores = contexto.proveedoresConocidos.length
    ? contexto.proveedoresConocidos.join(", ")
    : "(ninguno registrado todavía)";
  return `Hoy es ${contexto.hoy}.\nProveedores conocidos de la tienda: ${proveedores}.`;
}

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
    } catch {}
  }

  throw new Error(
    "La respuesta del modelo no es JSON válido, no se pudo leer la foto.",
  );
}
