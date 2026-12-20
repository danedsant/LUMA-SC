"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { createClient } from "@/lib/supabase/server";

export type NotaFormState = { error?: string };
export type ObservacionFormState = { error?: string };

const uuidSchema = z.uuid({ error: "Identificador no válido." });

async function requireUsuario() {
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
    .select("rol, activo, auth_uid, apto_id")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo) {
    return {
      ok: false as const,
      error: "Tu cuenta no está activa.",
    };
  }

  return { ok: true as const, supabase, perfil };
}

async function requireAdmin() {
  const guard = await requireUsuario();
  if (!guard.ok) return guard;
  if (guard.perfil.rol !== "ADMIN") {
    return {
      ok: false as const,
      error: "Solo un administrador puede gestionar las notas.",
    };
  }
  return {
    ok: true as const,
    supabase: guard.supabase,
    perfil: guard.perfil,
  };
}

const notaSchema = z.object({
  id: z.string().trim(),
  aptoId: z.uuid({ error: "Selecciona un apartamento válido." }),
  periodoId: z.string().trim(),
  nota: z
    .string()
    .trim()
    .min(1, { error: "Ingresa la nota." })
    .max(2000, { error: "La nota no puede superar 2000 caracteres." }),
  visibleVecino: z.boolean(),
});

export async function guardarNota(
  _prevState: NotaFormState,
  formData: FormData,
): Promise<NotaFormState> {
  const parsed = notaSchema.safeParse({
    id: String(formData.get("id") ?? "").trim(),
    aptoId: String(formData.get("aptoId") ?? "").trim(),
    periodoId: String(formData.get("periodoId") ?? "").trim(),
    nota: String(formData.get("nota") ?? "").trim(),
    visibleVecino: formData.get("visibleVecino") === "si",
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa los datos de la nota.",
    };
  }
  const data = parsed.data;

  if (data.id !== "" && !uuidSchema.safeParse(data.id).success) {
    return { error: "La nota no es válida." };
  }
  if (data.periodoId !== "" && !uuidSchema.safeParse(data.periodoId).success) {
    return { error: "El periodo no es válido." };
  }

  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };
  const supabase = guard.supabase;

  const periodoId = data.periodoId === "" ? null : data.periodoId;

  if (data.id !== "") {
    const { data: existing } = await supabase
      .from("notas_apto")
      .select("id")
      .eq("id", data.id)
      .maybeSingle();
    if (!existing) {
      return { error: "La nota ya no existe." };
    }

    const { error } = await supabase
      .from("notas_apto")
      .update({
        apto_id: data.aptoId,
        periodo_id: periodoId,
        nota: data.nota,
        visible_vecino: data.visibleVecino,
      })
      .eq("id", data.id);

    if (error) {
      console.error(
        "No se pudo actualizar la nota:",
        error.code ?? "sin-codigo",
        error.message,
      );
      return { error: "No se pudo guardar la nota. Inténtalo de nuevo." };
    }

    revalidatePath("/panel/notas");
    revalidatePath("/panel/cobranza");
    redirect("/panel/notas?guardado=actualizado");
  }

  const { error } = await supabase.from("notas_apto").insert({
    apto_id: data.aptoId,
    periodo_id: periodoId,
    autor_id: guard.perfil.auth_uid,
    nota: data.nota,
    visible_vecino: data.visibleVecino,
  });

  if (error) {
    console.error(
      "No se pudo crear la nota:",
      error.code ?? "sin-codigo",
      error.message,
    );
    return { error: "No se pudo guardar la nota. Inténtalo de nuevo." };
  }

  revalidatePath("/panel/notas");
  revalidatePath("/panel/cobranza");
  redirect("/panel/notas?guardado=creado");
}

export async function eliminarNota(formData: FormData): Promise<void> {
  const guard = await requireAdmin();
  if (!guard.ok) redirect("/panel/notas?fallo=permiso");

  const id = String(formData.get("id") ?? "").trim();
  if (!uuidSchema.safeParse(id).success) {
    redirect("/panel/notas?fallo=nota");
  }

  const { error } = await guard.supabase
    .from("notas_apto")
    .delete()
    .eq("id", id);

  if (error) {
    console.error(
      "No se pudo eliminar la nota:",
      error.code ?? "sin-codigo",
      error.message,
    );
    redirect("/panel/notas?fallo=nota");
  }

  revalidatePath("/panel/notas");
  revalidatePath("/panel/cobranza");
  redirect("/panel/notas?guardado=eliminado");
}

const mensajeSchema = z.object({
  nota: z
    .string()
    .trim()
    .min(1, { error: "Escribe tu mensaje para la junta." })
    .max(2000, { error: "El mensaje no puede superar 2000 caracteres." }),
});

export async function enviarMensajeVecino(
  _prevState: NotaFormState,
  formData: FormData,
): Promise<NotaFormState> {
  const parsed = mensajeSchema.safeParse({
    nota: String(formData.get("nota") ?? "").trim(),
  });

  if (!parsed.success) {
    return {
      error: parsed.error.issues[0]?.message ?? "Revisa tu mensaje.",
    };
  }

  const guard = await requireUsuario();
  if (!guard.ok) return { error: guard.error };
  if (guard.perfil.rol !== "VECINO") {
    return { error: "Solo un vecino puede enviar mensajes a la junta." };
  }
  if (!guard.perfil.apto_id) {
    return { error: "Tu cuenta no tiene un apartamento asignado." };
  }

  const { error } = await guard.supabase.from("notas_apto").insert({
    apto_id: guard.perfil.apto_id,
    periodo_id: null,
    autor_id: guard.perfil.auth_uid,
    nota: parsed.data.nota,
    visible_vecino: false,
  });

  if (error) {
    console.error(
      "No se pudo enviar el mensaje a la junta:",
      error.code ?? "sin-codigo",
      error.message,
    );
    return { error: "No se pudo enviar el mensaje. Inténtalo de nuevo." };
  }

  revalidatePath("/panel/notas");
  redirect("/panel/notas?guardado=enviado");
}

const observacionSchema = z.object({
  periodoId: z.uuid({ error: "Selecciona un periodo válido." }),
  observacion: z
    .string()
    .trim()
    .max(2000, { error: "La observación no puede superar 2000 caracteres." }),
});

export async function guardarObservacionPeriodo(
  _prevState: ObservacionFormState,
  formData: FormData,
): Promise<ObservacionFormState> {
  const parsed = observacionSchema.safeParse({
    periodoId: String(formData.get("periodoId") ?? "").trim(),
    observacion: String(formData.get("observacion") ?? "").trim(),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa la observación del periodo.",
    };
  }

  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const observacion =
    parsed.data.observacion === "" ? null : parsed.data.observacion;

  const { data: periodo, error } = await guard.supabase
    .from("periodos")
    .update({ observacion })
    .eq("id", parsed.data.periodoId)
    .select("id")
    .maybeSingle();

  if (error) {
    console.error(
      "No se pudo guardar la observación del periodo:",
      error.code ?? "sin-codigo",
      error.message,
    );
    return {
      error: "No se pudo guardar la observación. Inténtalo de nuevo.",
    };
  }
  if (!periodo) {
    return { error: "El periodo seleccionado ya no existe." };
  }

  revalidatePath("/panel/cobranza");
  revalidatePath("/panel/reportes");
  redirect(`/panel/cobranza?periodo=${parsed.data.periodoId}&obs=guardada`);
}
