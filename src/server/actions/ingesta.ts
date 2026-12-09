"use server";

import { revalidatePath } from "next/cache";
import { requireValidUser, requireTiendaId } from "@/lib/auth-guard";
import { fromISODate } from "@/lib/dates";
import { parsearValorCOP, normalizaPagadoCon, normalizaSaleDe, normalizaTipoRetiro } from "@/lib/ingesta";
import {
  confirmarBorrador,
  crearBorradorDesdeImagen,
  descartarBorrador,
  editarLinea,
  type CambiosLinea,
} from "@/server/ingesta-core";
import { okState, errState, type ActionState } from "./_state";

export type IngestaState = ActionState;

const MIMES_PERMITIDOS = ["image/jpeg", "image/png", "image/webp"];
const MAX_BYTES = 8 * 1024 * 1024;

function revalidarIngesta() {
  revalidatePath("/ingesta");
}

function cambiosDeLinea(formData: FormData, lineaId: string): CambiosLinea {
  const campo = (nombre: string) => `${nombre}:${lineaId}`;
  const cambios: CambiosLinea = {};

  if (formData.has(campo("fecha"))) {
    const fechaStr = formData.get(campo("fecha"))?.toString().trim() ?? "";
    cambios.fecha = fechaStr ? fromISODate(fechaStr) : null;
  }
  if (formData.has(campo("descripcion"))) {
    cambios.descripcion = formData.get(campo("descripcion"))?.toString().trim() ?? "";
  }
  if (formData.has(campo("valor"))) {
    cambios.valor = parsearValorCOP(formData.get(campo("valor"))?.toString() ?? "");
  }
  if (formData.has(campo("efectivoGuardado"))) {
    const digits = (formData.get(campo("efectivoGuardado"))?.toString() ?? "").replace(
      /[^\d]/g,
      "",
    );
    cambios.efectivoGuardado = digits === "" ? null : Number(digits);
  }
  if (formData.has(campo("cajaApertura"))) {
    const digits = (formData.get(campo("cajaApertura"))?.toString() ?? "").replace(
      /[^\d]/g,
      "",
    );
    cambios.cajaApertura = digits === "" ? null : Number(digits);
  }
  if (formData.has(campo("pagadoCon"))) {
    cambios.pagadoCon = normalizaPagadoCon(formData.get(campo("pagadoCon"))?.toString());
  }
  if (formData.has(campo("saleDe"))) {
    cambios.saleDe = normalizaSaleDe(formData.get(campo("saleDe"))?.toString());
  }
  if (formData.has(campo("tipoRetiro"))) {
    cambios.tipoRetiro = normalizaTipoRetiro(formData.get(campo("tipoRetiro"))?.toString());
  }
  if (formData.has(campo("incluir"))) {
    const valores = formData.getAll(campo("incluir"));
    cambios.incluir = valores[valores.length - 1]?.toString() === "true";
  }
  return cambios;
}

function revalidarRegistros() {
  revalidatePath("/ingesta");
  revalidatePath("/gastos");
  revalidatePath("/retiros");
  revalidatePath("/transferencia");
  revalidatePath("/cierre");
  revalidatePath("/");
}

export async function subirFotoAction(
  _prev: IngestaState,
  formData: FormData,
): Promise<IngestaState> {
  const [user, tiendaId] = await Promise.all([
    requireValidUser(),
    requireTiendaId(),
  ]);

  const archivo = formData.get("foto");
  if (!(archivo instanceof File) || archivo.size === 0) {
    return errState("Suba una foto.", "foto");
  }
  if (!MIMES_PERMITIDOS.includes(archivo.type)) {
    return errState("La foto tiene que ser JPG, PNG o WebP.", "foto");
  }
  if (archivo.size > MAX_BYTES) {
    return errState("La foto pesa más de 8 MB. Pruebe con una más liviana.", "foto");
  }

  const imagen = Buffer.from(await archivo.arrayBuffer());

  const borrador = await crearBorradorDesdeImagen({
    imagen,
    mimeType: archivo.type,
    origen: "APP",
    tiendaId,
    userId: user.id,
  });

  revalidarIngesta();

  if (borrador.estado === "ERROR") {
    return errState(borrador.error ?? "No se pudo leer la foto.");
  }
  return okState();
}

export async function confirmarBorradorAction(
  _prev: IngestaState,
  formData: FormData,
): Promise<IngestaState> {
  const [user, tiendaId] = await Promise.all([
    requireValidUser(),
    requireTiendaId(),
  ]);

  const borradorId = formData.get("borradorId")?.toString() ?? "";
  if (!borradorId) return errState("Falta el borrador.");

  const lineaIds = formData.getAll("lineaId").map((id) => id.toString()).filter(Boolean);
  for (const lineaId of lineaIds) {
    const ok = await editarLinea({
      lineaId,
      tiendaId,
      cambios: cambiosDeLinea(formData, lineaId),
    });
    if (!ok) return errState("No se pudo cargar: el borrador ya fue cargado.");
  }

  const r = await confirmarBorrador({ borradorId, tiendaId, userId: user.id });
  if (!r.ok) return errState(r.errores.join(" "));

  revalidarRegistros();
  return okState();
}

export async function descartarBorradorAction(
  _prev: IngestaState,
  formData: FormData,
): Promise<IngestaState> {
  await requireValidUser();
  const tiendaId = await requireTiendaId();

  const borradorId = formData.get("borradorId")?.toString() ?? "";
  if (!borradorId) return errState("Falta el borrador.");

  const ok = await descartarBorrador({ borradorId, tiendaId });
  if (!ok) return errState("No se pudo descartar: ya fue cargado o no existe.");

  revalidarIngesta();
  return okState();
}

export async function editarLineaAction(
  _prev: IngestaState,
  formData: FormData,
): Promise<IngestaState> {
  await requireValidUser();
  const tiendaId = await requireTiendaId();

  const lineaId = formData.get("lineaId")?.toString() ?? "";
  if (!lineaId) return errState("Falta la línea.");

  const cambios = cambiosDeLinea(formData, lineaId);

  const ok = await editarLinea({ lineaId, tiendaId, cambios });
  if (!ok) return errState("No se pudo editar: el borrador ya fue cargado.");

  revalidarIngesta();
  return okState();
}
