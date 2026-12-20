import { describe, expect, it } from "vitest";

import {
  contratoExcedeUnAnio,
  estadoContrato,
  pagoVencido,
  resumenLocales,
  type LocalReporteRow,
} from "@/lib/locales";

describe("estadoContrato", () => {
  it("devuelve sin_fecha cuando falta la fecha o es inválida", () => {
    expect(estadoContrato(null, "2026-06-01")).toBe("sin_fecha");
    expect(estadoContrato("no-es-fecha", "2026-06-01")).toBe("sin_fecha");
  });

  it("clasifica vencido, por_vencer y vigente", () => {
    expect(estadoContrato("2026-05-31", "2026-06-01")).toBe("vencido");
    expect(estadoContrato("2026-07-01", "2026-06-01")).toBe("por_vencer");
    expect(estadoContrato("2026-06-01", "2026-06-01")).toBe("por_vencer");
    expect(estadoContrato("2026-12-31", "2026-06-01")).toBe("vigente");
  });
});

describe("contratoExcedeUnAnio", () => {
  it("detecta cuando el fin supera un año desde el inicio", () => {
    expect(contratoExcedeUnAnio("2026-01-01", "2026-12-31")).toBe(false);
    expect(contratoExcedeUnAnio("2026-01-01", "2027-01-01")).toBe(false);
    expect(contratoExcedeUnAnio("2026-01-01", "2027-01-02")).toBe(true);
  });

  it("devuelve false con fechas inválidas", () => {
    expect(contratoExcedeUnAnio("no-es-fecha", "2027-01-02")).toBe(false);
    expect(contratoExcedeUnAnio("2026-01-01", "no-es-fecha")).toBe(false);
  });
});

describe("pagoVencido", () => {
  it("marca vencido solo si está pendiente o parcial y la fecha pasó", () => {
    expect(pagoVencido("pendiente", "2026-05-31", "2026-06-01")).toBe(true);
    expect(pagoVencido("parcial", "2026-05-31", "2026-06-01")).toBe(true);
    expect(pagoVencido("pagada", "2026-05-31", "2026-06-01")).toBe(false);
    expect(pagoVencido("pendiente", "2026-06-01", "2026-06-01")).toBe(false);
    expect(pagoVencido("pendiente", null, "2026-06-01")).toBe(false);
  });
});

describe("resumenLocales", () => {
  function fila(overrides: Partial<LocalReporteRow>): LocalReporteRow {
    return {
      cuota_usd: 0,
      pagado_usd: 0,
      pendiente_usd: 0,
      monto_bs: 0,
      pagado_banco_bs: 0,
      pagado_efectivo_bs: 0,
      estado: "pendiente",
      ...overrides,
    } as LocalReporteRow;
  }

  it("totaliza cuotas, pagos, bolívares y conteo de pagadas", () => {
    const rows = [
      fila({
        cuota_usd: 100,
        pagado_usd: 100,
        pendiente_usd: 0,
        monto_bs: 3650,
        pagado_banco_bs: 3650,
        estado: "pagada",
      }),
      fila({
        cuota_usd: 50,
        pagado_usd: 20,
        pendiente_usd: 30,
        monto_bs: 0,
        pagado_efectivo_bs: 730,
        estado: "parcial",
      }),
    ];
    const result = resumenLocales(rows);
    expect(result).toEqual({
      cuotas: 2,
      totalUsd: 150,
      pagadoUsd: 120,
      pendienteUsd: 30,
      totalBs: 3650,
      bancoBs: 3650,
      efectivoBs: 730,
      pagadas: 1,
      pendientes: 1,
    });
  });

  it("devuelve ceros sin filas", () => {
    expect(resumenLocales([])).toEqual({
      cuotas: 0,
      totalUsd: 0,
      pagadoUsd: 0,
      pendienteUsd: 0,
      totalBs: 0,
      bancoBs: 0,
      efectivoBs: 0,
      pagadas: 0,
      pendientes: 0,
    });
  });
});
