import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function getReportesClient() {
  if (!isSupabaseConfigured) {
    return {
      ok: false as const,
      status: 503,
      error: "Supabase no está configurado.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return { ok: false as const, status: 401, error: "No autenticado." };
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol, activo")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo) {
    return { ok: false as const, status: 403, error: "Cuenta no activa." };
  }
  if (perfil.rol !== "ADMIN" && perfil.rol !== "CONTADOR") {
    return { ok: false as const, status: 403, error: "Sin permiso." };
  }

  return { ok: true as const, supabase };
}

export function archivoResponse(
  data: Uint8Array,
  formato: "xlsx" | "pdf",
  nombreBase: string,
): Response {
  const contentType =
    formato === "pdf"
      ? "application/pdf"
      : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
  const body = new Uint8Array(data.byteLength);
  body.set(data);
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${nombreBase}.${formato}"`,
      "Cache-Control": "no-store",
    },
  });
}
