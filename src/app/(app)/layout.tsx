import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/db";
import { logoutAction } from "@/server/actions/auth";
import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";
import { MobileTabBar } from "@/components/mobile-sidebar";
import type { NavBadges } from "@/components/sidebar-nav";
import { PageIdentity, SidebarNav } from "@/components/sidebar-nav";
import { MonthSelector } from "@/components/filtros/month-selector";
import { Campanita, type AvisoVista } from "@/components/campanita";
import { avisosDeTienda } from "@/server/avisos";
import { obtenerMesesConDatos } from "@/lib/meses";
import {
  etiquetaPeriodo,
  normalizarDiaCorte,
  startOfDayUTC,
  toISODate,
} from "@/lib/dates";
import { ArrowUpRight, ChevronDown, LogOut, ScanLine, Store } from "lucide-react";
import { hayAlertaCierre } from "@/server/alerta-cierre";

const ROLE_LABEL: Record<string, string> = {
  ADMIN: "Administrador",
  CAJERO: "Cajero",
};

/**
 * Shell de la app autenticada: lateral fijo de desktop + columna principal
 * (barra superior y contenido). El padding de página vive en cada `page.tsx`
 * (`p-4 md:p-10`), acá no se agrega ninguno.
 */
export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  const isAdmin = session.user.role === "ADMIN";
  const roleLabel = ROLE_LABEL[session.user.role] ?? "Cajero";

  // Traer el nombre de la tienda del user, su día de corte y los períodos
  // con datos (para el selector de mes de la barra superior).
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: {
      tiendaId: true,
      tienda: { select: { nombre: true, diaCorte: true, direccion: true } },
    },
  });
  const nombreTienda = user?.tienda?.nombre ?? "";
  const detalleTienda = user?.tienda?.direccion?.trim() || "Su minimarket";
  const diaCorte = normalizarDiaCorte(user?.tienda?.diaCorte);

  const mesesConDatos = await obtenerMesesConDatos(
    user?.tiendaId ?? "",
    diaCorte,
  );
  const mesOptions = mesesConDatos.map((k) => ({
    value: k,
    label: etiquetaPeriodo(k, diaCorte) ?? k,
  }));

  // 'hoy' lo calcula el server para que el selector del cliente use el
  // mismo valor y no haya mismatch de hidratación en el borde del corte.
  const hoy = toISODate(startOfDayUTC(new Date()));
  const badges: NavBadges = user?.tiendaId
    ? await badgesDeTienda(user.tiendaId, diaCorte)
    : { borradores: 0, deudas: 0, alertaCierre: false };
  const inicial = inicialesDe(session.user.name);

  // Los avisos se derivan acá y viajan ya filtrados por rol: el componente
  // de la campanita no decide qué puede ver cada quien. La fecha se deja
  // afuera porque el cliente no la muestra y así no hay que serializarla.
  const { avisos: avisosDerivados, noLeidos } = user?.tiendaId
    ? await avisosDeTienda(
        user.tiendaId,
        session.user.id,
        session.user.role,
        diaCorte,
      )
    : { avisos: [], noLeidos: 0 };
  const avisos: AvisoVista[] = avisosDerivados.map((a) => ({
    clave: a.clave,
    titulo: a.titulo,
    detalle: a.detalle,
    href: a.href,
    leido: a.leido,
  }));

  return (
    <div className="flex min-h-screen bg-background text-foreground">
      <aside className="hidden w-[236px] shrink-0 flex-col border-r border-sidebar-border bg-sidebar px-[18px] pt-[31px] text-sidebar-foreground print:hidden md:sticky md:top-0 md:flex md:h-screen md:self-start">
        <Link
          href={isAdmin ? "/" : "/ingesta"}
          className="flex items-center rounded-lg px-2.5"
        >
          <div className="min-w-0">
            <div className="truncate font-heading text-[23px] font-extrabold leading-none tracking-[-0.04em]">
              Mi Caja
            </div>
            <div className="mt-1 truncate text-xs text-sidebar-muted">
              La tienda, en orden.
            </div>
          </div>
        </Link>
        {nombreTienda ? (
          <div className="mx-0.5 mt-8 mb-7 flex items-center gap-2.5 rounded-[9px] border border-sidebar-border bg-sidebar-panel px-2.5 py-3">
            <Store className="size-5 shrink-0 text-sidebar-muted" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-[13px] leading-tight font-semibold">
                {nombreTienda}
              </p>
              <p className="truncate text-xs text-sidebar-muted">
                {detalleTienda}
              </p>
            </div>
            <ChevronDown className="size-3.5 shrink-0 text-sidebar-muted" />
          </div>
        ) : null}
        <SidebarNav
          isAdmin={isAdmin}
          badges={badges}
          className="min-h-0 flex-1 overflow-y-auto"
        />

        <div className="mt-6">
          <div className="mx-0.5 rounded-[10px] border border-sidebar-border bg-sidebar-panel px-[13px] py-4">
            <ScanLine className="mb-3 size-[19px] text-sidebar-muted" />
            <p className="text-[13px] font-semibold">Menos papel. Más claridad.</p>
            <p className="mt-2 text-xs leading-relaxed text-sidebar-muted">
              Una foto es el primer paso.
              <br />
              Usted tiene la última palabra.
            </p>
            <Link
              href="/ingesta"
              className="mt-3 inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-sidebar-hover-foreground"
            >
              Cargar una foto
              <ArrowUpRight className="size-3.5" />
            </Link>
          </div>
          <div className="-mx-[18px] mt-4 flex items-center gap-2.5 border-t border-sidebar-border px-5 py-5">
            <div className="flex size-[34px] shrink-0 items-center justify-center rounded-full border border-sidebar-border bg-sidebar-accent text-xs font-bold text-sidebar-accent-foreground">
              {inicial}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold">
                {session.user.name}
              </div>
              <div className="truncate text-xs text-sidebar-muted">
                {roleLabel}
              </div>
            </div>
            <form action={logoutAction}>
              <Button
                type="submit"
                variant="ghost"
                size="icon"
                aria-label="Cerrar sesión"
                className="size-11 text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-hover-foreground"
              >
                <LogOut className="size-[17px]" />
              </Button>
            </form>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col pb-16 md:pb-0">
        <div className="z-30 flex items-center justify-between gap-3 border-b border-border bg-background/85 px-4 py-3 backdrop-blur print:hidden md:sticky md:top-0 md:px-10">
          <PageIdentity />
          <div className="flex shrink-0 items-center gap-3">
            <p className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
              <span className="size-1.5 rounded-full bg-success" />
              Su tienda, al día
            </p>
            <MonthSelector
              options={mesOptions}
              diaCorte={diaCorte}
              hoy={hoy}
              className="w-44 md:w-56"
            />
            <Campanita avisos={avisos} noLeidos={noLeidos} />
            <ThemeToggle />
          </div>
        </div>

        <div className="min-w-0 flex-1">{children}</div>
        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-border px-4 py-6 text-[11px] text-muted-foreground print:hidden md:px-10">
          <p>Hecho para la caja de su tienda.</p>
          <p>Montos en pesos colombianos · COP</p>
        </footer>
      </div>
      <MobileTabBar
        isAdmin={isAdmin}
        nombreTienda={nombreTienda}
        badges={badges}
      />
    </div>
  );
}

async function badgesDeTienda(tiendaId: string, diaCorte: number): Promise<NavBadges> {
  const [borradores, deudas, alertaCierre] = await Promise.all([
    prisma.ingestaBorrador.count({
      where: {
        tiendaId,
        estado: { in: ["PENDIENTE", "NECESITA_DATOS", "ERROR"] },
      },
    }),
    prisma.deuda.count({
      where: { tiendaId, pagado: false },
    }),
    hayAlertaCierre(tiendaId, diaCorte),
  ]);
  return { borradores, deudas, alertaCierre };
}

/** Dos letras del nombre, como en la maqueta (Kevin Barón → KB). */
function inicialesDe(nombre?: string | null): string {
  const partes = (nombre ?? "").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "U";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}