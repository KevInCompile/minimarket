"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useMemo, useState } from "react";
import { ChevronDown, ChevronRight, Settings2 } from "lucide-react";
import {
  NAV_SECTIONS,
  navItemForPathname,
  rutaActiva,
  type NavItem,
  type NavSection,
} from "@/lib/nav";
import { cn } from "@/lib/utils";

/**
 * Navegación lateral compartida por el `<aside>` de escritorio y por el
 * cajón del teléfono. Administración se puede plegar; el resto queda a la
 * vista, como en la maqueta.
 */
export type NavBadges = {
  borradores: number;
  deudas: number;
  /** Punto rojo junto a Cierre: el último conteo no cuadra o hay un día abierto. */
  alertaCierre?: boolean;
};

export function SidebarNav({
  isAdmin,
  onNavigate,
  className,
  badges,
}: {
  /** Muestra los items `adminOnly` (el proxy igual bloquea la URL directa). */
  isAdmin: boolean;
  /** Se dispara al navegar, para cerrar el `Sheet` de mobile. */
  onNavigate?: () => void;
  className?: string;
  badges?: NavBadges;
}) {
  const pathname = usePathname();
  const [adminCerrado, setAdminCerrado] = useState(false);

  // Secciones visibles para el rol, sin las que quedan vacias.
  const secciones = useMemo<NavSection[]>(() => {
    const ordenCajero = ["/ingesta", "/gastos", "/transferencia", "/cierre"];
    return NAV_SECTIONS.map((s) => {
      const items = s.items.filter(
        (i) => (isAdmin || !i.adminOnly) && (isAdmin || !i.ocultoParaCajero),
      );
      if (!isAdmin) {
        items.sort(
          (a, b) => ordenCajero.indexOf(a.href) - ordenCajero.indexOf(b.href),
        );
      }
      return { title: s.title, items };
    }).filter((s) => s.items.length > 0);
  }, [isAdmin]);

  return (
    <nav className={cn("flex flex-col gap-4", className)} aria-label="Menú principal">
      {secciones.map((section) => {
        const esAdmin = section.title === "Administración";
        const cerrado = esAdmin && adminCerrado;
        return (
          <div key={section.title}>
            {esAdmin ? (
              <button
                type="button"
                onClick={() => setAdminCerrado((v) => !v)}
                aria-expanded={!cerrado}
                className="mb-3 flex min-h-11 w-full items-center justify-between px-3.5 text-xs font-semibold tracking-[0.18em] text-sidebar-muted uppercase"
              >
                {section.title}
                <ChevronDown
                  className={cn(
                    "size-3 transition-transform",
                    cerrado && "-rotate-90",
                  )}
                />
              </button>
            ) : (
              <p className="mb-3 px-3.5 text-xs font-semibold tracking-[0.18em] text-sidebar-muted uppercase">
                {section.title}
              </p>
            )}
            {cerrado ? null : (
              <NavItems
                items={section.items}
                pathname={pathname}
                onNavigate={onNavigate}
                badges={badges}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}

/**
 * Identidad de la ruta activa para la barra superior: icono + label tomados
 * de `NAV_SECTIONS`, así que sigue a la navegación sin duplicar el catálogo.
 * Las páginas que no están en el menú (ej. `/configuracion`) caen al último
 * segmento de la URL.
 */
export function PageIdentity({ className }: { className?: string }) {
  const pathname = usePathname();
  const item = navItemForPathname(pathname);
  const label =
    item?.label ??
    (pathname.split("/").filter(Boolean).pop() ?? "Balance");

  return (
    <div className={cn("flex min-w-0 items-center gap-2 text-sm", className)}>
      <span className="text-muted-foreground">Mi tienda</span>
      <ChevronRight className="size-3.5 shrink-0 text-muted-foreground" />
      <span className="truncate font-medium">{label}</span>
    </div>
  );
}

function NavItems({
  items,
  pathname,
  onNavigate,
  badges,
}: {
  items: NavItem[];
  pathname: string;
  onNavigate?: () => void;
  badges?: NavBadges;
}) {
  const principales = items.filter((i) => !i.enMas);
  const mas = items.filter((i) => i.enMas);
  const masActivo = mas.some((i) => rutaActiva(pathname, i.href));
  const [masAbierto, setMasAbierto] = useState(masActivo);

  return (
    <div className="space-y-0.5">
      {principales.map((item) => (
        <SidebarNavLink
          key={item.href}
          item={item}
          pathname={pathname}
          onNavigate={onNavigate}
          badge={cuentaDe(item, badges)}
          alertaCierre={badges?.alertaCierre}
        />
      ))}
      {mas.length > 0 && (
        <>
          <button
            type="button"
            onClick={() => setMasAbierto((v) => !v)}
            aria-expanded={masAbierto || masActivo}
            className="flex min-h-11 w-full items-center gap-3 rounded-[7px] px-[13px] text-left text-[13px] font-medium text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-hover-foreground"
          >
            <Settings2 className="size-[19px] shrink-0" />
            <span className="flex-1">Más opciones</span>
            <ChevronRight
              className={cn(
                "size-3.5 transition-transform",
                (masAbierto || masActivo) && "rotate-90",
              )}
            />
          </button>
          {(masAbierto || masActivo) &&
            mas.map((item) => (
              <SidebarNavLink
                key={item.href}
                item={item}
                pathname={pathname}
                onNavigate={onNavigate}
                badge={cuentaDe(item, badges)}
              />
            ))}
        </>
      )}
    </div>
  );
}

function cuentaDe(item: NavItem, badges?: NavBadges): number {
  if (!item.badge || !badges) return 0;
  return badges[item.badge] ?? 0;
}

function SidebarNavLink({
  item,
  pathname,
  onNavigate,
  badge = 0,
  alertaCierre = false,
}: {
  item: NavItem;
  pathname: string;
  onNavigate?: () => void;
  badge?: number;
  alertaCierre?: boolean;
}) {
  const active = rutaActiva(pathname, item.href);
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={active ? "page" : undefined}
      className={cn(
        "group flex min-h-[46px] items-center gap-3 rounded-[7px] px-[13px] text-[13px] font-medium transition-colors",
        active
          ? "bg-sidebar-accent font-semibold text-sidebar-accent-foreground"
          : "text-sidebar-muted hover:bg-sidebar-hover hover:text-sidebar-hover-foreground",
      )}
    >
      <item.icon className="size-[19px] shrink-0" />
      <span className="truncate">{item.label}</span>
      {item.href === "/cierre" && alertaCierre ? (
        <span
          className="ml-auto size-1.5 shrink-0 rounded-full bg-danger"
          aria-label="Hay un cierre por revisar"
        />
      ) : null}
      {badge > 0 && (
        <span className="ml-auto rounded-[5px] border border-pending-border bg-pending-soft px-1.5 py-px text-[10px] font-medium font-numeric tabular-nums text-pending">
          {badge}
        </span>
      )}
    </Link>
  );
}