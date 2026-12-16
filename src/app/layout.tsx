import type { Metadata } from "next";
import { Inter, Manrope, Newsreader } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import {
  DESCRIPCION_SITIO,
  NOMBRE_SITIO,
  PALABRAS_CLAVE,
  TITULO_INICIO,
  urlDelSitio,
} from "@/lib/seo";
import "./globals.css";

const inter = Inter({
  variable: "--font-ui",
  subsets: ["latin"],
  display: "swap",
});

/**
 * Fuente de los montos, como en la maqueta: Manrope, con cifras tabulares y
 * tracking cerrado. Inter sigue llevando el texto de la interfaz.
 */
const manrope = Manrope({
  variable: "--font-num",
  subsets: ["latin"],
  display: "swap",
});

const newsreader = Newsreader({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: urlDelSitio(),
  applicationName: NOMBRE_SITIO,
  title: {
    default: TITULO_INICIO,
    template: `%s · ${NOMBRE_SITIO}`,
  },
  description: DESCRIPCION_SITIO,
  keywords: [...PALABRAS_CLAVE],
  openGraph: {
    type: "website",
    locale: "es_CO",
    siteName: NOMBRE_SITIO,
    title: TITULO_INICIO,
    description: DESCRIPCION_SITIO,
    url: "/",
  },
  twitter: {
    card: "summary_large_image",
    title: TITULO_INICIO,
    description: DESCRIPCION_SITIO,
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="es"
      suppressHydrationWarning
      className={`${inter.variable} ${manrope.variable} ${newsreader.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col bg-background text-foreground">
        <ThemeProvider>
          {children}
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
