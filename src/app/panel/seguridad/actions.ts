"use server";

import { hashAnswer } from "@/lib/security/answers";
import { getSecurityQuestion } from "@/lib/security-questions";
import { saveSecurityAnswers } from "@/lib/security/reset";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type UpdateSecurityState = { error?: string; success?: string };

export async function updateSecurityQuestions(
  _prevState: UpdateSecurityState,
  formData: FormData,
): Promise<UpdateSecurityState> {
  const currentPassword = String(formData.get("currentPassword") ?? "");
  const answer1 = String(formData.get("answer1") ?? "").trim();
  const answer2 = String(formData.get("answer2") ?? "").trim();
  const question1 = Number(formData.get("question1"));
  const question2 = Number(formData.get("question2"));
  const confirmed = formData.get("confirmar") === "si";

  if (currentPassword.length < 6) {
    return { error: "Ingresa tu contraseña actual." };
  }
  if (
    !getSecurityQuestion(question1) ||
    !getSecurityQuestion(question2) ||
    question1 === question2
  ) {
    return { error: "Selecciona dos preguntas de seguridad diferentes." };
  }
  if (!answer1 || !answer2) {
    return { error: "Debes responder las dos preguntas de seguridad." };
  }
  if (!confirmed) {
    return {
      error: "Debes confirmar que guardarás tus preguntas en un lugar seguro.",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user?.email) {
    return { error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const { error: authError } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: currentPassword,
  });

  if (authError) {
    return { error: "La contraseña actual no es correcta." };
  }

  const { data: profile } = await supabase
    .from("perfiles")
    .select("rol, activo")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!profile || profile.rol !== "VECINO" || !profile.activo) {
    return { error: "Esta cuenta no puede actualizar preguntas." };
  }

  try {
    const [answer1Hash, answer2Hash] = await Promise.all([
      hashAnswer(answer1),
      hashAnswer(answer2),
    ]);

    await saveSecurityAnswers(
      user.id,
      question1,
      answer1Hash,
      question2,
      answer2Hash,
    );

    const admin = createAdminClient();
    const { error: profileError } = await admin
      .from("perfiles")
      .update({
        debe_cambiar_password: false,
        seguridad_configurada: true,
      })
      .eq("auth_uid", user.id);

    if (profileError) {
      return { error: "No se pudieron guardar las preguntas. Inténtalo de nuevo." };
    }
  } catch (error) {
    console.error(
      "No se pudieron guardar las preguntas de seguridad:",
      error instanceof Error ? error.message : String(error),
    );
    return { error: "No se pudieron guardar las preguntas. Inténtalo de nuevo." };
  }

  return { success: "Preguntas de seguridad actualizadas." };
}
