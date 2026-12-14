import { ImageResponse } from "next/og";
import { TITULO_INICIO } from "@/lib/seo";

export const alt = TITULO_INICIO;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#e7e0d4",
        }}
      >
        <div
          style={{
            width: 980,
            height: 470,
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            background: "#f3efe6",
            border: "2px solid #cfc6b6",
            padding: "56px 68px",
          }}
        >
          <div
            style={{
              display: "flex",
              fontSize: 22,
              letterSpacing: 3,
              color: "#7a4b12",
              textTransform: "uppercase",
            }}
          >
            Hoja de caja
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 76,
              lineHeight: 1,
              color: "#1c1915",
            }}
          >
            Suelte la hoja de caja.
          </div>
          <div style={{ display: "flex", fontSize: 30, color: "#6d6458" }}>
            Nada queda registrado hasta que usted lo confirme.
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
