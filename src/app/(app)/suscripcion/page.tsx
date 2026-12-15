import { requireAdmin, requireTiendaId } from "@/lib/auth-guard";
import { prisma } from "@/lib/db";
import { formatCOP } from "@/lib/format";
import { formatShortDate } from "@/lib/dates";
import {
  DIAS_PRUEBA,
  diasRestantes,
  estaVigente,
  puedeEscribir,
} from "@/lib/suscripcion";
import { PageHeading } from "@/components/page-heading";
import { StatusBadge, type EstadoTono } from "@/components/status-badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

/**
 * Estado de la suscripción de la tienda.
 *
 * Solo entra el administrador: la ruta está en `ADMIN_ONLY_PREFIXES`
 * (`src/proxy.ts`) y acá se vuelve a pedir `requireAdmin()`, porque el proxy
 * decide la navegación y esta página decide los datos.
 *
 * Todavía no hay pasarela conectada. La pantalla dice la verdad sobre eso en
 * vez de mostrar un botón que no cobra nada.
 */

/** Cómo se cuenta cada situación, sin que el color sea la única señal. */
const TONO: Record<string, EstadoTono> = {
  PRUEBA: "info",
  ACTIVA: "exito",
  VENCIDA: "peligro",
  CANCELADA: "neutro",
};

const ETIQUETA: Record<string, string> = {
  PRUEBA: "En prueba",
  ACTIVA: "Al día",
  VENCIDA: "Vencida",
  CANCELADA: "Dada de baja",
};

export default async function SuscripcionPage() {
  await requireAdmin();
  const tiendaId = await requireTiendaId();

  const suscripcion = await prisma.suscripcion.findUnique({
    where: { tiendaId },
    select: {
      estado: true,
      vigenteHasta: true,
      valorMensual: true,
      fuentePagoId: true,
    },
  });

  const hoy = new Date();
  const vigente = suscripcion
    ? estaVigente(suscripcion.vigenteHasta, hoy)
    : false;
  const dias = suscripcion ? diasRestantes(suscripcion.vigenteHasta, hoy) : 0;
  const escribe = puedeEscribir(suscripcion, hoy);

  return (
    <div className="max-w-3xl space-y-6 p-4 sm:p-6 lg:p-10">
      <PageHeading
        kicker="Su cuenta"
        title="Suscripción"
        description="Lo que cuesta usar Mi Caja y hasta cuándo está cubierta su tienda."
      />

      {!suscripcion ? (
        <Card>
          <CardHeader>
            <CardTitle>No encontramos la suscripción de esta tienda</CardTitle>
            <CardDescription>
              Mientras tanto la tienda no puede registrar movimientos. Escriba
              al administrador del sistema para que la revise.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Estado de su tienda</CardTitle>
                <StatusBadge tono={TONO[suscripcion.estado] ?? "neutro"} size="md">
                  {ETIQUETA[suscripcion.estado] ?? suscripcion.estado}
                </StatusBadge>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <dl className="grid gap-4 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">
                    {vigente ? "Cubierta hasta" : "Venció el"}
                  </dt>
                  <dd className="mt-1 font-numeric text-lg font-semibold tabular-nums">
                    {formatShortDate(suscripcion.vigenteHasta)}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Precio</dt>
                  <dd className="mt-1 font-numeric text-lg font-semibold tabular-nums">
                    {formatCOP(suscripcion.valorMensual)}
                    <span className="ml-1.5 font-sans text-sm font-normal text-muted-foreground">
                      al mes
                    </span>
                  </dd>
                </div>
              </dl>

              {vigente ? (
                <p className="text-sm text-muted-foreground">
                  {dias === 1
                    ? "Queda un día de cobertura."
                    : `Quedan ${dias} días de cobertura.`}
                  {suscripcion.estado === "PRUEBA"
                    ? ` La prueba es de ${DIAS_PRUEBA} días desde que creó la tienda.`
                    : null}
                </p>
              ) : null}
            </CardContent>
          </Card>

          {!escribe ? (
            <Card className="border-danger-border bg-danger-soft">
              <CardHeader>
                <CardTitle className="text-danger">
                  Su tienda está en solo lectura
                </CardTitle>
                <CardDescription className="text-danger">
                  Puede consultar todo su historial, descargarlo en CSV e
                  imprimir el cierre. No puede registrar gastos, retiros,
                  transferencias ni cierres nuevos, ni por la aplicación ni por
                  Telegram, hasta poner la suscripción al día.
                </CardDescription>
              </CardHeader>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Pagar la suscripción</CardTitle>
              <CardDescription>
                Todavía no hay una pasarela de pago conectada, así que desde
                acá no se puede pagar. Cuando esté lista, el cobro se hace en
                esta misma pantalla.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Mientras tanto, acuerde el pago con el administrador del
                sistema. Su información no se borra ni se bloquea: una tienda
                vencida sigue viendo y descargando todo lo suyo.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Qué incluye</CardTitle>
              <CardDescription>
                Un solo plan, sin niveles ni funciones recortadas.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ul className="space-y-2 text-sm">
                {INCLUIDO.map((texto) => (
                  <li key={texto} className="flex gap-2.5">
                    <span
                      aria-hidden
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-success"
                    />
                    <span className="leading-relaxed">{texto}</span>
                  </li>
                ))}
              </ul>
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}

/** Lo mismo que promete la portada, en las palabras de la aplicación. */
const INCLUIDO = [
  "Gastos, retiros, transferencia y cierre del día.",
  "Cargue por foto, desde la aplicación o por Telegram.",
  "Deudas, proveedores, pedidos y usuarios.",
  "Descarga en CSV y cierre imprimible.",
  "Cajeros con su propio acceso.",
  "Su información aparte de la de cualquier otra tienda.",
];
