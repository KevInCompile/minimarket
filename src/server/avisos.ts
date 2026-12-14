import "server-only";
import type { Role } from "@prisma/client";
import { prisma } from "@/lib/db";
import { startOfDayUTC } from "@/lib/dates";
import { formatCOP } from "@/lib/format";
import {
  type Aviso,
  claveAviso,
  cuentaNoLeidos,
  estadoVencimiento,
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
 * Todo filtra por `tiendaId`: sacarlo del `where` filtra datos entre tiendas.
 * El rol decide qué tipos llegan, porque un cajero no puede ver por la
 * campanita lo que `ADMIN_ONLY_PREFIXES` le prohíbe abrir.
 */

/** Estados de borrador que cuentan como «sin confirmar», igual que el badge. */
const ESTADOS_SIN_CONFIRMAR = ["PENDIENTE", "NECESITA_DATOS", "ERROR"] as const;

export type AvisosDeTienda = {
  avisos: Aviso[];
  noLeidos: number;
};

export async function avisosDeTienda(
  tiendaId: string,
  userId: string,
  role: Role,
  diaCorte: number,
): Promise<AvisosDeTienda> {
  const hoy = startOfDayUTC(new Date());

  const [cierre, borradores, deudas, leidos] = await Promise.all([
    detalleAlertaCierre(tiendaId, diaCorte),
    prisma.ingestaBorrador.count({
      where: { tiendaId, estado: { in: [...ESTADOS_SIN_CONFIRMAR] } },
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

  const derivados: Aviso[] = [];

  // S1 y S3: la caja. Un mismo período no puede estar descuadrado y abierto a
  // la vez: `detalleAlertaCierre` ya eligió cuál de los dos pesa más.
  if (cierre.motivo === "descuadre") {
    const falta = cierre.descuadre < 0;
    derivados.push({
      clave: claveAviso("DESCUADRE", cierre.fecha.toISOString().slice(0, 10)),
      tipo: "DESCUADRE",
      titulo: falta ? "Falta plata en la caja" : "Sobra plata en la caja",
      detalle: `El último conteo dio ${formatCOP(Math.abs(cierre.descuadre))} ${
        falta ? "menos" : "más"
      } de lo esperado.`,
      fecha: cierre.fecha,
      href: "/cierre",
      leido: false,
    });
  } else if (cierre.motivo === "dia-abierto") {
    const varios = cierre.cantidad > 1;
    derivados.push({
      clave: claveAviso(
        "CIERRE_ABIERTO",
        cierre.fecha.toISOString().slice(0, 10),
      ),
      tipo: "CIERRE_ABIERTO",
      titulo: varios ? "Hay días sin cerrar" : "La caja quedó sin cerrar",
      detalle: varios
        ? `${cierre.cantidad} días del período tienen movimiento y no tienen cierre.`
        : "Ese día tuvo movimiento y todavía no tiene cierre.",
      fecha: cierre.fecha,
      href: "/cierre",
      leido: false,
    });
  }

  // S2: borradores de foto sin confirmar. La clave lleva la cantidad para que
  // un borrador nuevo vuelva a avisar aunque el usuario ya haya leído el
  // aviso anterior.
  if (borradores > 0) {
    derivados.push({
      clave: claveAviso("BORRADORES", String(borradores)),
      tipo: "BORRADORES",
      titulo:
        borradores === 1
          ? "Hay una foto sin confirmar"
          : `Hay ${borradores} fotos sin confirmar`,
      detalle: "Nada entra a la caja hasta que usted lo confirme.",
      fecha: hoy,
      href: "/ingesta",
      leido: false,
    });
  }

  // S4: deudas. Una deuda sin fecha de vencimiento nunca llega hasta acá: la
  // consulta ya las descartó.
  for (const deuda of deudas) {
    const estado = estadoVencimiento(deuda.fechaVencimiento, hoy);
    if (estado !== "vencida" && estado !== "por-vencer") continue;

    const vencida = estado === "vencida";
    derivados.push({
      clave: claveAviso(vencida ? "DEUDA_VENCIDA" : "DEUDA_POR_VENCER", deuda.id),
      tipo: vencida ? "DEUDA_VENCIDA" : "DEUDA_POR_VENCER",
      titulo: vencida
        ? `Deuda vencida con ${deuda.acreedor}`
        : `Deuda por vencer con ${deuda.acreedor}`,
      detalle: `${formatCOP(deuda.valor)}, con fecha ${fechaCorta(
        deuda.fechaVencimiento!,
      )}.`,
      fecha: deuda.fechaVencimiento!,
      href: "/deudas",
      leido: false,
    });
  }

  const clavesLeidas = new Set(leidos.map((l) => l.clave));
  const avisos = ordenaAvisos(
    marcaLeidos(filtraPorRol(derivados, role), clavesLeidas),
  );

  return { avisos, noLeidos: cuentaNoLeidos(avisos) };
}

/** `14 dic` — la fecha como la diría alguien en el mostrador. */
function fechaCorta(fecha: Date): string {
  const meses = [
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
  ];
  return `${fecha.getUTCDate()} ${meses[fecha.getUTCMonth()]}`;
}
