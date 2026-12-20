"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  fechaHoyCaracas,
  parseMontoBsCents,
  parseTasaBcvUnits,
  parseUsdCents,
} from "@/lib/cobranza-pagos";
import { createClient } from "@/lib/supabase/server";

export type EgresoFormState = { error?: string };
export type OtroIngresoFormState = { error?: string };
export type MovimientoFormState = { error?: string };

const uuidSchema = z.string().uuid({ error: "Identificador no válido." });

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return {
      ok: false as const,
      error: "Tu sesión expiró. Vuelve a iniciar sesión.",
    };
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol, activo")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo || perfil.rol !== "ADMIN") {
    return {
      ok: false as const,
      error: "Solo un administrador puede gestionar los egresos.",
    };
  }

  return { ok: true as const, supabase };
}

const ERROR_PREFIJOS = [
  "Solo un administrador",
  "La clave de idempotencia",
  "Selecciona ",
  "El periodo seleccionado",
  "Solo se pueden registrar",
  "Ingresa ",
  "La descripción",
  "La factura",
  "El proveedor",
  "La observación",
  "La fecha del",
  "El monto",
  "El egreso debe",
  "El ingreso debe",
  "El concepto",
  "La referencia",
  "El pago seleccionado",
  "El movimiento seleccionado",
  "El saldo bancario",
  "La tasa",
];

function mensajeError(
  code: string | undefined,
  message: string,
  fallback: string,
): string {
  if (
    (code === "P0001" || code === "42501") &&
    ERROR_PREFIJOS.some((prefijo) => message.startsWith(prefijo))
  ) {
    return message;
  }
  if (code === "23505") {
    return "Ya existe un registro con los mismos datos.";
  }
  return fallback;
}

function redirectConAviso(
  periodoId: string,
  guardado: string,
  idempotente: boolean,
): never {
  const query = new URLSearchParams({ periodo: periodoId, guardado });
  if (idempotente) query.set("reintento", "1");
  redirect(`/panel/egresos?${query.toString()}`);
}

const egresoSchema = z.object({
  idempotencyKey: z.uuid({
    error: "El formulario expiró. Recarga la página e inténtalo de nuevo.",
  }),
  periodoId: z.uuid({ error: "Selecciona un periodo válido." }),
  cuentaOrigen: z.enum(["condominio", "locales", "gas"], {
    error: "Selecciona una cuenta válida.",
  }),
  imputadoA: z.enum(
    ["recibo_condominio", "cuenta_locales", "cuenta_gas", "fuera_recibo"],
    { error: "Selecciona una imputación válida." },
  ),
  tipo: z.string().trim().min(1, { error: "Selecciona un tipo de egreso." }),
  descripcion: z
    .string()
    .trim()
    .min(1, { error: "Ingresa la descripción del egreso." })
    .max(500, { error: "La descripción no puede superar 500 caracteres." }),
  factura: z
    .string()
    .trim()
    .max(200, { error: "La factura o referencia es demasiado larga." }),
  fecha: z.string().trim().max(10),
  montoBs: z.string().max(20),
  tasa: z.string().max(20),
  montoUsd: z.string().max(20),
  proveedor: z.string().trim().max(200),
  observacion: z.string().trim().max(1000),
});

export async function registrarEgreso(
  _prevState: EgresoFormState,
  formData: FormData,
): Promise<EgresoFormState> {
  const parsed = egresoSchema.safeParse({
    idempotencyKey: String(formData.get("idempotencyKey") ?? "").trim(),
    periodoId: String(formData.get("periodoId") ?? "").trim(),
    cuentaOrigen: String(formData.get("cuentaOrigen") ?? "").trim(),
    imputadoA: String(formData.get("imputadoA") ?? "").trim(),
    tipo: String(formData.get("tipo") ?? "").trim(),
    descripcion: String(formData.get("descripcion") ?? "").trim(),
    factura: String(formData.get("factura") ?? "").trim(),
    fecha: String(formData.get("fecha") ?? "").trim(),
    montoBs: String(formData.get("montoBs") ?? "").trim(),
    tasa: String(formData.get("tasa") ?? "").trim(),
    montoUsd: String(formData.get("montoUsd") ?? "").trim(),
    proveedor: String(formData.get("proveedor") ?? "").trim(),
    observacion: String(formData.get("observacion") ?? "").trim(),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos del egreso.",
    };
  }
  const data = parsed.data;
  const today = fechaHoyCaracas();

  const montoBsCents = data.montoBs === "" ? 0 : parseMontoBsCents(data.montoBs);
  if (montoBsCents == null || montoBsCents < 0) {
    return {
      error:
        "Ingresa un monto en bolívares válido, con hasta dos decimales.",
    };
  }

  let tasaUnits: number | null = null;
  if (data.tasa !== "") {
    tasaUnits = parseTasaBcvUnits(data.tasa);
    if (tasaUnits == null || tasaUnits <= 0) {
      return {
        error: "Ingresa una tasa válida, con hasta cuatro decimales.",
      };
    }
  }

  let montoUsdCents: number | null = null;
  if (data.montoUsd !== "") {
    montoUsdCents = parseUsdCents(data.montoUsd);
    if (montoUsdCents == null || montoUsdCents < 0) {
      return {
        error:
          "Ingresa un monto en dólares válido, con hasta dos decimales.",
      };
    }
  }

  let fecha: string | null = null;
  if (data.fecha !== "") {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data.fecha)) {
      return { error: "Ingresa una fecha válida." };
    }
    if (data.fecha > today) {
      return { error: "La fecha del egreso no puede estar en el futuro." };
    }
    fecha = data.fecha;
  }

  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const { data: rpcData, error } = await guard.supabase.rpc(
    "fn_registrar_egreso",
    {
      p_idempotency_key: data.idempotencyKey,
      p_periodo_id: data.periodoId,
      p_cuenta_origen: data.cuentaOrigen,
      p_imputado_a: data.imputadoA,
      p_tipo: data.tipo,
      p_descripcion: data.descripcion,
      p_factura: data.factura,
      p_fecha: fecha,
      p_monto_bs: montoBsCents / 100,
      p_tasa: tasaUnits == null ? null : tasaUnits / 10000,
      p_monto_usd: montoUsdCents == null ? null : montoUsdCents / 100,
      p_proveedor: data.proveedor,
      p_observacion: data.observacion,
    },
  );

  if (error) {
    console.error(
      "No se pudo registrar el egreso:",
      error.code ?? "sin-codigo",
      error.message,
    );
    return {
      error: mensajeError(
        error.code,
        error.message,
        "No se pudo registrar el egreso. Inténtalo de nuevo.",
      ),
    };
  }

  const resultado =
    rpcData && typeof rpcData === "object" && !Array.isArray(rpcData)
      ? (rpcData as { egreso_id?: unknown; idempotente?: unknown })
      : null;
  if (!resultado || typeof resultado.egreso_id !== "string") {
    return {
      error: "No se pudo confirmar el registro del egreso. Inténtalo de nuevo.",
    };
  }

  revalidatePath("/panel/egresos");
  redirectConAviso(
    data.periodoId,
    "egreso",
    resultado.idempotente === true,
  );
}

const otroIngresoSchema = z.object({
  idempotencyKey: z.uuid({
    error: "El formulario expiró. Recarga la página e inténtalo de nuevo.",
  }),
  periodoId: z.uuid({ error: "Selecciona un periodo válido." }),
  cuenta: z.enum(["condominio", "locales", "gas"], {
    error: "Selecciona una cuenta válida.",
  }),
  concepto: z
    .string()
    .trim()
    .min(1, { error: "Ingresa el concepto del ingreso." })
    .max(500, { error: "El concepto no puede superar 500 caracteres." }),
  montoBs: z.string().max(20),
  tasa: z.string().max(20),
  montoUsd: z.string().max(20),
  fecha: z.iso.date({ error: "Ingresa una fecha válida." }),
  referencia: z
    .string()
    .trim()
    .max(300, { error: "La referencia es demasiado larga." }),
});

export async function registrarOtroIngreso(
  _prevState: OtroIngresoFormState,
  formData: FormData,
): Promise<OtroIngresoFormState> {
  const parsed = otroIngresoSchema.safeParse({
    idempotencyKey: String(formData.get("idempotencyKey") ?? "").trim(),
    periodoId: String(formData.get("periodoId") ?? "").trim(),
    cuenta: String(formData.get("cuenta") ?? "").trim(),
    concepto: String(formData.get("concepto") ?? "").trim(),
    montoBs: String(formData.get("montoBs") ?? "").trim(),
    tasa: String(formData.get("tasa") ?? "").trim(),
    montoUsd: String(formData.get("montoUsd") ?? "").trim(),
    fecha: String(formData.get("fecha") ?? "").trim(),
    referencia: String(formData.get("referencia") ?? "").trim(),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos del ingreso.",
    };
  }
  const data = parsed.data;
  const today = fechaHoyCaracas();

  if (data.fecha > today) {
    return { error: "La fecha del ingreso no puede estar en el futuro." };
  }

  const montoBsCents = data.montoBs === "" ? 0 : parseMontoBsCents(data.montoBs);
  if (montoBsCents == null || montoBsCents < 0) {
    return {
      error: "Ingresa un monto en bolívares válido, con hasta dos decimales.",
    };
  }

  let tasaUnits: number | null = null;
  if (data.tasa !== "") {
    tasaUnits = parseTasaBcvUnits(data.tasa);
    if (tasaUnits == null || tasaUnits <= 0) {
      return { error: "Ingresa una tasa válida, con hasta cuatro decimales." };
    }
  }

  let montoUsdCents: number | null = null;
  if (data.montoUsd !== "") {
    montoUsdCents = parseUsdCents(data.montoUsd);
    if (montoUsdCents == null || montoUsdCents < 0) {
      return {
        error: "Ingresa un monto en dólares válido, con hasta dos decimales.",
      };
    }
  }

  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const { data: rpcData, error } = await guard.supabase.rpc(
    "fn_registrar_otro_ingreso",
    {
      p_idempotency_key: data.idempotencyKey,
      p_periodo_id: data.periodoId,
      p_cuenta: data.cuenta,
      p_concepto: data.concepto,
      p_monto_bs: montoBsCents / 100,
      p_tasa: tasaUnits == null ? null : tasaUnits / 10000,
      p_monto_usd: montoUsdCents == null ? null : montoUsdCents / 100,
      p_fecha: data.fecha,
      p_referencia: data.referencia,
    },
  );

  if (error) {
    console.error(
      "No se pudo registrar el otro ingreso:",
      error.code ?? "sin-codigo",
      error.message,
    );
    return {
      error: mensajeError(
        error.code,
        error.message,
        "No se pudo registrar el ingreso. Inténtalo de nuevo.",
      ),
    };
  }

  const resultado =
    rpcData && typeof rpcData === "object" && !Array.isArray(rpcData)
      ? (rpcData as { ingreso_id?: unknown; idempotente?: unknown })
      : null;
  if (!resultado || typeof resultado.ingreso_id !== "string") {
    return {
      error: "No se pudo confirmar el registro del ingreso. Inténtalo de nuevo.",
    };
  }

  revalidatePath("/panel/egresos");
  redirectConAviso(
    data.periodoId,
    "ingreso",
    resultado.idempotente === true,
  );
}

const movimientoSchema = z.object({
  idempotencyKey: z.uuid({
    error: "El formulario expiró. Recarga la página e inténtalo de nuevo.",
  }),
  periodoId: z.uuid({ error: "Selecciona un periodo válido." }),
  cuenta: z.enum(["condominio", "locales", "gas"], {
    error: "Selecciona una cuenta válida.",
  }),
  fecha: z.iso.date({ error: "Ingresa una fecha válida." }),
  descripcion: z
    .string()
    .trim()
    .max(500, { error: "La descripción no puede superar 500 caracteres." }),
  referencia: z
    .string()
    .trim()
    .max(300, { error: "La referencia es demasiado larga." }),
  montoBs: z.string().max(20),
  tasa: z.string().max(20),
  montoUsd: z.string().max(20),
  saldoBanco: z.string().max(20),
  pagoId: z.string().trim().max(40),
});

export async function registrarMovimientoBanco(
  _prevState: MovimientoFormState,
  formData: FormData,
): Promise<MovimientoFormState> {
  const parsed = movimientoSchema.safeParse({
    idempotencyKey: String(formData.get("idempotencyKey") ?? "").trim(),
    periodoId: String(formData.get("periodoId") ?? "").trim(),
    cuenta: String(formData.get("cuenta") ?? "").trim(),
    fecha: String(formData.get("fecha") ?? "").trim(),
    descripcion: String(formData.get("descripcion") ?? "").trim(),
    referencia: String(formData.get("referencia") ?? "").trim(),
    montoBs: String(formData.get("montoBs") ?? "").trim(),
    tasa: String(formData.get("tasa") ?? "").trim(),
    montoUsd: String(formData.get("montoUsd") ?? "").trim(),
    saldoBanco: String(formData.get("saldoBanco") ?? "").trim(),
    pagoId: String(formData.get("pagoId") ?? "").trim(),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos del movimiento.",
    };
  }
  const data = parsed.data;
  const today = fechaHoyCaracas();

  if (data.fecha > today) {
    return {
      error: "La fecha del movimiento no puede estar en el futuro.",
    };
  }

  const montoBsCents = parseMontoBsCents(data.montoBs);
  if (montoBsCents == null || montoBsCents === 0) {
    return {
      error:
        "Ingresa un monto en bolívares válido, distinto de cero y con hasta dos decimales.",
    };
  }

  let tasaUnits: number | null = null;
  if (data.tasa !== "") {
    tasaUnits = parseTasaBcvUnits(data.tasa);
    if (tasaUnits == null || tasaUnits <= 0) {
      return { error: "Ingresa una tasa válida, con hasta cuatro decimales." };
    }
  }

  let montoUsdCents: number | null = null;
  if (data.montoUsd !== "") {
    montoUsdCents = parseUsdCents(data.montoUsd);
    if (montoUsdCents == null) {
      return {
        error: "Ingresa un monto en dólares válido, con hasta dos decimales.",
      };
    }
  }

  let saldoBancoCents: number | null = null;
  if (data.saldoBanco !== "") {
    saldoBancoCents = parseMontoBsCents(data.saldoBanco);
    if (saldoBancoCents == null) {
      return {
        error: "Ingresa un saldo bancario válido, con hasta dos decimales.",
      };
    }
  }

  let pagoId: string | null = null;
  if (data.pagoId !== "") {
    if (!uuidSchema.safeParse(data.pagoId).success) {
      return { error: "El pago seleccionado no es válido." };
    }
    pagoId = data.pagoId;
  }

  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const { data: rpcData, error } = await guard.supabase.rpc(
    "fn_registrar_movimiento_banco",
    {
      p_idempotency_key: data.idempotencyKey,
      p_cuenta: data.cuenta,
      p_fecha: data.fecha,
      p_descripcion: data.descripcion,
      p_referencia: data.referencia,
      p_monto_bs: montoBsCents / 100,
      p_tasa: tasaUnits == null ? null : tasaUnits / 10000,
      p_monto_usd: montoUsdCents == null ? null : montoUsdCents / 100,
      p_pago_id: pagoId,
      p_saldo_banco: saldoBancoCents == null ? null : saldoBancoCents / 100,
    },
  );

  if (error) {
    console.error(
      "No se pudo registrar el movimiento bancario:",
      error.code ?? "sin-codigo",
      error.message,
    );
    return {
      error: mensajeError(
        error.code,
        error.message,
        "No se pudo registrar el movimiento. Inténtalo de nuevo.",
      ),
    };
  }

  const resultado =
    rpcData && typeof rpcData === "object" && !Array.isArray(rpcData)
      ? (rpcData as { movimiento_id?: unknown; idempotente?: unknown })
      : null;
  if (!resultado || typeof resultado.movimiento_id !== "string") {
    return {
      error:
        "No se pudo confirmar el registro del movimiento. Inténtalo de nuevo.",
    };
  }

  revalidatePath("/panel/egresos");
  redirectConAviso(
    data.periodoId,
    "movimiento",
    resultado.idempotente === true,
  );
}

export async function conciliarMovimiento(formData: FormData): Promise<void> {
  const guard = await requireAdmin();
  if (!guard.ok) redirect("/panel/egresos?fallo=permiso");

  const periodoId = String(formData.get("periodoId") ?? "").trim();
  const movimientoId = String(formData.get("movimientoId") ?? "").trim();
  const pagoIdRaw = String(formData.get("pagoId") ?? "").trim();
  const volver = uuidSchema.safeParse(periodoId).success
    ? `periodo=${encodeURIComponent(periodoId)}&`
    : "";

  if (
    !uuidSchema.safeParse(movimientoId).success ||
    (pagoIdRaw !== "" && !uuidSchema.safeParse(pagoIdRaw).success)
  ) {
    redirect(`/panel/egresos?${volver}fallo=conciliar`);
  }

  const { error } = await guard.supabase.rpc("fn_conciliar_movimiento", {
    p_movimiento_id: movimientoId,
    p_pago_id: pagoIdRaw === "" ? null : pagoIdRaw,
  });

  if (error) {
    console.error(
      "No se pudo conciliar el movimiento:",
      error.code ?? "sin-codigo",
      error.message,
    );
    redirect(`/panel/egresos?${volver}fallo=conciliar`);
  }

  revalidatePath("/panel/egresos");
  redirect(`/panel/egresos?${volver}guardado=conciliacion`);
}
