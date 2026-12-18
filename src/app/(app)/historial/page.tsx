import Link from "next/link";
import { ArrowRight, ReceiptText, HandCoins, ArrowUpRight, Wallet } from "lucide-react";
import { requireTienda, requireValidUser } from "@/lib/auth-guard";
import { parseFiltrosComunes } from "@/lib/search-params";
import { etiquetaPeriodo, toISODate } from "@/lib/dates";
import { formatCOP } from "@/lib/format";
import { movimientosDeTienda } from "@/server/historial";
import {
  filtraMovimientos,
  totalesHistorial,
  type Movimiento,
  type TipoMovimiento,
} from "@/lib/historial";
import { PageHeading } from "@/components/page-heading";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { MonthSelector } from "@/components/filtros/month-selector";
import { obtenerMesesConDatos } from "@/lib/meses";
import { HistorialFiltros } from "./historial-filtros";
import { cn } from "cn";

/**
 * Historial: los cuatro tipos de movimiento en una sola línea de tiempo.
 *
 * Entra también el cajero, pero sin los retiros: son de administración y el
 * proxy ya le prohíbe su página. El filtro vive en la consulta, no acá.
 */

export const metadata = { title: "Historial · Mi Caja" };

/** Cómo se dibuja cada tipo en la lista. */
const ESTILO: Record<
  TipoMovimiento,
  { etiqueta: string; icono: typeof ReceiptText; chip: string }
> = {
  GASTO: { etiqueta: "Gasto", icono: ReceiptText, chip: "bg-danger-soft text-outgoing" },
  RETIRO: { etiqueta: "Retiro", icono: HandCoins, chip: "bg-pending-soft text-pending" },
  TRANSFERENCIA: {
    etiqueta: "Transferencia",
    icono: ArrowUpRight,
    chip: "bg-success-soft text-primary",
  },
  CIERRE: { etiqueta: "Cierre", icono: Wallet, chip: "bg-muted text-muted-foreground" },
};

const MES_CORTO = [
  "ene", "feb", "mar", "abr", "may", "jun",
  "jul", "ago", "sep", "oct", "nov", "dic",
];

export default async function HistorialPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const [tienda, user] = await Promise.all([requireTienda(), requireValidUser()]);
  const { desde, hasta, mes } = await parseFiltrosComunes(
    searchParams,
    undefined,
    tienda.diaCorte,
  );

  const texto = typeof params.q === "string" ? params.q : "";
  const tipo = typeof params.tipo === "string" ? params.tipo : "";
  const pago = typeof params.pago === "string" ? params.pago : "";

  const todos = await movimientosDeTienda({
    tiendaId: tienda.id,
    role: user.role,
    desde,
    hasta,
  });

  const movimientos = filtraMovimientos(todos, {
    texto: texto || undefined,
    tipos: tipo ? [tipo as TipoMovimiento] : undefined,
    formasDePago: pago ? [pago] : undefined,
  });
  const totales = totalesHistorial(movimientos);

  const mesesConDatos = await obtenerMesesConDatos(tienda.id, tienda.diaCorte);
  const mesOptions = mesesConDatos.map((k) => ({
    value: k,
    label: etiquetaPeriodo(k, tienda.diaCorte) ?? k,
  }));

  return (
    <div className="max-w-7xl space-y-6 p-4 sm:p-6 lg:p-10">
      <MonthSelector
        options={mesOptions}
        diaCorte={tienda.diaCorte}
        hoy={toISODate(new Date())}
        className="w-56"
      />

      <PageHeading
        kicker="Cada movimiento, bien contado"
        title="Historial"
        description="Consulte y exporte los movimientos de su tienda."
        actions={
          // Todavía no hay un CSV del historial completo: /api/exportar baja
          // una tabla por vez. Dice lo que hace en vez de prometer todo.
          <Link
            href={`/api/exportar?tipo=gastos&desde=${toISODate(desde)}&hasta=${toISODate(hasta)}`}
            className="inline-flex h-10 items-center gap-2 rounded-md border border-border bg-card px-4 text-sm font-medium hover:bg-muted"
          >
            Exportar gastos (CSV)
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Resumen
          titulo="Movimientos en esta lista"
          valor={String(totales.cantidad)}
          detalle={mes ? "En el periodo elegido" : "En el rango elegido"}
        />
        <Resumen
          titulo="Entradas"
          valor={formatCOP(totales.entradas)}
          detalle="Transferencias recibidas"
        />
        <Resumen
          titulo="Salidas"
          valor={formatCOP(totales.salidas)}
          detalle={user.role === "ADMIN" ? "Gastos y retiros" : "Gastos"}
        />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Movimientos</CardTitle>
          <CardDescription>
            {user.role === "ADMIN"
              ? "Gastos, transferencias, retiros y cierres"
              : "Gastos, transferencias y cierres"}
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <HistorialFiltros
            texto={texto}
            tipo={tipo}
            pago={pago}
            desde={toISODate(desde)}
            hasta={toISODate(hasta)}
            mostrarRetiros={user.role === "ADMIN"}
          />

          {movimientos.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">
              No hay movimientos con esos filtros.
            </p>
          ) : (
            <ul className="-mx-1">
              {movimientos.map((m) => (
                <FilaMovimiento key={`${m.tipo}-${m.id}`} m={m} />
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <p className="text-center text-xs text-muted-foreground">
        El historial solo muestra lo que ya está anotado. Para corregir algo,
        entre a su página.
      </p>
    </div>
  );
}

function Resumen({
  titulo,
  valor,
  detalle,
}: {
  titulo: string;
  valor: string;
  detalle: string;
}) {
  return (
    <Card>
      <CardContent className="pt-1">
        <p className="text-[11px] text-muted-foreground">{titulo}</p>
        <p className="mt-2 font-numeric text-2xl font-bold tabular-nums">{valor}</p>
        <p className="mt-2 text-[11px] text-muted-foreground">{detalle}</p>
      </CardContent>
    </Card>
  );
}

function FilaMovimiento({ m }: { m: Movimiento }) {
  const estilo = ESTILO[m.tipo];
  const Icono = estilo.icono;
  const salida = m.direccion === "salida";

  return (
    <li>
      <Link
        href={m.href}
        className="flex items-center gap-3 border-b border-border px-1 py-3 last:border-b-0 hover:bg-background"
      >
        <span className="flex h-[39px] min-w-[34px] shrink-0 flex-col items-center justify-center rounded-md border border-border bg-background text-[7px] leading-tight text-muted-foreground">
          <span className="text-[13px] font-semibold text-foreground">
            {m.fecha.getUTCDate()}
          </span>
          <span className="mt-0.5 uppercase">{MES_CORTO[m.fecha.getUTCMonth()]}</span>
        </span>

        <span
          aria-hidden
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-lg",
            estilo.chip,
          )}
        >
          <Icono className="size-4" />
        </span>

        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium">{m.concepto}</span>
          {m.detalle ? (
            <span className="block truncate text-xs text-muted-foreground">
              {m.detalle}
            </span>
          ) : null}
        </span>

        <span className="hidden min-w-0 shrink-0 text-right sm:block">
          <span className="block text-xs font-medium">{estilo.etiqueta}</span>
          {m.usuario ? (
            <span className="block truncate text-xs text-muted-foreground">
              {m.usuario}
            </span>
          ) : null}
        </span>

        <span
          className={cn(
            "shrink-0 font-numeric text-sm font-semibold tabular-nums",
            salida ? "text-danger" : m.direccion === "entrada" ? "" : "text-muted-foreground",
          )}
        >
          {m.direccion === "neutro" && m.valor === 0
            ? "—"
            : `${salida ? "−" : ""}${formatCOP(Math.abs(m.valor))}`}
        </span>

        <ArrowRight className="size-4 shrink-0 text-muted-foreground" />
      </Link>
    </li>
  );
}
