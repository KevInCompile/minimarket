import {
  CAMPOS_CORREGIBLES,
  ETIQUETA_CAMPO,
  camposDeLinea,
  opcionesDeCampo,
  textoDeDuda,
  type CampoCorregible,
  type Duda,
  type LineaNormalizada,
} from "./ingesta";

/**
 * El diálogo del bot, armado como datos.
 *
 * Acá no se habla con Telegram ni con la base: estas funciones dicen qué
 * mensaje y qué botones corresponden a cada momento, y por eso se pueden
 * probar sin red.
 *
 * La forma del diálogo es una pregunta por mensaje. Antes el bot volcaba el
 * resumen completo, la lista entera de preguntas y la instrucción de un
 * formato de texto (`2 45000`) en un solo mensaje: había que leer mucho y
 * además acertar una sintaxis.
 */

export type Boton = { texto: string; data: string };

/** Lo que el chat manda de vuelta cuando se toca un botón. */
export type Accion =
  | { tipo: "cargar"; borradorId: string }
  | { tipo: "descartar"; borradorId: string }
  | { tipo: "resumen"; borradorId: string }
  | { tipo: "corregir"; borradorId: string }
  | { tipo: "linea"; borradorId: string; linea: number }
  | { tipo: "campo"; borradorId: string; linea: number; campo: CampoCorregible }
  | { tipo: "opcion"; borradorId: string; valor: string }
  | { tipo: "saltar"; borradorId: string };

/**
 * Lee el `callback_data` de un botón.
 *
 * Telegram limita ese dato a 64 bytes, así que las piezas van separadas por
 * `:` y el id del borrador es un cuid, que entra holgado.
 */
export function leerAccion(data: string): Accion | null {
  const [tipo, borradorId, a, b] = (data ?? "").split(":");
  if (!borradorId) return null;

  switch (tipo) {
    case "cargar":
    case "descartar":
    case "resumen":
    case "corregir":
    case "saltar":
      return { tipo, borradorId } as Accion;
    case "linea": {
      const linea = Number(a);
      return Number.isInteger(linea) && linea > 0
        ? { tipo: "linea", borradorId, linea }
        : null;
    }
    case "campo": {
      const linea = Number(a);
      const campo = CAMPOS_CORREGIBLES.find((c) => c === b);
      return Number.isInteger(linea) && linea > 0 && campo
        ? { tipo: "campo", borradorId, linea, campo }
        : null;
    }
    case "opcion":
      return a ? { tipo: "opcion", borradorId, valor: a } : null;
    default:
      return null;
  }
}

/** Lo que el bot dice apenas leyó la foto: corto, sin volcar nada. */
export function mensajeLeido(cantidadDeLineas: number, faltan: number): string {
  const lineas =
    cantidadDeLineas === 1 ? "1 renglón" : `${cantidadDeLineas} renglones`;
  if (faltan === 0) {
    return `Leí ${lineas}. No me falta ningún dato.`;
  }
  return faltan === 1
    ? `Leí ${lineas}. Me falta un dato.`
    : `Leí ${lineas}. Me faltan ${faltan} datos.`;
}

/**
 * La pregunta de una duda, con sus botones.
 *
 * Si el campo tiene opciones cerradas se resuelve tocando; si no, el tendero
 * escribe solo el dato, sin número de línea ni palabras mágicas, porque el
 * borrador ya recuerda a qué le está respondiendo.
 */
export function pasoDeDuda(
  borradorId: string,
  linea: LineaNormalizada,
  duda: Duda,
): { texto: string; botones: Boton[][] } {
  const opciones = opcionesDeCampo(duda.campo);
  const texto = textoDeDuda(linea, duda.campo);

  if (!opciones) {
    return {
      texto: `${texto}\n\nEscriba solo el dato.`,
      botones: [[{ texto: "🗑️ Descartar", data: `descartar:${borradorId}` }]],
    };
  }

  return {
    texto,
    botones: [
      ...enFilas(
        opciones.map((o) => ({
          texto: etiquetaOpcion(o),
          data: `opcion:${borradorId}:${o}`,
        })),
      ),
      [{ texto: "🗑️ Descartar", data: `descartar:${borradorId}` }],
    ],
  };
}

/** Los botones del borrador listo: cargar, ver el detalle o corregir algo. */
export function botonesDeCierre(borradorId: string): Boton[][] {
  return [
    [
      { texto: "✅ Cargar", data: `cargar:${borradorId}` },
      { texto: "👀 Ver detalle", data: `resumen:${borradorId}` },
    ],
    [
      { texto: "✏️ Corregir", data: `corregir:${borradorId}` },
      { texto: "🗑️ Descartar", data: `descartar:${borradorId}` },
    ],
  ];
}

/** Elegir qué renglón corregir. */
export function botonesDeLineas(
  borradorId: string,
  lineas: LineaNormalizada[],
): Boton[][] {
  return [
    ...enFilas(
      lineas.map((l, i) => ({
        texto: `${i + 1}. ${recorte(l.descripcion.trim() || "sin descripción", 22)}`,
        data: `linea:${borradorId}:${i + 1}`,
      })),
      1,
    ),
    [{ texto: "« Volver", data: `resumen:${borradorId}` }],
  ];
}

/** Elegir qué dato de ese renglón está mal. */
export function botonesDeCampos(
  borradorId: string,
  linea: LineaNormalizada,
  numeroDeLinea: number,
): Boton[][] {
  return [
    ...enFilas(
      camposDeLinea(linea).map((campo) => ({
        texto: ETIQUETA_CAMPO[campo],
        data: `campo:${borradorId}:${numeroDeLinea}:${campo}`,
      })),
    ),
    [{ texto: "« Volver", data: `corregir:${borradorId}` }],
  ];
}

/** Cómo se lee una opción en un botón: sin mayúsculas de enum. */
function etiquetaOpcion(opcion: string): string {
  const especiales: Record<string, string> = {
    RETIRO_PERSONAL: "Retiro personal",
    NOMINA: "Nómina",
    SI: "Sí",
    NO: "No",
  };
  if (especiales[opcion]) return especiales[opcion];
  return opcion.charAt(0) + opcion.slice(1).toLowerCase();
}

/** Reparte los botones en filas para que se lean en un teléfono. */
function enFilas(botones: Boton[], porFila = 2): Boton[][] {
  const filas: Boton[][] = [];
  for (let i = 0; i < botones.length; i += porFila) {
    filas.push(botones.slice(i, i + porFila));
  }
  return filas;
}

function recorte(texto: string, largo: number): string {
  return texto.length <= largo ? texto : `${texto.slice(0, largo - 1)}…`;
}
