import {
  validaConfirmacion,
  type LineaConfirmable,
  type TipoRegistro,
} from "../../../src/lib/ingesta";
import type { PagadoCon, SaleDe } from "@prisma/client";

const FECHA = new Date(Date.UTC(2026, 11, 4));
const TIPOS: TipoRegistro[] = ["GASTO", "RETIRO", "TRANSFERENCIA", "CIERRE"];

function completo(linea: LineaConfirmable): string[] {
  const faltan: string[] = [];
  if (!linea.fecha) faltan.push("la fecha");
  if (linea.valor === null || linea.valor <= 0) faltan.push("el valor");
  if (linea.tipo === "GASTO") {
    if (!linea.descripcion.trim()) faltan.push("el proveedor");
    if (!linea.pagadoCon) faltan.push("con qué se pagó");
  }
  if (linea.tipo === "RETIRO") {
    if (!linea.descripcion.trim()) faltan.push("la descripción");
    if (!linea.saleDe) faltan.push("de dónde sale la plata");
  }
  if (linea.tipo === "CIERRE" && linea.efectivoGuardado == null) {
    faltan.push("el efectivo guardado");
  }
  return faltan;
}

function esperado(lineas: LineaConfirmable[]) {
  const incluidas = lineas.filter((l) => l.incluir);
  if (incluidas.length === 0) {
    return {
      ok: false as const,
      errores: ["No hay ninguna línea marcada para cargar."],
    };
  }
  const errores: string[] = [];
  for (const l of incluidas) {
    const faltan = completo(l);
    if (faltan.length > 0) {
      errores.push(`Línea ${l.orden + 1}: falta ${faltan.join(", ")}.`);
    }
  }
  return errores.length > 0
    ? { ok: false as const, errores }
    : { ok: true as const, lineas: incluidas };
}

function mismasRespuestas(
  a: ReturnType<typeof validaConfirmacion>,
  b: ReturnType<typeof esperado>,
): boolean {
  if (a.ok !== b.ok) return false;
  if (!a.ok && !b.ok) {
    return JSON.stringify(a.errores) === JSON.stringify(b.errores);
  }
  if (a.ok && b.ok) {
    return JSON.stringify(a.lineas) === JSON.stringify(b.lineas);
  }
  return false;
}

function describir(linea: LineaConfirmable): string {
  return `orden=${linea.orden} tipo=${linea.tipo} incluir=${linea.incluir} fecha=${linea.fecha ? "si" : "no"} desc=${JSON.stringify(linea.descripcion)} valor=${String(linea.valor)} pagadoCon=${String(linea.pagadoCon)} saleDe=${String(linea.saleDe)}`;
}

function universosLinea(orden: number): LineaConfirmable[] {
  const out: LineaConfirmable[] = [];
  const fechas: Array<Date | null> = [FECHA, null];
  const descs = ["", "Acme"];
  const valores: Array<number | null> = [null, 0, 45000];
  const pagados: Array<PagadoCon | null> = [null, "CAJA"];
  const salidas: Array<SaleDe | null> = [null, "EFECTIVO"];
  for (const tipo of TIPOS) {
    for (const incluir of [true, false]) {
      for (const fecha of fechas) {
        for (const descripcion of descs) {
          for (const valor of valores) {
            for (const pagadoCon of pagados) {
              for (const saleDe of salidas) {
                out.push({
                  orden,
                  tipo,
                  fecha,
                  descripcion,
                  valor,
                  pagadoCon,
                  saleDe,
                  incluir,
                });
              }
            }
          }
        }
      }
    }
  }
  return out;
}

function fallar(msg: string): never {
  console.error(msg);
  process.exit(1);
}

const una = universosLinea(0);
let casos = 0;

for (const linea of una) {
  const lineas = [linea];
  const a = validaConfirmacion(lineas);
  const b = esperado(lineas);
  casos += 1;
  if (!mismasRespuestas(a, b)) {
    fallar(
      [
        "validaConfirmacion no coincidió con la regla de campos mínimos.",
        describir(linea),
        `obtuvo ${JSON.stringify(a)}`,
        `regla ${JSON.stringify(b)}`,
      ].join("\n"),
    );
  }
}

const muestra = [
  una[0],
  una.find((l) => l.tipo === "GASTO" && l.incluir && l.fecha && l.valor === 45000 && l.descripcion === "Acme" && l.pagadoCon === "CAJA")!,
  una.find((l) => l.tipo === "RETIRO" && !l.incluir)!,
];

for (const a of muestra) {
  for (const b of muestra) {
    const lineas = [
      { ...a, orden: 0 },
      { ...b, orden: 1 },
    ];
    const got = validaConfirmacion(lineas);
    const exp = esperado(lineas);
    casos += 1;
    if (!mismasRespuestas(got, exp)) {
      fallar(
        [
          "validaConfirmacion falló en un par de líneas.",
          describir(lineas[0]),
          describir(lineas[1]),
          `obtuvo ${JSON.stringify(got)}`,
          `regla ${JSON.stringify(exp)}`,
        ].join("\n"),
      );
    }
  }
}

console.log(`ok casos=${casos}`);
