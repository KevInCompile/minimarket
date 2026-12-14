import { redirect } from "next/navigation";
import Link from "next/link";
import { auth } from "@/auth";
import { LoginForm } from "./login-form";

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
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="w-full max-w-sm">
        <div className="mb-8 text-center">
          <Link href="/" className="inline-flex flex-col items-center rounded-lg">
            <div className="mx-auto mb-4 flex size-16 items-center justify-center rounded-2xl bg-ink pr-0.5 font-heading text-4xl tracking-[-3px] text-ink-foreground">
              M<span className="text-ink-accent">.</span>
            </div>
            <h1 className="font-heading text-4xl font-medium tracking-tight">
              Mi Caja
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              La tienda, en orden.
            </p>
          </Link>
        </div>

        {registrado === "1" && (
          <div className="mb-4 rounded-md border border-ring bg-accent px-3 py-2 text-sm text-foreground">
            Cuenta creada con éxito. Inicie sesión.
          </div>
        )}

        {notice && (
          <div className="mb-4 rounded-md border border-pending-border bg-pending-soft px-3 py-2 text-sm text-pending">
            {notice}
          </div>
        )}

        <LoginForm from={from ?? "/"} />

        <p className="mt-6 text-center text-sm text-muted-foreground">
          ¿No tiene cuenta?{" "}
          <Link
            href="/registro"
            className="font-medium text-link underline-offset-4 hover:underline"
          >
            Crear una tienda
          </Link>
        </p>
        <p className="mt-2 text-center text-xs text-muted-foreground">
          ¿Tiene problemas para acceder? Contacte al administrador.
        </p>
        <p className="mt-4 text-center text-sm">
          <Link href="/" className="inline-flex min-h-11 items-center font-medium text-link underline-offset-4 hover:underline">
            Conocer Mi Caja
          </Link>
        </p>
      </div>
    </div>
  );
}
