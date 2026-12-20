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
  parseReferencias,
  parseTasaBcvUnits,
  parseUsdCents,
  type MetodoPagoCondominio,
} from "@/lib/cobranza-pagos";
import { formatUsd } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

export type RegistrarPagoState = { error?: string };

const pagoSchema = z.object({
  idempotencyKey: z.uuid({
    error: "El formulario expiró. Recarga la página e inténtalo de nuevo.",
  }),
  aptoId: z.uuid({ error: "Selecciona un apartamento válido." }),
  periodoId: z.uuid({ error: "Selecciona un periodo válido." }),
  fechaPago: z.iso.date({ error: "Ingresa una fecha de pago válida." }),
  metodo: z.enum(["transferencia", "efectivo", "cruce", "otro"], {
    error: "Selecciona un método de pago válido.",
  }),
  montoBs: z.string().max(20, { error: "El monto en bolívares no es válido." }),
  tasaBcv: z.string().max(20, { error: "La tasa BCV no es válida." }),
  referencias: z
    .string()
    .max(600, { error: "Las referencias son demasiado largas." }),
  observacion: z
    .string()
    .max(500, { error: "La observación no puede superar 500 caracteres." }),
  confirmoManual: z.boolean(),
  aplicaciones: z.string().max(20000, {
    error: "La distribución del pago no es válida.",
  }),
});

const aplicacionesSchema = z
  .array(
    z.object({
      reciboId: z.uuid({ error: "La distribución del pago no es válida." }),
      montoUsd: z.string().max(20, {
        error: "La distribución del pago no es válida.",
      }),
    }),
    { error: "La distribución del pago no es válida." },
  )
  .min(1, { error: "Distribuye el pago entre al menos un recibo." })
  .max(100, { error: "La distribución del pago no es válida." });

function mensajeErrorRpc(code: string | undefined, message: string): string {
  const prefijosPermitidos = [
    "Solo un administrador",
    "La clave de idempotencia",
    "El apartamento",
    "El periodo",
    "Solo se pueden registrar pagos en periodos abiertos",
    "Ingresa ",
    "La fecha del pago",
    "El monto en dólares",
    "El método de pago",
    "Una de las referencias",
    "Las referencias son demasiado largas",
    "Puedes ingresar como máximo",
    "La observación",
    "Debes confirmar",
    "La ruta del comprobante",
    "La distribución del pago",
    "No se puede aplicar dos veces",
    "Cada monto aplicado",
    "Uno de los recibos",
    "La suma aplicada",
    "El pago asociado",
    "La aplicación debe corresponder",
    "No se pueden aplicar pagos",
    "El pago no tiene un monto",
    "El recibo seleccionado",
    "El recibo no pertenece",
    "El monto aplicado",
  ];

  if (
    (code === "P0001" || code === "23505" || code === "42501") &&
    prefijosPermitidos.some((prefix) => message.startsWith(prefix))
  ) {
    return message;
  }
  return "No se pudo registrar el pago. Inténtalo de nuevo.";
}

function comprobarFirma(
  bytes: Uint8Array,
  mime: string,
): boolean {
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

export async function registrarPagoCondominio(
  _prevState: RegistrarPagoState,
  formData: FormData,
): Promise<RegistrarPagoState> {
  const parsed = pagoSchema.safeParse({
    idempotencyKey: String(formData.get("idempotencyKey") ?? "").trim(),
    aptoId: String(formData.get("aptoId") ?? "").trim(),
    periodoId: String(formData.get("periodoId") ?? "").trim(),
    fechaPago: String(formData.get("fechaPago") ?? "").trim(),
    metodo: String(formData.get("metodo") ?? "").trim(),
    montoBs: String(formData.get("montoBs") ?? "").trim(),
    tasaBcv: String(formData.get("tasaBcv") ?? "").trim(),
    referencias: String(formData.get("referencias") ?? "").trim(),
    observacion: String(formData.get("observacion") ?? "").trim(),
    confirmoManual: formData.get("confirmoManual") === "si",
    aplicaciones: String(formData.get("aplicaciones") ?? ""),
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

  const referencias = parseReferencias(data.referencias);
  if (referencias.error) {
    return { error: referencias.error };
  }
  if (
    (metodo === "transferencia" || metodo === "otro") &&
    referencias.values.length === 0
  ) {
    return {
      error:
        "Ingresa al menos una referencia para pagos por transferencia u otro medio.",
    };
  }

  const observacion = data.observacion.trim();
  if (metodo === "efectivo" || metodo === "cruce") {
    if (!data.confirmoManual) {
      return {
        error:
          "Debes confirmar la validación manual del pago en efectivo o cruce.",
      };
    }
    if (!observacion) {
      return {
        error:
          "Ingresa una observación para pagos en efectivo o cruce.",
      };
    }
  }

  let aplicacionesRaw: unknown;
  try {
    aplicacionesRaw = JSON.parse(data.aplicaciones);
  } catch {
    return { error: "La distribución del pago no es válida." };
  }
  const aplicacionesParsed = aplicacionesSchema.safeParse(aplicacionesRaw);
  if (!aplicacionesParsed.success) {
    return {
      error:
        aplicacionesParsed.error.issues[0]?.message ??
        "La distribución del pago no es válida.",
    };
  }

  const aplicaciones: Array<{ reciboId: string; cents: number }> = [];
  const recibosVistos = new Set<string>();
  let totalAplicadoCents = 0;
  for (const aplicacion of aplicacionesParsed.data) {
    const cents = parseUsdCents(aplicacion.montoUsd);
    if (cents == null || cents <= 0) {
      return {
        error:
          "Cada monto aplicado debe ser mayor que cero y tener hasta dos decimales.",
      };
    }
    if (recibosVistos.has(aplicacion.reciboId)) {
      return {
        error: "No se puede aplicar dos veces al mismo recibo en un pago.",
      };
    }
    recibosVistos.add(aplicacion.reciboId);
    totalAplicadoCents += cents;
    aplicaciones.push({ reciboId: aplicacion.reciboId, cents });
  }

  if (totalAplicadoCents !== montoUsdCents) {
    return {
      error: `La suma aplicada debe ser igual al monto del pago (${formatUsd(montoUsdCents / 100)}).`,
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol, activo")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo || perfil.rol !== "ADMIN") {
    return { error: "Solo un administrador puede registrar pagos." };
  }

  let comprobantePath: string | null = null;
  let comprobanteSubidoAhora = false;
  const comprobanteRaw = formData.get("comprobante");
  if (comprobanteRaw instanceof File && comprobanteRaw.size > 0) {
    if (comprobanteRaw.size > COMPROBANTE_MAX_BYTES) {
      return {
        error: "El comprobante no puede superar 5 MB.",
      };
    }
    const mime = comprobanteRaw.type.toLowerCase();
    const extension = COMPROBANTE_MIME_EXTENSIONS[mime];
    if (!extension) {
      return {
        error: "El comprobante debe ser PDF, JPG, PNG o WebP.",
      };
    }

    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await comprobanteRaw.arrayBuffer());
    } catch (error) {
      console.error(
        "No se pudo leer el comprobante:",
        error instanceof Error ? error.message : String(error),
      );
      return { error: "No se pudo leer el comprobante. Inténtalo de nuevo." };
    }

    if (bytes.length === 0 || bytes.length > COMPROBANTE_MAX_BYTES) {
      return { error: "El comprobante no es válido o supera 5 MB." };
    }
    if (!comprobarFirma(bytes, mime)) {
      return {
        error: "El contenido del comprobante no corresponde al formato indicado.",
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
          "No se pudo subir el comprobante:",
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

  const payloadAplicaciones = [...aplicaciones]
    .sort((a, b) => a.reciboId.localeCompare(b.reciboId))
    .map((aplicacion) => ({
      recibo_id: aplicacion.reciboId,
      monto_usd: (aplicacion.cents / 100).toFixed(2),
    }));

  const { data: rpcData, error: rpcError } = await supabase.rpc(
    "fn_registrar_pago_condominio",
    {
      p_idempotency_key: data.idempotencyKey,
      p_apto_id: data.aptoId,
      p_periodo_id: data.periodoId,
      p_monto_bs: montoBsCents / 100,
      p_tasa_bcv: tasaBcvUnits / 10000,
      p_fecha_pago: data.fechaPago,
      p_metodo: metodo,
      p_referencias: referencias.values,
      p_observacion: observacion,
      p_comprobante_path: comprobantePath ?? "",
      p_confirmo_manual: data.confirmoManual,
      p_aplicaciones: payloadAplicaciones,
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
      "No se pudo registrar el pago:",
      rpcError.code ?? "sin-codigo",
      rpcError.message,
    );
    return { error: mensajeErrorRpc(rpcError.code, rpcError.message) };
  }

  const resultado =
    rpcData && typeof rpcData === "object" && !Array.isArray(rpcData)
      ? (rpcData as { pago_id?: unknown; idempotente?: unknown })
      : null;
  if (!resultado || typeof resultado.pago_id !== "string") {
    return {
      error: "No se pudo confirmar el registro del pago. Revisa la cobranza.",
    };
  }

  revalidatePath("/panel/cobranza");
  revalidatePath("/panel/cobranza/pagos/nuevo");

  const query = new URLSearchParams({
    periodo: data.periodoId,
    pago: "registrado",
  });
  if (resultado.idempotente === true) {
    query.set("reintento", "1");
  }

  redirect(`/panel/cobranza?${query.toString()}`);
}
