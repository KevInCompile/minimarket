import type { PagadoCon, SaleDe } from "@prisma/client";

/**
 * Reglas del historial.
 *
 * En Mi Caja cada cosa vive en su propia pantalla: gastos, retiros,
 * transferencias y cierres. Eso está bien para cargar, pero no deja ver el día
 * completo de corrido. Acá los cuatro se vuelven un solo tipo de fila para
 * poder ordenarlos juntos.
 *
 * Módulo puro: sin Prisma y sin sesión. Las consultas viven en
 * `src/server/historial.ts`.
 */

export type TipoMovimiento = "GASTO" | "RETIRO" | "TRANSFERENCIA" | "CIERRE";

/**
 * Para qué lado mueve la plata.
 *
 * El cierre es `neutro` a propósito: no mueve nada, solo cuenta lo que ya
 * pasó. Sumarlo a las salidas contaría dos veces los gastos del día.
 */
export type Direccion = "entrada" | "salida" | "neutro";

export type Movimiento = {
  id: string;
  tipo: TipoMovimiento;
  fecha: Date;
  /** Lo que se lee primero: qué fue. */
  concepto: string;
  /** La segunda línea: a quién, o de dónde salió. */
  detalle: string | null;
  /** Quién lo anotó. */
  usuario: string | null;
  valor: number;
  direccion: Direccion;
  /** Para filtrar por forma de pago; los cierres no tienen. */
  formaDePago: PagadoCon | SaleDe | null;
  /** A dónde lleva la flecha de la fila. */
  href: string;
};

export type FuentesHistorial = {
  gastos: {
    id: string;
    fecha: Date;
    proveedor: string;
    nota: string | null;
    valor: number;
    pagadoCon: PagadoCon;
    usuario: string | null;
  }[];
  retiros: {
    id: string;
    fecha: Date;
    concepto: string;
    nota: string | null;
    valor: number;
    saleDe: SaleDe;
    usuario: string | null;
  }[];
  transferencias: {
    id: string;
    fecha: Date;
    total: number;
    usuario: string | null;
  }[];
  cierres: {
    id: string;
    fecha: Date;
    descuadre: number | null;
    usuario: string | null;
  }[];
};

/** Junta los cuatro tipos en una sola lista, del más nuevo al más viejo. */
export function unificaMovimientos(fuentes: FuentesHistorial): Movimiento[] {
  const todos: Movimiento[] = [
    ...fuentes.gastos.map((g) => ({
      id: g.id,
      tipo: "GASTO" as const,
      fecha: g.fecha,
      // La nota dice en qué se gastó; el proveedor, a quién. Si no hay nota,
      // el proveedor sube al título para que la fila no quede sin nombre.
      concepto: g.nota?.trim() || g.proveedor,
      detalle: g.nota?.trim() ? g.proveedor : null,
      usuario: g.usuario,
      valor: g.valor,
      direccion: "salida" as const,
      formaDePago: g.pagadoCon,
      href: "/gastos",
    })),
    ...fuentes.retiros.map((r) => ({
      id: r.id,
      tipo: "RETIRO" as const,
      fecha: r.fecha,
      concepto: r.concepto,
      detalle: r.nota?.trim() || null,
      usuario: r.usuario,
      valor: r.valor,
      direccion: "salida" as const,
      formaDePago: r.saleDe,
      href: "/retiros",
    })),
    ...fuentes.transferencias.map((t) => ({
      id: t.id,
      tipo: "TRANSFERENCIA" as const,
      fecha: t.fecha,
      concepto: "Transferencia recibida",
      detalle: null,
      usuario: t.usuario,
      valor: t.total,
      direccion: "entrada" as const,
      formaDePago: "TRANSFERENCIA" as PagadoCon,
      href: "/transferencia",
    })),
    ...fuentes.cierres.map((c) => ({
      id: c.id,
      tipo: "CIERRE" as const,
      fecha: c.fecha,
      concepto: "Cierre del día",
      detalle: descripcionDeCierre(c.descuadre),
      usuario: c.usuario,
      valor: c.descuadre ?? 0,
      direccion: "neutro" as const,
      formaDePago: null,
      href: "/cierre",
    })),
  ];

  return todos.sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
}

function descripcionDeCierre(descuadre: number | null): string {
  if (descuadre == null) return "Sin conteo";
  if (descuadre === 0) return "El efectivo cuadra";
  return descuadre < 0 ? "Falta plata en la caja" : "Sobra plata en la caja";
}

export type TotalesHistorial = {
  cantidad: number;
  entradas: number;
  salidas: number;
};

/**
 * Los tres números de arriba.
 *
 * Son de lo que se está viendo —periodo y filtros aplicados—, no del
 * histórico completo. El cierre no suma a ningún lado: ya está contado en los
 * gastos y retiros del día.
 */
export function totalesHistorial(movimientos: Movimiento[]): TotalesHistorial {
  let entradas = 0;
  let salidas = 0;
  for (const m of movimientos) {
    if (m.direccion === "entrada") entradas += m.valor;
    if (m.direccion === "salida") salidas += m.valor;
  }
  return { cantidad: movimientos.length, entradas, salidas };
}

export type FiltrosHistorial = {
  texto?: string;
  tipos?: TipoMovimiento[];
  formasDePago?: string[];
};

/** Busca y filtra sobre lo que ya se trajo. */
export function filtraMovimientos(
  movimientos: Movimiento[],
  filtros: FiltrosHistorial,
): Movimiento[] {
  const busca = filtros.texto ? normaliza(filtros.texto) : null;

  return movimientos.filter((m) => {
    if (filtros.tipos?.length && !filtros.tipos.includes(m.tipo)) return false;

    if (filtros.formasDePago?.length) {
      // Un cierre no tiene forma de pago: filtrar por ella lo deja afuera.
      if (!m.formaDePago) return false;
      if (!filtros.formasDePago.includes(m.formaDePago)) return false;
    }

    if (busca) {
      const donde = normaliza(
        [m.concepto, m.detalle, m.usuario].filter(Boolean).join(" "),
      );
      if (!donde.includes(busca)) return false;
    }

    return true;
  });
}

/** Sin acentos y en minúsculas: «Postobón» y «postobon» son lo mismo. */
function normaliza(texto: string): string {
  return texto
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim();
}
