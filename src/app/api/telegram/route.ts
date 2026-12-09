import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { pistaCajaApertura, resumenLineas } from "@/lib/ingesta";
import {
  chatIdDeUpdate,
  codigoVigente,
  fotoDeUpdate,
  comandoEnChatVinculado,
  parseComandoTelegram,
  textoDeUpdate,
} from "@/lib/telegram";
import {
  confirmarBorrador,
  crearBorradorDesdeImagen,
  descartarBorrador,
  responderBorradorDelChat,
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

Si le pido un dato, responda con el número de la línea y el dato.
Ejemplo: 2 45000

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

function mensajeDeBorrador(
  resumen: string,
  lineas: Parameters<typeof resumenLineas>[0],
  preguntas: string[],
): string {
  const partes = [resumen];
  if (lineas.length > 0) partes.push("", resumenLineas(lineas));
  if (preguntas.length > 0) {
    partes.push("", "Falta confirmar:", ...preguntas.map((p) => `• ${p}`));
    partes.push(
      "",
      "Responda con el número de la línea y el dato. Ejemplo: 2 45000",
      "Si falta un solo dato, puede escribirlo directo.",
    );
  }
  const pista = pistaCajaApertura(lineas);
  if (pista) partes.push("", pista);
  return partes.join("\n");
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

  await enviarMensaje(
    chatId,
    mensajeDeBorrador(borrador.resumen, lineas, borrador.preguntas),
    borrador.lineas.length > 0
      ? [
          { texto: "✅ Cargar", data: `cargar:${borrador.id}` },
          { texto: "🗑️ Descartar", data: `descartar:${borrador.id}` },
        ]
      : [{ texto: "🗑️ Descartar", data: `descartar:${borrador.id}` }],
  );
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

  const [accion, borradorId] = (cb.data ?? "").split(":");
  if (!borradorId) {
    await responderCallback(cb.id);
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
    } else if (comando.tipo === "vincular") {
      await enviarMensaje(chatId, await vincularChat(chatId, comando.codigo));
    } else if (!vinculo) {
      await enviarMensaje(chatId, SIN_VINCULO);
    } else if (comando.tipo === "desconocido" && comando.texto) {
      const respuesta = await responderBorradorDelChat({
        chatId,
        tiendaId: vinculo.tiendaId,
        texto: comando.texto,
      });
      if (!respuesta.ok) {
        await enviarMensaje(
          chatId,
          leido.tipo === "vincular"
            ? "Este chat ya estaba vinculado. Envíeme una foto."
            : "Envíeme la foto del día: la planilla, el cierre, una factura o un recibo.",
        );
      } else {
        await enviarMensaje(chatId, respuesta.mensaje, [
          { texto: "✅ Cargar", data: `cargar:${respuesta.borradorId}` },
          { texto: "🗑️ Descartar", data: `descartar:${respuesta.borradorId}` },
        ]);
      }
    }
  } catch (e) {
    console.error("[telegram] error procesando update:", e);
  }

  return NextResponse.json({ ok: true });
}
