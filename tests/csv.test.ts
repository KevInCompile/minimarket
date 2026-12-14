import { describe, expect, it } from "vitest";
import { documentoCsv } from "../src/lib/csv";

describe("csv", () => {
  it("escapa punto y coma y comillas, y abre con BOM", () => {
    const doc = documentoCsv([
      ["Fecha", "Nota"],
      ["2026-12-04", 'dijo "hola"; listo'],
    ]);
    expect(doc.startsWith("\uFEFF")).toBe(true);
    expect(doc).toContain('2026-12-04;"dijo ""hola""; listo"');
  });
});
