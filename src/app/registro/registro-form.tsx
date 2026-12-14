"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import {
  AvisoHoja,
  CAMPO_CUADERNO,
  ENLACE_CUADERNO,
  ENLACE_TINTA,
  Folio,
  ROTULO_CUADERNO,
  TintaGirando,
} from "@/components/cuaderno";
import { registroAction, type RegistroState } from "@/server/actions/registro";

const INITIAL: RegistroState = { ok: true, ts: 0 };

function slugify(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
}

export function RegistroForm() {
  const [state, action, pending] = useActionState(registroAction, INITIAL);
  const [nombreTienda, setNombreTienda] = useState("");
  const [slug, setSlug] = useState("");
  const [slugDirty, setSlugDirty] = useState(false);

  function onNombreChange(v: string) {
    setNombreTienda(v);
    if (!slugDirty) setSlug(slugify(v));
  }

  function onSlugChange(v: string) {
    setSlug(v.toLowerCase());
    setSlugDirty(true);
  }

  return (
    <form action={action} className="space-y-6">
      <div className="grid grid-cols-1 gap-x-6 gap-y-6 sm:grid-cols-2">
        <div>
          <label htmlFor="nombre" className={`mb-1.5 block ${ROTULO_CUADERNO}`}>
            Su nombre
          </label>
          <input
            id="nombre"
            name="nombre"
            required
            placeholder="María Pérez"
            disabled={pending}
            className={CAMPO_CUADERNO}
          />
        </div>

        <div>
          <label htmlFor="email" className={`mb-1.5 block ${ROTULO_CUADERNO}`}>
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            placeholder="maria@ejemplo.com"
            disabled={pending}
            className={CAMPO_CUADERNO}
          />
        </div>
      </div>

      <div>
        <label htmlFor="password" className={`mb-1.5 block ${ROTULO_CUADERNO}`}>
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={8}
          placeholder="Mínimo 8 caracteres"
          disabled={pending}
          className={CAMPO_CUADERNO}
        />
      </div>

      <div className="border-t border-[#d9d0c2] pt-6">
        <Folio className="mb-5">Datos de la tienda</Folio>

        <div className="space-y-6">
          <div>
            <label
              htmlFor="nombreTienda"
              className={`mb-1.5 block ${ROTULO_CUADERNO}`}
            >
              Nombre de la tienda
            </label>
            <input
              id="nombreTienda"
              name="nombreTienda"
              required
              placeholder="Mi Tienda S.A."
              value={nombreTienda}
              onChange={(e) => onNombreChange(e.target.value)}
              disabled={pending}
              className={CAMPO_CUADERNO}
            />
          </div>

          <div>
            <label htmlFor="slug" className={`mb-1.5 block ${ROTULO_CUADERNO}`}>
              Identificador (URL)
            </label>
            <input
              id="slug"
              name="slug"
              required
              placeholder="mi-tienda"
              value={slug}
              onChange={(e) => onSlugChange(e.target.value)}
              disabled={pending}
              aria-describedby="ayuda-slug"
              className={CAMPO_CUADERNO}
            />
            <p
              id="ayuda-slug"
              className="mt-2 font-sans text-xs leading-relaxed text-[#6d6458]"
            >
              Solo letras minúsculas, números y guiones. Único en el sistema.
            </p>
          </div>
        </div>
      </div>

      {state.error ? <AvisoHoja tono="error">{state.error}</AvisoHoja> : null}

      <button
        type="submit"
        disabled={pending}
        className={`${ENLACE_CUADERNO} ${ENLACE_TINTA} w-full`}
      >
        {pending ? (
          <>
            <TintaGirando />
            Creando cuenta…
          </>
        ) : (
          "Crear cuenta y tienda"
        )}
      </button>

      <p className="text-center font-sans text-sm text-[#6d6458]">
        ¿Ya tiene cuenta?{" "}
        <Link
          href="/login"
          className="font-medium text-[#1c1915] underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1c1915]"
        >
          Iniciar sesión
        </Link>
      </p>
    </form>
  );
}
