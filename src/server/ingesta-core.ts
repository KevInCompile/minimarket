/**
 * Núcleo de la ingesta de fotos, sin sesión HTTP.
 *
 * Vive fuera de `actions/` a propósito: la página de la app llega acá con el
 * usuario de la sesión, y el webhook de Telegram con el usuario del vínculo.
 * Las dos rutas comparten exactamente las mismas reglas, incluida la de oro:
 * **nada se guarda como registro real sin una confirmación humana** (S6).
 */

import { prisma } from "@/lib/db";
import { toISODate } from "@/lib/dates";
import {
  normalizaLectura,
  preguntasSinLinea,
  validaConfirmacion,
  type LecturaCruda,
  type LineaConfirmable,
} from "@/lib/ingesta";
import { lectorActivo } from "@/lib/vision";
import type { EstadoIngesta, OrigenIngesta, Prisma } from "@prisma/client";

/** Cuántos proveedores conocidos se le pasan al modelo como contexto. */
const MAX_PROVEEDORES_CONTEXTO = 60;

export type BorradorConLineas = Prisma.IngestaBorradorGetPayload<{
  include: { lineas: true };
}>;

/**
 * Lee una foto y guarda el borrador propuesto.
 *
 * La imagen NO se persiste (S7): se usa en memoria y se descarta. Si la
 * lectura falla, igual queda un borrador en estado ERROR para que la persona
 * vea qué pasó en vez de un silencio.
 */
export async function crearBorradorDesdeImagen(args: {
  imagen: Buffer | Uint8Array;
  mimeType: string;
  origen: OrigenIngesta;
  tiendaId: string;
  userId: string;
  chatId?: string | null;
  hoy?: Date;
}): Promise<BorradorConLineas> {
  const hoy = args.hoy ?? new Date();
  const lector = lectorActivo();

  const proveedores = await prisma.proveedor.findMany({
    where: { tiendaId: args.tiendaId, activo: true },
    select: { nombre: true },
    take: MAX_PROVEEDORES_CONTEXTO,
    orderBy: { nombre: "asc" },
  });

  let cruda: LecturaCruda;
  try {
    cruda = await lector.leer({
      imagen: args.imagen,
      mimeType: args.mimeType,
      contexto: {
        hoy: toISODate(hoy),
        proveedoresConocidos: proveedores.map((p) => p.nombre),
      },
    });
  } catch (e) {
    const mensaje = e instanceof Error ? e.message : "Error desconocido.";
    return prisma.ingestaBorrador.create({
      data: {
        origen: args.origen,
        estado: "ERROR",
        resumen: "No se pudo leer la foto.",
        error: mensaje,
        modelo: lector.nombre,
        chatId: args.chatId ?? null,
        tiendaId: args.tiendaId,
        userId: args.userId,
      },
      include: { lineas: true },
    });
  }

  const lectura = normalizaLectura(cruda, hoy);

  return prisma.ingestaBorrador.create({
    data: {
      origen: args.origen,
      estado: lectura.estado,
      resumen: lectura.resumen || "Lectura sin resumen.",
      preguntas: lectura.preguntas,
      modelo: lector.nombre,
      chatId: args.chatId ?? null,
      tiendaId: args.tiendaId,
      userId: args.userId,
      lineas: {
        create: lectura.lineas.map((l) => ({
          orden: l.orden,
          tipo: l.tipo,
          fecha: l.fecha,
          descripcion: l.descripcion,
          valor: l.valor,
          pagadoCon: l.pagadoCon,
          saleDe: l.saleDe,
          tipoRetiro: l.tipoRetiro,
          nota: l.nota,
          confianza: l.confianza,
        })),
      },
    },
    include: { lineas: { orderBy: { orden: "asc" } } },
  });
}

/** Trae un borrador validando que sea de esta tienda. */
export async function borradorDeLaTienda(
  id: string,
  tiendaId: string,
): Promise<BorradorConLineas | null> {
  return prisma.ingestaBorrador.findFirst({
    where: { id, tiendaId },
    include: { lineas: { orderBy: { orden: "asc" } } },
  });
}

export type ResultadoConfirmacion =
  | { ok: true; creados: number; resumen: string }
  | { ok: false; errores: string[] };

/**
 * Convierte un borrador en registros reales.
 *
 * Todo pasa en una transacción: o entran todas las líneas incluidas, o no
 * entra ninguna. El borrador queda CONFIRMADO y cada línea guarda el id del
 * registro que creó, para poder auditar de dónde salió cada movimiento.
 */
export async function confirmarBorrador(args: {
  borradorId: string;
  tiendaId: string;
  userId: string;
}): Promise<ResultadoConfirmacion> {
  const borrador = await borradorDeLaTienda(args.borradorId, args.tiendaId);
  if (!borrador) return { ok: false, errores: ["No se encontró el borrador."] };
  if (borrador.estado === "CONFIRMADO") {
    return { ok: false, errores: ["Este borrador ya fue cargado."] };
  }
  if (borrador.estado === "DESCARTADO") {
    return { ok: false, errores: ["Este borrador está descartado."] };
  }

  const confirmables: LineaConfirmable[] = borrador.lineas.map((l) => ({
    orden: l.orden,
    tipo: l.tipo,
    fecha: l.fecha,
    descripcion: l.descripcion,
    valor: l.valor,
    pagadoCon: l.pagadoCon,
    saleDe: l.saleDe,
    incluir: l.incluir,
  }));

  const validacion = validaConfirmacion(confirmables);
  if (!validacion.ok) return { ok: false, errores: validacion.errores };

  const incluidas = borrador.lineas.filter((l) => l.incluir);

  await prisma.$transaction(async (tx) => {
    for (const linea of incluidas) {
      // El `!` es seguro: validaConfirmacion ya rechazó las líneas sin estos datos.
      const fecha = linea.fecha!;
      const valor = linea.valor!;

      if (linea.tipo === "GASTO") {
        const proveedor = await tx.proveedor.upsert({
          where: {
            nombre_tiendaId: {
              nombre: linea.descripcion.trim(),
              tiendaId: args.tiendaId,
            },
          },
          update: {},
          create: { nombre: linea.descripcion.trim(), tiendaId: args.tiendaId },
        });

        const gasto = await tx.gasto.create({
          data: {
            fecha,
            proveedorId: proveedor.id,
            valor,
            pagadoCon: linea.pagadoCon!,
            nota: linea.nota,
            tiendaId: args.tiendaId,
            userId: args.userId,
          },
        });
        await tx.ingestaLinea.update({
          where: { id: linea.id },
          data: { registroId: gasto.id },
        });
      }

      if (linea.tipo === "RETIRO") {
        const retiro = await tx.retiro.create({
          data: {
            fecha,
            tipo: linea.tipoRetiro ?? "OTRO",
            concepto: linea.descripcion.trim(),
            valor,
            saleDe: linea.saleDe!,
            nota: linea.nota,
            tiendaId: args.tiendaId,
            userId: args.userId,
          },
        });
        await tx.ingestaLinea.update({
          where: { id: linea.id },
          data: { registroId: retiro.id },
        });
      }

      if (linea.tipo === "TRANSFERENCIA") {
        // El total del día es único por (fecha, tienda): la foto lo reemplaza,
        // igual que al escribirlo a mano en /transferencia.
        const transferencia = await tx.transferenciaDia.upsert({
          where: { fecha_tiendaId: { fecha, tiendaId: args.tiendaId } },
          update: { total: valor, userId: args.userId },
          create: {
            fecha,
            total: valor,
            tiendaId: args.tiendaId,
            userId: args.userId,
          },
        });
        await tx.ingestaLinea.update({
          where: { id: linea.id },
          data: { registroId: transferencia.id },
        });
      }
    }

    await tx.ingestaBorrador.update({
      where: { id: borrador.id },
      data: { estado: "CONFIRMADO", confirmadoAt: new Date() },
    });
  });

  return {
    ok: true,
    creados: incluidas.length,
    resumen: `Se cargaron ${incluidas.length} registro${incluidas.length === 1 ? "" : "s"}.`,
  };
}

/** Marca el borrador como descartado (foto ilegible, repetida, etc.). */
export async function descartarBorrador(args: {
  borradorId: string;
  tiendaId: string;
}): Promise<boolean> {
  const { count } = await prisma.ingestaBorrador.updateMany({
    where: {
      id: args.borradorId,
      tiendaId: args.tiendaId,
      estado: { notIn: ["CONFIRMADO"] satisfies EstadoIngesta[] },
    },
    data: { estado: "DESCARTADO" },
  });
  return count > 0;
}

export type CambiosLinea = {
  fecha?: Date | null;
  descripcion?: string;
  valor?: number | null;
  pagadoCon?: LineaConfirmable["pagadoCon"];
  saleDe?: LineaConfirmable["saleDe"];
  tipoRetiro?: BorradorConLineas["lineas"][number]["tipoRetiro"];
  nota?: string | null;
  incluir?: boolean;
};

/**
 * Corrige una línea del borrador. Es la forma de "responder" lo que el
 * modelo no pudo leer, y solo funciona mientras el borrador no se confirmó.
 */
export async function editarLinea(args: {
  lineaId: string;
  tiendaId: string;
  cambios: CambiosLinea;
}): Promise<boolean> {
  const linea = await prisma.ingestaLinea.findFirst({
    where: { id: args.lineaId, borrador: { tiendaId: args.tiendaId } },
    select: {
      id: true,
      orden: true,
      borrador: { select: { id: true, estado: true, preguntas: true } },
    },
  });
  if (!linea) return false;
  if (linea.borrador.estado === "CONFIRMADO") return false;

  await prisma.ingestaLinea.update({
    where: { id: linea.id },
    data: args.cambios,
  });

  // La línea se corrigió a mano: sus preguntas ya no aplican, y el borrador
  // vuelve a estar listo para confirmarse.
  await prisma.ingestaBorrador.update({
    where: { id: linea.borrador.id },
    data: {
      estado: "PENDIENTE",
      preguntas: preguntasSinLinea(linea.borrador.preguntas, linea.orden + 1),
    },
  });

  return true;
}
