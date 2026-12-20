export type MetodoPagoCondominio =
  | "transferencia"
  | "efectivo"
  | "cruce"
  | "otro";

export const METODOS_PAGO_CONDOMINIO: Array<{
  value: MetodoPagoCondominio;
  label: string;
}> = [
  { value: "transferencia", label: "Transferencia bancaria" },
  { value: "efectivo", label: "Efectivo" },
  { value: "cruce", label: "Cruce de cuentas" },
  { value: "otro", label: "Otro" },
];

export const COMPROBANTE_MAX_BYTES = 5 * 1024 * 1024;

export const COMPROBANTE_MIME_EXTENSIONS: Record<string, string> = {
  "application/pdf": "pdf",
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

export type ReciboPendientePago = {
  id: string;
  aptoId: string;
  periodoId: string;
  anio: number;
  mes: number;
  fechaLimite: string | null;
  saldoActualUsd: number;
  provisional: boolean;
};

export type AptoPagoOption = {
  id: string;
  codigo: string;
};

export type PeriodoPagoOption = {
  id: string;
  anio: number;
  mes: number;
  estado: string;
};

export function fechaHoyCaracas(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Caracas",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

function parseScaledDecimal(
  value: string,
  scale: number,
  maxIntegerDigits: number,
): number | null {
  const normalized = value.trim().replace(",", ".");
  if (!normalized) return null;
  const pattern = new RegExp(
    `^\\d{1,${maxIntegerDigits}}(?:\\.\\d{1,${scale}})?$`,
  );
  if (!pattern.test(normalized)) return null;
  const [integerPart, decimalPart = ""] = normalized.split(".");
  const padded = decimalPart.padEnd(scale, "0").slice(0, scale);
  const result = Number(integerPart) * 10 ** scale + Number(padded || "0");
  return Number.isSafeInteger(result) ? result : null;
}

export function parseMontoBsCents(value: string): number | null {
  return parseScaledDecimal(value, 2, 12);
}

export function parseTasaBcvUnits(value: string): number | null {
  return parseScaledDecimal(value, 4, 8);
}

export function parseUsdCents(value: string): number | null {
  return parseScaledDecimal(value, 2, 10);
}

const MAX_SAFE_BIGINT = BigInt(Number.MAX_SAFE_INTEGER);

export function calcUsdCents(
  montoBsCents: number,
  tasaBcvUnits: number,
): number | null {
  if (montoBsCents <= 0 || tasaBcvUnits <= 0) return null;
  const shift = BigInt(10000);
  const two = BigInt(2);
  const zero = BigInt(0);
  const numerator = BigInt(montoBsCents) * shift;
  const denominator = BigInt(tasaBcvUnits);
  const cents = (numerator * two + denominator) / (denominator * two);
  if (cents <= zero || cents > MAX_SAFE_BIGINT) return null;
  return Number(cents);
}

export function usdFromCents(cents: number): number {
  return cents / 100;
}

export function centsToInput(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function normalizeUsdCents(value: number | string | null): number {
  if (value == null || value === "") return 0;
  return Math.max(0, Math.round(Number(value) * 100));
}

export function compareRecibosPorAntiguedad(
  a: ReciboPendientePago,
  b: ReciboPendientePago,
): number {
  if (a.anio !== b.anio) return a.anio - b.anio;
  if (a.mes !== b.mes) return a.mes - b.mes;
  return a.id.localeCompare(b.id);
}

export function buildAutoAllocation(
  recibos: ReciboPendientePago[],
  usdCents: number | null,
): Record<string, string> {
  const result: Record<string, string> = {};
  if (usdCents == null || usdCents <= 0) return result;

  let remaining = usdCents;
  for (const recibo of [...recibos].sort(compareRecibosPorAntiguedad)) {
    if (remaining <= 0) break;
    const saldoCents = normalizeUsdCents(recibo.saldoActualUsd);
    if (saldoCents <= 0) continue;
    const applied = Math.min(remaining, saldoCents);
    result[recibo.id] = centsToInput(applied);
    remaining -= applied;
  }
  return result;
}

export function parseReferencias(input: string): {
  values: string[];
  error?: string;
} {
  const values = Array.from(
    new Set(
      input
        .split(/[\n,;]+/)
        .map((value) => value.replace(/\s+/g, " ").trim())
        .filter(Boolean),
    ),
  );

  if (values.length > 5) {
    return {
      values,
      error: "Puedes ingresar como máximo cinco referencias.",
    };
  }
  if (values.some((value) => value.length > 80)) {
    return {
      values,
      error: "Cada referencia puede tener hasta 80 caracteres.",
    };
  }
  if (values.join(" · ").length > 300) {
    return { values, error: "Las referencias son demasiado largas." };
  }
  return { values };
}
