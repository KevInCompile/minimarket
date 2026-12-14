import Link from "next/link";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { RegistroForm } from "./registro-form";

export default function RegistroPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4 py-8">
      <div className="w-full max-w-md">
        <Link href="/" className="mb-8 block text-center">
          <div className="inline-flex flex-col items-center gap-2">
            <div className="flex size-16 items-center justify-center rounded-2xl bg-ink pr-0.5 font-heading text-4xl tracking-[-3px] text-ink-foreground">
              M<span className="text-ink-accent">.</span>
            </div>
            <h1 className="font-heading text-4xl font-medium tracking-tight">
              Mi Caja
            </h1>
            <p className="text-sm text-muted-foreground">La tienda, en orden.</p>
          </div>
        </Link>

        <Card>
          <CardHeader>
            <CardTitle>Crear cuenta y tienda</CardTitle>
            <CardDescription>
              Configure su tienda y empiece a usar la app de inmediato.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <RegistroForm />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
