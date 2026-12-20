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

export type AnuncioFormState = { error?: string };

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
    .select("rol, activo, auth_uid")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo || perfil.rol !== "ADMIN") {
    return {
      ok: false as const,
      error: "Solo un administrador puede gestionar la cartelera.",
    };
  }

  return { ok: true as const, supabase, adminAuthUid: perfil.auth_uid };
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

const anuncioSchema = z.object({
  id: z.string().trim(),
  titulo: z
    .string()
    .trim()
    .min(1, { error: "Ingresa el título del anuncio." })
    .max(200, { error: "El título no puede superar 200 caracteres." }),
  cuerpo: z
    .string()
    .trim()
    .min(1, { error: "Ingresa el cuerpo del anuncio." })
    .max(10000, { error: "El cuerpo no puede superar 10000 caracteres." }),
  estado: z.enum(["borrador", "publicado", "archivado"], {
    error: "Selecciona un estado válido.",
  }),
});

export async function guardarAnuncio(
  _prevState: AnuncioFormState,
  formData: FormData,
): Promise<AnuncioFormState> {
  const parsed = anuncioSchema.safeParse({
    id: String(formData.get("id") ?? "").trim(),
    titulo: String(formData.get("titulo") ?? "").trim(),
    cuerpo: String(formData.get("cuerpo") ?? "").trim(),
    estado: String(formData.get("estado") ?? "").trim(),
  });

  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? "Revisa los datos del anuncio.",
    };
  }
  const data = parsed.data;

  if (data.id !== "" && !uuidSchema.safeParse(data.id).success) {
    return { error: "El anuncio no es válido." };
  }

  const guard = await requireAdmin();
  if (!guard.ok) return { error: guard.error };
  const supabase = guard.supabase;

  let adjuntoPath: string | undefined;
  let adjuntoSubidoAhora = false;
  const adjuntoRaw = formData.get("adjunto");
  if (adjuntoRaw instanceof File && adjuntoRaw.size > 0) {
    if (adjuntoRaw.size > COMPROBANTE_MAX_BYTES) {
      return { error: "El adjunto no puede superar 5 MB." };
    }
    const mime = adjuntoRaw.type.toLowerCase();
    const extension = COMPROBANTE_MIME_EXTENSIONS[mime];
    if (!extension) {
      return { error: "El adjunto debe ser PDF, JPG, PNG o WebP." };
    }

    let bytes: Uint8Array;
    try {
      bytes = new Uint8Array(await adjuntoRaw.arrayBuffer());
    } catch (error) {
      console.error(
        "No se pudo leer el adjunto del anuncio:",
        error instanceof Error ? error.message : String(error),
      );
      return { error: "No se pudo leer el adjunto. Inténtalo de nuevo." };
    }

    if (bytes.length === 0 || bytes.length > COMPROBANTE_MAX_BYTES) {
      return { error: "El adjunto no es válido o supera 5 MB." };
    }
    if (!comprobarFirma(bytes, mime)) {
      return {
        error:
          "El contenido del adjunto no corresponde al formato indicado.",
      };
    }

    const digest = createHash("sha256")
      .update(bytes)
      .digest("hex")
      .slice(0, 16);
    const path = `${randomUUID()}-${digest}.${extension}`;
    const { error: uploadError } = await supabase.storage
      .from("anuncios")
      .upload(path, bytes, {
        contentType: mime,
        cacheControl: "3600",
        upsert: false,
      });

    if (uploadError) {
      console.error(
        "No se pudo subir el adjunto del anuncio:",
        uploadError.message,
      );
      return { error: "No se pudo subir el adjunto. Inténtalo de nuevo." };
    }
    adjuntoSubidoAhora = true;
    adjuntoPath = path;
  }

  async function limpiarAdjunto() {
    if (adjuntoSubidoAhora && adjuntoPath) {
      await supabase.storage
        .from("anuncios")
        .remove([adjuntoPath])
        .catch(() => undefined);
    }
  }

  const ahora = new Date().toISOString();

  if (data.id !== "") {
    const { data: existing } = await supabase
      .from("anuncios")
      .select("id, fecha_publicacion, adjunto_path")
      .eq("id", data.id)
      .maybeSingle();
    if (!existing) {
      await limpiarAdjunto();
      return { error: "El anuncio ya no existe." };
    }

    const payload: {
      titulo: string;
      cuerpo: string;
      estado: "borrador" | "publicado" | "archivado";
      adjunto_path?: string;
      fecha_publicacion?: string;
    } = {
      titulo: data.titulo,
      cuerpo: data.cuerpo,
      estado: data.estado,
    };
    if (adjuntoPath) payload.adjunto_path = adjuntoPath;
    if (data.estado === "publicado" && !existing.fecha_publicacion) {
      payload.fecha_publicacion = ahora;
    }

    const { error } = await supabase
      .from("anuncios")
      .update(payload)
      .eq("id", data.id);

    if (error) {
      await limpiarAdjunto();
      console.error(
        "No se pudo actualizar el anuncio:",
        error.code ?? "sin-codigo",
        error.message,
      );
      return { error: "No se pudo guardar el anuncio. Inténtalo de nuevo." };
    }

    if (
      adjuntoPath &&
      existing.adjunto_path &&
      existing.adjunto_path !== adjuntoPath
    ) {
      await supabase.storage
        .from("anuncios")
        .remove([existing.adjunto_path])
        .catch(() => undefined);
    }

    revalidatePath("/panel/cartelera");
    revalidatePath("/panel");
    revalidatePath("/");
    redirect("/panel/cartelera?guardado=actualizado");
  }

  const insertPayload: {
    titulo: string;
    cuerpo: string;
    estado: "borrador" | "publicado" | "archivado";
    publicado_por: string;
    adjunto_path?: string;
    fecha_publicacion?: string;
  } = {
    titulo: data.titulo,
    cuerpo: data.cuerpo,
    estado: data.estado,
    publicado_por: guard.adminAuthUid,
  };
  if (adjuntoPath) insertPayload.adjunto_path = adjuntoPath;
  if (data.estado === "publicado") insertPayload.fecha_publicacion = ahora;

  const { error } = await supabase.from("anuncios").insert(insertPayload);
  if (error) {
    await limpiarAdjunto();
    console.error(
      "No se pudo crear el anuncio:",
      error.code ?? "sin-codigo",
      error.message,
    );
    return { error: "No se pudo guardar el anuncio. Inténtalo de nuevo." };
  }

  revalidatePath("/panel/cartelera");
  revalidatePath("/panel");
  revalidatePath("/");
  redirect("/panel/cartelera?guardado=creado");
}

export async function publicarAnuncio(formData: FormData): Promise<void> {
  const guard = await requireAdmin();
  if (!guard.ok) redirect("/panel/cartelera?fallo=permiso");

  const id = String(formData.get("id") ?? "").trim();
  if (!uuidSchema.safeParse(id).success) {
    redirect("/panel/cartelera?fallo=anuncio");
  }

  const { data: existing } = await guard.supabase
    .from("anuncios")
    .select("fecha_publicacion")
    .eq("id", id)
    .maybeSingle();
  if (!existing) redirect("/panel/cartelera?fallo=anuncio");

  const { error } = await guard.supabase
    .from("anuncios")
    .update({
      estado: "publicado",
      fecha_publicacion: existing.fecha_publicacion ?? new Date().toISOString(),
    })
    .eq("id", id);
  if (error) {
    console.error(
      "No se pudo publicar el anuncio:",
      error.code ?? "sin-codigo",
      error.message,
    );
    redirect("/panel/cartelera?fallo=anuncio");
  }

  revalidatePath("/panel/cartelera");
  revalidatePath("/panel");
  revalidatePath("/");
  redirect("/panel/cartelera?guardado=publicado");
}

export async function archivarAnuncio(formData: FormData): Promise<void> {
  const guard = await requireAdmin();
  if (!guard.ok) redirect("/panel/cartelera?fallo=permiso");

  const id = String(formData.get("id") ?? "").trim();
  if (!uuidSchema.safeParse(id).success) {
    redirect("/panel/cartelera?fallo=anuncio");
  }

  const { error } = await guard.supabase
    .from("anuncios")
    .update({ estado: "archivado" })
    .eq("id", id);
  if (error) {
    console.error(
      "No se pudo archivar el anuncio:",
      error.code ?? "sin-codigo",
      error.message,
    );
    redirect("/panel/cartelera?fallo=anuncio");
  }

  revalidatePath("/panel/cartelera");
  revalidatePath("/panel");
  revalidatePath("/");
  redirect("/panel/cartelera?guardado=archivado");
}
