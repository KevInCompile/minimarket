# Mi Caja verification map

This directory is the maintained source for verifying the user-facing behavior of Mi Caja. Read the index before driving the app, then use the matching feature file as the recipe.

## Baseline preconditions

- Launch with `bash .cursor/skills/verify-mi-caja/scripts/control-mi-caja.sh launch`.
- `doctor` reports `ok` for this run's `BASE_URL` (default `http://127.0.0.1:3010`) and `minimarket_verify_*` database.
- Seed includes `admin@ejemplo.com` / `admin123` and `cajero@ejemplo.com` / `cajero123`.
- Never drive port 3000 or the user's everyday `minimarket` database.
- Cursor IDE browser tabs in this workspace fail on `127.0.0.1` (`chrome-error://chromewebdata/`). Login was first proved with `curl` + NextAuth CSRF against the isolated server. Retry the browser; if it still cannot load loopback, use that HTTP stand-in. Do not call Prisma as proof.

## Driving conventions

- Start every recipe from a logged-out `/login` unless the feature says otherwise.
- Prefer accessible names (`Email`, `Entrar`, `Nuevo gasto`) over CSS or coordinates.
- Restore the isolated DB only by cleanup of the whole instance, not by deleting production-looking rows by name in a shared DB.

## Proof and skip reporting

- Capture the action and the resulting state.
- UI proof includes an ARIA snapshot and a screenshot with the `Mi Caja` identity or the page heading visible.
- Mutation proof includes a second read of the list or page after the save.
- Report an unreachable path with the unmet precondition. Do not mark it verified via another path.

## Features

- [Log in](./login.md) covers admin and cajero sign-in, failed password, and logout.
- [Admin-only routes](./rbac.md) covers the cajero hitting `/retiros`.
- [Register a gasto](./gastos.md) covers creating one expense from `/gastos`.
- [Cierre diario](./cierre.md) covers opening the daily close list as admin.
- [Cargar por foto](./ingesta.md) covers reaching the photo tray. Full model read needs `GROK_API_KEY` on the launched process.
