# Register a gasto

An admin records one purchase from `/gastos` and sees it in the list.

## Sub-features

- `gasto-open` opens the `Nuevo gasto` sheet.
- `gasto-save` persists proveedor, valor, and fecha.
- `gasto-list` shows the new row after save.

## How to get to it (user POV)

- Choose `Gastos` in the sidebar, then `Nuevo gasto`.

## Driving it with the Cursor browser

Preconditions:

- Signed in as `admin@ejemplo.com` on the isolated instance.
- Use a distinctive proveedor name `Verify Panaderia` so the row is identifiable in seed noise.

- **Open form.** Choose `Gastos`, then `Nuevo gasto`. Fields `Fecha`, `Proveedor`, `Valor (COP)` are visible.
- **Fill.** Set `Proveedor` to `Verify Panaderia` and `Valor (COP)` to `15000`. Leave `Pagado con` at its default unless the control requires a choice.
- **Save.** Choose `Registrar gasto`. A success toast `Gasto registrado` appears.
- **Proof.** The gastos list includes `Verify Panaderia`. Capture `artifacts/gastos/list.png` and `artifacts/gastos/list.aria.txt`.

## Gotchas

- Desktop and mobile both mount the form. Drive the visible `Nuevo gasto` control, not a hidden duplicate.
- A toast without the list row is not persistence proof.
- Seed data already has many gastos. Match on `Verify Panaderia`, not on the amount alone.
