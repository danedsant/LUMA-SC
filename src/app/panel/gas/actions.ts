"use server";

import { createHash } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  COMPROBANTE_MAX_BYTES,
  COMPROBANTE_MIME_EXTENSIONS,
  calcUsdCents,
  fechaHoyCaracas,
  parseMontoBsCents,
  parseTasaBcvUnits,
  parseUsdCents,
  type MetodoPagoCondominio,
} from "@/lib/cobranza-pagos";
import { createClient } from "@/lib/supabase/server";

export type ConfigPeriodoState = { error?: string };
export type RegistrarPagoGasState = { error?: string };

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
      error: "Solo un administrador puede gestionar el gas.",
    };
  }

  return { ok: true as const, supabase };
}

function parseOpcionalDecimal(
  raw: string,
  parser: (value: string) => number | null,
): number | null | undefined {
  const value = raw.trim();
  if (value === "") return null;
  const parsed = parser(value);
  return parsed == null ? undefined : parsed;
}

function mensajeErrorConfig(code: string | undefined, message: string): string {
  const prefijos = [
    "Solo un administrador",
    "Selecciona un periodo",
    "Selecciona la modalidad",
    "La cuota en dólares",
    "La tarifa por litro",
    "Los litros",
    "El flete",
    "El total de la factura",
    "Ingresa la cuota fija",
    "Ingresa la tarifa por litro",
    "Ingresa los litros",
    "El periodo seleccionado",
  ];
  if (
    (code === "P0001" || code === "42501") &&
    prefijos.some((prefijo) => message.startsWith(prefijo))
  ) {
    return message;
  }
  return "No se pudo guardar la configuración de gas. Inténtalo de nuevo.";
}

export async function configurarPeriodoGas(
  _prevState: ConfigPeriodoState,
  formData: FormData,
): Promise<ConfigPeriodoState> {
  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const baseSchema = z.object({
    periodoId: uuidSchema,
    modalidad: z.enum(["fija_usd", "consumo_prorrateado", "manual"], {
      error: "Selecciona una modalidad válida.",
    }),
  });

  const parsedBase = baseSchema.safeParse({
    periodoId: String(formData.get("periodoId") ?? "").trim(),
    modalidad: String(formData.get("modalidad") ?? "").trim(),
  });
  if (!parsedBase.success) {
    return {
      error:
        parsedBase.error.issues[0]?.message ??
        "Revisa los datos de la configuración.",
    };
  }

  const cuota = parseOpcionalDecimal(
    String(formData.get("cuotaUsd") ?? ""),
    parseUsdCents,
  );
  const tarifa = parseOpcionalDecimal(
    String(formData.get("tarifaLitroUsd") ?? ""),
    parseTasaBcvUnits,
  );
  const litros = parseOpcionalDecimal(
    String(formData.get("litros") ?? ""),
    parseUsdCents,
  );
  const flete = parseOpcionalDecimal(
    String(formData.get("fleteBs") ?? ""),
    parseMontoBsCents,
  );
  const total = parseOpcionalDecimal(
    String(formData.get("totalFacturaBs") ?? ""),
    parseMontoBsCents,
  );

  if (cuota === undefined) {
    return {
      error: "Ingresa una cuota en dólares válida, con hasta dos decimales.",
    };
  }
  if (tarifa === undefined) {
    return {
      error: "Ingresa una tarifa por litro válida, con hasta cuatro decimales.",
    };
  }
  if (litros === undefined) {
    return { error: "Ingresa litros válidos, con hasta dos decimales." };
  }
  if (flete === undefined) {
    return {
      error: "Ingresa un flete en bolívares válido, con hasta dos decimales.",
    };
  }
  if (total === undefined) {
    return {
      error:
        "Ingresa un total de factura en bolívares válido, con hasta dos decimales.",
    };
  }

  const cuotaUsd = cuota == null ? 0 : cuota / 100;
  const tarifaLitroUsd = tarifa == null ? 0 : tarifa / 10000;
  const litrosValue = litros == null ? 0 : litros / 100;
  const fleteBs = flete == null ? 0 : flete / 100;
  const totalFacturaBs = total == null ? 0 : total / 100;

  if (parsedBase.data.modalidad === "fija_usd" && cuotaUsd <= 0) {
    return { error: "Ingresa la cuota fija en dólares." };
  }
  if (parsedBase.data.modalidad === "consumo_prorrateado") {
    if (tarifaLitroUsd <= 0) return { error: "Ingresa la tarifa por litro." };
    if (litrosValue <= 0) return { error: "Ingresa los litros consumidos." };
  }

  const { error } = await guard.supabase.rpc("fn_configurar_periodo_gas", {
    p_periodo_id: parsedBase.data.periodoId,
    p_modalidad: parsedBase.data.modalidad,
    p_cuota_usd: cuotaUsd,
    p_tarifa_litro_usd: tarifaLitroUsd,
    p_litros: litrosValue,
    p_flete_bs: fleteBs,
    p_total_factura_bs: totalFacturaBs,
  });

  if (error) {
    console.error(
      "No se pudo configurar el periodo de gas:",
      error.code ?? "sin-codigo",
      error.message,
    );
    return { error: mensajeErrorConfig(error.code, error.message) };
  }

  revalidatePath("/panel/gas");
  redirect(
    `/panel/gas?periodo=${encodeURIComponent(parsedBase.data.periodoId)}&guardado=config`,
  );
}

export async function generarCuotasGas(formData: FormData): Promise<void> {
  const guard = await requireAdmin();
  if (!guard.ok) redirect("/panel/gas?fallo=permiso");

  const periodoGasId = String(formData.get("periodoGasId") ?? "").trim();
  const periodoId = String(formData.get("periodoId") ?? "").trim();
  if (
    !uuidSchema.safeParse(periodoGasId).success ||
    !uuidSchema.safeParse(periodoId).success
  ) {
    redirect("/panel/gas?fallo=cuotas");
  }

  const { error } = await guard.supabase.rpc("fn_generar_cuotas_gas", {
    p_periodo_gas_id: periodoGasId,
  });

  if (error) {
    console.error(
      "No se pudieron generar las cuotas de gas:",
      error.code ?? "sin-codigo",
      error.message,
    );
    redirect(
      `/panel/gas?periodo=${encodeURIComponent(periodoId)}&fallo=cuotas`,
    );
  }

  revalidatePath("/panel/gas");
  redirect(
    `/panel/gas?periodo=${encodeURIComponent(periodoId)}&guardado=cuotas`,
  );
}

function mensajeErrorPago(code: string | undefined, message: string): string {
  const prefijos = [
    "Solo un administrador",
    "La clave de idempotencia",
    "El apartamento",
    "El periodo de gas",
    "Solo se pueden registrar pagos en periodos abiertos",
    "Ingresa ",
    "La fecha del pago",
    "El monto en dólares",
    "El método de pago",
    "La referencia",
    "Debes confirmar",
    "La observación",
    "La ruta del comprobante",
    "La cuota de gas",
    "El monto del pago excede",
  ];
  if (
    (code === "P0001" || code === "23505" || code === "42501") &&
    prefijos.some((prefijo) => message.startsWith(prefijo))
  ) {
    return message;
  }
  return "No se pudo registrar el pago de gas. Inténtalo de nuevo.";
}

function comprobarFirma(bytes: Uint8Array, mime: string): boolean {
  const startsWith = (signature: number[]): boolean =>
    signature.every((byte, index) => bytes[index] === byte);

  if (mime === "application/pdf") {
    return startsWith([0x25, 0x50, 0x44, 0x46, 0x2d]);
  }
  if (mime === "image/jpeg") {
    return startsWith([0xff, 0xd8, 0xff]);
  }
  if (mime === "image/png") {
    return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
  if (mime === "image/webp") {
    return (
      bytes.length >= 12 &&
      startsWith([0x52, 0x49, 0x46, 0x46]) &&
      bytes[8] === 0x57 &&
      bytes[9] === 0x45 &&
      bytes[10] === 0x42 &&
      bytes[11] === 0x50
    );
  }
  return false;
}

const pagoGasSchema = z.object({
  idempotencyKey: z.uuid({
    error: "El formulario expiró. Recarga la página e inténtalo de nuevo.",
  }),
  aptoId: z.uuid({ error: "Selecciona un apartamento válido." }),
  periodoGasId: z.uuid({ error: "Selecciona un periodo de gas válido." }),
  periodoId: z.uuid({ error: "El periodo no es válido." }),
  fechaPago: z.iso.date({ error: "Ingresa una fecha de pago válida." }),
  metodo: z.enum(["transferencia", "efectivo"], {
    error: "Selecciona un método de pago válido.",
  }),
  montoBs: z
    .string()
    .max(20, { error: "El monto en bolívares no es válido." }),
  tasaBcv: z.string().max(20, { error: "La tasa BCV no es válida." }),
  referencia: z
    .string()
    .max(300, { error: "La referencia es demasiado larga." }),
  observacion: z
    .string()
    .max(500, { error: "La observación no puede superar 500 caracteres." }),
  confirmoManual: z.boolean(),
});

export async function registrarPagoGas(
  _prevState: RegistrarPagoGasState,
  formData: FormData,
): Promise<RegistrarPagoGasState> {
  const parsed = pagoGasSchema.safeParse({
    idempotencyKey: String(formData.get("idempotencyKey") ?? "").trim(),
    aptoId: String(formData.get("aptoId") ?? "").trim(),
    periodoGasId: String(formData.get("periodoGasId") ?? "").trim(),
    periodoId: String(formData.get("periodoId") ?? "").trim(),
    fechaPago: String(formData.get("fechaPago") ?? "").trim(),
    metodo: String(formData.get("metodo") ?? "").trim(),
    montoBs: String(formData.get("montoBs") ?? "").trim(),
    tasaBcv: String(formData.get("tasaBcv") ?? "").trim(),
    referencia: String(formData.get("referencia") ?? "").trim(),
    observacion: String(formData.get("observacion") ?? "").trim(),
    confirmoManual: formData.get("confirmoManual") === "si",
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos del formulario.",
    };
  }

  const data = parsed.data;
  const metodo = data.metodo as MetodoPagoCondominio;

  if (data.fechaPago > fechaHoyCaracas()) {
    return { error: "La fecha del pago no puede estar en el futuro." };
  }

  const montoBsCents = parseMontoBsCents(data.montoBs);
  if (montoBsCents == null || montoBsCents <= 0) {
    return {
      error:
        "Ingresa un monto en bolívares válido, mayor que cero y con hasta dos decimales.",
    };
  }

  const tasaBcvUnits = parseTasaBcvUnits(data.tasaBcv);
  if (tasaBcvUnits == null || tasaBcvUnits <= 0) {
    return {
      error:
        "Ingresa una tasa BCV válida, mayor que cero y con hasta cuatro decimales.",
    };
  }

  const montoUsdCents = calcUsdCents(montoBsCents, tasaBcvUnits);
  if (montoUsdCents == null || montoUsdCents <= 0) {
    return { error: "El monto en dólares debe ser mayor que cero." };
  }

  const referencia = data.referencia.trim();
  const observacion = data.observacion.trim();

  if (metodo === "transferencia") {
    if (!referencia) {
      return {
        error: "Ingresa la referencia para pagos por transferencia.",
      };
    }
  } else {
    if (!data.confirmoManual) {
      return {
        error: "Debes confirmar la validación manual del pago en efectivo.",
      };
    }
    if (!observacion) {
      return { error: "Ingresa una observación para pagos en efectivo." };
    }
  }

  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };
  const supabase = guard.supabase;

  let comprobantePath: string | null = null;
  let comprobanteSubidoAhora = false;
  const comprobanteRaw = formData.get("comprobante");
  if (comprobanteRaw instanceof File && comprobanteRaw.size > 0) {
    if (comprobanteRaw.size > COMPROBANTE_MAX_BYTES) {
      return { error: "El comprobante no puede superar 5 MB." };
    }
    const mime = comprobanteRaw.type.toLowerCase();
    const extension = COMPROBANTE_MIME_EXTENSIONS[mime];
    if (!extension) {
      return { error: "El comprobante debe ser PDF, JPG, PNG o WebP." };
    }

    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await comprobanteRaw.arrayBuffer());
    } catch (error) {
      console.error(
        "No se pudo leer el comprobante de gas:",
        error instanceof Error ? error.message : String(error),
      );
      return { error: "No se pudo leer el comprobante. Inténtalo de nuevo." };
    }

    if (bytes.length === 0 || bytes.length > COMPROBANTE_MAX_BYTES) {
      return { error: "El comprobante no es válido o supera 5 MB." };
    }
    if (!comprobarFirma(bytes, mime)) {
      return {
        error:
          "El contenido del comprobante no corresponde al formato indicado.",
      };
    }

    const digest = createHash("sha256")
      .update(bytes)
      .digest("hex")
      .slice(0, 16);
    const path = `${data.aptoId}/${data.idempotencyKey}-${digest}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("comprobantes")
      .upload(path, bytes, {
        contentType: mime,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      const statusCode = String(uploadError.statusCode ?? "");
      const yaExiste =
        statusCode === "409" ||
        /already exists|duplicate/i.test(uploadError.message);
      if (!yaExiste) {
        console.error(
          "No se pudo subir el comprobante de gas:",
          uploadError.message,
        );
        return {
          error: "No se pudo subir el comprobante. Inténtalo de nuevo.",
        };
      }
    } else {
      comprobanteSubidoAhora = true;
    }
    comprobantePath = path;
  }

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "fn_registrar_pago_gas",
    {
      p_idempotency_key: data.idempotencyKey,
      p_apto_id: data.aptoId,
      p_periodo_gas_id: data.periodoGasId,
      p_monto_bs: montoBsCents / 100,
      p_tasa_bcv: tasaBcvUnits / 10000,
      p_fecha_pago: data.fechaPago,
      p_metodo: metodo,
      p_referencia: referencia,
      p_observacion: observacion,
      p_confirmo_manual: data.confirmoManual,
      p_comprobante_path: comprobantePath ?? "",
    },
  );

  if (rpcError) {
    if (comprobanteSubidoAhora && comprobantePath) {
      await supabase.storage
        .from("comprobantes")
        .remove([comprobantePath])
        .catch(() => undefined);
    }
    console.error(
      "No se pudo registrar el pago de gas:",
      rpcError.code ?? "sin-codigo",
      rpcError.message,
    );
    return { error: mensajeErrorPago(rpcError.code, rpcError.message) };
  }

  const resultado =
    rpcData && typeof rpcData === "object" && !Array.isArray(rpcData)
      ? (rpcData as { pago_id?: unknown; idempotente?: unknown })
      : null;
  if (!resultado || typeof resultado.pago_id !== "string") {
    return {
      error: "No se pudo confirmar el registro del pago. Revisa el gas.",
    };
  }

  revalidatePath("/panel/gas");
  revalidatePath("/panel/gas/pagos/nuevo");

  const query = new URLSearchParams({
    periodo: data.periodoId,
    pago: "registrado",
  });
  if (resultado.idempotente === true) {
    query.set("reintento", "1");
  }

  redirect(`/panel/gas?${query.toString()}`);
}
