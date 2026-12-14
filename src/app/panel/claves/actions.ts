"use server";

import { createTemporaryPassword } from "@/lib/security/temp-password";
import {
  logPasswordReset,
  markProfilePasswordPending,
  resolveResetRequests,
  setUserPassword,
  type ResetProfile,
} from "@/lib/security/reset";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type AdminResetState = {
  error?: string;
  password?: string;
  usuario?: string;
};

export async function adminResetPassword(
  _prevState: AdminResetState,
  formData: FormData,
): Promise<AdminResetState> {
  const targetUid = String(formData.get("authUid") ?? "");
  const clearSecurity = formData.get("clearSecurity") === "si";

  if (!targetUid) {
    return { error: "Selecciona una cuenta válida." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const { data: actor } = await supabase
    .from("perfiles")
    .select("rol")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (actor?.rol !== "ADMIN") {
    return { error: "No tienes permisos para resetear contraseñas." };
  }

  const admin = createAdminClient();
  const { data: target } = await admin
    .from("perfiles")
    .select(
      "auth_uid, apto_id, usuario, rol, activo, debe_cambiar_password, seguridad_configurada",
    )
    .eq("auth_uid", targetUid)
    .maybeSingle();

  if (!target || target.rol !== "VECINO") {
    return { error: "La cuenta seleccionada no es un vecino válido." };
  }

  const profile = target as ResetProfile;
  const temporaryPassword = createTemporaryPassword(12);

  try {
    await setUserPassword(profile.auth_uid, temporaryPassword);
    await markProfilePasswordPending(profile.auth_uid, true, clearSecurity);
    await logPasswordReset(profile, "admin", null, user.id);
    await resolveResetRequests(profile.auth_uid, user.id);
  } catch {
    return {
      error:
        "No se pudo resetear la contraseña. Revisa los datos e inténtalo de nuevo.",
    };
  }

  return {
    usuario: profile.usuario ?? "Cuenta",
    password: temporaryPassword,
  };
}
