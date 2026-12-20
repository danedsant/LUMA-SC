import { describe, expect, it } from "vitest";

import {
  buildAutoAllocation,
  calcUsdCents,
  compareRecibosPorAntiguedad,
  fechaHoyCaracas,
  normalizeUsdCents,
  parseMontoBsCents,
  parseReferencias,
  parseTasaBcvUnits,
  parseUsdCents,
  type ReciboPendientePago,
} from "@/lib/cobranza-pagos";

function recibo(
  overrides: Partial<ReciboPendientePago> & { id: string },
): ReciboPendientePago {
  return {
    aptoId: "apto-1",
    periodoId: `periodo-${overrides.id}`,
    anio: 2026,
    mes: 1,
    fechaLimite: null,
    saldoActualUsd: 0,
    provisional: false,
    ...overrides,
  };
}

describe("parse helpers", () => {
  it("parseUsdCents acepta coma o punto y hasta 2 decimales", () => {
    expect(parseUsdCents("12.50")).toBe(1250);
    expect(parseUsdCents("12,5")).toBe(1250);
    expect(parseUsdCents(" 12 ")).toBe(1200);
  });

  it("parseUsdCents rechaza vacío, texto y más de 2 decimales", () => {
    expect(parseUsdCents("")).toBeNull();
    expect(parseUsdCents("abc")).toBeNull();
    expect(parseUsdCents("12.345")).toBeNull();
  });

  it("parseMontoBsCents convierte bolívares a centavos", () => {
    expect(parseMontoBsCents("1234.56")).toBe(123456);
    expect(parseMontoBsCents("1234,5")).toBe(123450);
    expect(parseMontoBsCents("")).toBeNull();
  });

  it("parseTasaBcvUnits convierte la tasa a unidades de 4 decimales", () => {
    expect(parseTasaBcvUnits("36.5000")).toBe(365000);
    expect(parseTasaBcvUnits("36,5")).toBe(365000);
    expect(parseTasaBcvUnits("0.12345")).toBeNull();
  });
});

describe("calcUsdCents", () => {
  it("convierte bolívares a centavos de USD usando la tasa BCV", () => {
    expect(calcUsdCents(100000, 365000)).toBe(2740);
  });

  it("devuelve null con montos o tasa no positivos", () => {
    expect(calcUsdCents(0, 365000)).toBeNull();
    expect(calcUsdCents(100000, 0)).toBeNull();
    expect(calcUsdCents(-100, 365000)).toBeNull();
  });
});

describe("normalizeUsdCents", () => {
  it("normaliza null/vacío a 0 y redondea a centavos", () => {
    expect(normalizeUsdCents(null)).toBe(0);
    expect(normalizeUsdCents("")).toBe(0);
    expect(normalizeUsdCents("12.345")).toBe(1235);
    expect(normalizeUsdCents(-5)).toBe(0);
  });
});

describe("fechaHoyCaracas", () => {
  it("devuelve una fecha ISO yyyy-mm-dd", () => {
    expect(fechaHoyCaracas()).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });
});

describe("parseReferencias", () => {
  it("separa, limpia y deduplica referencias", () => {
    const result = parseReferencias("ref1\nref2,  ref1 ;  ref 3 ");
    expect(result.values).toEqual(["ref1", "ref2", "ref 3"]);
    expect(result.error).toBeUndefined();
  });

  it("rechaza más de cinco referencias", () => {
    const result = parseReferencias("a,b,c,d,e,f");
    expect(result.error).toContain("máximo cinco");
  });

  it("rechaza referencias de más de 80 caracteres", () => {
    const result = parseReferencias("x".repeat(81));
    expect(result.error).toContain("80 caracteres");
  });
});

describe("compareRecibosPorAntiguedad", () => {
  it("ordena por año, mes e id", () => {
    const a = recibo({ id: "a", anio: 2025, mes: 12 });
    const b = recibo({ id: "b", anio: 2026, mes: 1 });
    const c = recibo({ id: "c", anio: 2026, mes: 1 });
    expect(compareRecibosPorAntiguedad(a, b)).toBeLessThan(0);
    expect(compareRecibosPorAntiguedad(b, c)).toBeLessThan(0);
    expect(compareRecibosPorAntiguedad(c, b)).toBeGreaterThan(0);
  });
});

describe("buildAutoAllocation", () => {
  it("asigna por antigüedad (FIFO) hasta agotar el monto", () => {
    const recibos = [
      recibo({ id: "reciente", anio: 2026, mes: 2, saldoActualUsd: 100 }),
      recibo({ id: "viejo", anio: 2025, mes: 12, saldoActualUsd: 80 }),
    ];
    const allocation = buildAutoAllocation(recibos, 15000);
    expect(allocation).toEqual({
      viejo: "80.00",
      reciente: "70.00",
    });
  });

  it("devuelve vacío si el monto no es positivo", () => {
    const recibos = [recibo({ id: "a", saldoActualUsd: 50 })];
    expect(buildAutoAllocation(recibos, null)).toEqual({});
    expect(buildAutoAllocation(recibos, 0)).toEqual({});
  });

  it("ignora recibos con saldo cero", () => {
    const recibos = [
      recibo({ id: "cero", anio: 2025, mes: 1, saldoActualUsd: 0 }),
      recibo({ id: "con-saldo", anio: 2026, mes: 1, saldoActualUsd: 25 }),
    ];
    expect(buildAutoAllocation(recibos, 1000)).toEqual({
      "con-saldo": "10.00",
    });
  });
});
