import type { Metadata } from "next";
import { NAV_SECTIONS } from "./nav";

export const NOMBRE_SITIO = "Mi Caja";

export const TITULO_INICIO = "Cierre de caja para minimarkets · Mi Caja";

export const DESCRIPCION_SITIO =
  "Cierre de caja, cuadre y arqueo para minimarkets. Gastos, retiros, transferencia y el descuadre del día. Usted confirma antes de registrar.";

export const PALABRAS_CLAVE = [
  "cierre de caja",
  "cuadre de caja",
  "arqueo de caja",
  "control de caja",
  "hoja de caja",
  "descuadre",
  "cierre diario",
  "control de gastos",
  "minimarket",
] as const;

export const PAGINAS_INDEXABLES = [
  { path: "/", changeFrequency: "monthly", priority: 1 },
  { path: "/registro", changeFrequency: "yearly", priority: 0.8 },
] as const;

const RUTAS_FUERA_DEL_INDICE = ["/login", "/forbidden", "/bienvenida", "/api/"];

type EntornoSitio = {
  NEXT_PUBLIC_SITE_URL?: string;
  VERCEL_PROJECT_PRODUCTION_URL?: string;
  VERCEL_URL?: string;
};

function urlHttp(valor: string | undefined): URL | null {
  if (!valor) return null;
  const texto = valor.trim();
  if (!texto) return null;
  try {
    const url = new URL(texto.includes("://") ? texto : `https://${texto}`);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    return url;
  } catch {
    return null;
  }
}

export function urlDelSitio(
  entorno: EntornoSitio = {
    NEXT_PUBLIC_SITE_URL: process.env.NEXT_PUBLIC_SITE_URL,
    VERCEL_PROJECT_PRODUCTION_URL: process.env.VERCEL_PROJECT_PRODUCTION_URL,
    VERCEL_URL: process.env.VERCEL_URL,
  },
): URL {
  return (
    urlHttp(entorno.NEXT_PUBLIC_SITE_URL) ??
    urlHttp(entorno.VERCEL_PROJECT_PRODUCTION_URL) ??
    urlHttp(entorno.VERCEL_URL) ??
    new URL("http://localhost:3000")
  );
}

export function rutasQueNoSeIndexan(): string[] {
  const deLaApp = NAV_SECTIONS.flatMap((seccion) =>
    seccion.items.map((item) => item.href),
  ).filter((href) => href !== "/");
  return [...new Set([...deLaApp, ...RUTAS_FUERA_DEL_INDICE])].sort((a, b) =>
    a.localeCompare(b, "es"),
  );
}

export function metadataPublica(opts: {
  title: string;
  description: string;
  path: (typeof PAGINAS_INDEXABLES)[number]["path"];
}): Metadata {
  const imagen = {
    url: "/opengraph-image",
    width: 1200,
    height: 630,
    alt: TITULO_INICIO,
  };
  return {
    title: { absolute: opts.title },
    description: opts.description,
    alternates: { canonical: opts.path },
    openGraph: {
      type: "website",
      locale: "es_CO",
      siteName: NOMBRE_SITIO,
      title: opts.title,
      description: opts.description,
      url: opts.path,
      images: [imagen],
    },
    twitter: {
      card: "summary_large_image",
      title: opts.title,
      description: opts.description,
      images: [imagen.url],
    },
  };
}

export const metadataPrivada: Metadata = {
  robots: { index: false, follow: false },
};

export function fichaDelProducto(origen: URL) {
  return {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: NOMBRE_SITIO,
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    inLanguage: "es",
    description: DESCRIPCION_SITIO,
    keywords: PALABRAS_CLAVE.join(", "),
    url: new URL("/", origen).href,
  };
}

export function jsonLd(datos: unknown): string {
  return JSON.stringify(datos).replace(/</g, "\\u003c");
}
