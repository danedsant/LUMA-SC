import { describe, expect, it } from "vitest";

import {
  etiquetaVisibilidadNota,
  filtrarNotas,
  ordenarNotasPorFecha,
} from "@/lib/notas";

describe("etiquetaVisibilidadNota", () => {
  it("etiqueta según visibilidad al vecino", () => {
    expect(etiquetaVisibilidadNota(true)).toBe("Visible al vecino");
    expect(etiquetaVisibilidadNota(false)).toBe("Interna");
  });
});

describe("filtrarNotas", () => {
  const notas = [
    { id: "n1", apto_id: "a1", periodo_id: "p1", created_at: "2026-01-02" },
    { id: "n2", apto_id: "a2", periodo_id: "p1", created_at: "2026-01-01" },
    { id: "n3", apto_id: "a1", periodo_id: "p2", created_at: "2026-01-03" },
  ];

  it("filtra por apto", () => {
    expect(filtrarNotas(notas, { aptoId: "a1" }).map((n) => n.id)).toEqual([
      "n1",
      "n3",
    ]);
  });

  it("filtra por periodo", () => {
    expect(filtrarNotas(notas, { periodoId: "p1" }).map((n) => n.id)).toEqual([
      "n1",
      "n2",
    ]);
  });

  it("aplica ambos filtros combinados", () => {
    expect(
      filtrarNotas(notas, { aptoId: "a1", periodoId: "p1" }).map((n) => n.id),
    ).toEqual(["n1"]);
  });

  it("sin filtros devuelve todas", () => {
    expect(filtrarNotas(notas, {})).toHaveLength(3);
  });
});

describe("ordenarNotasPorFecha", () => {
  it("ordena de más reciente a más antigua sin mutar el original", () => {
    const notas = [
      { id: "vieja", created_at: "2026-01-01T00:00:00Z" },
      { id: "nueva", created_at: "2026-01-03T00:00:00Z" },
      { id: "media", created_at: "2026-01-02T00:00:00Z" },
    ];
    const ordenadas = ordenarNotasPorFecha(notas);
    expect(ordenadas.map((n) => n.id)).toEqual(["nueva", "media", "vieja"]);
    expect(notas.map((n) => n.id)).toEqual(["vieja", "nueva", "media"]);
  });
});
