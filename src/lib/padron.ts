export const TIPO_APTO_LABELS: Record<string, string> = {
  apartamento: "Apartamento",
  planta_baja: "Planta baja",
};

export const ESTADO_APTO_LABELS: Record<string, string> = {
  ocupado: "Ocupado",
  vacio: "Vacío",
};

export const ROL_CONTACTO_LABELS: Record<string, string> = {
  propietario: "Propietario",
  inquilino: "Inquilino",
  contacto: "Contacto",
};

export const ALICUOTA_BALCON = 0.00998545;
export const ALICUOTA_SIN_BALCON = 0.00982140;

export type AptoRow = {
  id: string;
  codigo: string;
  piso: number;
  tipo: string;
  balcon: boolean;
  alicuota: number;
  estado: string;
  activo: boolean;
  servicio_gas: boolean;
};

export type PersonaRow = {
  cedula: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
};

export type VinculoRow = {
  id: string;
  apto_id: string;
  cedula: string;
  rol: string;
  es_titular: boolean;
  vigente_desde: string;
  vigente_hasta: string | null;
};

export type LocalRow = {
  id: string;
  nombre: string;
  cuota_usd: number;
  encargado: string | null;
  telefono: string | null;
  contrato_inicio: string | null;
  contrato_fin: string | null;
  activo: boolean;
};

export type PerfilRow = {
  auth_uid: string;
  usuario: string | null;
  rol: string;
  apto_id: string | null;
  activo: boolean;
  debe_cambiar_password: boolean;
  seguridad_configurada: boolean;
};

export function alicuotaParaApto(balcon: boolean, tipo: string): number {
  if (tipo === "planta_baja") return ALICUOTA_SIN_BALCON;
  return balcon ? ALICUOTA_BALCON : ALICUOTA_SIN_BALCON;
}

export function normalizarCodigoApto(value: string): string {
  return value.trim().toUpperCase().replace(/\s+/g, "");
}

export function parseFechaOpcional(value: string): string | null {
  const trimmed = value.trim();
  return trimmed === "" ? null : trimmed;
}

export function parseMoney2(value: string): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!/^\d{1,12}(\.\d{1,2})?$/.test(normalized)) return null;
  const number = Number(normalized);
  if (!Number.isFinite(number) || number < 0) return null;
  return Math.round(number * 100) / 100;
}
