import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { proximaDuda, resumenLineas, camposFaltantes } from "@/lib/ingesta";
import {
  botonesDeCampos,
  botonesDeCierre,
  botonesDeLineas,
  leerAccion,
  mensajeLeido,
  pasoDeDuda,
} from "@/lib/telegram-dialogo";
import {
  chatIdDeUpdate,
  codigoVigente,
  fotoDeUpdate,
  comandoEnChatVinculado,
  parseComandoTelegram,
  textoDeUpdate,
} from "@/lib/telegram";
import {
  borradorConDudaAbierta,
  borradorDeChat,
  borradoresPendientesDelChat,
  confirmarBorrador,
  corregirCampoDelBorrador,
  crearBorradorDesdeImagen,
  descartarBorrador,
  fijarDuda,
  type BorradorDeChat,
} from "@/server/ingesta-core";
import {
  descargarArchivo,
  enviarMensaje,
  responderCallback,
} from "@/server/telegram-api";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const AYUDA = `Hola. Soy el bot del minimarket.

Envíeme la foto del día: la planilla, el cierre, una factura o un recibo.
Le propongo los gastos, los retiros, la transferencia y el cierre de caja.
Nada se guarda hasta que usted lo confirme.

Si me falta un dato se lo pregunto de a uno, con botones. Cuando haya que
escribir algo, escriba solo el dato.

Si leí algo mal, toque Corregir y elija el renglón y el dato.
Con /borradores ve las fotos que quedaron sin confirmar.

Si todavía no vinculó este chat, entre a Configuración en la app, genere el
código y envíemelo aquí.`;

const SIN_VINCULO = `Este chat no está vinculado a ninguna tienda.

Entre a Configuración en la app, genere un código de vinculación y envíemelo
aquí (son 6 caracteres).`;

type Vinculo = { id: string; tiendaId: string; userId: string };

async function vinculoDelChat(chatId: string): Promise<Vinculo | null> {
  return prisma.telegramVinculo.findFirst({
    where: { chatId, activo: true, vinculadoAt: { not: null } },
    select: { id: true, tiendaId: true, userId: true },
  });
}

async function vincularChat(chatId: string, codigo: string): Promise<string> {
  const yaVinculado = await vinculoDelChat(chatId);
  if (yaVinculado) return "Este chat ya estaba vinculado. Envíeme una foto.";

  const candidato = await prisma.telegramVinculo.findFirst({
    where: { codigo, chatId: null },
    select: { id: true, codigoExpiraAt: true },
  });
  if (!candidato || !codigoVigente(candidato.codigoExpiraAt, new Date())) {
    return "Ese código no sirve o ya venció. Genere uno nuevo en Configuración.";
  }

  await prisma.telegramVinculo.update({
    where: { id: candidato.id },
    data: { chatId, codigo: null, codigoExpiraAt: null, vinculadoAt: new Date() },
  });

  return "Listo, este chat quedó vinculado. Envíeme la foto del día y le propongo los registros.";
}



async function manejarFoto(
  vinculo: Vinculo,
  chatId: string,
  fileId: string,
): Promise<void> {
  const archivo = await descargarArchivo(fileId);

  const borrador = await crearBorradorDesdeImagen({
    imagen: archivo.bytes,
    mimeType: archivo.mimeType,
    origen: "TELEGRAM",
    tiendaId: vinculo.tiendaId,
    userId: vinculo.userId,
    chatId,
  });

  if (borrador.estado === "ERROR") {
    await enviarMensaje(chatId, `No pude leer la foto: ${borrador.error}`);
    return;
  }

  const lineas = borrador.lineas.map((l) => ({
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
  }));

  if (lineas.length === 0) {
    await enviarMensaje(chatId, "No encontré ningún registro en esa foto.", [
      { texto: "🗑️ Descartar", data: `descartar:${borrador.id}` },
    ]);
    return;
  }

  const faltan = lineas.reduce((n, l) => n + camposFaltantes(l).length, 0);
  await enviarMensaje(chatId, mensajeLeido(lineas.length, faltan));
  await seguirConversacion(chatId, vinculo.tiendaId, {
    id: borrador.id,
    lineas,
    lineaActiva: null,
    campoActivo: null,
  });
}

/**
 * Lleva la conversación un paso adelante.
 *
 * Si queda una duda, la pregunta sola, con sus botones, y la deja anotada en
 * el borrador para que la respuesta no haya que interpretarla. Si no queda
 * ninguna, muestra el cierre: cargar, ver el detalle o corregir algo.
 */
async function seguirConversacion(
  chatId: string,
  tiendaId: string,
  borrador: BorradorDeChat,
): Promise<void> {
  const duda = proximaDuda(borrador.lineas);

  if (!duda) {
    await fijarDuda({ borradorId: borrador.id, tiendaId, chatId, duda: null });
    await enviarMensaje(
      chatId,
      "Está listo. ¿Lo cargo a la caja?",
      botonesDeCierre(borrador.id),
    );
    return;
  }

  await fijarDuda({ borradorId: borrador.id, tiendaId, chatId, duda });
  const paso = pasoDeDuda(borrador.id, borrador.lineas[duda.linea - 1], duda);
  await enviarMensaje(chatId, paso.texto, paso.botones);
}

async function manejarCallback(update: {
  callback_query: { id: string; data?: string; message?: { chat?: { id?: number | string } } };
}): Promise<void> {
  const cb = update.callback_query;
  const chatId = cb.message?.chat?.id != null ? String(cb.message.chat.id) : null;
  if (!chatId) return;

  const vinculo = await vinculoDelChat(chatId);
  if (!vinculo) {
    await responderCallback(cb.id, "Chat no vinculado.");
    return;
  }

  const accionLeida = leerAccion(cb.data ?? "");
  if (!accionLeida) {
    await responderCallback(cb.id);
    return;
  }
  const { borradorId } = accionLeida;
  const accion = accionLeida.tipo;

  // Botones del diálogo nuevo: elegir renglón, elegir dato, elegir opción.
  if (accion === "resumen" || accion === "corregir" || accion === "linea" || accion === "campo" || accion === "opcion") {
    await responderCallback(cb.id);
    const borrador = await borradorDeChat({ borradorId, tiendaId: vinculo.tiendaId });
    if (!borrador) {
      await enviarMensaje(chatId, "Ese borrador ya no está.");
      return;
    }

    if (accion === "resumen") {
      await enviarMensaje(
        chatId,
        resumenLineas(borrador.lineas),
        botonesDeCierre(borradorId),
      );
      return;
    }

    if (accion === "corregir") {
      await enviarMensaje(
        chatId,
        "¿Cuál renglón está mal?",
        botonesDeLineas(borradorId, borrador.lineas),
      );
      return;
    }

    if (accion === "linea") {
      const linea = borrador.lineas[accionLeida.linea - 1];
      if (!linea) {
        await enviarMensaje(chatId, "Ese renglón ya no está.");
        return;
      }
      await enviarMensaje(
        chatId,
        "¿Qué dato está mal?",
        botonesDeCampos(borradorId, linea, accionLeida.linea),
      );
      return;
    }

    if (accion === "campo") {
      const linea = borrador.lineas[accionLeida.linea - 1];
      if (!linea) {
        await enviarMensaje(chatId, "Ese renglón ya no está.");
        return;
      }
      // Queda anotado qué se espera: lo que llegue después no hay que
      // interpretarlo, ya se sabe a dónde va.
      await fijarDuda({
        borradorId,
        tiendaId: vinculo.tiendaId,
        chatId,
        duda: { linea: accionLeida.linea, campo: accionLeida.campo },
      });
      const paso = pasoDeDuda(borradorId, linea, {
        linea: accionLeida.linea,
        campo: accionLeida.campo,
      });
      await enviarMensaje(chatId, paso.texto, paso.botones);
      return;
    }

    // Una opción elegida con un botón: va al campo que el cursor señala.
    if (borrador.lineaActiva == null || !borrador.campoActivo) {
      await enviarMensaje(chatId, "No sé a qué dato corresponde. Toque Corregir y elija de nuevo.");
      return;
    }
    const r = await corregirCampoDelBorrador({
      borradorId,
      tiendaId: vinculo.tiendaId,
      linea: borrador.lineaActiva,
      campo: borrador.campoActivo,
      dato: accionLeida.valor,
    });
    if (!r.ok) {
      await enviarMensaje(chatId, r.error);
      return;
    }
    await seguirConversacion(chatId, vinculo.tiendaId, r.borrador);
    return;
  }

  if (accion === "descartar") {
    const ok = await descartarBorrador({ borradorId, tiendaId: vinculo.tiendaId });
    await responderCallback(cb.id);
    await enviarMensaje(
      chatId,
      ok ? "Descartado, no cargué nada." : "No pude descartarlo: ya fue cargado.",
    );
    return;
  }

  if (accion === "cargar") {
    const r = await confirmarBorrador({
      borradorId,
      tiendaId: vinculo.tiendaId,
      userId: vinculo.userId,
    });
    await responderCallback(cb.id);
    await enviarMensaje(
      chatId,
      r.ok
        ? r.resumen
        : `No pude cargarlo todavía:\n${r.errores.map((e) => `• ${e}`).join("\n")}\n\nResponda con el número de la línea y el dato. Ejemplo: 2 45000`,
    );
  }
}


/**
 * Las fotos sin confirmar de este chat.
 *
 * Antes solo se podía trabajar con la más nueva, y las anteriores quedaban
 * enterradas: seguían pendientes pero no había forma de llegar a ellas.
 */
async function manejarBorradores(
  vinculo: Vinculo,
  chatId: string,
): Promise<void> {
  const pendientes = await borradoresPendientesDelChat({
    chatId,
    tiendaId: vinculo.tiendaId,
  });

  if (pendientes.length === 0) {
    await enviarMensaje(chatId, "No tiene fotos sin confirmar.");
    return;
  }

  await enviarMensaje(
    chatId,
    pendientes.length === 1
      ? "Tiene una foto sin confirmar."
      : `Tiene ${pendientes.length} fotos sin confirmar.`,
    pendientes.map((b) => [
      {
        texto: `${fechaCorta(b.cuando)} · ${b.lineas} renglón${b.lineas === 1 ? "" : "es"}`,
        data: `resumen:${b.id}`,
      },
    ]),
  );
}

/** Un día y una hora cortos, para distinguir una foto de otra. */
function fechaCorta(fecha: Date): string {
  return fecha.toLocaleString("es-CO", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/**
 * Un texto suelto en un chat vinculado.
 *
 * Si hay una duda abierta, el texto es la respuesta a esa duda y nada más:
 * no hay que escribir el número de la línea ni acertar un formato, porque el
 * borrador recuerda a qué se le está respondiendo. Si no hay ninguna duda
 * abierta, no se adivina: se le dice qué puede hacer.
 */
async function manejarTexto(
  vinculo: Vinculo,
  chatId: string,
  texto: string,
): Promise<void> {
  // El texto va al borrador que tiene la duda abierta, no al más nuevo: con
  // /borradores se puede estar corrigiendo uno viejo, y mandarlo al más
  // nuevo cambiaría un borrador que el tendero no está mirando.
  const borrador = await borradorConDudaAbierta({
    chatId,
    tiendaId: vinculo.tiendaId,
  });

  if (!borrador || borrador.lineaActiva == null || !borrador.campoActivo) {
    const pendientes = await borradoresPendientesDelChat({
      chatId,
      tiendaId: vinculo.tiendaId,
    });
    if (pendientes.length === 0) {
      await enviarMensaje(
        chatId,
        "Envíeme la foto del día: la planilla, el cierre, una factura o un recibo.",
      );
      return;
    }
    await enviarMensaje(
      chatId,
      "No le estaba preguntando nada. ¿Qué quiere hacer?",
      botonesDeCierre(pendientes[0].id),
    );
    return;
  }

  const r = await corregirCampoDelBorrador({
    borradorId: borrador.id,
    tiendaId: vinculo.tiendaId,
    linea: borrador.lineaActiva,
    campo: borrador.campoActivo,
    dato: texto,
  });
  if (!r.ok) {
    // Se vuelve a preguntar lo mismo: el cursor sigue donde estaba.
    const linea = borrador.lineas[borrador.lineaActiva - 1];
    const paso = pasoDeDuda(borrador.id, linea, {
      linea: borrador.lineaActiva,
      campo: borrador.campoActivo,
    });
    await enviarMensaje(chatId, `${r.error}\n\n${paso.texto}`, paso.botones);
    return;
  }

  await seguirConversacion(chatId, vinculo.tiendaId, r.borrador);
}

export async function POST(request: Request): Promise<Response> {
  const secreto = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!secreto) {
    return NextResponse.json({ ok: false }, { status: 503 });
  }
  if (request.headers.get("x-telegram-bot-api-secret-token") !== secreto) {
    return NextResponse.json({ ok: false }, { status: 401 });
  }

  let update: unknown;
  try {
    update = await request.json();
  } catch {
    return NextResponse.json({ ok: true });
  }

  try {
    const conCallback = update as {
      callback_query?: {
        id: string;
        data?: string;
        message?: { chat?: { id?: number | string } };
      };
    };
    if (conCallback.callback_query) {
      await manejarCallback(
        conCallback as Parameters<typeof manejarCallback>[0],
      );
      return NextResponse.json({ ok: true });
    }

    const chatId = chatIdDeUpdate(update);
    if (!chatId) return NextResponse.json({ ok: true });

    const foto = fotoDeUpdate(update);
    const vinculo = await vinculoDelChat(chatId);

    if (foto) {
      if (!vinculo) {
        await enviarMensaje(chatId, SIN_VINCULO);
        return NextResponse.json({ ok: true });
      }
      await manejarFoto(vinculo, chatId, foto.fileId);
      return NextResponse.json({ ok: true });
    }

    const texto = textoDeUpdate(update);
    const leido = parseComandoTelegram(texto);
    const comando =
      vinculo && texto != null ? comandoEnChatVinculado(texto, leido) : leido;

    if (comando.tipo === "ayuda") {
      await enviarMensaje(chatId, AYUDA);
    } else if (comando.tipo === "borradores") {
      if (!vinculo) {
        await enviarMensaje(chatId, SIN_VINCULO);
      } else {
        await manejarBorradores(vinculo, chatId);
      }
    } else if (comando.tipo === "vincular") {
      await enviarMensaje(chatId, await vincularChat(chatId, comando.codigo));
    } else if (!vinculo) {
      await enviarMensaje(chatId, SIN_VINCULO);
    } else if (comando.tipo === "desconocido" && comando.texto) {
      await manejarTexto(vinculo, chatId, comando.texto);
    }
  } catch (e) {
    console.error("[telegram] error procesando update:", e);
  }

  return NextResponse.json({ ok: true });
}
