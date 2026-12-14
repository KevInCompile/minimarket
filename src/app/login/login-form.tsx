"use client";

import { useActionState } from "react";
import { useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  CAMPO_CUADERNO,
  ENLACE_CUADERNO,
  ENLACE_TINTA,
  ROTULO_CUADERNO,
  TintaGirando,
} from "@/components/cuaderno";
import { loginAction, type LoginState } from "@/server/actions/auth";

const initial: LoginState = { ok: true, ts: 0 };

export function LoginForm({ from }: { from: string }) {
  const [state, action, pending] = useActionState(loginAction, initial);
  const lastTs = useRef(0);

  useEffect(() => {
    if (state.ts && state.ts !== lastTs.current) {
      lastTs.current = state.ts;
      if (state.error) toast.error(state.error);
    }
  }, [state]);

  return (
    <form action={action} className="space-y-6">
      <input type="hidden" name="from" value={from} />

      <div>
        <label htmlFor="email" className={`mb-1.5 block ${ROTULO_CUADERNO}`}>
          Email
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="su-correo@ejemplo.com"
          className={CAMPO_CUADERNO}
        />
      </div>

      <div>
        <label htmlFor="password" className={`mb-1.5 block ${ROTULO_CUADERNO}`}>
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={CAMPO_CUADERNO}
        />
      </div>

      <button
        type="submit"
        disabled={pending}
        className={`${ENLACE_CUADERNO} ${ENLACE_TINTA} w-full`}
      >
        {pending ? (
          <>
            <TintaGirando />
            Entrando…
          </>
        ) : (
          "Entrar"
        )}
      </button>
    </form>
  );
}
