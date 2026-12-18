/**
 * Navegacion de la aplicacion, agrupada en secciones.
 *
 * Fuente unica de verdad para las dos barras: la lateral de desktop
 * (`src/app/(app)/layout.tsx`) y la de mobile
 * (`src/components/mobile-sidebar.tsx`). Ambas consumen `NAV_SECTIONS` a
 * traves del componente compartido `SidebarNav`, asi que agregar una ruta o
 * moverla de seccion se hace en un solo lugar. La barra superior tambien
 * deriva de acá el titulo de la ruta activa (`PageIdentity`).
 *
 * `keywords` alimenta la busqueda del sidebar: son sinonimos en minusculas
 * (sin tildes) que amplian el matching por `label`.
 */
import {
  LayoutDashboard,
  ScanLine,
  ReceiptText,
  Wallet,
  ArrowUpRight,
  Landmark,
  HandCoins,
  StickyNote,
  Truck,
  Users,
  Settings,
  History,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Visible solo para ADMIN. El proxy ya bloquea el acceso por URL. */
  adminOnly?: boolean;
  ocultoParaCajero?: boolean;
  enMas?: boolean;
  badge?: "borradores" | "deudas";
  /** Clase de Tailwind para el color del icono. */
  iconClass?: string;
  /**
   * Sinónimos en minúsculas para la búsqueda del sidebar (`keywords`), así
   * que "compras" encuentra "/gastos". La comparación normaliza acentos, por
   * eso van sin tildes.
   */
  keywords?: string[];
};

export type NavSection = {
  title: string;
  items: NavItem[];
};

export const NAV_SECTIONS: NavSection[] = [
  {
    title: "Mi Caja",
    items: [
      {
        href: "/",
        label: "Balance",
        icon: LayoutDashboard,
        ocultoParaCajero: true,
        keywords: ["balance", "resumen", "inicio", "dashboard", "total", "home"],
      },
      {
        href: "/ingesta",
        label: "Cargar por foto",
        icon: ScanLine,
        badge: "borradores",
        keywords: ["foto", "fotos", "camara", "factura", "recibo", "ingesta", "automatico", "telegram"],
      },
      {
        href: "/gastos",
        label: "Gastos",
        icon: ReceiptText,
        keywords: ["gasto", "gastos", "compras", "egreso", "salida", "pago", "pagos"],
      },
      {
        href: "/cierre",
        label: "Cierre diario",
        icon: Wallet,
        keywords: ["cierre", "diario", "dia", "corte", "cuadre", "descuadre", "arqueo"],
      },
      {
        href: "/transferencia",
        label: "Transferencia",
        icon: ArrowUpRight,
        keywords: ["transferencia", "transferencias", "nequi", "envio", "recibido"],
      },
    ],
  },
  {
    title: "Administración",
    items: [
      {
        // En el diseño el historial encabeza Administración, antes de Deudas.
        href: "/historial",
        label: "Historial",
        icon: History,
        keywords: ["historial", "movimientos", "auditoria"],
      },
      {
        href: "/deudas",
        label: "Deudas",
        icon: Landmark,
        adminOnly: true,
        badge: "deudas",
        keywords: ["deuda", "deudas", "prestar", "prestamo", "prestamos", "debo", "pagar"],
      },
      {
        href: "/retiros",
        label: "Retiros",
        icon: HandCoins,
        adminOnly: true,
        enMas: true,
        keywords: ["retiro", "retiros", "retirar", "retirada", "caja"],
      },
      {
        href: "/pedidos",
        label: "Pedidos (nota)",
        icon: StickyNote,
        adminOnly: true,
        enMas: true,
        keywords: ["pedido", "pedidos", "nota", "notas", "encargo", "orden", "ordenes"],
      },
      {
        href: "/proveedores",
        label: "Proveedores",
        icon: Truck,
        adminOnly: true,
        enMas: true,
        keywords: ["proveedor", "proveedores", "suministro", "suministros", "acreedor"],
      },
      {
        href: "/usuarios",
        label: "Usuarios",
        icon: Users,
        adminOnly: true,
        enMas: true,
      },
      {
        href: "/configuracion",
        label: "Configuración",
        icon: Settings,
        adminOnly: true,
        enMas: true,
      },
    ],
  },
];

/**
 * Aplana las secciones a una lista de items, opcionalmente filtrando los
 * reservados a ADMIN.
 */
export function navItemsFor(
  sections: NavSection[],
  isAdmin: boolean,
): NavItem[] {
  return sections.flatMap((s) =>
    s.items.filter(
      (i) => (isAdmin || !i.adminOnly) && (isAdmin || !i.ocultoParaCajero),
    ),
  );
}

/** Regla de ruta activa compartida por el menú y la barra superior. */
export function rutaActiva(pathname: string, href: string): boolean {
  return pathname === href || (href !== "/" && pathname.startsWith(href));
}

/**
 * Item de navegación que corresponde a la ruta actual. La barra superior lo
 * usa para obtener el título y el icono sin duplicar el catálogo.
 */
export function navItemForPathname(
  pathname: string,
  sections: NavSection[] = NAV_SECTIONS,
  isAdmin = true,
): NavItem | undefined {
  return navItemsFor(sections, isAdmin).find((item) =>
    rutaActiva(pathname, item.href),
  );
}

/** Páginas cuyos datos cambian según el período seleccionado. */
const RUTAS_CON_PERIODO = [
  "/",
  "/cierre",
  "/transferencia",
  "/gastos",
  "/retiros",
] as const;

/**
 * Indica si la ruta actual debe mostrar el selector de mes. Las páginas
 * administrativas que no filtran por fecha no lo muestran.
 */
export function muestraSelectorPeriodo(pathname: string): boolean {
  return (RUTAS_CON_PERIODO as readonly string[]).includes(pathname);
}
