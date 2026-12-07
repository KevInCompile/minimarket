# Admin-only routes

A cajero cannot use Retiros. The proxy sends them to `/forbidden`. An admin can open Retiros.

## Sub-features

- `rbac-cajero-nav` hides `Retiros` from the cajero sidebar.
- `rbac-cajero-url` shows `Sin permisos` when the cajero opens `/retiros`.
- `rbac-admin-retiros` lets the admin open `/retiros`.

## How to get to it (user POV)

- Sign in as cajero, look at the sidebar, then type `/retiros` in the address bar.
- Sign in as admin and choose `Retiros`.

## Driving it with the Cursor browser

Preconditions:

- Isolated instance is healthy.
- Cajero and admin seed users exist.

- **Cajero nav.** Sign in as `cajero@ejemplo.com`. Snapshot the sidebar. There is no `Retiros` link. Capture `artifacts/rbac/cajero-nav.aria.txt`.
- **Cajero URL.** Navigate to `$BASE_URL/retiros`. Heading `Sin permisos` and text `403` are visible. Capture `artifacts/rbac/forbidden.png`.
- **Admin path.** Log out, sign in as admin, choose `Retiros`. The page is not `Sin permisos`. Capture `artifacts/rbac/admin-retiros.png`.

## Gotchas

- A 200 HTML page that still says `Sin permisos` is the success case for the cajero URL, not a load failure.
- Do not treat a missing sidebar link as enough. Also hit the URL.
