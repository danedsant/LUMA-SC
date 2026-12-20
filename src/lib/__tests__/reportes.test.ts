import { describe, expect, it } from "vitest";

import type { PagoCobranzaRow, RelacionCobranzaRow } from "@/lib/cobranza";
import type { FinanzasReporteRow } from "@/lib/egresos";
import {
  cierresCobranza,
  num,
  resumenFinanzas,
  resumenRelacion,
  round2,
} from "@/lib/reportes";

function pago(
  concepto: PagoCobranzaRow["concepto"],
  clasificacion: PagoCobranzaRow["clasificacion"],
  montoBs: number,
): PagoCobranzaRow {
  return {
    concepto,
    clasificacion,
    monto_bs: montoBs,
  } as PagoCobranzaRow;
}

function relacion(
  overrides: Partial<RelacionCobranzaRow>,
): RelacionCobranzaRow {
  return {
    saldo_anterior_usd: 0,
    cuota_usd: 0,
    monto_ajustado_usd: 0,
    pagos_usd: 0,
    saldo_actual_usd: 0,
    provisional: false,
    ...overrides,
  } as RelacionCobranzaRow;
}

describe("round2", () => {
  it("redondea a dos decimales", () => {
    expect(round2(1.005)).toBe(1.01);
    expect(round2(2.675)).toBe(2.68);
    expect(round2(0.1 + 0.2)).toBe(0.3);
  });
});

describe("num", () => {
  it("convierte nulos, vacíos e inválidos a 0", () => {
    expect(num(null)).toBe(0);
    expect(num(undefined)).toBe(0);
    expect(num("")).toBe(0);
    expect(num("abc")).toBe(0);
    expect(num("12.5")).toBe(12.5);
    expect(num(10)).toBe(10);
  });
});

describe("cierresCobranza", () => {
  it("agrupa por clasificación solo los pagos de condominio", () => {
    const pagos = [
      pago("condominio", "banco", 100),
      pago("condominio", "efectivo", 50),
      pago("condominio", "banco", 25),
      pago("condominio", "extemporaneo", 10),
      pago("condominio", "cuenta_por_cobrar", 5),
      pago("gas", "banco", 999),
    ];
    const result = cierresCobranza(pagos);
    expect(result).toEqual({
      banco: 125,
      efectivo: 50,
      cruce: 0,
      extemporaneo: 10,
      cuentaPorCobrar: 5,
      pendiente: 0,
      total: 190,
    });
  });
});

describe("resumenRelacion", () => {
  it("suma los campos y cuenta los provisionales", () => {
    const rows = [
      relacion({
        saldo_anterior_usd: 10,
        cuota_usd: 20,
        monto_ajustado_usd: 1,
        pagos_usd: 15,
        saldo_actual_usd: 16,
        provisional: true,
      }),
      relacion({
        saldo_anterior_usd: 5,
        cuota_usd: 20,
        pagos_usd: 25,
        saldo_actual_usd: 0,
        provisional: false,
      }),
    ];
    expect(resumenRelacion(rows)).toEqual({
      filas: 2,
      saldoAnterior: 15,
      cuota: 40,
      ajuste: 1,
      pagos: 40,
      saldoActual: 16,
      provisionales: 1,
    });
  });
});

describe("resumenFinanzas", () => {
  it("devuelve ceros sin fila de finanzas", () => {
    const result = resumenFinanzas(null);
    expect(result.totalIngBs).toBe(0);
    expect(result.totalEgrBs).toBe(0);
    expect(result.resultadoBs).toBe(0);
    expect(result.filas).toHaveLength(4);
  });

  it("calcula totales y resultado por cuenta", () => {
    const fila = {
      ingresos_condominio_bs: 1000,
      ingresos_condominio_usd: 100,
      egresos_condominio_bs: 400,
      egresos_condominio_usd: 40,
      ingresos_gas_bs: 300,
      ingresos_gas_usd: 30,
      egresos_gas_bs: 100,
      egresos_gas_usd: 10,
      ingresos_locales_bs: 200,
      ingresos_locales_usd: 20,
      egresos_locales_bs: 0,
      egresos_locales_usd: 0,
      otros_ingresos_bs: 50,
      otros_ingresos_usd: 5,
      egresos_total_bs: 500,
      egresos_total_usd: 50,
      egresos_fijos_bs: 300,
      egresos_fijos_usd: 30,
      egresos_variables_bs: 200,
      egresos_variables_usd: 20,
    } as unknown as FinanzasReporteRow;

    const result = resumenFinanzas(fila);
    expect(result.totalIngBs).toBe(1550);
    expect(result.totalIngUsd).toBe(155);
    expect(result.totalEgrBs).toBe(500);
    expect(result.totalEgrUsd).toBe(50);
    expect(result.resultadoBs).toBe(1050);
    expect(result.resultadoUsd).toBe(105);
    expect(result.fijosBs).toBe(300);
    expect(result.variablesUsd).toBe(20);
    expect(result.filas[3]).toEqual({
      concepto: "Otros ingresos",
      ingBs: 50,
      ingUsd: 5,
      egrBs: 0,
      egrUsd: 0,
    });
  });
});
