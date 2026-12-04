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

/** Formatos que acepta el lector y tamaño máximo de la foto. */
const MIMES_PERMITIDOS = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const MAX_BYTES = 8 * 1024 * 1024;

function revalidarIngesta() {
  revalidatePath("/ingesta");
}

/** Revalida todo lo que cambia cuando entran registros reales. */
function revalidarRegistros() {
  revalidatePath("/ingesta");
  revalidatePath("/gastos");
  revalidatePath("/retiros");
  revalidatePath("/transferencia");
  revalidatePath("/cierre");
  revalidatePath("/");
}

/**
 * Sube una foto desde la app y guarda el borrador propuesto (S3).
 * No crea ningún registro real: solo la propuesta.
 */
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
    return errState("Subí una foto.", "foto");
  }
  if (!MIMES_PERMITIDOS.includes(archivo.type)) {
    return errState("La foto tiene que ser JPG, PNG, WebP o GIF.", "foto");
  }
  if (archivo.size > MAX_BYTES) {
    return errState("La foto pesa más de 8 MB, probá con una más liviana.", "foto");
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

/** Confirma un borrador: acá sí se crean los registros reales (S6). */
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

  const r = await confirmarBorrador({ borradorId, tiendaId, userId: user.id });
  if (!r.ok) return errState(r.errores.join(" "));

  revalidarRegistros();
  return okState();
}

/** Descarta un borrador sin crear nada. */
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

/**
 * Corrige una línea del borrador: es la respuesta humana a lo que el modelo
 * no pudo leer. Solo se tocan los campos que vienen en el formulario.
 */
export async function editarLineaAction(
  _prev: IngestaState,
  formData: FormData,
): Promise<IngestaState> {
  await requireValidUser();
  const tiendaId = await requireTiendaId();

  const lineaId = formData.get("lineaId")?.toString() ?? "";
  if (!lineaId) return errState("Falta la línea.");

  const cambios: CambiosLinea = {};

  if (formData.has("fecha")) {
    const fechaStr = formData.get("fecha")?.toString().trim() ?? "";
    cambios.fecha = fechaStr ? fromISODate(fechaStr) : null;
  }
  if (formData.has("descripcion")) {
    cambios.descripcion = formData.get("descripcion")?.toString().trim() ?? "";
  }
  if (formData.has("valor")) {
    cambios.valor = parsearValorCOP(formData.get("valor")?.toString() ?? "");
  }
  if (formData.has("pagadoCon")) {
    cambios.pagadoCon = normalizaPagadoCon(formData.get("pagadoCon")?.toString());
  }
  if (formData.has("saleDe")) {
    cambios.saleDe = normalizaSaleDe(formData.get("saleDe")?.toString());
  }
  if (formData.has("tipoRetiro")) {
    cambios.tipoRetiro = normalizaTipoRetiro(formData.get("tipoRetiro")?.toString());
  }
  if (formData.has("nota")) {
    const nota = formData.get("nota")?.toString().trim() ?? "";
    cambios.nota = nota || null;
  }
  if (formData.has("incluir")) {
    // El checkbox viaja con un hidden "false" delante, para que al
    // destildarlo igual llegue un valor. Manda el último.
    const valores = formData.getAll("incluir");
    cambios.incluir = valores[valores.length - 1]?.toString() === "true";
  }

  const ok = await editarLinea({ lineaId, tiendaId, cambios });
  if (!ok) return errState("No se pudo editar: el borrador ya fue cargado.");

  revalidarIngesta();
  return okState();
}
