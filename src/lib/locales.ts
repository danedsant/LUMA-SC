import type { Database } from "@/types/db";

export type EstadoCuota = Database["public"]["Enums"]["estado_cuota"];

export type LocalReporteRow =
  Database["public"]["Views"]["v_locales_reporte"]["Row"];

export type PagoLocalRow = Pick<
  Database["public"]["Tables"]["pagos"]["Row"],
  | "id"
  | "local_id"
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

export type PeriodoLocalOption = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
};

export type CuotaLocalPendiente = {
  cuotaLocalId: string;
  localId: string;
  localNombre: string;
  periodoId: string;
  cuotaUsd: number;
  pagadoUsd: number;
  pendienteUsd: number;
};

export type MetodoPagoLocal = "transferencia" | "efectivo";

export const METODOS_PAGO_LOCAL: Array<{
  value: MetodoPagoLocal;
  label: string;
}> = [
  { value: "transferencia", label: "Transferencia bancaria" },
  { value: "efectivo", label: "Efectivo" },
];

export const ESTADO_CUOTA_LABELS: Record<string, string> = {
  pendiente: "Pendiente",
  parcial: "Parcial",
  pagada: "Pagada",
  exenta: "Exenta",
  cuenta_por_cobrar: "Cuenta por cobrar",
};

export const ESTADO_CONTRATO_LABELS: Record<EstadoContrato, string> = {
  vigente: "Vigente",
  por_vencer: "Por vencer",
  vencido: "Vencido",
  sin_fecha: "Sin fecha",
};

export type EstadoContrato = "vigente" | "por_vencer" | "vencido" | "sin_fecha";

const DIA_MS = 24 * 60 * 60 * 1000;

export function estadoContrato(
  fin: string | null,
  hoy: string,
): EstadoContrato {
  if (!fin) return "sin_fecha";
  const finDate = new Date(`${fin}T00:00:00Z`);
  const hoyDate = new Date(`${hoy}T00:00:00Z`);
  if (Number.isNaN(finDate.getTime()) || Number.isNaN(hoyDate.getTime())) {
    return "sin_fecha";
  }
  if (finDate.getTime() < hoyDate.getTime()) return "vencido";
  const diasRestantes = Math.round(
    (finDate.getTime() - hoyDate.getTime()) / DIA_MS,
  );
  if (diasRestantes <= 60) return "por_vencer";
  return "vigente";
}

export function contratoExcedeUnAnio(inicio: string, fin: string): boolean {
  const inicioDate = new Date(`${inicio}T00:00:00Z`);
  if (Number.isNaN(inicioDate.getTime())) return false;
  const limite = new Date(inicioDate);
  limite.setUTCFullYear(limite.getUTCFullYear() + 1);
  const finDate = new Date(`${fin}T00:00:00Z`);
  if (Number.isNaN(finDate.getTime())) return false;
  return finDate.getTime() > limite.getTime();
}

export function pagoVencido(
  estado: string | null,
  fechaLimite: string | null,
  hoy: string,
): boolean {
  if (!fechaLimite) return false;
  if (estado !== "pendiente" && estado !== "parcial") return false;
  return fechaLimite < hoy;
}

export type ResumenLocales = {
  cuotas: number;
  totalUsd: number;
  pagadoUsd: number;
  pendienteUsd: number;
  totalBs: number;
  bancoBs: number;
  efectivoBs: number;
  pagadas: number;
  pendientes: number;
};

function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function resumenLocales(rows: LocalReporteRow[]): ResumenLocales {
  let total = 0;
  let pagado = 0;
  let pendiente = 0;
  let totalBs = 0;
  let bancoBs = 0;
  let efectivoBs = 0;
  let pagadas = 0;

  for (const row of rows) {
    total += Number(row.cuota_usd ?? 0);
    pagado += Number(row.pagado_usd ?? 0);
    pendiente += Number(row.pendiente_usd ?? 0);
    totalBs += Number(row.monto_bs ?? 0);
    bancoBs += Number(row.pagado_banco_bs ?? 0);
    efectivoBs += Number(row.pagado_efectivo_bs ?? 0);
    if (row.estado === "pagada") pagadas += 1;
  }

  return {
    cuotas: rows.length,
    totalUsd: round2(total),
    pagadoUsd: round2(pagado),
    pendienteUsd: round2(pendiente),
    totalBs: round2(totalBs),
    bancoBs: round2(bancoBs),
    efectivoBs: round2(efectivoBs),
    pagadas,
    pendientes: rows.length - pagadas,
  };
}
