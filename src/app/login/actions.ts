"use server";

import { redirect } from "next/navigation";

import { isValidUsuario, normalizeUsuario, usuarioToEmail } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

export type LoginState = { error?: string };

export async function login(
  _prevState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const usuario = normalizeUsuario(String(formData.get("usuario") ?? ""));
  const password = String(formData.get("password") ?? "");

  if (!isValidUsuario(usuario)) {
    return { error: "Ingresa un usuario válido, por ejemplo apto11." };
  }
  if (password.length < 6) {
    return { error: "La contraseña debe tener al menos 6 caracteres." };
  }

  let supabase;
  try {
    supabase = await createClient();
  } catch {
    return {
      error:
        "El sistema aún no está conectado a Supabase. Configura .env.local.",
    };
  }

  let email: string;
  try {
    email = usuarioToEmail(usuario);
  } catch {
    return { error: "Usuario o contraseña incorrectos." };
  }

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user) {
    return { error: "Usuario o contraseña incorrectos." };
  }

  const { data: perfil } = await supabase
    .from("perfiles")
    .select("rol, activo, debe_cambiar_password, seguridad_configurada")
    .eq("auth_uid", data.user.id)
    .maybeSingle();

  if (!perfil || !perfil.activo) {
    await supabase.auth.signOut();
    return { error: "Esta cuenta no está habilitada. Contacta a la Junta." };
  }

  if (
    perfil.rol === "VECINO" &&
    (perfil.debe_cambiar_password || !perfil.seguridad_configurada)
  ) {
    redirect("/primer-ingreso");
  }

  redirect("/panel");
}

export async function logout(): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.auth.signOut();
  } catch {
    // Sin Supabase configurado no hay sesión que cerrar.
  }
  redirect("/login");
}
