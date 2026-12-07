# Cierre diario

An admin opens the daily close list and sees day cards for the seeded period.

## Sub-features

- `cierre-open` opens `/cierre` from the sidebar.
- `cierre-cards` shows at least one day card, newest first.

## How to get to it (user POV)

- Choose `Cierre diario` in the sidebar after admin login.

## Driving it with the Cursor browser

Preconditions:

- Isolated instance seeded with `--meses=1`.
- Signed in as admin.

- **Open.** Choose `Cierre diario`. Capture `artifacts/cierre/list.png` and `artifacts/cierre/list.aria.txt`.
- **Proof.** The page is `/cierre` and is not `Sin permisos`. At least one day heading or card is visible.

## Gotchas

- Empty closures and computed series are easy to confuse. This recipe only proves the page loads with seeded days, not the arithmetic. Arithmetic lives in `src/lib/calc.ts` tests and is out of this UI journey.
