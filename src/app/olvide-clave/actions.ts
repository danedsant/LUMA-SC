"use server";

import { redirect } from "next/navigation";

import { getClientIp, hashIp, findProfileByUsuario, checkResetRateLimit, recordResetAttempt, verifySecurityAnswers, setUserPassword, logPasswordReset, clearResetAttempts } from "@/lib/security/reset";
import { isValidUsuario, normalizeUsuario } from "@/lib/auth";

export type ForgotPasswordState = { error?: string };

export async function resetPasswordWithAnswers(
  _prevState: ForgotPasswordState,
  formData: FormData,
): Promise<ForgotPasswordState> {
  const usuario = normalizeUsuario(String(formData.get("usuario") ?? ""));
  const answer1 = String(formData.get("answer1") ?? "").trim();
  const answer2 = String(formData.get("answer2") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");

  const genericError =
    "No pudimos validar tus respuestas. Revisa los datos o solicita ayuda a la Junta.";

  if (!isValidUsuario(usuario) || !answer1 || !answer2) {
    return { error: genericError };
  }
  if (password.length < 8) {
    return { error: "La nueva contraseña debe tener al menos 8 caracteres." };
  }
  if (password !== confirmPassword) {
    return { error: "Las contraseñas no coinciden." };
  }

  const ipHash = hashIp(await getClientIp());

  try {
    const rateLimit = await checkResetRateLimit(usuario, ipHash);
    if (!rateLimit.allowed) {
      return {
        error: `Demasiados intentos. Inténtalo de nuevo en ${rateLimit.retryAfterMinutes} minutos o solicita ayuda a la Junta.`,
      };
    }

    const profile = await findProfileByUsuario(usuario);
    if (!profile || !profile.activo || !profile.seguridad_configurada) {
      await recordResetAttempt(usuario, ipHash, false);
      return { error: genericError };
    }

    const valid = await verifySecurityAnswers(
      profile.auth_uid,
      answer1,
      answer2,
    );

    if (!valid) {
      await recordResetAttempt(usuario, ipHash, false);
      return { error: genericError };
    }

    await setUserPassword(profile.auth_uid, password);
    await recordResetAttempt(usuario, ipHash, true);
    await logPasswordReset(profile, "preguntas", ipHash);
    await clearResetAttempts(usuario, ipHash);
  } catch {
    return {
      error:
        "No se pudo completar el cambio. Inténtalo más tarde o solicita ayuda a la Junta.",
    };
  }

  redirect("/login?cambio=1");
}
