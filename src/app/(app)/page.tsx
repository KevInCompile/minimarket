import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import {
  balanceGeneral,
  rankingProveedores,
  compararFlujos,
  serieCierres,
  movimientoDeSerie,
  type CierreDiarioComputed,
  type CierreInput,
  type GastoForCalc,
  type RetiroForCalc,
  type TransferenciaForCalc,
  type RankingProveedor,
} from "@/lib/calc";
import { toISODate, etiquetaPeriodo, periodoKeyDe } from "@/lib/dates";
import {
  parseFiltrosComunes,
  periodoComparacion,
} from "@/lib/search-params";
import { requireTienda } from "@/lib/auth-guard";
import { saldosInicialesHasta } from "@/lib/saldos";
import { formatCOP } from "@/lib/format";
import { PageHeading } from "@/components/page-heading";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Sparkles, TriangleAlert } from "lucide-react";
import { cn } from "cn";
import { BalanceCards, BalanceHero } from "./balance-cards";
import { GastosPorFormaDePago } from "./dashboard-charts";
import { UltimosGastos } from "./ultimos-gastos";
import { MovimientoCaja } from "./movimiento-caja";

type Props = {
  searchParams: Promise<{ desde?: string; hasta?: string; mes?: string }>;
};

export default async function DashboardPage({ searchParams }: Props) {
  await auth();
  const { id: tiendaId, diaCorte } = await requireTienda();
  // Mismo motor de filtros que las páginas con listas: `?mes=YYYY-MM` gana
  // sobre `desde`/`hasta`, y si no hay nada se usa el mes actual.
  const filtros = await parseFiltrosComunes(searchParams, undefined, diaCorte);

  // Periodo contra el que se compara: si el usuario está viendo un mes, es
  // el mes calendario anterior; si está viendo un rango libre, es el rango
  // anterior del mismo largo.
  const comparacion = periodoComparacion(filtros.mes, filtros.desde, filtros.hasta, diaCorte);
  const prev = { desde: comparacion.desde, hasta: comparacion.hasta };
  const etiquetaComparacion = comparacion.esMes
    ? "vs mes anterior"
    : "vs periodo anterior";

  // Los sparklines de las tarjetas KPI y el gráfico de evolución usan una
  // ventana fija de 12 meses que termina en el mes del periodo: así el eje X
  // siempre tiene 12 barras, aunque el periodo elegido sea de un solo mes.
  const ventana = ultimos12Meses(filtros.hasta, diaCorte);
  const desdeConsulta = prev.desde < ventana.desde ? prev.desde : ventana.desde;
  const hastaConsulta =
    filtros.hasta > ventana.hasta ? filtros.hasta : ventana.hasta;

  const [gastos, retiros, transferencia, cierres, ultimosGastos, fotosAbiertas] =
    await Promise.all([
      prisma.gasto.findMany({
        where: {
          tiendaId,
          fecha: { gte: desdeConsulta, lte: hastaConsulta },
        },
        include: { proveedor: { select: { nombre: true } } },
      }),
      prisma.retiro.findMany({
        where: {
          tiendaId,
          fecha: { gte: desdeConsulta, lte: hastaConsulta },
        },
      }),
      prisma.transferenciaDia.findMany({
        where: {
          tiendaId,
          fecha: { gte: desdeConsulta, lte: hastaConsulta },
        },
      }),
      prisma.cierreDiario.findMany({
        where: {
          tiendaId,
          fecha: { gte: desdeConsulta, lte: hastaConsulta },
        },
      }),
      prisma.gasto.findMany({
        where: { tiendaId },
        orderBy: { createdAt: "desc" },
        take: 4,
        include: { proveedor: { select: { nombre: true } } },
      }),
      prisma.ingestaBorrador.count({
        where: {
          tiendaId,
          estado: { in: ["PENDIENTE", "NECESITA_DATOS", "ERROR"] },
        },
      }),
    ]);

  const gastosForCalc = gastos.map(toGastoForCalc);
  const retirosForCalc = retiros.map(toRetiroForCalc);
  const transferenciaForCalc = transferencia.map(toTransferenciaForCalc);
  const cierresForCalc = cierres.map(toCierreInput);

  // El acumulado es una cuenta corriente: el saldo del período arranca con
  // lo que había antes de su primer día. Sin esto, lo que quedó del período
  // anterior se perdería (ej. si el 31 quedó -45.000, el 1 de noviembre
  // tiene que empezar en -45.000, no en 0).
  const [saldoActual, saldoAnterior] = await Promise.all([
    saldosInicialesHasta(tiendaId, filtros.desde),
    saldosInicialesHasta(tiendaId, prev.desde),
  ]);

  // serieCierres() iterates every day present in the arrays it receives, so each
  // balance must be fed period-scoped arrays; otherwise the previous window
  // would leak into the current totals.
  const bg = balanceGeneral({
    desde: filtros.desde,
    hasta: filtros.hasta,
    saldoInicial: saldoActual,
    cierres: enPeriodo(cierresForCalc, filtros.desde, filtros.hasta),
    gastos: enPeriodo(gastosForCalc, filtros.desde, filtros.hasta),
    retiros: enPeriodo(retirosForCalc, filtros.desde, filtros.hasta),
    transferencia: enPeriodo(transferenciaForCalc, filtros.desde, filtros.hasta),
  });

  const bgAnterior = balanceGeneral({
    desde: prev.desde,
    hasta: prev.hasta,
    saldoInicial: saldoAnterior,
    cierres: enPeriodo(cierresForCalc, prev.desde, prev.hasta),
    gastos: enPeriodo(gastosForCalc, prev.desde, prev.hasta),
    retiros: enPeriodo(retirosForCalc, prev.desde, prev.hasta),
    transferencia: enPeriodo(transferenciaForCalc, prev.desde, prev.hasta),
  });

  const tendencias = compararFlujos(bg, bgAnterior);

  const ranking = rankingProveedores(
    enPeriodo(gastosForCalc, filtros.desde, filtros.hasta),
    5,
  );

  const argsRango = {
    desde: filtros.desde,
    hasta: filtros.hasta,
    diaCorte,
    cierres: enPeriodo(cierresForCalc, filtros.desde, filtros.hasta),
    gastos: enPeriodo(gastosForCalc, filtros.desde, filtros.hasta),
    retiros: enPeriodo(retirosForCalc, filtros.desde, filtros.hasta),
    transferencia: enPeriodo(transferenciaForCalc, filtros.desde, filtros.hasta),
  };

  const seriePeriodo = serieCierres({
    ...argsRango,
    saldoInicial: saldoActual,
  });
  const movimiento = movimientoDeSerie(seriePeriodo);
  const ultimoContado = [...seriePeriodo]
    .reverse()
    .find((d) => d.efectivoRealContado != null);

  const nombrePeriodo = (
    etiquetaPeriodo(filtros.mes ?? "", diaCorte) ?? periodoTextoPlano(filtros.desde, filtros.hasta)
  ).toLowerCase();

  return (
    <div className="max-w-7xl space-y-6 p-4 sm:p-6 lg:p-10">
      <PageHeading
        kicker="El pulso de su tienda"
        title="Su caja, de un vistazo"
        description={`Esto es lo que tiene y lo que se ha movido en ${nombrePeriodo}.`}
        actions={
          <Link
            href="/ingesta"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-medium text-primary-foreground hover:bg-primary-hover"
          >
            <Sparkles className="size-4" />
            Cargar por foto
          </Link>
        }
      />

      <div className="grid items-stretch gap-4 lg:grid-cols-[1.65fr_1fr]">
        <BalanceHero bg={bg} />
        <CierreReciente dia={ultimoContado} />
      </div>

      <BalanceCards
        bg={bg}
        tendencias={tendencias}
        etiquetaComparacion={etiquetaComparacion}
      />

      {fotosAbiertas > 0 && (
        <Link
          href="/ingesta"
          className="flex items-center justify-between gap-3 rounded-xl border border-pending-border bg-pending-soft px-4 py-3"
        >
          <span>
            <span className="block text-sm font-semibold">
              {fotosAbiertas === 1
                ? "Una foto espera su confirmación"
                : `${fotosAbiertas} fotos esperan su confirmación`}
            </span>
            <span className="text-xs text-muted-foreground">
              Todavía no mueve su caja.
            </span>
          </span>
          <span className="text-sm font-medium text-link">Revisar borrador</span>
        </Link>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <MovimientoCaja puntos={movimiento} />
        </div>
        <GastosPorFormaDePago
          gastosCaja={bg.gastosCaja}
          gastosEfectivo={bg.gastosEfectivo}
          gastosTransferencia={bg.gastosTransferencia}
        />
        <div className="lg:col-span-2">
          <UltimosGastos
            gastos={ultimosGastos.map((g) => ({
              id: g.id,
              fecha: g.fecha.toISOString(),
              proveedor: g.proveedor.nombre,
              nota: g.nota,
              valor: g.valor,
              pagadoCon: g.pagadoCon,
            }))}
          />
        </div>
        <div className="space-y-4">
          <ProveedoresDelPeriodo ranking={ranking} />
          <RetirosDelPeriodo bg={bg} />
        </div>
      </div>

      <p className="text-center text-xs text-muted-foreground">
        Los saldos no se comparan con el mes anterior. Las variaciones
        corresponden solo a movimientos.
      </p>
    </div>
  );
}

function periodoTextoPlano(desde: Date, hasta: Date): string {
  return `${toISODate(desde)} al ${toISODate(hasta)}`;
}

const MES_CORTO = [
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
] as const;

function CierreReciente({ dia }: { dia: CierreDiarioComputed | undefined }) {
  if (!dia || dia.descuadre == null) {
    return (
      <section className="flex flex-col justify-center rounded-xl border border-border bg-card p-5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
          Cierre más reciente
        </p>
        <p className="mt-2 font-heading text-xl font-bold">Sin conteo en este periodo</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Cuando cuente el efectivo, la diferencia aparece aquí.
        </p>
      </section>
    );
  }

  const falta = dia.descuadre < 0;
  const sobra = dia.descuadre > 0;
  const fecha = `${dia.fecha.getUTCDate()} ${MES_CORTO[dia.fecha.getUTCMonth()]}`;

  return (
    <section
      className={
        falta || sobra
          ? "flex flex-col rounded-xl border border-danger-border bg-danger-soft p-5"
          : "flex flex-col rounded-xl border border-border bg-success-soft p-5"
      }
    >
      <div className="flex items-start justify-between gap-3">
        <p
          className={
            falta || sobra
              ? "text-[11px] font-semibold uppercase tracking-[0.16em] text-danger"
              : "text-[11px] font-semibold uppercase tracking-[0.16em] text-success"
          }
        >
          Cierre más reciente
        </p>
        <span className="text-xs text-muted-foreground">{fecha}</span>
      </div>
      {/* Icono y titular juntos, como en la maqueta: el circulo tintado
          avisa antes de que uno lea la cifra. */}
      <div className="mt-5 mb-4 flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            "grid size-11 shrink-0 place-items-center rounded-full",
            falta || sobra
              ? "bg-danger/10 text-danger"
              : "bg-success/10 text-success",
          )}
        >
          {falta || sobra ? (
            <TriangleAlert className="size-[22px]" />
          ) : (
            <CheckCircle2 className="size-[22px]" />
          )}
        </span>
        <div className="min-w-0">
          <p
            className={cn(
              "font-heading text-2xl font-bold tracking-tight",
              falta || sobra ? "text-danger" : "text-success",
            )}
          >
            {falta
              ? `Faltan ${formatCOP(Math.abs(dia.descuadre))}`
              : sobra
                ? `Sobran ${formatCOP(dia.descuadre)}`
                : "El efectivo cuadra"}
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {falta || sobra
              ? "El efectivo contado no cuadra."
              : "El conteo coincide con lo esperado."}
          </p>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
        <div>
          <p className="text-xs text-muted-foreground">Esperado</p>
          <p className="font-semibold font-numeric tabular-nums">{formatCOP(dia.efectivoAcumulado)}</p>
        </div>
        <div>
          <p className="text-xs text-muted-foreground">Contado</p>
          <p className="font-semibold font-numeric tabular-nums">
            {formatCOP(dia.efectivoRealContado)}
          </p>
        </div>
      </div>
      <Link
        href="/cierre"
        className={cn(
          "mt-auto flex items-center justify-between gap-2 border-t pt-3.5 text-sm font-semibold",
          falta || sobra
            ? "border-danger-border text-danger"
            : "border-border text-success",
        )}
      >
        Revisar cierre
        <ArrowRight className="size-4" />
      </Link>
    </section>
  );
}

function ProveedoresDelPeriodo({ ranking }: { ranking: RankingProveedor[] }) {
  const tope = Math.max(...ranking.map((p) => p.total), 1);
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <h2 className="font-heading text-lg font-bold">Proveedores del periodo</h2>
      <p className="mb-4 text-sm text-muted-foreground">
        Dónde se concentra el gasto
      </p>
      {ranking.length === 0 ? (
        <p className="text-sm text-muted-foreground">Sin gastos en este periodo.</p>
      ) : (
        <ol className="space-y-3">
          {ranking.map((p, i) => (
            <li key={p.proveedor}>
              <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                <span className="text-muted-foreground font-numeric tabular-nums">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{p.proveedor}</span>
                <span className="font-numeric tabular-nums">{formatCOP(p.total)}</span>
              </div>
              <div className="h-0.5 rounded-full bg-muted">
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${Math.max(4, (p.total / tope) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function RetirosDelPeriodo({
  bg,
}: {
  bg: {
    totalRetiros: number;
    retirosEfectivo: number;
    retirosTransferencia: number;
    retirosCaja: number;
  };
}) {
  const total = bg.totalRetiros;
  const parte = (valor: number) =>
    total === 0 ? "0 %" : `${Math.round((valor / total) * 100)} %`;
  return (
    <section className="rounded-xl border border-border bg-card p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm text-muted-foreground">Retiros del periodo</p>
          <p className="text-2xl font-bold font-numeric tabular-nums">
            {formatCOP(total)}
          </p>
        </div>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">
        Efectivo · {parte(bg.retirosEfectivo)}
        {" · "}
        Transferencia · {parte(bg.retirosTransferencia)}
        {bg.retirosCaja > 0 ? ` · Caja · ${parte(bg.retirosCaja)}` : ""}
      </p>
    </section>
  );
}

function ultimos12Meses(hasta: Date, diaCorte = 1): {
  desde: Date;
  hasta: Date;
} {
  // La ventana cubre los últimos 12 PERÍODOS y termina en el que contiene
  // `hasta`. Con corte 1 son 12 meses del calendario; con corte 15 son 12
  // períodos que empiezan el 15.
  //
  // OJO: la clave del período es 'YYYY-MM' con el mes 1-based, pero
  // `Date.UTC` cuenta los meses desde 0. Y el FINAL de un período cae
  // en el mes siguiente (el período '2026-10' con corte 15 va del 15 de
  // octubre al 14 de noviembre). Esto tiene que espejar `mesRange`.
  const [anio, mes] = periodoKeyDe(hasta, diaCorte).split("-").map(Number);
  return {
    desde: new Date(Date.UTC(anio, mes - 1 - 11, diaCorte)),
    hasta: new Date(Date.UTC(anio, mes, diaCorte - 1, 23, 59, 59, 999)),
  };
}

/** Keeps only the rows whose fecha falls inside the inclusive window. */
function enPeriodo<T extends { fecha: Date }>(items: T[], d: Date, h: Date): T[] {
  const t0 = d.getTime();
  const t1 = h.getTime();
  return items.filter((i) => i.fecha.getTime() >= t0 && i.fecha.getTime() <= t1);
}

/** Prisma row shape for Gastos: `proveedor` is still a relation, not a name. */
type GastoRow = Omit<GastoForCalc, "proveedor"> & {
  proveedor: { nombre: string };
};

function toGastoForCalc(g: GastoRow): GastoForCalc {
  return {
    fecha: g.fecha,
    proveedor: g.proveedor.nombre,
    valor: g.valor,
    pagadoCon: g.pagadoCon,
  };
}

function toRetiroForCalc(r: RetiroForCalc): RetiroForCalc {
  return {
    fecha: r.fecha,
    concepto: r.concepto,
    valor: r.valor,
    saleDe: r.saleDe,
  };
}

function toTransferenciaForCalc(n: TransferenciaForCalc): TransferenciaForCalc {
  return {
    fecha: n.fecha,
    total: n.total,
  };
}

function toCierreInput(c: CierreInput): CierreInput {
  return {
    fecha: c.fecha,
    cajaApertura: c.cajaApertura,
    cajaCierre: c.cajaCierre,
    efectivoGuardado: c.efectivoGuardado,
    efectivoRealContado: c.efectivoRealContado,
  };
}