# Log in

A user with a seeded account reaches Balance after entering email and password. A bad password stays on login. Logout returns to login.

## Sub-features

- `login-admin` signs in `admin@ejemplo.com` and shows the Admin badge and Balance.
- `login-cajero` signs in `cajero@ejemplo.com` and shows the Cajero badge.
- `login-bad` rejects a wrong password without opening Balance.
- `login-logout` returns to the login heading after `Cerrar sesión`.

## How to get to it (user POV)

- Open `/login` while logged out.
- Be redirected to `/login` when opening `/` without a session.

## Driving it with the Cursor browser

Preconditions:

- `control-mi-caja.sh doctor` is ok.
- The browser is on this run's `BASE_URL`, not port 3000.
- No session cookie for this origin, or the user is on `/login`.

- **Open login.** Navigate to `$BASE_URL/login`. The heading `Mi Caja` and button `Entrar` are visible.
- **Admin sign-in.** Fill `Email` with `admin@ejemplo.com`, `Contraseña` with `admin123`, choose `Entrar`. The sidebar shows `Balance` and a badge `Admin`. Capture `artifacts/login/admin.png` and `artifacts/login/admin.aria.txt`.
- **Logout.** Choose `Cerrar sesión`. The login heading `Mi Caja` returns.
- **Bad password.** Fill `Email` with `admin@ejemplo.com`, `Contraseña` with `no-es-esa`, choose `Entrar`. The URL stays on `/login` (or returns to it) and Balance is not shown.
- **Cajero sign-in.** Fill `Email` with `cajero@ejemplo.com`, `Contraseña` with `cajero123`, choose `Entrar`. Badge `Cajero` is visible. Capture `artifacts/login/cajero.png`.

## Gotchas

- A session already on this port skips `/login` via redirect. Log out first.
- Do not use the user's everyday server on port 3000 even if it looks like the same app.
- Toast errors are not proof of a failed login by themselves. The next page must still be login.
