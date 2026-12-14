import Link from "next/link";
import { requireTienda } from "@/lib/auth-guard";
import { cargarCierreDelPeriodo } from "@/server/cierre-periodo";
import {
  formatLongDate,
  fromISODate,
  mesRange,
  periodoKeyDe,
  startOfDayUTC,
  toISODate,
} from "@/lib/dates";
import { formatCOP } from "@/lib/format";
import type { CierreDiarioComputed } from "@/lib/calc";
import { ImprimirButton } from "./imprimir-button";

type Props = {
  searchParams: Promise<{ fecha?: string }>;
};

export default async function ImprimirCierrePage({ searchParams }: Props) {
  const { id: tiendaId, nombre, diaCorte } = await requireTienda();
  const params = await searchParams;
  const pedida =
    params.fecha && /^\d{4}-\d{2}-\d{2}$/.test(params.fecha)
      ? fromISODate(params.fecha)
      : startOfDayUTC(new Date());
  const rango = mesRange(periodoKeyDe(pedida, diaCorte), diaCorte);
  const cargado = rango
    ? await cargarCierreDelPeriodo(tiendaId, rango.desde, rango.hasta)
    : null;
  const iso = toISODate(pedida);
  const dia = cargado?.serie.find((fila) => toISODate(fila.fecha) === iso);

  return (
    <article className="mx-auto max-w-xl space-y-6 p-6 print:max-w-none print:p-0">
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/cierre" className="text-sm text-link underline-offset-4 hover:underline">
          Volver al cierre
        </Link>
        <ImprimirButton />
      </div>
      <header>
        <p className="text-xs uppercase tracking-wide text-muted-foreground">
          {nombre}
        </p>
        <h1 className="font-heading text-2xl font-bold">Cierre del día</h1>
        <p className="text-sm text-muted-foreground">
          {formatLongDate(pedida).replace(/^./, (c) => c.toUpperCase())}
        </p>
      </header>
      {dia ? (
        <Hoja dia={dia} anoto={cargado?.anotadoPor[iso] ?? null} />
      ) : (
        <p className="text-sm text-muted-foreground">
          Ese día no tiene movimientos ni cierre en el periodo.
        </p>
      )}
    </article>
  );
}

function Hoja({
  dia,
  anoto,
}: {
  dia: CierreDiarioComputed;
  anoto: string | null;
}) {
  const previo =
    dia.efectivoAcumulado -
    dia.efectivoGuardado +
    dia.gastosEfectivo +
    dia.retirosEfectivo;
  const filas: Array<[string, string]> = [
    ["Caja de apertura", formatCOP(dia.cajaApertura)],
    ["Caja al cierre", formatCOP(dia.cajaCierre)],
    ["Efectivo guardado", formatCOP(dia.efectivoGuardado)],
    [
      "Conteo físico",
      dia.efectivoRealContado == null
        ? "Sin conteo"
        : formatCOP(dia.efectivoRealContado),
    ],
    ["Descuadre", dia.descuadre == null ? "—" : formatCOP(dia.descuadre)],
  ];
  const cuenta: Array<[string, number]> = [
    ["Efectivo anterior", previo],
    ["Efectivo guardado", dia.efectivoGuardado],
    ["Gastos en efectivo", dia.gastosEfectivo],
    ["Retiros en efectivo", dia.retirosEfectivo],
    ["Efectivo esperado", dia.efectivoAcumulado],
  ];

  return (
    <div className="space-y-6">
      <table className="w-full text-sm">
        <tbody>
          {filas.map(([etiqueta, valor]) => (
            <tr key={etiqueta} className="border-b border-border">
              <th className="py-2 text-left font-medium">{etiqueta}</th>
              <td className="py-2 text-right font-numeric tabular-nums">{valor}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <section>
        <h2 className="mb-2 font-heading text-lg font-bold">
          Cómo llegamos al cierre
        </h2>
        <table className="w-full text-sm">
          <tbody>
            {cuenta.map(([etiqueta, valor]) => (
              <tr key={etiqueta} className="border-b border-border">
                <th className="py-2 text-left font-normal text-muted-foreground">
                  {etiqueta}
                </th>
                <td className="py-2 text-right font-numeric tabular-nums">{formatCOP(valor)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      {anoto ? (
        <p className="text-sm text-muted-foreground">Anotó {anoto}.</p>
      ) : null}
      <p className="text-xs text-muted-foreground">
        Los montos son los mismos del cierre en pantalla. Pesos colombianos.
      </p>
    </div>
  );
}
