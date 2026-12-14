#!/usr/bin/env node
/**
 * Crea o elimina una cuenta temporal con rol CONTADOR (solo lectura).
 *
 * Uso:
 *   node scripts/provision-contador.mjs
 *   node scripts/provision-contador.mjs --usuario=aptocontador
 *   node scripts/provision-contador.mjs --cleanup
 *   node scripts/provision-contador.mjs --dry-run
 *
 * Requiere NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY y
 * AUTH_EMAIL_TEMPLATE (opcional, usa el alias por defecto).
 * La clave temporal solo se escribe en documentacion/data/personal/.
 */
import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { createClient } from "@supabase/supabase-js";

const root = resolve(import.meta.dirname, "..");

for (const file of [".env.local", ".env"]) {
  const path = resolve(root, file);
  if (existsSync(path)) {
    process.loadEnvFile(path);
    break;
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!url || !serviceKey) {
  console.error("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY.");
  process.exit(1);
}

const template =
  process.env.AUTH_EMAIL_TEMPLATE?.trim() ||
  "admn.churuatatorre4+{usuario}@gmail.com";

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((arg) => arg.startsWith("--"))
    .map((arg) => {
      const [key, ...rest] = arg.slice(2).split("=");
      return [key, rest.join("=") || true];
    }),
);

const dryRun = Boolean(args["dry-run"]);
const cleanup = Boolean(args.cleanup);
const usuario = normalizeUsuario(String(args.usuario ?? "contador"));

if (!usuario) {
  console.error("Usuario inválido.");
  process.exit(1);
}

if (!template.includes("{usuario}")) {
  console.error("AUTH_EMAIL_TEMPLATE debe incluir {usuario}.");
  process.exit(1);
}

const email = template.replaceAll("{usuario}", usuario);

const admin = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

const PASSWORD_ALPHABET =
  "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789";

function normalizeUsuario(value) {
  const compact = String(value)
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]/g, "");

  if (!compact) return "";
  if (compact === "admin") return "admin";
  if (compact.startsWith("apto")) return compact;
  return `apto${compact}`;
}

function temporaryPassword(length = 12) {
  let value = "";
  for (let index = 0; index < length; index += 1) {
    value += PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)];
  }
  return value;
}

async function findAuthUserByEmail(targetEmail) {
  const perPage = 1000;
  let page = 1;

  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({
      page,
      perPage,
    });
    if (error) throw error;

    const found = data.users.find(
      (user) => user.email?.toLowerCase() === targetEmail.toLowerCase(),
    );
    if (found) return found;
    if (data.users.length < perPage) return null;
    page += 1;
  }
}

async function findProfileByUsuario(targetUsuario) {
  const { data, error } = await admin
    .from("perfiles")
    .select("auth_uid, usuario, rol, activo")
    .eq("usuario", targetUsuario)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function removeAccount() {
  const profile = await findProfileByUsuario(usuario);
  const authUser = await findAuthUserByEmail(email);

  if (!profile && !authUser) {
    console.log(`= ${usuario} (${email}) no existe; nada que eliminar.`);
    return;
  }

  if (dryRun) {
    console.log(`- ${usuario} (${email}) se eliminaría (simulación).`);
    return;
  }

  if (authUser) {
    const { error } = await admin.auth.admin.deleteUser(authUser.id);
    if (error) throw error;
  }

  const remaining = await findProfileByUsuario(usuario);
  if (remaining) {
    const { error } = await admin
      .from("perfiles")
      .delete()
      .eq("auth_uid", remaining.auth_uid);
    if (error) throw error;
  }

  console.log(`- ${usuario} (${email}) eliminado.`);
}

async function createAccount() {
  const profile = await findProfileByUsuario(usuario);

  if (profile && profile.rol !== "CONTADOR") {
    console.error(
      `! ${usuario} ya existe con rol ${profile.rol}; no se modifica para no afectar una cuenta real.`,
    );
    process.exitCode = 1;
    return;
  }

  const authUser = await findAuthUserByEmail(email);

  if (profile && authUser && profile.auth_uid !== authUser.id) {
    console.error(
      `! ${usuario} tiene un perfil asociado a otro auth_uid; revisar manualmente.`,
    );
    process.exitCode = 1;
    return;
  }

  const password =
    typeof args.password === "string" && args.password.length >= 8
      ? args.password
      : temporaryPassword(12);

  if (typeof args.password === "string" && args.password.length < 8) {
    console.error("La clave indicada debe tener al menos 8 caracteres.");
    process.exitCode = 1;
    return;
  }

  if (dryRun) {
    console.log(
      `+ ${usuario} (${email}) rol CONTADOR ${authUser ? "actualizando clave" : "creando cuenta"} (simulación).`,
    );
    return;
  }

  let userId = authUser?.id ?? "";
  let createdAuth = false;

  if (authUser) {
    const { error } = await admin.auth.admin.updateUserById(authUser.id, {
      password,
      email_confirm: true,
      user_metadata: { usuario },
    });
    if (error) throw error;
  } else {
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { usuario },
    });
    if (error) throw error;
    userId = data.user.id;
    createdAuth = true;
  }

  if (profile) {
    const { error } = await admin
      .from("perfiles")
      .update({
        rol: "CONTADOR",
        activo: true,
        debe_cambiar_password: false,
        seguridad_configurada: true,
      })
      .eq("auth_uid", userId);
    if (error) {
      if (createdAuth) await admin.auth.admin.deleteUser(userId);
      throw error;
    }
  } else {
    const { error } = await admin.from("perfiles").insert({
      auth_uid: userId,
      cedula: null,
      usuario,
      rol: "CONTADOR",
      apto_id: null,
      activo: true,
      debe_cambiar_password: false,
      seguridad_configurada: true,
    });
    if (error) {
      if (createdAuth) await admin.auth.admin.deleteUser(userId);
      throw error;
    }
  }

  const personalDir = resolve(root, "documentacion", "data", "personal");
  mkdirSync(personalDir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const output = resolve(personalDir, `contador-temporal-${stamp}.txt`);

  writeFileSync(
    output,
    [
      `usuario: ${usuario}`,
      `email: ${email}`,
      `clave_temporal: ${password}`,
      "rol: CONTADOR",
      "nota: cuenta temporal de prueba; eliminar con node scripts/provision-contador.mjs --cleanup",
      "",
    ].join("\r\n"),
    "utf8",
  );

  console.log(`+ ${usuario} (${email}) rol CONTADOR listo.`);
  console.log(`Credenciales: ${output}`);
  console.log(
    "Recuerda eliminarla al terminar: node scripts/provision-contador.mjs --cleanup",
  );
}

async function main() {
  if (cleanup) {
    await removeAccount();
    return;
  }

  await createAccount();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
