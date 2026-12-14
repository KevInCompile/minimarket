import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import {
  AvisoHoja,
  Folio,
  Hoja,
  MarcaCuaderno,
} from "@/components/cuaderno";
import { metadataPrivada } from "@/lib/seo";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  ...metadataPrivada,
  title: "Entrar",
};

type Props = {
  searchParams: Promise<{
    from?: string;
    expired?: string;
    inactive?: string;
    registrado?: string;
  }>;
};

export default async function LoginPage({ searchParams }: Props) {
  const { from, expired, inactive, registrado } = await searchParams;
  const session = await auth();
  if (session?.user) {
    redirect(from || "/");
  }

  const notice =
    expired === "1"
      ? "Su sesión quedó desactualizada (la base de datos fue reiniciada). Vuelva a iniciar sesión."
      : inactive === "1"
        ? "Su usuario fue desactivado. Contacte al administrador."
        : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#e7e0d4] px-4 py-10 text-[#1c1915] scheme-light">
      <div className="w-full max-w-md">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="inline-flex rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1915]"
          >
            <MarcaCuaderno />
          </Link>
        </div>

        <Hoja className="px-6 py-7 sm:px-8">
          <Folio className="mb-6">Entrada</Folio>

          {registrado === "1" ? (
            <div className="mb-6">
              <AvisoHoja>Cuenta creada con éxito. Inicie sesión.</AvisoHoja>
            </div>
          ) : null}

          {notice ? (
            <div className="mb-6">
              <AvisoHoja tono="error">{notice}</AvisoHoja>
            </div>
          ) : null}

          <LoginForm from={from ?? "/"} />
        </Hoja>

        <div className="mt-7 text-center">
          <p className="font-sans text-sm text-[#6d6458]">
            ¿No tiene cuenta?{" "}
            <Link
              href="/registro"
              className="font-medium text-[#1c1915] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1915]"
            >
              Crear una tienda
            </Link>
          </p>
          <p className="mt-2 font-sans text-xs text-[#6d6458]">
            ¿Tiene problemas para acceder? Contacte al administrador.
          </p>
          <p className="mt-3">
            <Link
              href="/"
              className="inline-flex min-h-11 items-center font-sans text-sm font-medium text-[#1c1915] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1915]"
            >
              Conocer Mi Caja
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
