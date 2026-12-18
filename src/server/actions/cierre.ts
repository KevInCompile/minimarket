"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { fromISODate, toISODate, startOfDayUTC } from "@/lib/dates";
import { requireValidUser, requireAdmin, requireTiendaId } from "@/lib/auth-guard";
import { okState, errState, type ActionState } from "./_state";
import { validaConstancia } from "@/lib/cierre-constancia";

export type CierreState = ActionState;

const moneyString = z
  .string()
  .transform((s) => s.replace(/[^0-9-]/g, ""))
  .refine((s) => s === "" || /^-?\d+$/.test(s), { message: "Número inválido" })
  .transform((s) => (s === "" ? 0 : Number(s)));

const optionalMoneyString = z
  .string()
  .transform((s) => s.trim())
  .transform((s) => (s === "" ? null : Number(s.replace(/[^0-9-]/g, ""))));

const schema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Fecha inválida"),
  cajaApertura: moneyString,
  cajaCierre: moneyString,
  efectivoGuardado: moneyString,
  efectivoRealContado: optionalMoneyString,
});

export async function guardarCierreAction(
  _prev: CierreState,
  formData: FormData,
): Promise<CierreState> {
  const [user, tiendaId] = await Promise.all([
    requireValidUser(),
    requireTiendaId(),
  ]);

  const raw = {
    fecha: formData.get("fecha")?.toString() ?? "",
    cajaApertura: formData.get("cajaApertura")?.toString() ?? "0",
    cajaCierre: formData.get("cajaCierre")?.toString() ?? "0",
    efectivoGuardado: formData.get("efectivoGuardado")?.toString() ?? "0",
    efectivoRealContado: formData.get("efectivoRealContado")?.toString() ?? "",
  };
  const esperadoCrudo = formData.get("efectivoEsperado")?.toString() ?? "";
  const motivoCrudo = formData.get("motivoDescuadre")?.toString() ?? null;
  const revisadoCrudo = formData.get("revisadoPor")?.toString() ?? null;

  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return errState(issue?.message ?? "Datos inválidos.", issue?.path[0]?.toString());
  }
  const { fecha, cajaApertura, cajaCierre, efectivoGuardado, efectivoRealContado } = parsed.data;
  const fechaDate = fromISODate(fecha);
  if (Number.isNaN(fechaDate.getTime())) {
    return errState("Fecha inválida.", "fecha");
  }
  const real: number | null =
    typeof efectivoRealContado === "number" ? efectivoRealContado : null;

  // El descuadre es el conteo contra el EFECTIVO ACUMULADO del día, igual
  // que en src/lib/calc.ts. Es la única definición que existe en la app:
  // la pantalla la usa para decidir si pide la constancia, así que el
  // servidor tiene que medir lo mismo. Medirlo contra `cajaCierre` haría
  // que un día con gastos o retiros diera distinto acá que en pantalla, y
  // entonces el cierre se rechazaría pidiendo un motivo que el formulario
  // nunca llegó a mostrar: el usuario quedaría sin forma de guardar.
  //
  // El esperado viaja desde la pantalla porque depende de toda la serie del
  // día (apertura, gastos, retiros, transferencia), que esta acción no
  // tiene a mano. Si no llega, no se exige constancia: es preferible un
  // cierre sin explicación a un cierre que no se puede guardar.
  const esperado = Number.parseInt(esperadoCrudo, 10);
  const descuadre =
    real == null || !Number.isFinite(esperado) ? null : real - esperado;

  // Si no cuadra, el cierre no se guarda sin decir por qué y quién contó: el
  // número solo, sin explicación, no sirve para revisar nada un mes después.
  const constancia = validaConstancia({
    descuadre,
    motivo: motivoCrudo,
    revisadoPor: revisadoCrudo,
  });
  if (!constancia.ok) {
    // El campo del error es el que falta, para que la pantalla marque el
    // input correcto y no siempre el del motivo.
    const campo = constancia.error.includes("motivo")
      ? "motivoDescuadre"
      : "revisadoPor";
    return errState(constancia.error, campo);
  }

  // El upsert empareja por (fecha, tiendaId), NO solo por fecha: el unique
  // es compuesto. Con un unique global, el `update` de una tienda se
  // aplicaba sobre la fila de otra y le cambiaba el `tiendaId` (la tienda B
  // se apropiaba del renglón de la tienda A).
  await prisma.cierreDiario.upsert({
    where: { fecha_tiendaId: { fecha: fechaDate, tiendaId } },
    update: {
      cajaApertura,
      cajaCierre,
      efectivoGuardado,
      efectivoRealContado: real,
      motivoDescuadre: constancia.data.motivo,
      revisadoPor: constancia.data.revisadoPor,
      userIdCierre: user.id,
    },
    create: {
      fecha: fechaDate,
      cajaApertura,
      cajaCierre,
      efectivoGuardado,
      efectivoRealContado: real,
      motivoDescuadre: constancia.data.motivo,
      revisadoPor: constancia.data.revisadoPor,
      userIdCierre: user.id,
      tiendaId,
    },
  });

  revalidatePath("/cierre");
  revalidatePath("/");
  return okState();
}

const fechaSchema = z.object({
  fecha: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
});

export type CrearCierreState = ActionState;

export async function crearCierreVacioAction(
  _prev: CrearCierreState,
  formData: FormData,
): Promise<CrearCierreState> {
  const [user, tiendaId] = await Promise.all([
    requireValidUser(),
    requireTiendaId(),
  ]);

  const parsed = fechaSchema.safeParse({
    fecha: formData.get("fecha")?.toString() ?? "",
  });
  if (!parsed.success) return errState("Fecha inválida.");

  const fecha = fromISODate(parsed.data.fecha);
  if (Number.isNaN(fecha.getTime())) return errState("Fecha inválida.");

  const hoy = startOfDayUTC(new Date());
  if (fecha > hoy) return errState("No puede crear un cierre para un día futuro.");

  // La fecha ya no es única global: se busca dentro de la tienda.
  const existe = await prisma.cierreDiario.findFirst({ where: { fecha, tiendaId } });
  if (existe) return errState("Ya existe un cierre para esa fecha.");

  // La fila queda VACÍA a propósito: la caja de apertura no se persiste
  // sola. El default (la caja de cierre del cierre anterior) se propone en
  // el editor de la tarjeta y el usuario lo confirma al guardar el día; si
  // se guardara el default sin contar la caja, el resumen del período
  // mostraría una "entrada estimada" negativa.
  await prisma.cierreDiario.create({
    data: {
      fecha,
      cajaApertura: 0,
      cajaCierre: 0,
      efectivoGuardado: 0,
      efectivoRealContado: null,
      userIdCierre: user.id,
      tiendaId,
    },
  });

  revalidatePath("/cierre");
  return okState();
}

export async function eliminarCierreAction(formData: FormData): Promise<void> {
  await requireAdmin();
  const tiendaId = await requireTiendaId();
  const parsed = fechaSchema.safeParse({
    fecha: formData.get("fecha")?.toString() ?? "",
  });
  if (!parsed.success) return;

  const fecha = fromISODate(parsed.data.fecha);

  // El cierre se busca dentro de la tienda: `fecha` ya no es único global.
  const cierre = await prisma.cierreDiario.findFirst({ where: { fecha, tiendaId } });
  if (!cierre) return;
  if (cierre.tiendaId !== tiendaId) return;

  const [gastos, retiros, transferencia] = await Promise.all([
    prisma.gasto.count({ where: { fecha, tiendaId } }),
    prisma.retiro.count({ where: { fecha, tiendaId } }),
    prisma.transferenciaDia.count({ where: { fecha, tiendaId } }),
  ]);
  if (gastos > 0 || retiros > 0 || transferencia > 0) return;

  await prisma.cierreDiario.delete({
    where: { fecha_tiendaId: { fecha, tiendaId } },
  });
  revalidatePath("/cierre");
  revalidatePath("/");
}

export { toISODate };
