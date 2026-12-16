import { prisma } from "@/lib/db";
import { toISODate } from "@/lib/dates";
import {
  aplicarRespuestas,
  normalizaLectura,
  preguntasSinLinea,
  pistaCajaApertura,
  resumenLineas,
  validaConfirmacion,
  type LecturaCruda,
  type LineaConfirmable,
  type LineaNormalizada,
  aplicarCampo,
  type CampoCorregible,
} from "@/lib/ingesta";
import { cajaAperturaPorDefecto, cierreConfirmadoDesdeLinea } from "@/lib/cierre";
import { lectorActivo } from "@/lib/vision";
import type { EstadoIngesta, OrigenIngesta, Prisma } from "@prisma/client";

const MAX_PROVEEDORES_CONTEXTO = 60;

export type BorradorConLineas = Prisma.IngestaBorradorGetPayload<{
  include: { lineas: true };
}>;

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
          cajaApertura: l.cajaApertura,
          efectivoGuardado: l.efectivoGuardado,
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
    cajaApertura: l.cajaApertura,
    efectivoGuardado: l.efectivoGuardado,
    pagadoCon: l.pagadoCon,
    saleDe: l.saleDe,
    incluir: l.incluir,
  }));

  const validacion = validaConfirmacion(confirmables);
  if (!validacion.ok) return { ok: false, errores: validacion.errores };

  const porOrden = new Map(borrador.lineas.map((l) => [l.orden, l]));

  await prisma.$transaction(async (tx) => {
    for (const lista of validacion.lineas) {
      const linea = porOrden.get(lista.orden);
      if (!linea) continue;
      const fecha = lista.fecha;
      const valor = lista.valor;

      if (lista.tipo === "GASTO") {
        if (!lista.pagadoCon) continue;
        const proveedor = await tx.proveedor.upsert({
          where: {
            nombre_tiendaId: {
              nombre: lista.descripcion.trim(),
              tiendaId: args.tiendaId,
            },
          },
          update: {},
          create: { nombre: lista.descripcion.trim(), tiendaId: args.tiendaId },
        });

        const gasto = await tx.gasto.create({
          data: {
            fecha,
            proveedorId: proveedor.id,
            valor,
            pagadoCon: lista.pagadoCon,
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

      if (lista.tipo === "RETIRO") {
        if (!lista.saleDe) continue;
        const retiro = await tx.retiro.create({
          data: {
            fecha,
            tipo: linea.tipoRetiro ?? "OTRO",
            concepto: lista.descripcion.trim(),
            valor,
            saleDe: lista.saleDe,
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

      if (lista.tipo === "CIERRE") {
        const existente = await tx.cierreDiario.findUnique({
          where: { fecha_tiendaId: { fecha, tiendaId: args.tiendaId } },
        });
        const previos = await tx.cierreDiario.findMany({
          where: { tiendaId: args.tiendaId, fecha: { lt: fecha } },
          select: {
            fecha: true,
            cajaApertura: true,
            cajaCierre: true,
            efectivoGuardado: true,
            efectivoRealContado: true,
          },
        });
        const sugerida = cajaAperturaPorDefecto(previos, fecha);
        const datos = cierreConfirmadoDesdeLinea({
          cajaCierre: valor,
          cajaAperturaLeida: linea.cajaApertura,
          efectivoGuardadoLeido: linea.efectivoGuardado,
          existente,
          aperturaSugerida: sugerida,
        });
        const cierre = await tx.cierreDiario.upsert({
          where: { fecha_tiendaId: { fecha, tiendaId: args.tiendaId } },
          update: {
            cajaCierre: datos.cajaCierre,
            efectivoGuardado: datos.efectivoGuardado,
            cajaApertura: datos.cajaApertura,
            efectivoRealContado: datos.efectivoRealContado,
            userIdCierre: args.userId,
          },
          create: {
            fecha,
            cajaApertura: datos.cajaApertura,
            cajaCierre: datos.cajaCierre,
            efectivoGuardado: datos.efectivoGuardado,
            efectivoRealContado: datos.efectivoRealContado,
            tiendaId: args.tiendaId,
            userIdCierre: args.userId,
          },
        });
        await tx.ingestaLinea.update({
          where: { id: linea.id },
          data: { registroId: cierre.id },
        });
      }

      if (lista.tipo === "TRANSFERENCIA") {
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
    creados: validacion.lineas.length,
    resumen: `Se cargaron ${validacion.lineas.length} registro${validacion.lineas.length === 1 ? "" : "s"}.`,
  };
}

export async function descartarBorrador(args: {
  borradorId: string;
  tiendaId: string;
}): Promise<boolean> {
  const { count } = await prisma.ingestaBorrador.deleteMany({
    where: {
      id: args.borradorId,
      tiendaId: args.tiendaId,
      estado: { notIn: ["CONFIRMADO"] satisfies EstadoIngesta[] },
    },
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
  efectivoGuardado?: number | null;
  cajaApertura?: number | null;
};

function pistaDe(lineas: LineaNormalizada[]): string[] {
  const pista = pistaCajaApertura(lineas);
  return pista ? ["", pista] : [];
}

function lineaANormalizada(l: BorradorConLineas["lineas"][number]): LineaNormalizada {
  return {
    orden: l.orden,
    tipo: l.tipo,
    fecha: l.fecha,
    descripcion: l.descripcion,
    valor: l.valor,
    cajaApertura: l.cajaApertura,
    efectivoGuardado: l.efectivoGuardado,
    pagadoCon: l.pagadoCon,
    saleDe: l.saleDe,
    tipoRetiro: l.tipoRetiro,
    nota: l.nota,
    confianza: l.confianza,
    incluir: l.incluir,
  };
}

export async function responderBorradorDelChat(args: {
  chatId: string;
  tiendaId: string;
  texto: string;
  hoy?: Date;
}): Promise<
  | { ok: false; motivo: "sin_borrador" }
  | {
      ok: true;
      aplicado: boolean;
      borradorId: string;
      mensaje: string;
      tieneLineas: boolean;
    }
> {
  const borrador = await prisma.ingestaBorrador.findFirst({
    where: {
      chatId: args.chatId,
      tiendaId: args.tiendaId,
      estado: { in: ["PENDIENTE", "NECESITA_DATOS"] },
    },
    orderBy: { createdAt: "desc" },
    include: { lineas: { orderBy: { orden: "asc" } } },
  });
  if (!borrador || borrador.lineas.length === 0) {
    return { ok: false, motivo: "sin_borrador" };
  }

  const hoy = args.hoy ?? new Date();
  const aplicado = aplicarRespuestas(
    borrador.lineas.map(lineaANormalizada),
    borrador.preguntas,
    args.texto,
    hoy,
  );

  if (!aplicado.cambio) {
    return {
      ok: true,
      aplicado: false,
      borradorId: borrador.id,
      tieneLineas: true,
      mensaje: [
        "No entendí ese dato.",
        "",
        "Responda con el número de la línea y el dato. Ejemplo: 2 45000",
        "Si falta un solo dato, puede escribirlo directo.",
        "",
        resumenLineas(borrador.lineas.map(lineaANormalizada)),
        ...(borrador.preguntas.length
          ? ["", ...borrador.preguntas.map((p) => `• ${p}`)]
          : []),
        ...pistaDe(borrador.lineas.map(lineaANormalizada)),
      ].join("\n"),
    };
  }

  await prisma.$transaction(async (tx) => {
    for (const linea of aplicado.lineas) {
      const original = borrador.lineas.find((l) => l.orden === linea.orden);
      if (!original) continue;
      await tx.ingestaLinea.update({
        where: { id: original.id },
        data: {
          fecha: linea.fecha,
          descripcion: linea.descripcion,
          valor: linea.valor,
          cajaApertura: linea.cajaApertura,
          efectivoGuardado: linea.efectivoGuardado,
          pagadoCon: linea.pagadoCon,
          saleDe: linea.saleDe,
          tipoRetiro: linea.tipoRetiro,
        },
      });
    }
    await tx.ingestaBorrador.update({
      where: { id: borrador.id },
      data: {
        preguntas: aplicado.preguntas,
        estado: aplicado.preguntas.length > 0 ? "NECESITA_DATOS" : "PENDIENTE",
        respuestas: { push: args.texto.trim() },
      },
    });
  });

  const partes = ["Listo, actualicé el borrador.", "", resumenLineas(aplicado.lineas)];
  if (aplicado.preguntas.length > 0) {
    partes.push("", "Todavía falta:", ...aplicado.preguntas.map((p) => `• ${p}`));
    partes.push("", "Responda con el número de la línea y el dato. Ejemplo: 2 45000");
  } else {
    partes.push("", "Está listo. Toque Cargar para guardarlo en la caja.");
  }
  partes.push(...pistaDe(aplicado.lineas));

  return {
    ok: true,
    aplicado: true,
    borradorId: borrador.id,
    tieneLineas: aplicado.lineas.length > 0,
    mensaje: partes.join("\n"),
  };
}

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

  const preguntas = preguntasSinLinea(linea.borrador.preguntas, linea.orden + 1);
  await prisma.ingestaBorrador.update({
    where: { id: linea.borrador.id },
    data: {
      estado: preguntas.length > 0 ? "NECESITA_DATOS" : "PENDIENTE",
      preguntas,
    },
  });

  return true;
}

// ---------------------------------------------------------------------------
// Diálogo del chat: una duda por vez
//
// El camino viejo (`responderBorradorDelChat`) interpretaba un texto suelto y
// adivinaba a qué línea iba. Estas funciones trabajan con un borrador y un
// campo ya elegidos desde un botón, así que no hay nada que adivinar.
// ---------------------------------------------------------------------------

export type BorradorDeChat = {
  id: string;
  lineas: LineaNormalizada[];
  lineaActiva: number | null;
  campoActivo: CampoCorregible | null;
};

/** Trae un borrador del chat con su cursor, sin confiar en el id del cliente. */
export async function borradorDeChat(args: {
  borradorId: string;
  tiendaId: string;
}): Promise<BorradorDeChat | null> {
  const b = await prisma.ingestaBorrador.findFirst({
    where: { id: args.borradorId, tiendaId: args.tiendaId },
    include: { lineas: { orderBy: { orden: "asc" } } },
  });
  if (!b) return null;
  return {
    id: b.id,
    lineas: b.lineas.map(lineaANormalizada),
    lineaActiva: b.lineaActiva,
    campoActivo: (b.campoActivo as CampoCorregible | null) ?? null,
  };
}

/** Los borradores sin confirmar de este chat, del más nuevo al más viejo. */
export async function borradoresPendientesDelChat(args: {
  chatId: string;
  tiendaId: string;
}): Promise<{ id: string; cuando: Date; lineas: number }[]> {
  const filas = await prisma.ingestaBorrador.findMany({
    where: {
      chatId: args.chatId,
      tiendaId: args.tiendaId,
      estado: { in: ["PENDIENTE", "NECESITA_DATOS"] },
    },
    orderBy: { createdAt: "desc" },
    take: 10,
    select: { id: true, createdAt: true, _count: { select: { lineas: true } } },
  });
  return filas.map((f) => ({
    id: f.id,
    cuando: f.createdAt,
    lineas: f._count.lineas,
  }));
}

/**
 * El borrador de este chat que tiene una duda abierta.
 *
 * Es el que recibe un texto suelto. Antes el texto iba al borrador más nuevo,
 * que no es lo mismo: con `/borradores` se puede abrir uno viejo y dejarle la
 * duda, y entonces lo que el tendero escribía terminaba cambiando otro
 * borrador sin que nadie lo notara.
 */
export async function borradorConDudaAbierta(args: {
  chatId: string;
  tiendaId: string;
}): Promise<BorradorDeChat | null> {
  const b = await prisma.ingestaBorrador.findFirst({
    where: {
      chatId: args.chatId,
      tiendaId: args.tiendaId,
      estado: { in: ["PENDIENTE", "NECESITA_DATOS"] },
      lineaActiva: { not: null },
      campoActivo: { not: null },
    },
    orderBy: { updatedAt: "desc" },
    include: { lineas: { orderBy: { orden: "asc" } } },
  });
  if (!b) return null;
  return {
    id: b.id,
    lineas: b.lineas.map(lineaANormalizada),
    lineaActiva: b.lineaActiva,
    campoActivo: (b.campoActivo as CampoCorregible | null) ?? null,
  };
}

/**
 * Deja anotado a qué se le está respondiendo, o lo limpia con `null`.
 *
 * Al fijar una duda se borra la de los demás borradores del chat: así hay una
 * sola abierta por vez y un texto suelto no puede caer en el borrador
 * equivocado. Hace falta el chat para poder limpiarlos.
 */
export async function fijarDuda(args: {
  borradorId: string;
  tiendaId: string;
  chatId?: string | null;
  duda: { linea: number; campo: CampoCorregible } | null;
}): Promise<void> {
  await prisma.$transaction(async (tx) => {
    if (args.duda && args.chatId) {
      await tx.ingestaBorrador.updateMany({
        where: {
          chatId: args.chatId,
          tiendaId: args.tiendaId,
          id: { not: args.borradorId },
          lineaActiva: { not: null },
        },
        data: { lineaActiva: null, campoActivo: null },
      });
    }
    await tx.ingestaBorrador.updateMany({
      where: { id: args.borradorId, tiendaId: args.tiendaId },
      data: {
        lineaActiva: args.duda?.linea ?? null,
        campoActivo: args.duda?.campo ?? null,
      },
    });
  });
}

/**
 * Corrige un campo de una línea del borrador.
 *
 * Nota para cuando se integre la suscripción (rama feat/planes-de-pago):
 * corregir un borrador es trabajar, así que esta función tiene que pasar por
 * `requirePuedeEscribir(tiendaId)` como el resto de las escrituras. Acá
 * todavía no existe ese candado.
 */
export async function corregirCampoDelBorrador(args: {
  borradorId: string;
  tiendaId: string;
  linea: number;
  campo: CampoCorregible;
  dato: string;
  hoy?: Date;
}): Promise<{ ok: true; borrador: BorradorDeChat } | { ok: false; error: string }> {
  const borrador = await prisma.ingestaBorrador.findFirst({
    where: { id: args.borradorId, tiendaId: args.tiendaId },
    include: { lineas: { orderBy: { orden: "asc" } } },
  });
  if (!borrador) return { ok: false, error: "No encontré ese borrador." };
  if (borrador.estado === "CONFIRMADO") {
    return { ok: false, error: "Ese borrador ya fue cargado." };
  }

  const lineas = borrador.lineas.map(lineaANormalizada);
  const r = aplicarCampo(lineas, args.linea, args.campo, args.dato, args.hoy ?? new Date());
  if (!r.ok) return r;

  const original = borrador.lineas[args.linea - 1];
  const corregida = r.lineas[args.linea - 1];

  await prisma.$transaction(async (tx) => {
    await tx.ingestaLinea.update({
      where: { id: original.id },
      data: {
        tipo: corregida.tipo,
        fecha: corregida.fecha,
        descripcion: corregida.descripcion,
        valor: corregida.valor,
        cajaApertura: corregida.cajaApertura,
        efectivoGuardado: corregida.efectivoGuardado,
        pagadoCon: corregida.pagadoCon,
        saleDe: corregida.saleDe,
        tipoRetiro: corregida.tipoRetiro,
        incluir: corregida.incluir,
      },
    });
    // El cursor se limpia acá: la duda que estaba abierta quedó resuelta.
    await tx.ingestaBorrador.update({
      where: { id: borrador.id },
      data: {
        lineaActiva: null,
        campoActivo: null,
        respuestas: { push: `${args.campo}=${args.dato}`.slice(0, 200) },
        estado: "PENDIENTE",
      },
    });
  });

  return {
    ok: true,
    borrador: {
      id: borrador.id,
      lineas: r.lineas,
      lineaActiva: null,
      campoActivo: null,
    },
  };
}
