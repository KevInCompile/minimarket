/**
 * Normalización de lo que un modelo de visión lee en una foto.
 *
 * Regla de oro del módulo: **nunca se inventa un dato**. Cuando algo no se
 * pudo leer, la línea se conserva con el campo en `null` y se agrega una
 * pregunta en español para que la persona lo complete. Nada de esto escribe
 * en la base: produce la propuesta que después se confirma a mano.
 *
 * Todo acá es puro (sin red, sin Prisma, sin reloj propio): la fecha de
 * referencia entra siempre por parámetro.
 */

import type { PagadoCon, SaleDe, TipoRetiro } from "@prisma/client";
import { startOfDayUTC, toISODate } from "./dates";
import { formatCOP } from "./format";

/** Por debajo de esta confianza (0-100) la línea se marca para revisar. */
export const UMBRAL_CONFIANZA = 70;

export type TipoRegistro = "GASTO" | "RETIRO" | "TRANSFERENCIA";

/** Una línea tal como la devuelve el modelo: todo opcional, puede no leerla. */
export type LineaCruda = {
  tipo?: string;
  fecha?: string;
  descripcion?: string;
  valor?: string | number;
  pagadoCon?: string;
  saleDe?: string;
  tipoRetiro?: string;
  nota?: string;
  confianza?: number;
};

/** La respuesta cruda del modelo de visión. */
export type LecturaCruda = {
  resumen: string;
  lineas: LineaCruda[];
  preguntas: string[];
};

/** Una línea ya normalizada, lista para guardarse como `IngestaLinea`. */
export type LineaNormalizada = {
  orden: number;
  tipo: TipoRegistro;
  fecha: Date | null;
  descripcion: string;
  valor: number | null;
  pagadoCon: PagadoCon | null;
  saleDe: SaleDe | null;
  tipoRetiro: TipoRetiro | null;
  nota: string | null;
  confianza: number;
  incluir: boolean;
};

export type EstadoLectura = "PENDIENTE" | "NECESITA_DATOS";

export type LecturaNormalizada = {
  resumen: string;
  lineas: LineaNormalizada[];
  preguntas: string[];
  estado: EstadoLectura;
};

/** Minúsculas y sin acentos, para comparar texto suelto del modelo. */
function clave(texto: unknown): string {
  if (typeof texto !== "string") return "";
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

/**
 * Valor en pesos tal como aparece en una factura: "45.000", "$ 45.000",
 * "45,000", "COP 45.000", "45.000,50".
 *
 * A diferencia de `valorANumero` (formulario de gastos), devuelve `null`
 * cuando no se pudo leer: "no lo pude leer" no es lo mismo que "cero".
 */
export function parsearValorCOP(raw: unknown): number | null {
  if (raw == null) return null;

  if (typeof raw === "number") {
    if (!Number.isFinite(raw) || raw <= 0) return null;
    return Math.round(raw);
  }

  if (typeof raw !== "string") return null;
  const texto = raw.trim();
  if (!texto) return null;
  if (texto.startsWith("-")) return null;

  // Una coma seguida de 1 o 2 dígitos al final son centavos; con 3 es
  // separador de miles ("45,000").
  const conCentavos = texto.match(/^(.*),(\d{1,2})$/);
  const enteroTexto = conCentavos ? conCentavos[1] : texto;
  const centavos = conCentavos ? Number(`0.${conCentavos[2]}`) : 0;

  const digitos = enteroTexto.replace(/[^0-9]/g, "");
  if (!digitos) return null;

  const n = Number(digitos) + centavos;
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

/** Construye una fecha UTC validando que el día exista de verdad. */
function fechaUTCValida(anio: number, mes: number, dia: number): Date | null {
  if (mes < 1 || mes > 12 || dia < 1 || dia > 31) return null;
  const d = new Date(Date.UTC(anio, mes - 1, dia));
  if (
    d.getUTCFullYear() !== anio ||
    d.getUTCMonth() !== mes - 1 ||
    d.getUTCDate() !== dia
  ) {
    return null;
  }
  return d;
}

/**
 * Fecha leída de la foto: ISO (`2026-12-04`) o día/mes/año colombiano
 * (`04/12/2026`, `4-12-2026`, `04/12/26`).
 *
 * Una fecha más de un día en el futuro se descarta: es lectura mala, no un
 * registro adelantado.
 */
export function parsearFechaIngesta(raw: unknown, hoy: Date): Date | null {
  if (typeof raw !== "string") return null;
  const texto = raw.trim();
  if (!texto) return null;

  let fecha: Date | null = null;

  const iso = texto.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
  if (iso) {
    fecha = fechaUTCValida(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  } else {
    const dmy = texto.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2}|\d{4})$/);
    if (dmy) {
      const anioCrudo = Number(dmy[3]);
      const anio = dmy[3].length === 2 ? 2000 + anioCrudo : anioCrudo;
      fecha = fechaUTCValida(anio, Number(dmy[2]), Number(dmy[1]));
    }
  }

  if (!fecha) return null;

  const limite = startOfDayUTC(hoy).getTime() + 86_400_000; // hasta mañana
  if (fecha.getTime() > limite) return null;

  return fecha;
}

export function normalizaTipo(raw: unknown): TipoRegistro | null {
  const k = clave(raw);
  if (!k) return null;
  if (/(gasto|compra|factura|proveedor)/.test(k)) return "GASTO";
  if (/(retiro|pago de|egreso)/.test(k)) return "RETIRO";
  if (/(transferencia|nequi|daviplata|consignacion)/.test(k)) {
    return "TRANSFERENCIA";
  }
  return null;
}

export function normalizaPagadoCon(raw: unknown): PagadoCon | null {
  const k = clave(raw);
  if (!k) return null;
  if (k.includes("caja")) return "CAJA";
  if (k.includes("efectivo")) return "EFECTIVO";
  if (/(transferencia|nequi|daviplata|consignacion)/.test(k)) {
    return "TRANSFERENCIA";
  }
  return null;
}

export function normalizaSaleDe(raw: unknown): SaleDe | null {
  const k = clave(raw);
  if (!k) return null;
  if (k.includes("caja")) return "CAJA";
  if (k.includes("efectivo")) return "EFECTIVO";
  if (/(transferencia|nequi|daviplata|consignacion)/.test(k)) {
    return "TRANSFERENCIA";
  }
  return null;
}

/**
 * Tipo de retiro. Si el texto existe pero no se reconoce cae en `OTRO`:
 * el tipo es una etiqueta, no un dato que se pueda inventar mal.
 */
export function normalizaTipoRetiro(raw: unknown): TipoRetiro | null {
  const k = clave(raw);
  if (!k) return null;
  if (k.includes("arriendo") || k.includes("alquiler")) return "ARRIENDO";
  if (k.includes("nomina") || k.includes("sueldo") || k.includes("salario")) {
    return "NOMINA";
  }
  if (k.includes("servicio")) return "SERVICIOS";
  if (k.includes("impuesto") || k.includes("dian")) return "IMPUESTOS";
  if (k.includes("prestamo") || k.includes("deuda")) return "PRESTAMO";
  if (k.includes("personal")) return "RETIRO_PERSONAL";
  return "OTRO";
}

function confianzaValida(raw: unknown): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function textoOVacio(raw: unknown): string {
  return typeof raw === "string" ? raw.trim() : "";
}

/**
 * Convierte la lectura cruda en una propuesta de registros + las preguntas
 * que hay que hacerle a la persona.
 *
 * Nunca completa un hueco con un valor inventado: o queda `null` y se
 * pregunta, o (solo para la forma de pago de un gasto, que casi siempre es
 * caja) se propone un valor por defecto y se pregunta igual.
 */
export function normalizaLectura(
  cruda: LecturaCruda,
  hoy: Date,
): LecturaNormalizada {
  const preguntas: string[] = [];
  const pregunta = (nroLinea: number, texto: string) => {
    preguntas.push(`Línea ${nroLinea}: ${texto}`);
  };

  const lineas: LineaNormalizada[] = [];

  for (const [i, cr] of (cruda.lineas ?? []).entries()) {
    const nro = i + 1;
    const tipo = normalizaTipo(cr.tipo);

    if (!tipo) {
      const visto = textoOVacio(cr.tipo);
      pregunta(
        nro,
        visto
          ? `no reconocí el tipo "${visto}", ¿es gasto, retiro o transferencia?`
          : "no pude ver si es gasto, retiro o transferencia, ¿cuál es?",
      );
      continue;
    }

    const fecha = parsearFechaIngesta(cr.fecha, hoy);
    if (!fecha) pregunta(nro, "no pude leer la fecha, ¿de qué día es?");

    const valor = parsearValorCOP(cr.valor);
    if (valor === null) pregunta(nro, "no pude leer el valor, ¿cuánto fue?");

    const descripcion = textoOVacio(cr.descripcion);
    if (!descripcion && tipo === "GASTO") {
      pregunta(nro, "no pude leer el proveedor, ¿cuál es?");
    }
    if (!descripcion && tipo === "RETIRO") {
      pregunta(nro, "no pude leer la descripción, ¿de qué es el retiro?");
    }

    let pagadoCon: PagadoCon | null = null;
    let saleDe: SaleDe | null = null;
    let tipoRetiro: TipoRetiro | null = null;

    if (tipo === "GASTO") {
      pagadoCon = normalizaPagadoCon(cr.pagadoCon);
      if (!pagadoCon) {
        // La caja del día es lo normal en el minimarket, pero sigue siendo
        // una suposición: se propone y se pregunta.
        pagadoCon = "CAJA";
        pregunta(nro, "no vi con qué se pagó, propuse caja del día, ¿está bien?");
      }
    }

    if (tipo === "RETIRO") {
      saleDe = normalizaSaleDe(cr.saleDe);
      if (!saleDe) {
        pregunta(nro, "¿de dónde sale la plata: efectivo, caja o transferencia?");
      }
      // El tipo se infiere de la descripción cuando el modelo no lo dijo
      // ("Pago arriendo" → ARRIENDO). Si ni así se reconoce, queda OTRO,
      // pero se pregunta: una etiqueta puesta al azar también ensucia.
      const tipoExplicito = normalizaTipoRetiro(cr.tipoRetiro);
      const inferido = tipoExplicito ?? normalizaTipoRetiro(cr.descripcion);
      tipoRetiro = inferido ?? "OTRO";
      if (!tipoExplicito && tipoRetiro === "OTRO") {
        pregunta(nro, "no sé qué tipo de retiro es, lo dejé en Otro, ¿está bien?");
      }
    }

    const confianza = confianzaValida(cr.confianza);
    if (confianza < UMBRAL_CONFIANZA) {
      pregunta(nro, "no estoy seguro de esta lectura, revisala antes de confirmar.");
    }

    lineas.push({
      orden: lineas.length,
      tipo,
      fecha,
      descripcion,
      valor,
      pagadoCon,
      saleDe,
      tipoRetiro,
      nota: textoOVacio(cr.nota) || null,
      confianza,
      incluir: true,
    });
  }

  // Las preguntas que trajo el modelo se respetan tal cual.
  for (const p of cruda.preguntas ?? []) {
    const texto = textoOVacio(p);
    if (texto) preguntas.push(texto);
  }

  const unicas = [...new Set(preguntas)];

  return {
    resumen: textoOVacio(cruda.resumen),
    lineas,
    preguntas: unicas,
    estado: unicas.length > 0 || lineas.length === 0 ? "NECESITA_DATOS" : "PENDIENTE",
  };
}

/**
 * Lo mínimo que necesita una línea para poder convertirse en un registro
 * real. Es un subconjunto de `IngestaLinea`, así sirve igual para lo que
 * viene de la base que para lo recién normalizado.
 */
export type LineaConfirmable = {
  orden: number;
  tipo: TipoRegistro;
  fecha: Date | null;
  descripcion: string;
  valor: number | null;
  pagadoCon: PagadoCon | null;
  saleDe: SaleDe | null;
  incluir: boolean;
};

/**
 * Qué le falta a una línea para poder confirmarse. Lista vacía = está lista.
 *
 * No arregla nada: solo dice qué falta, porque completar un hueco es
 * decisión de la persona (S2, S6).
 */
export function faltantesDeLinea(linea: LineaConfirmable): string[] {
  const faltan: string[] = [];
  if (!linea.fecha) faltan.push("la fecha");
  if (linea.valor === null || linea.valor <= 0) faltan.push("el valor");

  if (linea.tipo === "GASTO") {
    if (!linea.descripcion.trim()) faltan.push("el proveedor");
    if (!linea.pagadoCon) faltan.push("con qué se pagó");
  }
  if (linea.tipo === "RETIRO") {
    if (!linea.descripcion.trim()) faltan.push("la descripción");
    if (!linea.saleDe) faltan.push("de dónde sale la plata");
  }
  return faltan;
}

export type ResultadoValidacion =
  | { ok: true; lineas: LineaConfirmable[] }
  | { ok: false; errores: string[] };

/**
 * Valida el borrador completo antes de crear registros reales.
 *
 * Solo mira las líneas marcadas para incluir; si no queda ninguna, falla:
 * confirmar un borrador vacío sería un no-op silencioso.
 */
export function validaConfirmacion(
  lineas: LineaConfirmable[],
): ResultadoValidacion {
  const incluidas = lineas.filter((l) => l.incluir);
  if (incluidas.length === 0) {
    return { ok: false, errores: ["No hay ninguna línea marcada para cargar."] };
  }

  const errores: string[] = [];
  for (const l of incluidas) {
    const faltan = faltantesDeLinea(l);
    if (faltan.length > 0) {
      errores.push(`Línea ${l.orden + 1}: falta ${faltan.join(", ")}.`);
    }
  }

  return errores.length > 0 ? { ok: false, errores } : { ok: true, lineas: incluidas };
}

/**
 * Quita las preguntas que apuntaban a una línea que la persona ya corrigió.
 *
 * Sin esto el borrador sigue mostrando "no pude leer el valor" después de
 * que el valor fue escrito a mano.
 */
export function preguntasSinLinea(
  preguntas: string[],
  nroLinea: number,
): string[] {
  const prefijo = `Línea ${nroLinea}:`;
  return preguntas.filter((p) => !p.startsWith(prefijo));
}

const ETIQUETA_TIPO: Record<TipoRegistro, string> = {
  GASTO: "Gasto",
  RETIRO: "Retiro",
  TRANSFERENCIA: "Transferencia",
};

function fechaCorta(fecha: Date | null): string {
  if (!fecha) return "fecha pendiente";
  const [a, m, d] = toISODate(fecha).split("-");
  return `${d}/${m}/${a}`;
}

/**
 * Resumen en texto de los registros propuestos, para el mensaje de Telegram
 * y la vista previa de la app.
 */
export function resumenLineas(lineas: LineaNormalizada[]): string {
  return lineas
    .map((l, i) => {
      const partes = [
        `${i + 1}.`,
        ETIQUETA_TIPO[l.tipo],
        l.descripcion || "sin descripción",
        l.valor === null ? "valor pendiente" : formatCOP(l.valor),
      ];
      if (l.pagadoCon) partes.push(l.pagadoCon.toLowerCase());
      if (l.saleDe) partes.push(`sale de ${l.saleDe.toLowerCase()}`);
      partes.push(fechaCorta(l.fecha));
      return partes.join(" · ");
    })
    .join("\n");
}
