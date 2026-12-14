import type { PagadoCon, Prisma, SaleDe, TipoRetiro } from "@prisma/client";

const PAGADO: readonly PagadoCon[] = ["CAJA", "EFECTIVO", "TRANSFERENCIA"];
const SALE: readonly SaleDe[] = ["CAJA", "EFECTIVO", "TRANSFERENCIA"];
const TIPOS: readonly TipoRetiro[] = [
  "ARRIENDO",
  "NOMINA",
  "SERVICIOS",
  "IMPUESTOS",
  "PRESTAMO",
  "RETIRO_PERSONAL",
  "OTRO",
];

function solo<T extends string>(valores: string[], permitidos: readonly T[]): T[] {
  const ok = new Set<string>(permitidos);
  return valores.filter((v): v is T => ok.has(v));
}

export function whereGastos(args: {
  tiendaId: string;
  desde: Date;
  hasta: Date;
  proveedoresIds: string[];
  pagadoCon: string[];
  q: string;
}): Prisma.GastoWhereInput {
  const pagado = solo(args.pagadoCon, PAGADO);
  const q = args.q.trim();
  return {
    tiendaId: args.tiendaId,
    fecha: { gte: args.desde, lte: args.hasta },
    ...(args.proveedoresIds.length > 0
      ? { proveedorId: { in: args.proveedoresIds } }
      : {}),
    ...(pagado.length > 0 ? { pagadoCon: { in: pagado } } : {}),
    ...(q
      ? {
          OR: [
            { nota: { contains: q, mode: "insensitive" } },
            {
              proveedor: {
                nombre: { contains: q, mode: "insensitive" },
              },
            },
          ],
        }
      : {}),
  };
}

export function whereRetiros(args: {
  tiendaId: string;
  desde: Date;
  hasta: Date;
  tipos: string[];
  saleDe: string[];
  q: string;
}): Prisma.RetiroWhereInput {
  const tipos = solo(args.tipos, TIPOS);
  const saleDe = solo(args.saleDe, SALE);
  const q = args.q.trim();
  return {
    tiendaId: args.tiendaId,
    fecha: { gte: args.desde, lte: args.hasta },
    ...(tipos.length > 0 ? { tipo: { in: tipos } } : {}),
    ...(saleDe.length > 0 ? { saleDe: { in: saleDe } } : {}),
    ...(q
      ? {
          OR: [
            { concepto: { contains: q, mode: "insensitive" } },
            { nota: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };
}
