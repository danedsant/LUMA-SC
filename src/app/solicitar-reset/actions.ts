"use server";

import { isValidUsuario, normalizeUsuario } from "@/lib/auth";
import {
  checkResetRateLimit,
  createResetRequest,
  findProfileByUsuario,
  getClientIp,
  hashIp,
  recordResetAttempt,
} from "@/lib/security/reset";

export type RequestResetState = { error?: string; success?: string };

export async function requestReset(
  _prevState: RequestResetState,
  formData: FormData,
): Promise<RequestResetState> {
  const usuario = normalizeUsuario(String(formData.get("usuario") ?? ""));
  const nota = String(formData.get("nota") ?? "").trim();

  if (!isValidUsuario(usuario)) {
    return { error: "Ingresa un usuario válido, por ejemplo apto11." };
  }
  if (nota.length > 500) {
    return { error: "La nota no puede superar los 500 caracteres." };
  }

  const ipHash = hashIp(await getClientIp());

  try {
    const rateLimit = await checkResetRateLimit(usuario, ipHash);
    if (!rateLimit.allowed) {
      return {
        error: `Demasiadas solicitudes. Inténtalo de nuevo en ${rateLimit.retryAfterMinutes} minutos.`,
      };
    }

    const profile = await findProfileByUsuario(usuario);
    if (profile?.activo) {
      await createResetRequest(profile, nota || null);
      await recordResetAttempt(usuario, ipHash, true);
    } else {
      await recordResetAttempt(usuario, ipHash, false);
    }
  } catch {
    return {
      error:
        "No se pudo registrar la solicitud. Inténtalo más tarde o contacta a la Junta.",
    };
  }

  return {
    success:
      "Solicitud registrada. La Junta verificará tu identidad y te entregará una clave temporal.",
  };
}
