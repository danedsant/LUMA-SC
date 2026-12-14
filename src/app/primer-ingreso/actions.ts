"use server";

import { redirect } from "next/navigation";

import { hashAnswer } from "@/lib/security/answers";
import { getSecurityQuestion } from "@/lib/security-questions";
import { saveSecurityAnswers } from "@/lib/security/reset";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

export type FirstLoginState = { error?: string };

export async function completeFirstLogin(
  _prevState: FirstLoginState,
  formData: FormData,
): Promise<FirstLoginState> {
  const password = String(formData.get("password") ?? "");
  const confirmPassword = String(formData.get("confirmPassword") ?? "");
  const answer1 = String(formData.get("answer1") ?? "").trim();
  const answer2 = String(formData.get("answer2") ?? "").trim();
  const question1 = Number(formData.get("question1"));
  const question2 = Number(formData.get("question2"));
  const confirmed = formData.get("confirmar") === "si";

  if (password.length < 8) {
    return { error: "La nueva contraseña debe tener al menos 8 caracteres." };
  }
  if (password !== confirmPassword) {
    return { error: "Las contraseñas no coinciden." };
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

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return { error: "El sistema no está conectado a Supabase." };
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "Tu sesión expiró. Vuelve a iniciar sesión." };
  }

  const admin = createAdminClient();
  const { data: perfil } = await admin
    .from("perfiles")
    .select("rol, activo")
    .eq("auth_uid", user.id)
    .maybeSingle();

  if (!perfil || perfil.rol !== "VECINO" || !perfil.activo) {
    return { error: "Esta cuenta no puede completar el primer ingreso." };
  }

  const { error: passwordError } = await supabase.auth.updateUser({ password });
  if (passwordError) {
    return {
      error:
        "No se pudo cambiar la contraseña. Usa una clave diferente y de al menos 8 caracteres.",
    };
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

    const { error: profileError } = await admin
      .from("perfiles")
      .update({
        debe_cambiar_password: false,
        seguridad_configurada: true,
      })
      .eq("auth_uid", user.id);

    if (profileError) {
      return {
        error:
          "La contraseña cambió, pero no se guardaron las preguntas. Vuelve a intentarlo.",
      };
    }
  } catch {
    return {
      error:
        "La contraseña cambió, pero no se guardaron las preguntas. Vuelve a intentarlo.",
    };
  }

  redirect("/panel");
}
