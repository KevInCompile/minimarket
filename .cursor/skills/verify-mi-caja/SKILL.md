---
name: verify-mi-caja
description: Drive Mi Caja (Next.js web UI on a local isolated DB) the way a cashier or admin would. Use when proving login, RBAC, gastos, cierre, or carga por foto against the running app, not unit tests.
---

# Verify Mi Caja

Drive the real Next.js app in a browser. Do not call server actions, Prisma, or test-only routes as a substitute for a user path.

Repo root is the directory that contains `package.json` with name `mi-caja`.

## Launch

Isolated instance only. The user's `pnpm dev` on port 3000 and their `DATABASE_URL` (often real local shop data) are off limits.

```bash
bash .cursor/skills/verify-mi-caja/scripts/control-mi-caja.sh launch
bash .cursor/skills/verify-mi-caja/scripts/control-mi-caja.sh doctor
```

What launch does:

1. Reads the local `DATABASE_URL` only to copy the host/user. Refuses any host other than `localhost` or `127.0.0.1`.
2. Creates a new database `minimarket_verify_<runid>`.
3. Runs `prisma migrate deploy` and `pnpm db:seed -- --meses=1` against that database.
4. Adds a detached git worktree under `.cursor/skills/verify-mi-caja/.run/worktree`, copies `node_modules` into it (Turbopack rejects a symlink that points outside the worktree), and starts `next dev` there on `127.0.0.1:3010` (override with `MI_CAJA_VERIFY_PORT`) with a fresh `AUTH_SECRET`. A second `next dev` in the main checkout is refused by Next; the worktree keeps the user's port 3000 process alone.
5. Starts next via `scripts/daemonize-next.py` (double-fork + `setsid`) so a finished agent shell does not kill the server.
6. Ready when `GET /login` returns 200. A `Ready` log line is not enough: Next can print Ready and then exit because another dev server holds the lock.

Seeded users (from `prisma/seed.ts`):

- Admin: `admin@ejemplo.com` / `admin123`
- Cajero: `cajero@ejemplo.com` / `cajero123`

Base URL is in `.cursor/skills/verify-mi-caja/.run/state.env` as `BASE_URL`. Never guess port 3000.

If port 3010 is taken, stop. Do not reuse an instance you did not start.

Two verification instances can run if they use different `MI_CAJA_VERIFY_PORT` and `MI_CAJA_VERIFY_STATE` directories. They cannot share one Postgres database name.

## Doctor

```bash
bash .cursor/skills/verify-mi-caja/scripts/control-mi-caja.sh doctor
```

Pass means: the recorded PID is alive, it owns the recorded port (or is the ancestor of the listener), the database host is local, and `/login` returns 200. Run doctor first whenever anything looks off.

## Drive

Use the Cursor IDE browser tools against `BASE_URL` from `state.env`. If the tab loads `chrome-error://chromewebdata/` for `127.0.0.1`, the IDE browser cannot reach loopback in this environment. Then drive the same URLs with `curl` (cookie jar, GET `/login`, NextAuth CSRF + `POST /api/auth/callback/credentials`, GET `/`). That HTTP path is a stand-in for clicks, not a license to call Prisma.

Stable handles (Spanish UI):

- Login heading `Mi Caja`, fields `Email` and `Contraseña`, button `Entrar`.
- After admin login, sidebar links `Balance`, `Cierre diario`, `Gastos`, `Cargar por foto`, `Retiros`. Role badge `Admin`.
- After cajero login, role badge `Cajero`. `Retiros` is not in the nav. Opening `/retiros` shows heading `Sin permisos` and `403`.
- Gastos: button `Nuevo gasto`, fields `Fecha`, `Proveedor`, `Valor (COP)`, `Pagado con`, submit `Registrar gasto`. Success toast `Gasto registrado`.
- Ingesta: heading `Cargar por foto`, file field `Foto de la factura, el recibo o el comprobante`, button `Leer la foto`.

Login that already has a session on this instance redirects away from `/login`. Use a fresh browser profile or `Cerrar sesión` first.

Do not upload photos to a run that has no `GROK_API_KEY` in the process env; the read will fail by design. To prove the photo path, pass `GROK_API_KEY` into launch by exporting it before `launch`, then use a real JPG/PNG/WebP.

## Evidence

Put artifacts in `.cursor/skills/verify-mi-caja/artifacts/<feature-id>/`. That directory survives cleanup.

For each driven path capture:

1. The user action (ARIA snapshot or labeled click).
2. The resulting screen (screenshot plus ARIA snapshot).
3. A second view of the side effect (list row, toast text, or `403` page). Do not treat a toast alone as persistence.

Proof standards:

- Exercise the UI the user sees. No `prisma.gasto.create` as proof of `/gastos`.
- Record feature ID and entry point with the files.
- An unmet seed or env precondition is a failed journey, not a skip that you cover from another entry.

## Cleanup

```bash
bash .cursor/skills/verify-mi-caja/scripts/control-mi-caja.sh cleanup
```

Kills only the PID recorded at launch, drops only `DB_NAME`, and removes only that worktree. Leaves `artifacts/` in place. Never `killall node`, never `dropdb minimarket`, never kill PID  of the user's port 3000 server.

## Helpers

```bash
bash .cursor/skills/verify-mi-caja/scripts/control-mi-caja.sh launch
bash .cursor/skills/verify-mi-caja/scripts/control-mi-caja.sh doctor
bash .cursor/skills/verify-mi-caja/scripts/control-mi-caja.sh cleanup
```

Feature recipes live in `.cursor/skills/verify-mi-caja/features/`. Read `features/README.md` before driving. Cover every listed entry point of the feature you claim to have verified.
