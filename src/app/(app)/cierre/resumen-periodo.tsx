import { Card, CardContent, CardDescription, CardHeader } from "@/components/ui/card";
import { formatCOP } from "@/lib/format";
import { AlertTriangle, Banknote, Coins, Smartphone, TrendingDown } from "lucide-react";
import type { CierreDiarioComputed } from "@/lib/calc";

type ResumenProps = {
  serie: CierreDiarioComputed[];
};

export function ResumenPeriodo({ serie }: ResumenProps) {
  const ultimo = serie[serie.length - 1];
  const puntoMasBajo = serie.reduce(
    (min, c) => Math.min(min, c.efectivoAcumulado),
    Number.POSITIVE_INFINITY,
  );
  const diasConDescuadre = serie.filter(
    (c) => c.descuadre != null && c.descuadre !== 0,
  ).length;

  const totalGastos = serie.reduce((s, c) => s + c.totalGastos, 0);
  const totalEntradaEstimada = serie.reduce((s, c) => s + c.entradaEstimada, 0);

  return (
    <div className="space-y-3">
      {diasConDescuadre > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-danger-border bg-danger-soft p-4">
          <AlertTriangle className="mt-0.5 size-5 shrink-0 text-danger" />
          <div>
            <p className="text-sm font-semibold text-foreground">
              {diasConDescuadre === 1
                ? "Hay 1 día con descuadre"
                : `Hay ${diasConDescuadre} días con descuadre`}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              El conteo físico de efectivo no coincide con el acumulado. Revise
              abajo los días marcados en amarillo.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Stat
          icon={Banknote}
          label="Efectivo acumulado"
          value={formatCOP(ultimo?.efectivoAcumulado ?? 0)}
          sub={`Punto mas bajo: ${formatCOP(
            puntoMasBajo === Number.POSITIVE_INFINITY ? 0 : puntoMasBajo,
          )}`}
          gradient="border-border bg-card"
          iconBg="bg-primary text-primary-foreground"
        />
        <Stat
          icon={Smartphone}
          label="Transferencia acumulado"
          value={formatCOP(ultimo?.transferenciaAcumulado ?? 0)}
          sub={`Último día: ${ultimo ? formatCOP(ultimo.transferenciaDia) : "—"} recibido`}
          gradient="border-border bg-card"
          iconBg="bg-primary-hover text-primary-foreground"
        />
        <Stat
          icon={Coins}
          label="Último cierre de caja"
          value={formatCOP(ultimo?.cajaCierre ?? 0)}
          sub={
            ultimo?.efectivoRealContado != null
              ? `Conteo real: ${formatCOP(ultimo.efectivoRealContado)}`
              : "Sin conteo real"
          }
          gradient="border-border bg-card"
          iconBg="bg-primary text-primary-foreground"
        />
        <Stat
          icon={TrendingDown}
          label="Total gastos del periodo"
          value={formatCOP(totalGastos)}
          sub={`Entrada estimada: ${formatCOP(totalEntradaEstimada)}`}
          gradient="border-border bg-card"
          iconBg="bg-primary text-primary-foreground"
        />
      </div>
    </div>
  );
}

function Stat({
  icon: Icon,
  label,
  value,
  sub,
  gradient,
  iconBg,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  sub: string;
  gradient: string;
  iconBg: string;
}) {
  return (
    <Card className={gradient}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardDescription className="font-semibold uppercase tracking-wide text-xs">
          {label}
        </CardDescription>
        <div className={`size-8 rounded-lg ${iconBg} flex items-center justify-center`}>
          <Icon className="size-4" />
        </div>
      </CardHeader>
      <CardContent>
        <div className="text-2xl font-bold font-numeric tabular-nums">{value}</div>
        <p className="text-xs text-muted-foreground mt-1 font-numeric tabular-nums">{sub}</p>
      </CardContent>
    </Card>
  );
}
