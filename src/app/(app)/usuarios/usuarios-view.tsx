"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { PageHeading } from "@/components/page-heading";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { UsuarioForm, UsuarioList } from "./usuario-form";

type UsuarioView = {
  id: string;
  nombre: string;
  email: string;
  role: "ADMIN" | "CAJERO";
  activo: boolean;
};


export function UsuariosView({
  usuarios,
  currentUserId,
}: {
  usuarios: UsuarioView[];
  currentUserId: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-4">
      <PageHeading
        kicker="Quién entra a la caja"
        title="Usuarios"
        description={`${usuarios.length} usuarios · ${usuarios.filter((u) => u.activo).length} activos`}
        actions={
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetTrigger className="hidden md:inline-flex h-9 px-4 py-2 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium bg-primary text-primary-foreground hover:bg-primary/90">
            <Plus className="size-4" />
            Nuevo usuario
          </SheetTrigger>
          <SheetContent
            side="right"
            className="w-full sm:max-w-xl p-0 gap-0"
          >
            <SheetHeader className="px-6 py-4 border-b bg-teal-50/50 dark:bg-teal-950/20">
              <SheetTitle>Nuevo usuario</SheetTitle>
              <SheetDescription>
                Cree un usuario con rol ADMIN o CAJERO.
              </SheetDescription>
            </SheetHeader>
            <div className="flex-1 overflow-y-auto px-6 py-4">
              <UsuarioForm
                onClose={() => setOpen(false)}
                onSuccess={() => setOpen(false)}
              />
            </div>
          </SheetContent>
        </Sheet>
        }
      />

      {/* Mismo panel blanco del dashboard: lista sobre `bg-card`. */}
      <Card className="border-border shadow-sm">
        <CardHeader>
          <div className="min-w-0">
            <CardTitle>Usuarios del sistema</CardTitle>
            <CardDescription>
              Página solo para ADMIN; el proxy manda al cajero a /forbidden
            </CardDescription>
          </div>
        </CardHeader>
        <CardContent>
          <UsuarioList
            usuarios={usuarios}
            currentUserId={currentUserId}
          />
        </CardContent>
      </Card>

      <div className="md:hidden fixed bottom-6 right-6 z-30">
        <Button
          type="button"
          onClick={() => setOpen(true)}
          size="icon"
          className="size-14 rounded-full shadow-lg bg-teal-600 hover:bg-teal-700 text-white"
          aria-label="Nuevo usuario"
        >
          <Plus className="size-6" />
        </Button>
      </div>
    </div>
  );
}
