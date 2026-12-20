import type { Database } from "@/types/db";

export type ModalidadGas = Database["public"]["Enums"]["modalidad_gas"];
export type EstadoCuota = Database["public"]["Enums"]["estado_cuota"];

export type PeriodoGasConfig = Pick<
  Database["public"]["Tables"]["periodos_gas"]["Row"],
  | "id"
  | "periodo_id"
  | "modalidad"
  | "tarifa_litro_usd"
  | "litros"
  | "flete_bs"
  | "total_factura_bs"
  | "cuota_usd"
>;

export type CuotaGasReporteRow =
  Database["public"]["Views"]["v_gas_reporte"]["Row"];

export type PagoGasRow = Pick<
  Database["public"]["Tables"]["pagos"]["Row"],
  | "id"
  | "apto_id"
  | "concepto"
  | "monto_bs"
  | "monto_usd"
  | "tasa_bcv"
  | "fecha_pago"
  | "metodo"
  | "referencia"
  | "clasificacion"
  | "estado"
>;

export type PeriodoGasOption = {
  id: string;
  periodoId: string;
  anio: number;
  mes: number;
  estadoPeriodo: string;
  modalidad: ModalidadGas;
  cuotaUsd: number;
};

export type CuotaGasPendiente = {
  cuotaGasId: string;
  aptoId: string;
  aptoCodigo: string;
  periodoGasId: string;
  montoUsd: number;
  pagadoUsd: number;
  pendienteUsd: number;
};

export type MetodoPagoGas = "transferencia" | "efectivo";

export const METODOS_PAGO_GAS: Array<{ value: MetodoPagoGas; label: string }> = [
  { value: "transferencia", label: "Transferencia bancaria" },
  { value: "efectivo", label: "Efectivo" },
];

export const MODALIDAD_GAS_LABELS: Record<ModalidadGas, string> = {
  fija_usd: "Cuota fija USD",
  consumo_prorrateado: "Consumo del edificio prorrateado",
  manual: "Monto manual",
};

export const ESTADO_CUOTA_LABELS: Record<string, string> = {
  pendiente: "Pendiente",
  parcial: "Parcial",
  pagada: "Pagada",
  exenta: "Exenta",
  cuenta_por_cobrar: "Cuenta por cobrar",
};

export const CLASIFICACION_GAS_LABELS: Record<string, string> = {
  banco: "Banco",
  efectivo: "Efectivo",
  cuenta_por_cobrar: "Cuenta por cobrar",
  pendiente: "Pendiente",
};

export type ResumenGas = {
  cuotas: number;
  totalUsd: number;
  pagadoUsd: number;
  bancoUsd: number;
  efectivoUsd: number;
  cuentaPorCobrarUsd: number;
  pendienteUsd: number;
  totalBs: number;
  bancoBs: number;
  efectivoBs: number;
  cuentaPorCobrarBs: number;
  pagadas: number;
  pendientes: number;
};

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function resumenGas(rows: CuotaGasReporteRow[]): ResumenGas {
  let total = 0;
  let pagado = 0;
  let banco = 0;
  let efectivo = 0;
  let pendiente = 0;
  let cuentaPorCobrar = 0;
  let totalBs = 0;
  let bancoBs = 0;
  let efectivoBs = 0;
  let cuentaPorCobrarBs = 0;
  let pagadas = 0;

  for (const row of rows) {
    const monto = Number(row.monto_usd ?? 0);
    const pag = Number(row.pagado_usd ?? 0);
    const pend = Number(row.pendiente_usd ?? 0);
    const bs = Number(row.monto_bs ?? 0);
    total += monto;
    pagado += pag;
    pendiente += pend;
    totalBs += bs;
    if (row.clasificacion === "banco") {
      banco += pag;
      bancoBs += bs;
    }
    if (row.clasificacion === "efectivo") {
      efectivo += pag;
      efectivoBs += bs;
    }
    if (row.clasificacion === "cuenta_por_cobrar") {
      cuentaPorCobrar += pend;
      cuentaPorCobrarBs += bs;
    }
    if (row.estado === "pagada") pagadas += 1;
  }

  return {
    cuotas: rows.length,
    totalUsd: round2(total),
    pagadoUsd: round2(pagado),
    bancoUsd: round2(banco),
    efectivoUsd: round2(efectivo),
    cuentaPorCobrarUsd: round2(cuentaPorCobrar),
    pendienteUsd: round2(pendiente),
    totalBs: round2(totalBs),
    bancoBs: round2(bancoBs),
    efectivoBs: round2(efectivoBs),
    cuentaPorCobrarBs: round2(cuentaPorCobrarBs),
    pagadas,
    pendientes: rows.length - pagadas,
  };
}

export function decimalToInput(
  value: number | string | null | undefined,
  decimals: number,
): string {
  if (value == null || value === "") return "";
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) return "";
  return parsed.toFixed(decimals);
}
