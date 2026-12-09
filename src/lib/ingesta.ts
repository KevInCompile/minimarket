import type { PagadoCon, SaleDe, TipoRetiro } from "@prisma/client";
import { startOfDayUTC, toISODate } from "./dates";
import { formatCOP } from "./format";

export const UMBRAL_CONFIANZA = 70;

export type TipoRegistro = "GASTO" | "RETIRO" | "TRANSFERENCIA" | "CIERRE";

export type LineaCruda = {
  tipo?: string;
  fecha?: string;
  descripcion?: string;
  valor?: string | number;
  cajaApertura?: string | number;
  efectivoGuardado?: string | number;
  pagadoCon?: string;
  saleDe?: string;
  tipoRetiro?: string;
  nota?: string;
  confianza?: number;
};

export type LecturaCruda = {
  resumen: string;
  lineas: LineaCruda[];
  preguntas: string[];
};

export type LineaNormalizada = {
  orden: number;
  tipo: TipoRegistro;
  fecha: Date | null;
  descripcion: string;
  valor: number | null;
  cajaApertura: number | null;
  efectivoGuardado: number | null;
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

function minusculasSinAcento(texto: unknown): string {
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

  const conCentavos = texto.match(/^(.*),(\d{1,2})$/);
  const enteroTexto = conCentavos ? conCentavos[1] : texto;
  const centavos = conCentavos ? Number(`0.${conCentavos[2]}`) : 0;

  const digitos = enteroTexto.replace(/[^0-9]/g, "");
  if (!digitos) return null;

  const n = Number(digitos) + centavos;
  if (!Number.isFinite(n) || n <= 0) return null;
  return Math.round(n);
}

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

  const limite = startOfDayUTC(hoy).getTime() + 86_400_000;
  if (fecha.getTime() > limite) return null;

  return fecha;
}

function parsearPesos(raw: unknown): number | null {
  const n = parsearValorCOP(raw);
  if (n !== null) return n;
  if (typeof raw === "number" && raw === 0) return 0;
  if (typeof raw === "string" && /^[$€\s]*0+([.,]0+)?$/.test(raw.trim())) return 0;
  return null;
}

export function normalizaTipo(raw: unknown): TipoRegistro | null {
  const k = minusculasSinAcento(raw);
  if (!k) return null;
  if (/(cierre|arqueo|cuadre)/.test(k)) return "CIERRE";
  if (/(gasto|compra|factura|proveedor)/.test(k)) return "GASTO";
  if (/(retiro|pago de|egreso)/.test(k)) return "RETIRO";
  if (/(transferencia|nequi|daviplata|consignacion)/.test(k)) {
    return "TRANSFERENCIA";
  }
  return null;
}

export function normalizaPagadoCon(raw: unknown): PagadoCon | null {
  const k = minusculasSinAcento(raw);
  if (!k) return null;
  if (k.includes("caja")) return "CAJA";
  if (k.includes("efectivo")) return "EFECTIVO";
  if (/(transferencia|nequi|daviplata|consignacion)/.test(k)) {
    return "TRANSFERENCIA";
  }
  return null;
}

export function normalizaSaleDe(raw: unknown): SaleDe | null {
  const k = minusculasSinAcento(raw);
  if (!k) return null;
  if (k.includes("caja")) return "CAJA";
  if (k.includes("efectivo")) return "EFECTIVO";
  if (/(transferencia|nequi|daviplata|consignacion)/.test(k)) {
    return "TRANSFERENCIA";
  }
  return null;
}

export function normalizaTipoRetiro(raw: unknown): TipoRetiro | null {
  const k = minusculasSinAcento(raw);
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
          ? `no reconocí el tipo "${visto}", ¿es gasto, retiro, transferencia o cierre?`
          : "no pude ver si es gasto, retiro, transferencia o cierre, ¿cuál es?",
      );
      continue;
    }

    const fecha = parsearFechaIngesta(cr.fecha, hoy);
    if (!fecha) pregunta(nro, "no pude leer la fecha, ¿de qué día es?");

    const valor = parsearValorCOP(cr.valor);
    const cajaApertura = parsearPesos(cr.cajaApertura);
    const efectivoGuardado = parsearPesos(cr.efectivoGuardado);
    if (valor === null && tipo !== "CIERRE") {
      pregunta(nro, "no pude leer el valor, ¿cuánto fue?");
    }
    if (tipo === "CIERRE" && valor === null) {
      pregunta(nro, "no pude leer la caja al cierre, ¿cuánto quedó?");
    }
    if (tipo === "CIERRE" && efectivoGuardado === null) {
      pregunta(nro, "no pude leer el efectivo guardado, ¿cuánto es?");
    }

    const descripcion =
      textoOVacio(cr.descripcion) || (tipo === "CIERRE" ? "Cierre de caja" : "");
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
        pagadoCon = "CAJA";
        pregunta(nro, "no vi con qué se pagó, propuse caja del día, ¿está bien?");
      }
    }

    if (tipo === "RETIRO") {
      saleDe = normalizaSaleDe(cr.saleDe);
      if (!saleDe) {
        pregunta(nro, "¿de dónde sale la plata: efectivo, caja o transferencia?");
      }
      const tipoExplicito = normalizaTipoRetiro(cr.tipoRetiro);
      const inferido = tipoExplicito ?? normalizaTipoRetiro(cr.descripcion);
      tipoRetiro = inferido ?? "OTRO";
      if (!tipoExplicito && tipoRetiro === "OTRO") {
        pregunta(nro, "no sé qué tipo de retiro es, lo dejé en Otro, ¿está bien?");
      }
    }

    const confianza = confianzaValida(cr.confianza);
    if (confianza < UMBRAL_CONFIANZA) {
      pregunta(nro, "no estoy seguro de esta lectura, revísela antes de confirmar.");
    }

    lineas.push({
      orden: lineas.length,
      tipo,
      fecha,
      descripcion,
      valor,
      cajaApertura,
      efectivoGuardado,
      pagadoCon,
      saleDe,
      tipoRetiro,
      nota: textoOVacio(cr.nota) || null,
      confianza,
      incluir: true,
    });
  }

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

export type LineaConfirmable = {
  orden: number;
  tipo: TipoRegistro;
  fecha: Date | null;
  descripcion: string;
  valor: number | null;
  cajaApertura?: number | null;
  efectivoGuardado?: number | null;
  pagadoCon: PagadoCon | null;
  saleDe: SaleDe | null;
  incluir: boolean;
};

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
  if (linea.tipo === "CIERRE" && linea.efectivoGuardado == null) {
    faltan.push("el efectivo guardado");
  }
  return faltan;
}

export type LineaListaParaCargar = Omit<LineaConfirmable, "fecha" | "valor" | "incluir"> & {
  fecha: Date;
  valor: number;
  incluir: true;
};

export type ResultadoValidacion =
  | { ok: true; lineas: LineaListaParaCargar[] }
  | { ok: false; errores: string[] };

function aLineaLista(linea: LineaConfirmable): LineaListaParaCargar | string {
  const faltan = faltantesDeLinea(linea);
  if (faltan.length > 0) {
    return `Línea ${linea.orden + 1}: falta ${faltan.join(", ")}.`;
  }
  if (!linea.fecha || linea.valor === null) {
    return `Línea ${linea.orden + 1}: falta la fecha, el valor.`;
  }
  return {
    orden: linea.orden,
    tipo: linea.tipo,
    fecha: linea.fecha,
    descripcion: linea.descripcion,
    valor: linea.valor,
    pagadoCon: linea.pagadoCon,
    saleDe: linea.saleDe,
    incluir: true,
  };
}

export function validaConfirmacion(
  lineas: LineaConfirmable[],
): ResultadoValidacion {
  const incluidas = lineas.filter((l) => l.incluir);
  if (incluidas.length === 0) {
    return { ok: false, errores: ["No hay ninguna línea marcada para cargar."] };
  }

  const listas: LineaListaParaCargar[] = [];
  const errores: string[] = [];
  for (const l of incluidas) {
    const r = aLineaLista(l);
    if (typeof r === "string") errores.push(r);
    else listas.push(r);
  }

  return errores.length > 0 ? { ok: false, errores } : { ok: true, lineas: listas };
}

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
  CIERRE: "Cierre",
};

const RESPUESTA_SI = /^(si|ok|esta bien|correcto|de acuerdo)$/;

export type ResultadoRespuesta = {
  lineas: LineaNormalizada[];
  preguntas: string[];
  cambio: string | null;
};

function esMedioDePago(dato: string): boolean {
  return /^(caja|efectivo|transferencia|nequi|daviplata|consignacion)$/.test(
    minusculasSinAcento(dato),
  );
}

function tipoRetiroExplicito(dato: string): TipoRetiro | null {
  const clave = minusculasSinAcento(dato);
  if (clave === "otro") return "OTRO";
  const tipo = normalizaTipoRetiro(dato);
  if (!tipo || tipo === "OTRO") return null;
  if (
    clave === "arriendo" ||
    clave === "alquiler" ||
    clave === "nomina" ||
    clave === "sueldo" ||
    clave === "salario" ||
    clave === "servicios" ||
    clave === "servicio" ||
    clave === "impuestos" ||
    clave === "impuesto" ||
    clave === "dian" ||
    clave === "prestamo" ||
    clave === "deuda" ||
    clave === "personal" ||
    clave === "retiro personal"
  ) {
    return tipo;
  }
  return null;
}

function huecoDeLinea(linea: LineaNormalizada, dato: string, hoy: Date): LineaNormalizada | null {
  const siguiente = { ...linea };
  const clave = minusculasSinAcento(dato);
  if (RESPUESTA_SI.test(clave)) return siguiente;

  const fecha = parsearFechaIngesta(dato, hoy);
  const pesos = parsearPesos(dato);

  if (!siguiente.fecha && fecha) {
    siguiente.fecha = fecha;
    return siguiente;
  }
  if (siguiente.tipo === "CIERRE") {
    const aperturaDicha = dato.match(/^(?:caja\s+(?:de\s+)?)?apertura\s+(.+)$/i);
    if (aperturaDicha) {
      const apertura = parsearPesos(aperturaDicha[1]);
      if (apertura == null) return null;
      siguiente.cajaApertura = apertura;
      return siguiente;
    }
    if (siguiente.valor == null && pesos != null) {
      siguiente.valor = pesos;
      return siguiente;
    }
    if (siguiente.efectivoGuardado == null && pesos != null) {
      siguiente.efectivoGuardado = pesos;
      return siguiente;
    }
    if (siguiente.cajaApertura == null && pesos != null) {
      siguiente.cajaApertura = pesos;
      return siguiente;
    }
    return null;
  }
  if ((siguiente.valor == null || siguiente.valor <= 0) && pesos != null) {
    siguiente.valor = pesos;
    return siguiente;
  }
  if (siguiente.tipo === "GASTO") {
    const pago = normalizaPagadoCon(dato);
    if (pago && esMedioDePago(dato)) {
      siguiente.pagadoCon = pago;
      return siguiente;
    }
    if (!siguiente.descripcion.trim() && !fecha && pesos == null) {
      siguiente.descripcion = dato.trim();
      return siguiente;
    }
  }
  if (siguiente.tipo === "RETIRO") {
    const sale = normalizaSaleDe(dato);
    if (sale && esMedioDePago(dato) && !siguiente.saleDe) {
      siguiente.saleDe = sale;
      return siguiente;
    }
    if (!siguiente.descripcion.trim() && !fecha && pesos == null && !esMedioDePago(dato)) {
      siguiente.descripcion = dato.trim();
      return siguiente;
    }
    const tipo = tipoRetiroExplicito(dato);
    if (tipo) {
      siguiente.tipoRetiro = tipo;
      return siguiente;
    }
    if (sale && esMedioDePago(dato)) {
      siguiente.saleDe = sale;
      return siguiente;
    }
  }
  return null;
}

function preguntasDeLinea(linea: LineaNormalizada, nro: number): string[] {
  return faltantesDeLinea(linea).map((falta) => `Línea ${nro}: falta ${falta}.`);
}

export function aplicarRespuesta(
  lineas: LineaNormalizada[],
  preguntas: string[],
  texto: string,
  hoy: Date,
): ResultadoRespuesta {
  const limpio = texto.trim();
  if (!limpio) return { lineas, preguntas, cambio: null };

  const marcado = limpio.match(/^(?:l[ií]nea\s*)?(\d+)\s*[:\-]?\s+(.+)$/i);
  let nro = marcado ? Number(marcado[1]) : null;
  const dato = (marcado ? marcado[2] : limpio).trim();

  if (nro == null) {
    const conPregunta = lineas
      .map((linea, i) => i + 1)
      .filter((n) => preguntas.some((p) => p.startsWith(`Línea ${n}:`)));
    if (conPregunta.length === 1) nro = conPregunta[0];
  }
  if (nro == null || nro < 1 || nro > lineas.length) {
    return { lineas, preguntas, cambio: null };
  }

  const actual = lineas[nro - 1];
  const ajustada = huecoDeLinea(actual, dato, hoy);
  if (!ajustada) return { lineas, preguntas, cambio: null };
  if (JSON.stringify(ajustada) === JSON.stringify(actual) && !RESPUESTA_SI.test(minusculasSinAcento(dato))) {
    return { lineas, preguntas, cambio: null };
  }

  const siguientes = lineas.map((linea, i) => (i === nro - 1 ? ajustada : linea));
  const otras = preguntasSinLinea(preguntas, nro);
  const propias = preguntasDeLinea(ajustada, nro);
  return {
    lineas: siguientes,
    preguntas: [...otras, ...propias],
    cambio: `Línea ${nro}: ${dato}`,
  };
}

export function aplicarRespuestas(
  lineas: LineaNormalizada[],
  preguntas: string[],
  texto: string,
  hoy: Date,
): ResultadoRespuesta {
  const trozos = texto
    .split(/\n+/)
    .map((t) => t.trim())
    .filter(Boolean);
  const partes = trozos.length > 1 ? trozos : [texto.trim()];
  let actual = { lineas, preguntas };
  const cambios: string[] = [];
  for (const parte of partes) {
    const r = aplicarRespuesta(actual.lineas, actual.preguntas, parte, hoy);
    if (!r.cambio) return { ...actual, cambio: null };
    actual = { lineas: r.lineas, preguntas: r.preguntas };
    cambios.push(r.cambio);
  }
  return { ...actual, cambio: cambios.join("\n") };
}

function fechaCorta(fecha: Date | null): string {
  if (!fecha) return "fecha pendiente";
  const [a, m, d] = toISODate(fecha).split("-");
  return `${d}/${m}/${a}`;
}

/** Cómo corregir una apertura que la foto ya trajo y el resumen muestra. */
export function pistaCajaApertura(lineas: LineaNormalizada[]): string | null {
  const n = lineas.findIndex((l) => l.tipo === "CIERRE" && l.cajaApertura != null);
  if (n < 0) return null;
  return `Para cambiar la caja de apertura, responda con el número de la línea, la palabra apertura y el valor. Ejemplo: ${n + 1} apertura 180000`;
}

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
      if (l.tipo === "CIERRE" && l.cajaApertura != null) {
        partes.push(`apertura ${formatCOP(l.cajaApertura)}`);
      }
      if (l.tipo === "CIERRE" && l.efectivoGuardado != null) {
        partes.push(`guardado ${formatCOP(l.efectivoGuardado)}`);
      }
      partes.push(fechaCorta(l.fecha));
      return partes.join(" · ");
    })
    .join("\n");
}
