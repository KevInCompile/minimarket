import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  // El alias "@" lo resuelve Next, no Vitest. Sin esto, cualquier test que
  // toque codigo del servidor (que importa "@/lib/db") falla al cargar, y por
  // eso hasta ahora los tests solo podian cubrir funciones puras.
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // "server-only" es un marcador que resuelve Next para que un modulo no
      // llegue al navegador. Fuera de Next no existe, asi que en los tests se
      // reemplaza por un modulo vacio.
      'server-only': fileURLToPath(new URL('./tests/stubs/server-only.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
})
