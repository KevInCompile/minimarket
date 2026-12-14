"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { SidebarNav, type NavBadges } from "@/components/sidebar-nav";
import { NAV_SECTIONS, rutaActiva } from "@/lib/nav";
import { cn } from "@/lib/utils";

const TABS_ADMIN = ["/", "/ingesta", "/gastos", "/cierre"] as const;
const TABS_CAJERO = ["/ingesta", "/gastos", "/cierre"] as const;

/**
 * Barra inferior del teléfono y el cajón con el resto del menú. En escritorio
 * no se monta: el lateral fijo vive en el layout.
 */
export function MobileTabBar({
  isAdmin,
  nombreTienda,
  badges,
}: {
  isAdmin: boolean;
  nombreTienda: string;
  badges: NavBadges;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  const hrefs = isAdmin ? TABS_ADMIN : TABS_CAJERO;
  const items = NAV_SECTIONS.flatMap((s) => s.items).filter((i) =>
    (hrefs as readonly string[]).includes(i.href),
  );

  return (
    <>
      <nav
        aria-label="Atajos"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-sidebar-border bg-sidebar text-sidebar-foreground backdrop-blur print:hidden md:hidden"
      >
        <ul
          className={cn(
            "grid",
            items.length + 1 === 5 ? "grid-cols-5" : "grid-cols-4",
          )}
        >
          {items.map((item) => {
            const active = rutaActiva(pathname, item.href);
            const cuenta = item.badge ? badges[item.badge] : 0;
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "relative flex min-h-11 flex-col items-center justify-center gap-0.5 px-1 py-2 text-xs",
                    active
                      ? "font-medium text-sidebar-hover-foreground"
                      : "text-sidebar-muted",
                  )}
                >
                  <item.icon className="size-5" />
                  <span className="truncate">{item.label.split(" ")[0]}</span>
                  {item.href === "/cierre" && badges.alertaCierre ? (
                    <span
                      className="absolute top-2 right-3 size-1.5 rounded-full bg-danger"
                      aria-label="Hay un cierre por revisar"
                    />
                  ) : null}
                  {cuenta > 0 && (
                    <span className="absolute right-2 top-1 rounded-md border border-pending-border bg-pending-soft px-1 text-[10px] font-semibold text-pending">
                      {cuenta}
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="flex min-h-11 w-full flex-col items-center justify-center gap-0.5 px-1 py-2 text-xs text-sidebar-muted"
            >
              <Menu className="size-5" />
              Menú
            </button>
          </li>
        </ul>
      </nav>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="w-72 overflow-y-auto border-r border-sidebar-border bg-sidebar p-0 text-sidebar-foreground [&_[data-slot=sheet-close]]:text-sidebar-muted [&_[data-slot=sheet-close]]:hover:bg-sidebar-hover [&_[data-slot=sheet-close]]:hover:text-sidebar-hover-foreground"
        >
          <SheetHeader className="space-y-0 px-4 py-4 text-left">
            <SheetTitle className="flex items-center gap-2.5 text-sidebar-foreground">
              <span className="flex size-[43px] items-center justify-center rounded-xl bg-sidebar-primary pr-0.5 font-heading text-[29px] tracking-[-3px] text-sidebar-primary-foreground">
                M<span className="text-sidebar-primary-accent">.</span>
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="font-heading text-base font-medium">Mi Caja</span>
                <span className="truncate text-xs font-normal text-sidebar-muted">
                  {nombreTienda}
                </span>
              </span>
            </SheetTitle>
          </SheetHeader>
          <SidebarNav
            isAdmin={isAdmin}
            badges={badges}
            onNavigate={() => setOpen(false)}
            className="px-3 pb-6"
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
