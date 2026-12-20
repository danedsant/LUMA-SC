import { describe, expect, it } from "vitest";

import { formatBs, formatDate, formatDateTime, formatUsd } from "@/lib/format";

describe("formatBs", () => {
  it("formatea números con separadores es-VE y prefijo Bs", () => {
    expect(formatBs(1234.5)).toBe("Bs 1.234,50");
    expect(formatBs("100")).toBe("Bs 100,00");
    expect(formatBs(0)).toBe("Bs 0,00");
  });

  it("devuelve guion para valores vacíos o nulos", () => {
    expect(formatBs(null)).toBe("—");
    expect(formatBs(undefined)).toBe("—");
    expect(formatBs("")).toBe("—");
  });
});

describe("formatUsd", () => {
  it("formatea números con prefijo $", () => {
    expect(formatUsd(1234.5)).toBe("$1.234,50");
    expect(formatUsd("27.4")).toBe("$27,40");
  });

  it("devuelve guion para valores vacíos o nulos", () => {
    expect(formatUsd(null)).toBe("—");
    expect(formatUsd("")).toBe("—");
  });
});

describe("formatDate", () => {
  it("formatea fechas ISO a es-VE en America/Caracas", () => {
    expect(formatDate("2026-12-20")).toBe("20 dic. 2026");
    expect(formatDate(new Date("2026-12-20T00:00:00"))).toBe("20 dic. 2026");
  });

  it("devuelve guion para valores nulos, vacíos o inválidos", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate("")).toBe("—");
    expect(formatDate("no-es-fecha")).toBe("—");
  });
});

describe("formatDateTime", () => {
  it("formatea fecha y hora en America/Caracas", () => {
    expect(formatDateTime("2026-12-20T15:30:00Z")).toBe(
      "20 dic. 2026, 11:30 a. m.",
    );
  });

  it("devuelve guion para valores nulos o inválidos", () => {
    expect(formatDateTime(null)).toBe("—");
    expect(formatDateTime("no-es-fecha")).toBe("—");
  });
});
