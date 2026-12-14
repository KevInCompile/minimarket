/**
 * Motor de cálculo de minimarket.
 *
 * Reglas de negocio (copiadas del Excel Control_Caja):
 *
 * - Gastos con pagadoCon=CAJA salen de la plata que entra durante el día
 *   (no tocan el efectivo guardado).
 * - Gastos con pagadoCon=EFECTIVO salen del efectivo guardado acumulado.
 * - Gastos con pagadoCon=TRANSFERENCIA salen del saldo de Transferencia
 *   acumulado (no tocan el efectivo del día ni el guardado).
 * - Retiros con saleDe=EFECTIVO salen del efectivo guardado acumulado.
 * - Retiros con saleDe=NEQUI salen del saldo Transferencia acumulado.
 * - El efectivo guardado nunca queda en negativo (chequeo del Excel).
 * - Retiros con saleDe=CAJA salen de la plata que entra durante el día
 *   (igual que los gastos de caja: no tocan el efectivo guardado).
 * - La entrada estimada del día = (caja cierre - caja apertura) + gastos de caja
 *   + retiros de caja.
 * - El descuadre = efectivo real contado - efectivo acumulado (solo si hay conteo).
 */

import type { PagadoCon, SaleDe } from "@prisma/client";
import {
  startOfDayUTC,
  endOfDayUTC,
  normalizarDiaCorte,
  periodoKeyDe,
  toISODate,
} from "./dates";

/**
 * Saldo con el que arranca un período. El acumulado es una cuenta corriente:
 * el saldo de hoy es el de ayer más lo que hoy entró y salió.
 */
export type SaldoInicial = {
  efectivo: number;
  transferencia: number;
};

export type CierreInput = {
  fecha: Date;
  cajaApertura: number;
  cajaCierre: number;
  efectivoGuardado: number;
  efectivoRealContado: number | null;
};

export type GastoForCalc = {
  fecha: Date;
  proveedor: string;
  valor: number;
  pagadoCon: PagadoCon;
};

export type RetiroForCalc = {
  fecha: Date;
  concepto: string;
  valor: number;
  saleDe: SaleDe;
};

export type TransferenciaForCalc = {
  fecha: Date;
  total: number;
};

export type CierreDiarioComputed = CierreInput & {
  gastosCaja: number;
  gastosEfectivo: number;
  gastosTransferencia: number;
  totalGastos: number;
  retirosEfectivo: number;
  retirosTransferencia: number;
  retirosCaja: number;
  entradaEstimada: number;
  efectivoAcumulado: number;
  transferenciaAcumulado: number;
  transferenciaDia: number;
  descuadre: number | null;
  /**
   * Total "venta" del día: efectivo guardado + gastos del día pagados con caja
   * + retiros del día que salieron de la caja + transferencia recibida. Es una
   * estimación de la plata que entró al negocio en el día.
   */
  totalVentaDelDia: number;
};

export type BalanceGeneral = {
  desde: Date;
  hasta: Date;
  gastosCaja: number;
  gastosEfectivo: number;
  gastosTransferencia: number;
  totalGastos: number;
  retirosEfectivo: number;
  retirosTransferencia: number;
  retirosCaja: number;
  totalRetiros: number;
  efectivoGuardadoPeriodo: number;
  efectivoRealUltimoConteo: number | null;
  ultimoCajaCierre: number;
  // Los saldos actuales reflejan el estado al final del periodo, usando
  // el ciclo completo desde el primer día con datos.
  saldoEfectivoActual: number;
  transferenciaRecibidoPeriodo: number;
  saldoTransferenciaActual: number;
  totalDisponible: number;
  puntoMasBajoEfectivo: number;
  diasConDescuadre: number;
};

export type RankingProveedor = {
  proveedor: string;
  total: number;
  porcentaje: number;
};

function startOfDay(d: Date): Date {
  return startOfDayUTC(d);
}

function endOfDay(d: Date): Date {
  return endOfDayUTC(d);
}

function sameDay(a: Date, b: Date): boolean {
  return startOfDay(a).getTime() === startOfDay(b).getTime();
}

function sumBy<T>(
  items: T[],
  pred: (t: T) => boolean,
  pick: (t: T) => number,
): number {
  let s = 0;
  for (const it of items) if (pred(it)) s += pick(it);
  return s;
}

/**
 * Calcula el cierre diario computado para una fecha específica,
 * dados los movimientos del día y los saldos acumulados previos.
 */
export function computeCierreDiario(args: {
  cierre: CierreInput;
  gastosDelDia: GastoForCalc[];
  retirosDelDia: RetiroForCalc[];
  transferenciaDia: number;
  prevEfectivoAcumulado: number;
  prevTransferenciaAcumulado: number;
}): CierreDiarioComputed {
  const { cierre, gastosDelDia, retirosDelDia, transferenciaDia } = args;

  const gastosCaja = sumBy(
    gastosDelDia,
    (g) => g.pagadoCon === "CAJA",
    (g) => g.valor,
  );
  const gastosEfectivo = sumBy(
    gastosDelDia,
    (g) => g.pagadoCon === "EFECTIVO",
    (g) => g.valor,
  );
  const gastosTransferencia = sumBy(
    gastosDelDia,
    (g) => g.pagadoCon === "TRANSFERENCIA",
    (g) => g.valor,
  );
  const retirosEfectivo = sumBy(
    retirosDelDia,
    (r) => r.saleDe === "EFECTIVO",
    (r) => r.valor,
  );
  const retirosTransferencia = sumBy(
    retirosDelDia,
    (r) => r.saleDe === "TRANSFERENCIA",
    (r) => r.valor,
  );
  const retirosCaja = sumBy(
    retirosDelDia,
    (r) => r.saleDe === "CAJA",
    (r) => r.valor,
  );

  const totalGastos = gastosCaja + gastosEfectivo + gastosTransferencia;
  const entradaEstimada =
    cierre.cajaCierre - cierre.cajaApertura + gastosCaja + retirosCaja;

  const efectivoAcumulado =
    args.prevEfectivoAcumulado +
    cierre.efectivoGuardado -
    gastosEfectivo -
    retirosEfectivo;

  const transferenciaAcumulado =
    args.prevTransferenciaAcumulado +
    transferenciaDia -
    retirosTransferencia -
    gastosTransferencia;

  const descuadre =
    cierre.efectivoRealContado == null
      ? null
      : cierre.efectivoRealContado - efectivoAcumulado;

  // Total "venta" del día: efectivo guardado + gastos pagados con caja +
  // retiros que salieron de la caja del día + transferencia recibida. Lo que
  // se pagó con la caja del día entró por ventas aunque nunca se guardara.
  const totalVentaDelDia =
    cierre.efectivoGuardado + gastosCaja + retirosCaja + transferenciaDia;

  return {
    ...cierre,
    gastosCaja,
    gastosEfectivo,
    gastosTransferencia,
    totalGastos,
    retirosEfectivo,
    retirosTransferencia,
    retirosCaja,
    entradaEstimada,
    efectivoAcumulado,
    transferenciaAcumulado,
    transferenciaDia,
    descuadre,
    totalVentaDelDia,
  };
}

/**
 * Devuelve la serie de cierres diarios computados para un rango,
 * ordenados por fecha ascendente, asumiendo saldo inicial 0.
 *
 * Si se pasan días sin cierre pero con movimientos, esos días también aparecen
 * (con cajaApertura=0, cajaCierre=0, etc.) para que los acumulados reflejen
 * los movimientos aunque no se haya hecho el cierre formal.
 */
export function serieCierres(args: {
  desde: Date;
  hasta: Date;
  cierres: CierreInput[];
  gastos: GastoForCalc[];
  retiros: RetiroForCalc[];
  transferencia: TransferenciaForCalc[];
  /**
   * Saldo con el que arranca el período. Si no se pasa, arranca en 0, que es
   * lo correcto para una serie que cubre todo el historial desde el
   * principio, pero NO para ver un período suelto: ahí el saldo arrastrado
   * se perdería.
   */
  saldoInicial?: SaldoInicial;
}): CierreDiarioComputed[] {
  const { desde, hasta, cierres, gastos, retiros, transferencia } = args;

  // Mapa fecha -> cierre
  const cierreByFecha = new Map<string, CierreInput>();
  for (const c of cierres) {
    cierreByFecha.set(startOfDay(c.fecha).toISOString(), c);
  }

  // Construir el conjunto de días a iterar: unión de días con cierre + días
  // con cualquier movimiento (gasto, retiro o transferencia recibido).
  const dayKeys = new Set<string>();
  for (const c of cierres) dayKeys.add(startOfDay(c.fecha).toISOString());
  for (const g of gastos) {
    const t = startOfDay(g.fecha).getTime();
    if (t >= startOfDay(desde).getTime() && t <= startOfDay(hasta).getTime()) {
      dayKeys.add(startOfDay(g.fecha).toISOString());
    }
  }
  for (const r of retiros) {
    const t = startOfDay(r.fecha).getTime();
    if (t >= startOfDay(desde).getTime() && t <= startOfDay(hasta).getTime()) {
      dayKeys.add(startOfDay(r.fecha).toISOString());
    }
  }
  for (const n of transferencia) {
    const t = startOfDay(n.fecha).getTime();
    if (t >= startOfDay(desde).getTime() && t <= startOfDay(hasta).getTime()) {
      dayKeys.add(startOfDay(n.fecha).toISOString());
    }
  }

  const sortedDays = [...dayKeys]
    .map((k) => new Date(k))
    .sort((a, b) => a.getTime() - b.getTime());

  // El acumulado es una cuenta corriente: parte del saldo que había al
  // empezar el período, no de cero.
  let prevEfec = args.saldoInicial?.efectivo ?? 0;
  let prevNequi = args.saldoInicial?.transferencia ?? 0;
  const result: CierreDiarioComputed[] = [];

  for (const day of sortedDays) {
    const dayStart = startOfDay(day).getTime();

    const cierre =
      cierreByFecha.get(new Date(dayStart).toISOString()) ?? {
        fecha: day,
        cajaApertura: 0,
        cajaCierre: 0,
        efectivoGuardado: 0,
        efectivoRealContado: null,
      };

    const gastosDelDia = gastos.filter(
      (g) => startOfDay(g.fecha).getTime() === dayStart,
    );
    const retirosDelDia = retiros.filter(
      (r) => startOfDay(r.fecha).getTime() === dayStart,
    );
    const transferenciaDia = transferencia
      .filter((n) => startOfDay(n.fecha).getTime() === dayStart)
      .reduce((s, n) => s + n.total, 0);

    const computed = computeCierreDiario({
      cierre,
      gastosDelDia,
      retirosDelDia,
      transferenciaDia,
      prevEfectivoAcumulado: prevEfec,
      prevTransferenciaAcumulado: prevNequi,
    });

    result.push(computed);
    prevEfec = computed.efectivoAcumulado;
    prevNequi = computed.transferenciaAcumulado;
  }

  return result;
}

/**
 * Resumen del balance general para el periodo solicitado.
 */
export function balanceGeneral(args: {
  desde: Date;
  hasta: Date;
  cierres: CierreInput[];
  gastos: GastoForCalc[];
  retiros: RetiroForCalc[];
  transferencia: TransferenciaForCalc[];
  /**
   * Saldo acumulado antes del primer día del período. Sin esto, el saldo
   * arrancaría en cero y se perdería lo que quedó del período anterior.
   */
  saldoInicial?: SaldoInicial;
}): BalanceGeneral {
  const serie = serieCierres(args);
  const ultimo = serie[serie.length - 1];

  // Para el periodo: filtramos los arrays por fecha en el rango.
  const t0 = startOfDay(args.desde).getTime();
  const t1 = startOfDay(args.hasta).getTime();
  const inRange = (d: Date) => {
    const t = startOfDay(d).getTime();
    return t >= t0 && t <= t1;
  };
  const gastosPeriodo = args.gastos.filter((g) => inRange(g.fecha));
  const retirosPeriodo = args.retiros.filter((r) => inRange(r.fecha));
  const transferenciaPeriodo = args.transferencia.filter((n) => inRange(n.fecha));

  const gastosCaja = sumBy(gastosPeriodo, (g) => g.pagadoCon === "CAJA", (g) => g.valor);
  const gastosEfectivo = sumBy(
    gastosPeriodo,
    (g) => g.pagadoCon === "EFECTIVO",
    (g) => g.valor,
  );
  const gastosTransferencia = sumBy(
    gastosPeriodo,
    (g) => g.pagadoCon === "TRANSFERENCIA",
    (g) => g.valor,
  );
  const retirosEfectivo = sumBy(
    retirosPeriodo,
    (r) => r.saleDe === "EFECTIVO",
    (r) => r.valor,
  );
  const retirosTransferencia = sumBy(
    retirosPeriodo,
    (r) => r.saleDe === "TRANSFERENCIA",
    (r) => r.valor,
  );
  const retirosCaja = sumBy(
    retirosPeriodo,
    (r) => r.saleDe === "CAJA",
    (r) => r.valor,
  );

  const efectivoGuardadoPeriodo = serie.reduce(
    (s, c) => s + c.efectivoGuardado,
    0,
  );
  const transferenciaRecibidoPeriodo = transferenciaPeriodo.reduce((s, n) => s + n.total, 0);

  // Saldos al final del periodo: usamos el acumulado del último día con datos,
  // NO los del periodo filtrado (para que reflejen TODO el histórico).
  const serieCompleta = serieCierres({
    desde: serie[0]?.fecha ?? args.desde,
    hasta: serie[serie.length - 1]?.fecha ?? args.hasta,
    cierres: args.cierres,
    gastos: args.gastos,
    retiros: args.retiros,
    transferencia: args.transferencia,
    // Mismo saldo inicial que la serie del período: si no, el saldo final
    // saldría de cero y perdería lo arrastrado.
    saldoInicial: args.saldoInicial,
  });
  const ultimoCompleto = serieCompleta[serieCompleta.length - 1];

  const saldoEfectivoActual = ultimoCompleto?.efectivoAcumulado ?? 0;
  const saldoTransferenciaActual = ultimoCompleto?.transferenciaAcumulado ?? 0;

  const ultimoCajaCierre = ultimo?.cajaCierre ?? 0;
  const efectivoRealUltimoConteo = (() => {
    for (let i = serie.length - 1; i >= 0; i--) {
      if (serie[i].efectivoRealContado != null) return serie[i].efectivoRealContado;
    }
    return null;
  })();

  const puntoMasBajoEfecto = serie.reduce(
    (min, c) => Math.min(min, c.efectivoAcumulado),
    Number.POSITIVE_INFINITY,
  );
  const diasConDescuadre = serie.filter((c) => c.descuadre != null && c.descuadre !== 0).length;

  return {
    desde: args.desde,
    hasta: args.hasta,
    gastosCaja,
    gastosEfectivo,
    gastosTransferencia,
    totalGastos: gastosCaja + gastosEfectivo + gastosTransferencia,
    retirosEfectivo,
    retirosTransferencia,
    retirosCaja,
    totalRetiros: retirosEfectivo + retirosTransferencia + retirosCaja,
    efectivoGuardadoPeriodo,
    efectivoRealUltimoConteo,
    ultimoCajaCierre,
    saldoEfectivoActual,
    transferenciaRecibidoPeriodo,
    saldoTransferenciaActual,
    totalDisponible: saldoEfectivoActual + saldoTransferenciaActual,
    puntoMasBajoEfectivo:
      puntoMasBajoEfecto === Number.POSITIVE_INFINITY ? 0 : puntoMasBajoEfecto,
    diasConDescuadre,
  };
}

/**
 * Immediately preceding window with the same length in days, ending the day
 * before `desde`. Both bounds are UTC: `desde` is the start of the first day
 * and `hasta` is the end of the last day, so the result can be compared with a
 * DB range filter without losing same-day rows.
 */
export function previousPeriodRange(
  desde: Date,
  hasta: Date,
): { desde: Date; hasta: Date } {
  const inicioActual = startOfDay(desde).getTime();
  const finActual = startOfDay(hasta).getTime();
  const MS_PER_DAY = 86_400_000;

  const dias = Math.floor((finActual - inicioActual) / MS_PER_DAY) + 1;
  const finAnterior = new Date(inicioActual - MS_PER_DAY);
  const inicioAnterior = new Date(finAnterior.getTime() - (dias - 1) * MS_PER_DAY);

  return {
    desde: startOfDay(inicioAnterior),
    hasta: endOfDay(finAnterior),
  };
}

export type MetricaTendencia = {
  valor: number;
  anterior: number;
  delta: number;
  pct: number | null; // delta/anterior*100, null when anterior === 0
  direccion: "sube" | "baja" | "igual";
};

function tendencia(actual: number, anterior: number): MetricaTendencia {
  const delta = actual - anterior;
  return {
    valor: actual,
    anterior,
    delta,
    pct: anterior === 0 ? null : (delta / anterior) * 100,
    direccion: delta === 0 ? "igual" : delta > 0 ? "sube" : "baja",
  };
}

/**
 * Period-over-period comparison of the period-scoped flows.
 *
 * Only flows are comparable: `totalGastos`, `totalRetiros`,
 * `transferenciaRecibidoPeriodo` and `efectivoGuardadoPeriodo` accumulate
 * within the given range. The balance fields (`totalDisponible`,
 * `saldoEfectivoActual`, `saldoTransferenciaActual`) restart from zero on every
 * call, so comparing them across periods would be misleading — that is why
 * they are deliberately absent here.
 */
export function compararFlujos(actual: BalanceGeneral, anterior: BalanceGeneral): {
  gastos: MetricaTendencia;
  retiros: MetricaTendencia;
  transferenciaRecibido: MetricaTendencia;
  efectivoGuardado: MetricaTendencia;
} {
  return {
    gastos: tendencia(actual.totalGastos, anterior.totalGastos),
    retiros: tendencia(actual.totalRetiros, anterior.totalRetiros),
    transferenciaRecibido: tendencia(
      actual.transferenciaRecibidoPeriodo,
      anterior.transferenciaRecibidoPeriodo,
    ),
    efectivoGuardado: tendencia(
      actual.efectivoGuardadoPeriodo,
      anterior.efectivoGuardadoPeriodo,
    ),
  };
}

/**
 * Ranking de proveedores por gasto total en el periodo.
 */
export function rankingProveedores(
  gastos: GastoForCalc[],
  topN = 10,
): RankingProveedor[] {
  const map = new Map<string, number>();
  for (const g of gastos) {
    map.set(g.proveedor, (map.get(g.proveedor) ?? 0) + g.valor);
  }
  const total = [...map.values()].reduce((s, v) => s + v, 0);
  return [...map.entries()]
    .map(([proveedor, t]) => ({
      proveedor,
      total: t,
      porcentaje: total === 0 ? 0 : t / total,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, topN);
}

/**
 * Punto de una serie mensual: clave 'YYYY-MM', etiqueta corta en español
 * ("ene", "feb", …) y el total del mes.
 */
export type PuntoMes = { key: string; label: string; total: number };

/** Métricas de flujo que las tarjetas KPI del dashboard resumen por mes. */
export type MetricaMensual =
  | "totalVenta"
  | "efectivoGuardado"
  | "gastos"
  | "transferenciaRecibido";

export type SerieMensualArgs = {
  desde: Date;
  hasta: Date;
  cierres: CierreInput[];
  gastos: GastoForCalc[];
  retiros: RetiroForCalc[];
  transferencia: TransferenciaForCalc[];
  /**
   * Día de corte de la tienda (1-28). Con 1 cada punto es un mes del
   * calendario; con 15 cada punto es un período que va del 15 de un mes al
   * 14 del siguiente.
   */
  diaCorte?: number;
};

const MESES_CORTOS = [
  "ene",
  "feb",
  "mar",
  "abr",
  "may",
  "jun",
  "jul",
  "ago",
  "sep",
  "oct",
  "nov",
  "dic",
] as const;

type MesDelRango = { key: string; label: string; anio: number; mes: number };

/**
 * Año y mes (0-based) del período al que pertenece una fecha, según el día
 * de corte de la tienda.
 */
function partesPeriodo(fecha: Date, diaCorte: number): {
  anio: number;
  mes: number;
} {
  const base = new Date(
    Date.UTC(fecha.getUTCFullYear(), fecha.getUTCMonth(), 1),
  );
  if (fecha.getUTCDate() < diaCorte) {
    // El período empezó el mes anterior.
    base.setUTCMonth(base.getUTCMonth() - 1);
  }
  return { anio: base.getUTCFullYear(), mes: base.getUTCMonth() };
}

/**
 * Períodos que cubre el rango [desde, hasta], en orden ascendente.
 *
 * Con `diaCorte = 1` son los meses del calendario. Con `diaCorte = 15` son
 * los períodos que empiezan el 15: el primero puede caer en el mes
 * anterior si `desde` es anterior al 15.
 *
 * Si `hasta` es anterior a `desde` colapsa al período de `desde` (en vez de
 * devolver una lista vacía o infinita).
 */
function mesesDelRango(
  desde: Date,
  hasta: Date,
  diaCorte = 1,
): MesDelRango[] {
  const inicio = startOfDay(desde);
  const finBruto = startOfDay(hasta);
  const fin = finBruto.getTime() < inicio.getTime() ? inicio : finBruto;

  const corte = normalizarDiaCorte(diaCorte);
  const primero = partesPeriodo(inicio, corte);
  const ultimo = partesPeriodo(fin, corte);

  const meses: MesDelRango[] = [];
  let anio = primero.anio;
  let mes = primero.mes;

  for (;;) {
    meses.push({
      key: `${anio}-${String(mes + 1).padStart(2, "0")}`,
      label: MESES_CORTOS[mes],
      anio,
      mes,
    });
    if (anio === ultimo.anio && mes === ultimo.mes) return meses;
    mes += 1;
    if (mes > 11) {
      mes = 0;
      anio += 1;
    }
  }
}

const VALOR_POR_METRICA: Record<
  MetricaMensual,
  (c: CierreDiarioComputed) => number
> = {
  totalVenta: (c) => c.totalVentaDelDia,
  efectivoGuardado: (c) => c.efectivoGuardado,
  gastos: (c) => c.totalGastos,
  transferenciaRecibido: (c) => c.transferenciaDia,
};

/**
 * Recorta los movimientos a la ventana pedida.
 *
 * `serieCierres()` agrega los días de `cierres` sin filtrar por rango, así que
 * un cierre anterior al `desde` entraría en la serie y —peor— contaminaría los
 * acumulados de todo lo que viene después. Las series mensuales se acotan
 * siempre a su propia ventana.
 */
function movementsEnRango<T extends { fecha: Date }>(
  items: T[],
  desde: Date,
  hasta: Date,
): T[] {
  const t0 = startOfDay(desde).getTime();
  const t1 = startOfDay(hasta).getTime();
  return items.filter((i) => {
    const t = startOfDay(i.fecha).getTime();
    return t >= t0 && t <= t1;
  });
}

function serieMensualAcotada(args: SerieMensualArgs): SerieMensualArgs {
  return {
    desde: args.desde,
    hasta: args.hasta,
    diaCorte: args.diaCorte,
    cierres: movementsEnRango(args.cierres, args.desde, args.hasta),
    gastos: movementsEnRango(args.gastos, args.desde, args.hasta),
    retiros: movementsEnRango(args.retiros, args.desde, args.hasta),
    transferencia: movementsEnRango(args.transferencia, args.desde, args.hasta),
  };
}

/**
 * Serie diaria de una métrica de flujo: un punto por día del rango.
 *
 * Se usa cuando el rango seleccionado cae dentro de un solo período: en
 * ese caso una barra por período sería una sola barra solitaria, y el
 * detalle útil es el día a día.
 *
 * Los días sin movimiento se incluyen con valor 0 para que el gráfico no
 * tenga huecos.
 */
export function serieDiaria(
  args: SerieMensualArgs,
  metrica: MetricaMensual = "totalVenta",
): PuntoMes[] {
  const acotada = serieMensualAcotada(args);
  const valor = VALOR_POR_METRICA[metrica];

  const porDia = new Map<string, number>();
  for (const dia of serieCierres(acotada)) {
    const key = toISODate(dia.fecha);
    porDia.set(key, (porDia.get(key) ?? 0) + valor(dia));
  }

  // Se recorren todos los días del rango, aunque no tengan movimientos.
  const puntos: PuntoMes[] = [];
  const inicio = startOfDay(acotada.desde);
  const fin = startOfDay(acotada.hasta);
  for (let t = inicio.getTime(); t <= fin.getTime(); t += 86_400_000) {
    const key = toISODate(new Date(t));
    puntos.push({
      key,
      label: String(new Date(t).getUTCDate()),
      total: porDia.get(key) ?? 0,
    });
  }
  return puntos;
}

/**
 * Serie mensual de una métrica de flujo: un punto por mes del rango.
 *
 * Todas las métricas comparten las mismas claves de mes (salen de
 * `mesesDelRango`), así que las tarjetas KPI y el gráfico de evolución pueden
 * alinearse en el mismo eje X.
 */
export function serieMensualMetrica(
  args: SerieMensualArgs,
  metrica: MetricaMensual,
): PuntoMes[] {
  const acotada = serieMensualAcotada(args);
  const corte = normalizarDiaCorte(args.diaCorte);
  const meses = mesesDelRango(acotada.desde, acotada.hasta, corte);
  const totalPorMes = new Map<string, number>(meses.map((m) => [m.key, 0]));
  const valor = VALOR_POR_METRICA[metrica];

  for (const dia of serieCierres(acotada)) {
    // El día se asigna al PERÍODO al que pertenece según el día de corte,
    // no al mes del calendario. Con corte 15, el 5 de octubre cuenta para el
    // período que empezó el 15 de septiembre: si se usara el mes del
    // calendario, ese día se descartaría y el total quedaría mal.
    const key = periodoKeyDe(dia.fecha, corte);
    if (!totalPorMes.has(key)) continue;
    totalPorMes.set(key, (totalPorMes.get(key) ?? 0) + valor(dia));
  }

  return meses.map((m) => ({
    key: m.key,
    label: m.label,
    total: totalPorMes.get(m.key) ?? 0,
  }));
}

/**
 * Serie mensual del "total venta" (efectivo guardado + gastos de caja +
 * retiros de caja + transferencia recibida), la misma métrica de
 * `totalVentaDelDia`.
 */
export function serieMensual(args: SerieMensualArgs): PuntoMes[] {
  return serieMensualMetrica(args, "totalVenta");
}

/** Un día de la serie de entradas y salidas del balance. */
export type PuntoMovimiento = {
  key: string;
  label: string;
  entradas: number;
  salidas: number;
};

/**
 * Entradas y salidas por día, a partir de una serie ya calculada.
 *
 * La entrada es el total de venta del día. La salida suma gastos y retiros
 * de las tres fuentes. No inventa otra cuenta: reúne campos de
 * `CierreDiarioComputed`.
 */
export function movimientoDeSerie(
  serie: CierreDiarioComputed[],
): PuntoMovimiento[] {
  return serie.map((dia) => ({
    key: toISODate(dia.fecha),
    label: `${String(dia.fecha.getUTCDate()).padStart(2, "0")} ${MESES_CORTOS[dia.fecha.getUTCMonth()]}`,
    entradas: dia.totalVentaDelDia,
    salidas:
      dia.totalGastos +
      dia.retirosEfectivo +
      dia.retirosTransferencia +
      dia.retirosCaja,
  }));
}

/**
 * Re-export para utilidad.
 */
export { sameDay };
