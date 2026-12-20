"use server";

import { createHash, randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import {
  COMPROBANTE_MAX_BYTES,
  COMPROBANTE_MIME_EXTENSIONS,
} from "@/lib/cobranza-pagos";
import { createClient } from "@/lib/supabase/server";

export type IncidenciaFormState = { error?: string };
export type EstadoIncidenciaFormState = { error?: string };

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
      error: "Solo un administrador puede gestionar las averías.",
    };
  }
  return { ok: true as const, supabase: guard.supabase };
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

const reporteSchema = z.object({
  categoria: z.enum(["ascensor", "iluminacion", "filtracion", "otro"], {
    error: "Selecciona una categoría válida.",
  }),
  ubicacion: z
    .string()
    .trim()
    .max(200, { error: "La ubicación no puede superar 200 caracteres." }),
  descripcion: z
    .string()
    .trim()
    .min(1, { error: "Ingresa la descripción de la avería." })
    .max(2000, { error: "La descripción no puede superar 2000 caracteres." }),
  esAnonimo: z.boolean(),
});

export async function reportarIncidencia(
  _prevState: IncidenciaFormState,
  formData: FormData,
): Promise<IncidenciaFormState> {
  const parsed = reporteSchema.safeParse({
    categoria: String(formData.get("categoria") ?? "").trim(),
    ubicacion: String(formData.get("ubicacion") ?? "").trim(),
    descripcion: String(formData.get("descripcion") ?? "").trim(),
    esAnonimo: formData.get("esAnonimo") === "si",
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos de la avería.",
    };
  }
  const data = parsed.data;

  const guard = await requireUsuario();
  if (!guard.ok) return { error: guard.error };
  const supabase = guard.supabase;

  if (guard.perfil.rol !== "VECINO") {
    return { error: "Solo un vecino puede reportar averías." };
  }

  let fotoPath: string | undefined;
  let fotoSubidaAhora = false;
  const fotoRaw = formData.get("foto");
  if (fotoRaw instanceof File && fotoRaw.size > 0) {
    if (fotoRaw.size > COMPROBANTE_MAX_BYTES) {
      return { error: "La foto no puede superar 5 MB." };
    }
    const mime = fotoRaw.type.toLowerCase();
    const extension = COMPROBANTE_MIME_EXTENSIONS[mime];
    if (!extension) {
      return { error: "La foto debe ser JPG, PNG o WebP." };
    }

    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await fotoRaw.arrayBuffer());
    } catch (error) {
      console.error(
        "No se pudo leer la foto de la avería:",
        error instanceof Error ? error.message : String(error),
      );
      return { error: "No se pudo leer la foto. Inténtalo de nuevo." };
    }

    if (bytes.length === 0 || bytes.length > COMPROBANTE_MAX_BYTES) {
      return { error: "La foto no es válida o supera 5 MB." };
    }
    if (!comprobarFirma(bytes, mime)) {
      return {
        error: "El contenido de la foto no corresponde al formato indicado.",
      };
    }

    const digest = createHash("sha256")
      .update(bytes)
      .digest("hex")
      .slice(0, 16);
    const path = `${guard.perfil.auth_uid}/${randomUUID()}-${digest}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("fotos-averias")
      .upload(path, bytes, {
        contentType: mime,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error(
        "No se pudo subir la foto de la avería:",
        uploadError.message,
      );
      return { error: "No se pudo subir la foto. Inténtalo de nuevo." };
    }
    fotoSubidaAhora = true;
    fotoPath = path;
  }

  const { error } = await supabase.from("incidencias").insert({
    categoria: data.categoria,
    ubicacion: data.ubicacion || null,
    descripcion: data.descripcion,
    es_anonimo: data.esAnonimo,
    reportante_id: guard.perfil.auth_uid,
    apto_id: guard.perfil.apto_id,
    estado: "pendiente",
    foto_path: fotoPath ?? null,
  });

  if (error) {
    if (fotoSubidaAhora && fotoPath) {
      await supabase.storage
        .from("fotos-averias")
        .remove([fotoPath])
        .catch(() => undefined);
    }
    console.error(
      "No se pudo reportar la avería:",
      error.code ?? "sin-codigo",
      error.message,
    );
    return { error: "No se pudo registrar la avería. Inténtalo de nuevo." };
  }

  revalidatePath("/panel/averias");
  revalidatePath("/");
  redirect("/panel/averias?guardado=reportada");
}

const estadoSchema = z.object({
  incidenciaId: z.uuid({ error: "La incidencia no es válida." }),
  estado: z.enum(["pendiente", "en_proceso", "resuelto", "cerrado"], {
    error: "Selecciona un estado válido.",
  }),
  observacion: z
    .string()
    .trim()
    .max(1000, { error: "La observación no puede superar 1000 caracteres." }),
  asignadoA: z
    .string()
    .trim()
    .max(200, { error: "El responsable no puede superar 200 caracteres." }),
});

export async function cambiarEstadoIncidencia(
  _prevState: EstadoIncidenciaFormState,
  formData: FormData,
): Promise<EstadoIncidenciaFormState> {
  const parsed = estadoSchema.safeParse({
    incidenciaId: String(formData.get("incidenciaId") ?? "").trim(),
    estado: String(formData.get("estado") ?? "").trim(),
    observacion: String(formData.get("observacion") ?? "").trim(),
    asignadoA: String(formData.get("asignadoA") ?? "").trim(),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos del estado.",
    };
  }
  const data = parsed.data;

  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };

  const { data: rpcData, error } = await guard.supabase.rpc(
    "fn_cambiar_estado_incidencia",
    {
      p_incidencia_id: data.incidenciaId,
      p_nuevo_estado: data.estado,
      p_observacion: data.observacion,
      p_asignado_a: data.asignadoA,
    },
  );

  if (error) {
    console.error(
      "No se pudo cambiar el estado de la avería:",
      error.code ?? "sin-codigo",
      error.message,
    );
    const prefijos = [
      "Solo un administrador",
      "Selecciona una incidencia",
      "Selecciona un estado",
      "La observación",
      "El responsable",
      "La incidencia seleccionada",
    ];
    const message =
      (error.code === "P0001" || error.code === "42501") &&
      prefijos.some((prefijo) => error.message.startsWith(prefijo))
        ? error.message
        : "No se pudo actualizar la avería. Inténtalo de nuevo.";
    return { error: message };
  }

  const resultado =
    rpcData && typeof rpcData === "object" && !Array.isArray(rpcData)
      ? (rpcData as { incidencia_id?: unknown })
      : null;
  if (!resultado || typeof resultado.incidencia_id !== "string") {
    return {
      error: "No se pudo confirmar el cambio de estado. Inténtalo de nuevo.",
    };
  }

  revalidatePath("/panel/averias");
  revalidatePath("/");
  redirect("/panel/averias?guardado=cambiado");
}
