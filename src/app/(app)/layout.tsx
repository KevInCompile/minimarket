import type { Metadata } from "next";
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
import { ChevronDown, LogOut, Store } from "lucide-react";
import { hayAlertaCierre } from "@/server/alerta-cierre";
import { metadataPrivada } from "@/lib/seo";

export const metadata: Metadata = metadataPrivada;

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

  const { avisos: avisosDerivados } = user?.tiendaId
    ? await avisosDeTienda(
        user.tiendaId,
        session.user.id,
        session.user.role,
        diaCorte,
      )
    : { avisos: [] };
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
        {/*
          En un teléfono el selector baja a su propia fila: su etiqueta puede
          ser «Del 15 nov al 14 dic» cuando el día de corte no es el 1, y
          apretada contra el título no se lee entera. Desde `sm` vuelve a la
          misma línea, pegada a los botones de la derecha.
        */}
        <div className="z-30 flex flex-wrap items-center gap-x-2 gap-y-2.5 border-b border-border bg-background/85 px-4 py-3 backdrop-blur print:hidden sm:flex-nowrap sm:gap-x-3 md:sticky md:top-0 md:px-10">
          <PageIdentity className="min-w-0 flex-1" />

          <div className="flex shrink-0 items-center gap-2 sm:order-last sm:gap-3">
            <p className="hidden items-center gap-2 text-xs text-muted-foreground lg:flex">
              <span className="size-1.5 rounded-full bg-success" />
              Su tienda, al día
            </p>
            <Campanita avisos={avisos} />
            <ThemeToggle />
          </div>

          <MonthSelector
            options={mesOptions}
            diaCorte={diaCorte}
            hoy={hoy}
            // El ancho se reparte con las dos flechas (unos 72px), asi que la
            // etiqueta se queda con bastante menos de lo que dice la clase.
            className="order-last w-full sm:order-none sm:ml-auto sm:w-56 md:w-64"
          />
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

function inicialesDe(nombre?: string | null): string {
  const partes = (nombre ?? "").trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "U";
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}