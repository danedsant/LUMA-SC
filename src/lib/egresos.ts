import type { Database } from "@/types/db";

export type Cuenta = Database["public"]["Enums"]["cuenta"];
export type ImputacionEgreso = Database["public"]["Enums"]["imputacion_egreso"];

export type EgresoRow = Database["public"]["Tables"]["egresos"]["Row"];
export type OtroIngresoRow =
  Database["public"]["Tables"]["otros_ingresos"]["Row"];
export type MovimientoBancoRow =
  Database["public"]["Tables"]["movimientos_banco"]["Row"];

export type FinanzasReporteRow =
  Database["public"]["Views"]["v_finanzas_reporte"]["Row"];
export type LocalesSaldoRow =
  Database["public"]["Views"]["v_locales_saldo"]["Row"];
export type ConciliacionRow =
  Database["public"]["Views"]["v_conciliacion"]["Row"];

export type PagoConciliacion = Pick<
  Database["public"]["Tables"]["pagos"]["Row"],
  | "id"
  | "concepto"
  | "monto_bs"
  | "monto_usd"
  | "fecha_pago"
  | "referencia"
  | "local_id"
  | "apto_id"
>;

export const CUENTA_LABELS: Record<Cuenta, string> = {
  condominio: "Condominio",
  locales: "Locales (eventos)",
  gas: "Gas",
};

export const CUENTA_OPTIONS: Array<{ value: Cuenta; label: string }> = [
  { value: "condominio", label: "Condominio" },
  { value: "locales", label: "Locales (eventos)" },
  { value: "gas", label: "Gas" },
];

export const IMPUTACION_EGRESO_LABELS: Record<ImputacionEgreso, string> = {
  recibo_condominio: "Recibo de condominio",
  cuenta_locales: "Cuenta de locales",
  cuenta_gas: "Cuenta de gas",
  fuera_recibo: "Fuera del recibo",
};

export const IMPUTACION_EGRESO_OPTIONS: Array<{
  value: ImputacionEgreso;
  label: string;
}> = [
  { value: "recibo_condominio", label: "Recibo de condominio" },
  { value: "cuenta_locales", label: "Cuenta de locales" },
  { value: "cuenta_gas", label: "Cuenta de gas" },
  { value: "fuera_recibo", label: "Fuera del recibo" },
];

export const TIPO_EGRESO_LABELS: Record<string, string> = {
  fijo: "Fijo",
  variable: "Variable",
  nomina: "Nómina",
  servicio: "Servicio",
  compra: "Compra",
  gasto: "Gasto",
  mantenimiento: "Mantenimiento",
  interno: "Interno",
  comision: "Comisión",
  provision: "Provisión",
  otro: "Otro",
};

export const TIPO_EGRESO_OPTIONS: Array<{ value: string; label: string }> = [
  { value: "fijo", label: "Fijo" },
  { value: "variable", label: "Variable / eventual" },
  { value: "nomina", label: "Nómina" },
  { value: "servicio", label: "Servicio" },
  { value: "compra", label: "Compra" },
  { value: "gasto", label: "Gasto" },
  { value: "mantenimiento", label: "Mantenimiento" },
  { value: "interno", label: "Interno" },
  { value: "comision", label: "Comisión" },
  { value: "provision", label: "Provisión" },
  { value: "otro", label: "Otro" },
];

export const CONCEPTO_PAGO_CUENTA: Record<string, string> = {
  condominio: "Condominio",
  especial: "Especial",
  gas: "Gas",
  local: "Local",
};

export type PeriodoEgresoOption = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
};

export type PagoOpcion = {
  id: string;
  label: string;
};
