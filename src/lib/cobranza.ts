import type { Database } from "@/types/db";

export type PeriodoCobranza = Pick<
  Database["public"]["Tables"]["periodos"]["Row"],
  "id" | "anio" | "mes" | "estado" | "observacion"
>;

export type RelacionCobranzaRow =
  Database["public"]["Views"]["v_relacion_cobranza"]["Row"];

export type MiEstadoCuentaRow = Pick<
  Database["public"]["Views"]["v_mi_estado_cuenta"]["Row"],
  | "recibo_id"
  | "apto_id"
  | "apto_codigo"
  | "periodo_id"
  | "anio"
  | "mes"
  | "fecha_limite"
  | "saldo_anterior_usd"
  | "cuota_usd"
  | "monto_ajustado_usd"
  | "motivo_ajuste"
  | "pagos_usd"
  | "saldo_actual_usd"
  | "provisional"
>;

export type MorosoRow = Database["public"]["Views"]["v_morosos"]["Row"];

export type PagoCobranzaRow = Pick<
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

const MESES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

export function formatPeriodo(anio: number, mes: number): string {
  const nombre = MESES[mes - 1];
  return nombre ? `${nombre} ${anio}` : `${mes}/${anio}`;
}

const tasaFormatter = new Intl.NumberFormat("es-VE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 4,
});

export function formatTasa(value: number | string | null | undefined): string {
  if (value == null || value === "") return "—";
  return tasaFormatter.format(Number(value));
}

export function sumNullable(
  values: Array<number | string | null | undefined>,
): number {
  const total = values.reduce<number>(
    (sum, value) => sum + (value == null ? 0 : Number(value)),
    0,
  );
  return Math.round(total * 100) / 100;
}

export const CONCEPTO_PAGO_LABELS: Record<string, string> = {
  condominio: "Condominio",
  gas: "Gas",
  local: "Local",
  especial: "Especial",
};

export const METODO_PAGO_LABELS: Record<string, string> = {
  transferencia: "Transferencia",
  efectivo: "Efectivo",
  cruce: "Cruce de cuentas",
  descuento: "Descuento",
  otro: "Otro",
};

export const CLASIFICACION_PAGO_LABELS: Record<string, string> = {
  banco: "Banco",
  efectivo: "Efectivo",
  cruce: "Cruce",
  extemporaneo: "Extemporáneo",
  cuenta_por_cobrar: "Cuenta por cobrar",
  pendiente: "Pendiente",
};

export const ESTADO_PAGO_LABELS: Record<string, string> = {
  pendiente: "Pendiente",
  validado: "Validado",
  rechazado: "Rechazado",
  devuelto: "Devuelto",
  sin_asignar: "Sin asignar",
};
