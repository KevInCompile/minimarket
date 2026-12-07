---
name: verify-ingesta-confirmacion
description: Exhaustive check of validaConfirmacion and faltantesDeLinea in src/lib/ingesta.ts. Use when changing photo-draft confirmation, IngestaLinea required fields, or confirmarBorrador, before a change can write incomplete gastos, retiros, or transferencias.
---

# Verify ingesta confirmation

A photo draft must not become real cash records while any included line is missing fecha, valor, or the type-specific fields. `validaConfirmacion` is the last pure gate before `confirmarBorrador` writes inside a Prisma transaction.

Harm in one sentence: a skipped field check lets a cashier confirm a line that creates a gasto without `pagadoCon`, a retiro without `saleDe`, or a row with valor 0.

## When to run

Run this check if the diff touches any of:

- `src/lib/ingesta.ts` (`faltantesDeLinea`, `validaConfirmacion`, `LineaConfirmable`)
- `src/server/ingesta-core.ts` (`confirmarBorrador`)
- `src/server/actions/ingesta.ts` (confirm action)

If those files changed after the sync commit below, treat the check as stale until you re-read the functions and move the sync commit.

## Command

From the repo root:

```bash
pnpm exec tsx .cursor/skills/verify-ingesta-confirmacion/check.ts
```

Exit 0 means every bounded case matched the spec in `check.ts`. Exit 1 prints the first mismatch in the code's words (orden, tipo, incluir, which field was missing).

Requires the same `pnpm exec tsx` the repo already uses for seed. No extra verifier install.

## Property

For every list of `LineaConfirmable` in the bound:

1. If no line has `incluir: true`, the result is not ok and the error is `No hay ninguna línea marcada para cargar.`
2. If any included line is incomplete, the result is not ok and the error names `Línea {orden+1}` plus the missing pieces.
3. Otherwise the result is ok and `lineas` is exactly the included lines in order.

A line is complete when:

- `fecha` is a Date
- `valor` is a number strictly greater than 0
- if `tipo` is `GASTO`: trimmed `descripcion` is non-empty and `pagadoCon` is set
- if `tipo` is `RETIRO`: trimmed `descripcion` is non-empty and `saleDe` is set
- if `tipo` is `TRANSFERENCIA`: only fecha and valor are required

That spec is written twice on purpose: once in `src/lib/ingesta.ts` and once independently in `check.ts`. Do not import `faltantesDeLinea` into the expected oracle.

## Bound and assumptions

- One or two lines per case.
- `tipo` ∈ {GASTO, RETIRO, TRANSFERENCIA}
- `incluir` true or false
- `fecha` present or null
- `descripcion` `""` or `"Acme"`
- `valor` `null`, `0`, or `45000`
- `pagadoCon` `null` or `CAJA`
- `saleDe` `null` or `EFECTIVO`

Out of scope: Prisma transactions, tenant isolation, Grok, Telegram, concurrent confirms, `tipoRetiro`, whitespace-only descriptions beyond `trim()`.

A pass covers this bound on the TypeScript functions, not the whole write path. `confirmarBorrador` is trusted to call `validaConfirmacion` and skip writes when it fails. Re-read that call if `ingesta-core.ts` changed.

## Why not TLA+

The question is every combination of missing fields on the real TypeScript types, not event order. An exhaustive run of the exported functions is cheaper and stays on the code. No TLC install.

## Able to fail

To see a real catch, delete the `pagadoCon` check inside `faltantesDeLinea` in `src/lib/ingesta.ts`, run the command, and expect a mismatch on a GASTO with valor and fecha but `pagadoCon: null`. Then restore the file. Do not leave the scratch change.

## Coverage record

- Code: `src/lib/ingesta.ts` functions `faltantesDeLinea`, `validaConfirmacion`
- Caller assumed: `src/server/ingesta-core.ts` `confirmarBorrador`
- Sync commit: `01e7376afe99c8d73d92381ee8fa956be4b8d02c` (branch `feat/ingesta-fotos`; `src/lib/ingesta.ts` is in that tree). Re-open `faltantesDeLinea` and `validaConfirmacion` before moving this hash.
- Last confirmed: 2026-12-07, exhaustive `ok casos=297`, and a scratch drop of the `pagadoCon` check produced a mismatch then was restored.

Move the sync commit only after opening those functions and confirming the required-field rules have not drifted.

## Modeling vs product bug

A product bug is a case the oracle rejects and `validaConfirmacion` accepts, or the reverse, while the oracle still matches the bullet list above. If product owners change the rules (for example transferencias need a description), change the oracle and this skill in the same change, then re-run.

## Maintain

After an intended rule change, use `/maintain-formal-verification-skill`. Do not weaken the oracle to make a broken `faltantesDeLinea` pass.
