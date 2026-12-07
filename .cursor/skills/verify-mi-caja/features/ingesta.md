# Cargar por foto

A signed-in user reaches the photo tray. Reading a photo needs `GROK_API_KEY` on the launched Next process.

## Sub-features

- `ingesta-open` shows `Cargar por foto` and `Leer la foto`.
- `ingesta-read` uploads a JPG/PNG/WebP and gets a draft card (requires Grok key).

## How to get to it (user POV)

- Choose `Cargar por foto` in the sidebar (admin or cajero).

## Driving it with the Cursor browser

Preconditions:

- Isolated instance healthy. Signed in.
- For `ingesta-read` only: the launch process has `GROK_API_KEY`, and you have a real receipt image. If the key is missing, report `ingesta-read` failed because of that precondition. Do not mark it verified.

- **Open tray.** Choose `Cargar por foto`. Heading `Cargar por foto`, file field `Foto de la factura, el recibo o el comprobante`, and button `Leer la foto` are visible. Capture `artifacts/ingesta/tray.png`.
- **Read photo.** Choose the file field, attach a JPG/PNG/WebP, choose `Leer la foto`. A draft card appears below (or a toast error that is then a failed journey). Capture `artifacts/ingesta/draft.png`.

## Gotchas

- A photo never writes a real gasto. Proof of read is a draft card, not a row in `/gastos`.
- GIF is rejected by the action.
- Do not call Grok from the agent as a stand-in for this screen.
