import type { Metadata } from "next";
import { Inter, Newsreader, Nunito_Sans } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const nunito = Nunito_Sans({
  variable: "--font-ui",
  subsets: ["latin"],
  display: "swap",
});

const newsreader = Newsreader({
  variable: "--font-display",
  subsets: ["latin"],
  display: "swap",
});

/**
 * Fuente de las cifras. La serif editorial no tiene números pensados para
 * columnas de dinero, pero la mono tampoco es la respuesta: Stripe (Söhne),
 * Linear (Inter) y Vercel (Geist) reservan la mono para código y ponen el
 * dinero en una sans neutra con cifras tabulares. Inter es la equivalente
 * libre, y trae tabular figures y cero barrado.
 */
const inter = Inter({
  variable: "--font-num",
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
      className={`${nunito.variable} ${newsreader.variable} ${inter.variable} h-full antialiased`}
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
