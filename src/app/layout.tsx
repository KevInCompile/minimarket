import type { Metadata } from "next";
import { Inter, Newsreader } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

/**
 * Fuente de la interfaz y de las cifras: una sola familia, como Stripe
 * (Söhne en títulos y texto), Linear (Inter en el 94,5% del texto) y Apple
 * (SF Pro). Inter está hecha para pantallas a 13-16px, que es donde vive
 * una tabla de gastos, y trae las cifras tabulares que necesitan los montos.
 */
const inter = Inter({
  variable: "--font-ui",
  subsets: ["latin"],
  display: "swap",
});

const newsreader = Newsreader({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Mi Caja · Gestión de caja diaria",
  description: "Sistema de gestión de caja diaria para tiendas",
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
      className={`${inter.variable} ${newsreader.variable} h-full antialiased`}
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
