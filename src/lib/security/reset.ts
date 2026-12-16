import { createHash } from "node:crypto";

import { headers } from "next/headers";

import { verifyAnswer } from "@/lib/security/answers";
import { createAdminClient } from "@/lib/supabase/admin";

export const RESET_MAX_FAILURES = 5;
export const RESET_LOCK_MINUTES = 30;

export type ResetProfile = {
  auth_uid: string;
  apto_id: string | null;
  usuario: string | null;
  rol: string;
  activo: boolean;
  debe_cambiar_password: boolean;
  seguridad_configurada: boolean;
};

export type RateLimitResult =
  | { allowed: true }
  | { allowed: false; retryAfterMinutes: number };

export async function getClientIp(): Promise<string | null> {
  const headerList = await headers();
  const forwarded = headerList.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0]?.trim() || null;
  }
  return headerList.get("x-real-ip")?.trim() || null;
}

export function hashIp(ip: string | null): string | null {
  if (!ip) return null;
  const salt = process.env.RESET_IP_SALT?.trim() || "luma-reset-ip";
  return createHash("sha256").update(`${salt}:${ip}`).digest("hex");
}

export async function findProfileByUsuario(
  usuario: string,
): Promise<ResetProfile | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("perfiles")
    .select(
      "auth_uid, apto_id, usuario, rol, activo, debe_cambiar_password, seguridad_configurada",
    )
    .eq("usuario", usuario)
    .maybeSingle();

  if (error) throw error;
  return data;
}

export async function getSecurityQuestionIds(
  authUid: string,
): Promise<{ question1: number; question2: number } | null> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("perfil_seguridad")
    .select("pregunta_1_id, pregunta_2_id")
    .eq("auth_uid", authUid)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    question1: data.pregunta_1_id,
    question2: data.pregunta_2_id,
  };
}

export async function saveSecurityAnswers(
  authUid: string,
  question1: number,
  answer1Hash: string,
  question2: number,
  answer2Hash: string,
): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.from("perfil_seguridad").upsert(
    {
      auth_uid: authUid,
      pregunta_1_id: question1,
      respuesta_1_hash: answer1Hash,
      pregunta_2_id: question2,
      respuesta_2_hash: answer2Hash,
      actualizado_en: new Date().toISOString(),
    },
    { onConflict: "auth_uid" },
  );

  if (error) throw error;
}

export async function verifySecurityAnswers(
  authUid: string,
  answer1: string,
  answer2: string,
): Promise<boolean> {
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("perfil_seguridad")
    .select("respuesta_1_hash, respuesta_2_hash")
    .eq("auth_uid", authUid)
    .maybeSingle();

  if (error) throw error;
  if (!data) return false;

  const [first, second] = await Promise.all([
    verifyAnswer(answer1, data.respuesta_1_hash),
    verifyAnswer(answer2, data.respuesta_2_hash),
  ]);

  return first && second;
}

export async function setUserPassword(
  authUid: string,
  password: string,
): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.auth.admin.updateUserById(authUid, { password });
  if (error) throw error;
}

export async function markProfilePasswordPending(
  authUid: string,
  pending: boolean,
  clearSecurity = false,
): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("perfiles")
    .update({
      debe_cambiar_password: pending,
      ...(clearSecurity ? { seguridad_configurada: false } : {}),
    })
    .eq("auth_uid", authUid);

  if (error) throw error;

  if (clearSecurity) {
    const { error: securityError } = await admin
      .from("perfil_seguridad")
      .delete()
      .eq("auth_uid", authUid);
    if (securityError) throw securityError;
  }
}

async function recentFailures(
  usuario: string,
  ipHash: string | null,
): Promise<string[]> {
  const admin = createAdminClient();
  const lockStart = new Date(
    Date.now() - RESET_LOCK_MINUTES * 60 * 1000,
  ).toISOString();

  const userResult = await admin
    .from("intentos_reset")
    .select("id, created_at")
    .eq("usuario", usuario)
    .eq("exitoso", false)
    .gte("created_at", lockStart)
    .order("created_at", { ascending: false });

  if (userResult.error) throw userResult.error;
  const failures = new Map<string, string>();
  for (const row of userResult.data ?? []) {
    failures.set(String(row.id), row.created_at);
  }

  if (ipHash) {
    const ipResult = await admin
      .from("intentos_reset")
      .select("id, created_at")
      .eq("ip_hash", ipHash)
      .eq("exitoso", false)
      .gte("created_at", lockStart)
      .order("created_at", { ascending: false });

    if (ipResult.error) throw ipResult.error;
    for (const row of ipResult.data ?? []) {
      failures.set(String(row.id), row.created_at);
    }
  }

  return [...failures.values()];
}

export async function checkResetRateLimit(
  usuario: string,
  ipHash: string | null,
): Promise<RateLimitResult> {
  const timestamps = await recentFailures(usuario, ipHash);
  if (timestamps.length < RESET_MAX_FAILURES) {
    return { allowed: true };
  }

  const newest = Math.max(
    ...timestamps.map((timestamp) => new Date(timestamp).getTime()),
  );
  const unlockAt = newest + RESET_LOCK_MINUTES * 60 * 1000;
  const retryAfterMinutes = Math.max(
    1,
    Math.ceil((unlockAt - Date.now()) / (60 * 1000)),
  );

  return { allowed: false, retryAfterMinutes };
}

export async function recordResetAttempt(
  usuario: string,
  ipHash: string | null,
  exitoso: boolean,
): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.from("intentos_reset").insert({
    usuario,
    ip_hash: ipHash,
    exitoso,
  });

  if (error) {
    console.error("No se pudo registrar el intento de reset:", error.message);
  }
}

export async function clearResetAttempts(
  usuario: string,
  ipHash: string | null,
): Promise<void> {
  const admin = createAdminClient();
  const userDelete = await admin
    .from("intentos_reset")
    .delete()
    .eq("usuario", usuario);

  if (userDelete.error) {
    console.error("No se pudieron limpiar los intentos por usuario.");
  }

  if (ipHash) {
    const ipDelete = await admin
      .from("intentos_reset")
      .delete()
      .eq("ip_hash", ipHash);

    if (ipDelete.error) {
      console.error("No se pudieron limpiar los intentos por IP.");
    }
  }
}

export async function logPasswordReset(
  profile: ResetProfile,
  metodo: "preguntas" | "admin",
  ipHash: string | null,
  actorId: string | null = null,
): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin.from("password_reset_log").insert({
    auth_uid: profile.auth_uid,
    apto_id: profile.apto_id,
    metodo,
    ip_hash: ipHash,
    actor_id: actorId,
  });

  if (error) {
    console.error("No se pudo registrar el cambio de contraseña:", error.message);
  }
}

export async function createResetRequest(
  profile: ResetProfile,
  nota: string | null,
): Promise<string> {
  const admin = createAdminClient();
  const { data: existing, error: existingError } = await admin
    .from("solicitudes_reset")
    .select("id")
    .eq("auth_uid", profile.auth_uid)
    .eq("estado", "pendiente")
    .maybeSingle();

  if (existingError) throw existingError;
  if (existing) return existing.id;

  const { data, error } = await admin
    .from("solicitudes_reset")
    .insert({
      auth_uid: profile.auth_uid,
      apto_id: profile.apto_id,
      usuario: profile.usuario,
      origen: profile.seguridad_configurada ? "admin" : "sin_preguntas",
      nota,
    })
    .select("id")
    .single();

  if (error) throw error;
  return data.id;
}

export async function resolveResetRequests(
  authUid: string,
  actorId: string,
  nota: string | null = null,
): Promise<void> {
  const admin = createAdminClient();
  const { error } = await admin
    .from("solicitudes_reset")
    .update({
      estado: "resuelta",
      resuelta_at: new Date().toISOString(),
      resuelta_por: actorId,
      ...(nota ? { nota } : {}),
    })
    .eq("auth_uid", authUid)
    .eq("estado", "pendiente");

  if (error) throw error;
}
