import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { startOfDayUTC } from "@/lib/dates";
import { formatCOP } from "@/lib/format";
import {
  type Aviso,
  construyeAvisos,
  filtraPorRol,
  marcaLeidos,
  ordenaAvisos,
} from "@/lib/avisos";
import { detalleAlertaCierre } from "@/server/alerta-cierre";

/**
 * Deriva los avisos vigentes de una tienda.
 *
 * No hay tabla de avisos: cada consulta vuelve a mirar los datos y arma la
 * lista. Un aviso desaparece solo cuando el hecho deja de ser cierto (se
 * cierra la caja, se confirma el borrador, se paga la deuda). Lo único que se
 * lee de la base es qué claves marcó leídas este usuario.
 *
 * Acá viven las consultas; las reglas de qué aviso sale de qué dato están en
 * `construyeAvisos` (`src/lib/avisos.ts`), que es puro y testeable.
 *
 * Todo filtra por `tiendaId`: sacarlo del `where` filtra datos entre tiendas.
 * El rol decide qué tipos llegan, porque un cajero no puede ver por la
 * campanita lo que `ADMIN_ONLY_PREFIXES` le prohíbe abrir.
 */

/** Estados de borrador que cuentan como «sin confirmar», igual que el badge. */
const ESTADOS_SIN_CONFIRMAR = ["PENDIENTE", "NECESITA_DATOS", "ERROR"] as const;

export type AvisosDeTienda = {
  avisos: Aviso[];
};

export async function avisosDeTienda(
  tiendaId: string,
  userId: string,
  role: Role,
  diaCorte: number,
): Promise<AvisosDeTienda> {
  const hoy = startOfDayUTC(new Date());
  const dondeBorradores = {
    tiendaId,
    estado: { in: [...ESTADOS_SIN_CONFIRMAR] },
  };

  const [cierre, borradores, deudas, leidos] = await Promise.all([
    detalleAlertaCierre(tiendaId, diaCorte),
    // Un aviso por borrador: cada uno es un hecho propio, así confirmar uno
    // no altera la identidad del aviso de los demás.
    prisma.ingestaBorrador.findMany({
      where: dondeBorradores,
      orderBy: { createdAt: "desc" },
      select: { id: true, createdAt: true },
      take: 50,
    }),
    prisma.deuda.findMany({
      where: { tiendaId, pagado: false, fechaVencimiento: { not: null } },
      select: { id: true, acreedor: true, valor: true, fechaVencimiento: true },
    }),
    prisma.avisoLeido.findMany({
      where: { tiendaId, userId },
      select: { clave: true },
    }),
  ]);

  const derivados = construyeAvisos(
    {
      cierre,
      borradores: borradores.map((b) => ({ id: b.id, creadoEn: b.createdAt })),
      deudas,
      hoy,
    },
    formatCOP,
  );

  const clavesLeidas = new Set(leidos.map((l) => l.clave));
  const avisos = ordenaAvisos(
    marcaLeidos(filtraPorRol(derivados, role), clavesLeidas),
  );

  // El conteo de no leídos lo hace la campanita a partir de esta lista: tener
  // dos fuentes del mismo número solo sirve para que discrepen.
  return { avisos };
}
