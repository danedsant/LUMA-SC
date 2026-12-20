import type { PagoCobranzaRow, RelacionCobranzaRow } from "@/lib/cobranza";
import type { FinanzasReporteRow } from "@/lib/egresos";

export type PeriodoReporte = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
  observacion?: string | null;
};

export type CierresCobranza = {
  banco: number;
  efectivo: number;
  cruce: number;
  extemporaneo: number;
  cuentaPorCobrar: number;
  pendiente: number;
  total: number;
};

export type ResumenRelacion = {
  filas: number;
  saldoAnterior: number;
  cuota: number;
  ajuste: number;
  pagos: number;
  saldoActual: number;
  provisionales: number;
};

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function num(value: number | string | null | undefined): number {
  if (value == null || value === "") return 0;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function cierresCobranza(pagos: PagoCobranzaRow[]): CierresCobranza {
  const acc = {
    banco: 0,
    efectivo: 0,
    cruce: 0,
    extemporaneo: 0,
    cuentaPorCobrar: 0,
    pendiente: 0,
  };
  let total = 0;
  for (const pago of pagos) {
    if (pago.concepto !== "condominio") continue;
    const bs = num(pago.monto_bs);
    total += bs;
    if (pago.clasificacion === "banco") acc.banco += bs;
    else if (pago.clasificacion === "efectivo") acc.efectivo += bs;
    else if (pago.clasificacion === "cruce") acc.cruce += bs;
    else if (pago.clasificacion === "extemporaneo") acc.extemporaneo += bs;
    else if (pago.clasificacion === "cuenta_por_cobrar") acc.cuentaPorCobrar += bs;
    else if (pago.clasificacion === "pendiente") acc.pendiente += bs;
  }
  return {
    banco: round2(acc.banco),
    efectivo: round2(acc.efectivo),
    cruce: round2(acc.cruce),
    extemporaneo: round2(acc.extemporaneo),
    cuentaPorCobrar: round2(acc.cuentaPorCobrar),
    pendiente: round2(acc.pendiente),
    total: round2(total),
  };
}

export function resumenRelacion(
  relacion: RelacionCobranzaRow[],
): ResumenRelacion {
  let saldoAnterior = 0;
  let cuota = 0;
  let ajuste = 0;
  let pagos = 0;
  let saldoActual = 0;
  let provisionales = 0;
  for (const row of relacion) {
    saldoAnterior += num(row.saldo_anterior_usd);
    cuota += num(row.cuota_usd);
    ajuste += num(row.monto_ajustado_usd);
    pagos += num(row.pagos_usd);
    saldoActual += num(row.saldo_actual_usd);
    if (row.provisional) provisionales += 1;
  }
  return {
    filas: relacion.length,
    saldoAnterior: round2(saldoAnterior),
    cuota: round2(cuota),
    ajuste: round2(ajuste),
    pagos: round2(pagos),
    saldoActual: round2(saldoActual),
    provisionales,
  };
}

export type FinanzasResumenFila = {
  concepto: string;
  ingBs: number;
  ingUsd: number;
  egrBs: number;
  egrUsd: number;
};

export type FinanzasResumen = {
  filas: FinanzasResumenFila[];
  totalIngBs: number;
  totalIngUsd: number;
  totalEgrBs: number;
  totalEgrUsd: number;
  resultadoBs: number;
  resultadoUsd: number;
  fijosBs: number;
  fijosUsd: number;
  variablesBs: number;
  variablesUsd: number;
};

export function resumenFinanzas(
  f: FinanzasReporteRow | null,
): FinanzasResumen {
  const filas: FinanzasResumenFila[] = [
    {
      concepto: "Condominio",
      ingBs: num(f?.ingresos_condominio_bs),
      ingUsd: num(f?.ingresos_condominio_usd),
      egrBs: num(f?.egresos_condominio_bs),
      egrUsd: num(f?.egresos_condominio_usd),
    },
    {
      concepto: "Gas",
      ingBs: num(f?.ingresos_gas_bs),
      ingUsd: num(f?.ingresos_gas_usd),
      egrBs: num(f?.egresos_gas_bs),
      egrUsd: num(f?.egresos_gas_usd),
    },
    {
      concepto: "Locales",
      ingBs: num(f?.ingresos_locales_bs),
      ingUsd: num(f?.ingresos_locales_usd),
      egrBs: num(f?.egresos_locales_bs),
      egrUsd: num(f?.egresos_locales_usd),
    },
    {
      concepto: "Otros ingresos",
      ingBs: num(f?.otros_ingresos_bs),
      ingUsd: num(f?.otros_ingresos_usd),
      egrBs: 0,
      egrUsd: 0,
    },
  ];
  const totalIngBs = round2(filas.reduce((s, r) => s + r.ingBs, 0));
  const totalIngUsd = round2(filas.reduce((s, r) => s + r.ingUsd, 0));
  const totalEgrBs = num(f?.egresos_total_bs);
  const totalEgrUsd = num(f?.egresos_total_usd);
  return {
    filas,
    totalIngBs,
    totalIngUsd,
    totalEgrBs,
    totalEgrUsd,
    resultadoBs: round2(totalIngBs - totalEgrBs),
    resultadoUsd: round2(totalIngUsd - totalEgrUsd),
    fijosBs: num(f?.egresos_fijos_bs),
    fijosUsd: num(f?.egresos_fijos_usd),
    variablesBs: num(f?.egresos_variables_bs),
    variablesUsd: num(f?.egresos_variables_usd),
  };
}
