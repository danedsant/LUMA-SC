"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  ALICUOTA_BALCON,
  ALICUOTA_SIN_BALCON,
  normalizarCodigoApto,
  parseFechaOpcional,
  parseMoney2,
} from "@/lib/padron";
import { contratoExcedeUnAnio } from "@/lib/locales";
import { createClient } from "@/lib/supabase/server";

export type PadronState = { error?: string };

const uuidSchema = z.string().uuid({ error: "Identificador no válido." });

const cedulaSchema = z
  .string()
  .trim()
  .min(3, { error: "Ingresa una cédula válida." })
  .max(20, { error: "La cédula es demasiado larga." })
  .regex(/^[0-9A-Za-z-]+$/, { error: "La cédula solo admite números, letras y guiones." });

const fechaOpcionalSchema = z
  .string()
  .trim()
  .max(10)
  .regex(/^\d{4}-\d{2}-\d{2}$|^$/, { error: "La fecha no es válida." });

async function requireAdmin() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false as const, error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol, activo, auth_uid")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo || perfil.rol !== "ADMIN") {
    return { ok: false as const, error: "Solo un administrador puede modificar el padrón." };
  }

  return { ok: true as const, supabase, adminAuthUid: perfil.auth_uid };
}

function mensajeError(error: { code?: string; message?: string } | null): string {
  const code = error?.code ?? "";
  const message = error?.message ?? "";
  if (code === "23505") {
    if (/aptos_codigo_key|locales_nombre_key|personas_pkey|apto_personas_pkey/i.test(message)) {
      return "Ya existe un registro con ese identificador.";
    }
    if (/apto_personas_titular_uq/i.test(message)) {
      return "El apartamento ya tiene un titular vigente.";
    }
    return "Ese registro ya existe.";
  }
  if (code === "23503") {
    return "El registro no se puede guardar porque está referenciado por otros datos.";
  }
  if (code === "23514") {
    return "Los datos no cumplen una regla de validación del padrón.";
  }
  return "No se pudo guardar. Inténtalo de nuevo.";
}

async function finalizarOk(path: string, notice: string): Promise<never> {
  revalidatePath(path);
  redirect(`${path}?guardado=${notice}`);
}

// ── Apartamentos ────────────────────────────────────────────────────────────

export async function saveApto(
  _prevState: PadronState,
  formData: FormData,
): Promise<PadronState> {
  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const id = String(formData.get("id") ?? "").trim();
  const codigo = normalizarCodigoApto(String(formData.get("codigo") ?? ""));
  const pisoRaw = String(formData.get("piso") ?? "").trim();
  const tipo = String(formData.get("tipo") ?? "").trim();
  const balcon = formData.get("balcon") === "si";
  const estado = String(formData.get("estado") ?? "").trim();

  const schema = z.object({
    codigo: z
      .string()
      .min(1, { error: "Ingresa el código del apartamento." })
      .max(20, { error: "El código es demasiado largo." })
      .regex(/^[A-Z0-9-]+$/, { error: "El código solo admite letras, números y guiones." }),
    piso: z.coerce.number().int().min(0).max(12, { error: "El piso debe estar entre 0 y 12." }),
    tipo: z.enum(["apartamento", "planta_baja"], { error: "Selecciona un tipo válido." }),
    estado: z.enum(["ocupado", "vacio"], { error: "Selecciona un estado válido." }),
  });

  const parsed = schema.safeParse({ codigo, piso: pisoRaw, tipo, estado });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos del apartamento." };
  }

  const esPlantaBaja = parsed.data.tipo === "planta_baja";
  const balconEfectivo = esPlantaBaja ? false : balcon;
  const alicuota = balconEfectivo ? ALICUOTA_BALCON : ALICUOTA_SIN_BALCON;

  const payload = {
    codigo: parsed.data.codigo,
    piso: parsed.data.piso,
    tipo: parsed.data.tipo,
    balcon: balconEfectivo,
    estado: parsed.data.estado,
    alicuota,
  };

  const { error } = id
    ? await guard.supabase.from("aptos").update(payload).eq("id", id)
    : await guard.supabase.from("aptos").insert(payload);

  if (error) return { error: mensajeError(error) };
  return finalizarOk("/panel/padron", "apto");
}

export async function toggleApto(formData: FormData): Promise<void> {
  const guard = await requireAdmin();
  if (!guard.ok) redirect("/panel/padron?fallo=permiso");

  const id = String(formData.get("id") ?? "");
  const activo = formData.get("activo") === "si";
  if (!uuidSchema.safeParse(id).success) redirect("/panel/padron?fallo=apto");

  const { error } = await guard.supabase.from("aptos").update({ activo }).eq("id", id);
  if (error) redirect("/panel/padron?fallo=apto");
  await finalizarOk("/panel/padron", "apto");
}

export async function toggleGasApto(formData: FormData): Promise<void> {
  const guard = await requireAdmin();
  if (!guard.ok) redirect("/panel/padron?fallo=permiso");

  const id = String(formData.get("id") ?? "");
  const servicioGas = formData.get("servicioGas") === "si";
  if (!uuidSchema.safeParse(id).success) redirect("/panel/padron?fallo=apto");

  const { error } = await guard.supabase
    .from("aptos")
    .update({ servicio_gas: servicioGas })
    .eq("id", id);
  if (error) redirect("/panel/padron?fallo=apto");
  await finalizarOk("/panel/padron", "apto");
}

// ── Personas ────────────────────────────────────────────────────────────────

export async function savePersona(
  _prevState: PadronState,
  formData: FormData,
): Promise<PadronState> {
  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const cedula = String(formData.get("cedula") ?? "").trim().toUpperCase();
  const nombre = String(formData.get("nombre") ?? "").trim();
  const telefono = String(formData.get("telefono") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();

  const schema = z.object({
    cedula: cedulaSchema,
    nombre: z
      .string()
      .min(1, { error: "Ingresa el nombre de la persona." })
      .max(120, { error: "El nombre es demasiado largo." }),
    telefono: z.string().max(40, { error: "El teléfono es demasiado largo." }).optional(),
    email: z
      .string()
      .max(120, { error: "El correo es demasiado largo." })
      .refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
        error: "Ingresa un correo válido.",
      })
      .optional(),
  });

  const parsed = schema.safeParse({ cedula, nombre, telefono, email });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos de la persona." };
  }

  const payload = {
    cedula: parsed.data.cedula,
    nombre: parsed.data.nombre,
    telefono: parsed.data.telefono || null,
    email: parsed.data.email || null,
  };

  const { error } = await guard.supabase.from("personas").upsert(payload, {
    onConflict: "cedula",
  });
  if (error) return { error: mensajeError(error) };
  return finalizarOk("/panel/padron", "persona");
}

// ── Vínculos persona → apartamento ──────────────────────────────────────────

export async function saveVinculo(
  _prevState: PadronState,
  formData: FormData,
): Promise<PadronState> {
  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const aptoId = String(formData.get("aptoId") ?? "").trim();
  const cedula = String(formData.get("cedula") ?? "").trim().toUpperCase();
  const rol = String(formData.get("rol") ?? "").trim();
  const esTitular = formData.get("esTitular") === "si";
  const vigenteDesde = String(formData.get("vigenteDesde") ?? "").trim();

  const schema = z.object({
    aptoId: uuidSchema,
    cedula: cedulaSchema,
    rol: z.enum(["propietario", "inquilino", "contacto"], {
      error: "Selecciona un rol de contacto válido.",
    }),
    vigenteDesde: fechaOpcionalSchema,
  });

  const parsed = schema.safeParse({ aptoId, cedula, rol, vigenteDesde });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa el vínculo." };
  }

  if (esTitular) {
    const { error: closeError } = await guard.supabase
      .from("apto_personas")
      .update({ vigente_hasta: new Date().toISOString().slice(0, 10) })
      .eq("apto_id", parsed.data.aptoId)
      .eq("es_titular", true)
      .is("vigente_hasta", null);

    if (closeError) return { error: mensajeError(closeError) };
  }

  const payload = {
    apto_id: parsed.data.aptoId,
    cedula: parsed.data.cedula,
    rol: parsed.data.rol,
    es_titular: esTitular,
    vigente_desde: parsed.data.vigenteDesde || new Date().toISOString().slice(0, 10),
  };

  const { error } = await guard.supabase.from("apto_personas").insert(payload);
  if (error) return { error: mensajeError(error) };
  return finalizarOk("/panel/padron", "vinculo");
}

export async function removeVinculo(formData: FormData): Promise<void> {
  const guard = await requireAdmin();
  if (!guard.ok) redirect("/panel/padron?fallo=permiso");

  const id = String(formData.get("id") ?? "");
  if (!uuidSchema.safeParse(id).success) redirect("/panel/padron?fallo=vinculo");

  const { error } = await guard.supabase.from("apto_personas").delete().eq("id", id);
  if (error) redirect("/panel/padron?fallo=vinculo");
  await finalizarOk("/panel/padron", "vinculo");
}

// ── Locales ─────────────────────────────────────────────────────────────────

export async function saveLocal(
  _prevState: PadronState,
  formData: FormData,
): Promise<PadronState> {
  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const id = String(formData.get("id") ?? "").trim();
  const nombre = String(formData.get("nombre") ?? "").trim();
  const cuotaUsdRaw = String(formData.get("cuotaUsd") ?? "").trim();
  const encargado = String(formData.get("encargado") ?? "").trim();
  const telefono = String(formData.get("telefono") ?? "").trim();
  const contratoInicio = String(formData.get("contratoInicio") ?? "").trim();
  const contratoFin = String(formData.get("contratoFin") ?? "").trim();

  const cuotaUsd = parseMoney2(cuotaUsdRaw);
  if (cuotaUsd == null) {
    return { error: "Ingresa una cuota en dólares válida, con hasta dos decimales." };
  }

  const schema = z.object({
    nombre: z
      .string()
      .min(1, { error: "Ingresa el nombre del local." })
      .max(80, { error: "El nombre es demasiado largo." }),
    encargado: z.string().max(120, { error: "El encargado es demasiado largo." }),
    telefono: z.string().max(40, { error: "El teléfono es demasiado largo." }),
    contratoInicio: fechaOpcionalSchema,
    contratoFin: fechaOpcionalSchema,
  });

  const parsed = schema.safeParse({ nombre, encargado, telefono, contratoInicio, contratoFin });
  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? "Revisa los datos del local." };
  }

  const inicio = parseFechaOpcional(parsed.data.contratoInicio);
  const fin = parseFechaOpcional(parsed.data.contratoFin);
  if (inicio && fin && fin < inicio) {
    return { error: "La fecha de fin del contrato no puede ser anterior a la de inicio." };
  }
  if (inicio && fin && contratoExcedeUnAnio(inicio, fin)) {
    return { error: "La fecha de fin del contrato no puede superar un año desde el inicio." };
  }

  const payload = {
    nombre: parsed.data.nombre,
    cuota_usd: cuotaUsd,
    encargado: parsed.data.encargado || null,
    telefono: parsed.data.telefono || null,
    contrato_inicio: inicio,
    contrato_fin: fin,
  };

  const { error } = id
    ? await guard.supabase.from("locales").update(payload).eq("id", id)
    : await guard.supabase.from("locales").insert(payload);

  if (error) return { error: mensajeError(error) };
  return finalizarOk("/panel/padron", "local");
}

export async function toggleLocal(formData: FormData): Promise<void> {
  const guard = await requireAdmin();
  if (!guard.ok) redirect("/panel/padron?fallo=permiso");

  const id = String(formData.get("id") ?? "");
  const activo = formData.get("activo") === "si";
  if (!uuidSchema.safeParse(id).success) redirect("/panel/padron?fallo=local");

  const { error } = await guard.supabase.from("locales").update({ activo }).eq("id", id);
  if (error) redirect("/panel/padron?fallo=local");
  await finalizarOk("/panel/padron", "local");
}

// ── Cuentas (perfiles) ──────────────────────────────────────────────────────

export async function togglePerfil(formData: FormData): Promise<void> {
  const guard = await requireAdmin();
  if (!guard.ok) redirect("/panel/padron?fallo=permiso");

  const authUid = String(formData.get("authUid") ?? "");
  const activo = formData.get("activo") === "si";

  if (authUid === guard.adminAuthUid && !activo) {
    redirect("/panel/padron?fallo=cuenta-propia");
  }
  if (!uuidSchema.safeParse(authUid).success) redirect("/panel/padron?fallo=cuenta");

  const { error } = await guard.supabase.from("perfiles").update({ activo }).eq("auth_uid", authUid);
  if (error) redirect("/panel/padron?fallo=cuenta");
  await finalizarOk("/panel/padron", "cuenta");
}
