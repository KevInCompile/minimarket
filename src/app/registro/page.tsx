import Link from "next/link";
import { Folio, Hoja, MarcaCuaderno } from "@/components/cuaderno";
import { metadataPublica } from "@/lib/seo";
import { RegistroForm } from "./registro-form";

export const metadata = metadataPublica({
  title: "Crear tienda · Mi Caja",
  description:
    "Abra el cuaderno de su tienda. Queda creada la tienda y su primer administrador. Cada negocio ve solo lo suyo.",
  path: "/registro",
});

export default function RegistroPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#e7e0d4] px-4 py-10 text-[#1c1915] scheme-light">
      <div className="w-full max-w-xl">
        <div className="mb-8 text-center">
          <Link
            href="/"
            className="inline-flex rounded-md focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1915]"
          >
            <MarcaCuaderno />
          </Link>
        </div>

        <Hoja className="px-6 py-7 sm:px-8">
          <Folio className="mb-2">Hoja nueva</Folio>
          <h1 className="font-heading text-3xl font-medium tracking-tight">
            Abra el cuaderno de su tienda.
          </h1>
          <p className="mt-2 max-w-[46ch] font-sans text-sm leading-relaxed text-[#6d6458]">
            Queda creada la tienda y su primer administrador. Después puede dar
            de alta a los cajeros.
          </p>

          <div className="mt-7">
            <RegistroForm />
          </div>
        </Hoja>

        <p className="mt-7 text-center font-sans text-xs text-[#6d6458]">
          COP, control de caja, no punto de venta, cada tienda ve solo lo suyo.
        </p>
      </div>
    </div>
  );
}
