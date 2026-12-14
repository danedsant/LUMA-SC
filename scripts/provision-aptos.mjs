#!/usr/bin/env node
/**
 * Provisiona una cuenta de acceso por apartamento.
 *
 * Uso:
 *   node scripts/provision-aptos.mjs
 *   node scripts/provision-aptos.mjs --dry-run
 *   node scripts/provision-aptos.mjs --apto=11
 *
 * Requiere NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.
 * Las claves temporales solo se escriben en documentacion/data/personal/.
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

const args = Object.fromEntries(
  process.argv
    .slice(2)
    .filter((arg) => arg.startsWith("--"))
    .map((arg) => {
      const [key, ...rest] = arg.slice(2).split("=");
      return [key, rest.join("=") || true];
    }),
);

const template =
  process.env.AUTH_EMAIL_TEMPLATE?.trim() ||
  "admn.churuatatorre4+{usuario}@gmail.com";
const dryRun = Boolean(args["dry-run"]);
const onlyApto = args.apto ? normalizeUsuario(String(args.apto)) : null;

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

function usuarioFromApto(codigo) {
  return normalizeUsuario(`apto${codigo}`);
}

function usuarioToEmail(usuario) {
  if (!/^(admin|apto[a-z0-9]+)$/.test(usuario)) {
    throw new Error(`Usuario inválido: ${usuario}`);
  }
  if (!template.includes("{usuario}")) {
    throw new Error("AUTH_EMAIL_TEMPLATE debe incluir {usuario}");
  }
  return template.replaceAll("{usuario}", usuario);
}

function temporaryPassword(length = 12) {
  let value = "";
  for (let index = 0; index < length; index += 1) {
    value += PASSWORD_ALPHABET[randomInt(PASSWORD_ALPHABET.length)];
  }
  return value;
}

function csvValue(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function delay(ms) {
  return new Promise((resolveDelay) => setTimeout(resolveDelay, ms));
}

async function findAuthUser(email) {
  const { data, error } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (error) throw error;
  return data.users.find((user) => user.email?.toLowerCase() === email.toLowerCase());
}

async function main() {
  console.log("Provisionando cuentas de apartamento.\n");

  const { data: aptos, error: aptosError } = await admin
    .from("aptos")
    .select("id, codigo, activo")
    .eq("activo", true)
    .order("codigo", { ascending: true });

  if (aptosError) throw aptosError;

  const targets = (aptos ?? []).filter((apto) => {
    if (!onlyApto) return true;
    return usuarioFromApto(apto.codigo) === onlyApto;
  });

  if (targets.length === 0) {
    throw new Error("No se encontraron apartamentos para provisionar.");
  }

  const { data: profiles, error: profilesError } = await admin
    .from("perfiles")
    .select("auth_uid, usuario, apto_id")
    .eq("rol", "VECINO");

  if (profilesError) throw profilesError;

  const aptoIds = new Set((profiles ?? []).map((profile) => profile.apto_id));
  const usuarios = new Set(
    (profiles ?? []).map((profile) => profile.usuario).filter(Boolean),
  );

  const rows = [];
  let created = 0;
  let skipped = 0;
  let failed = 0;

  for (const apto of targets) {
    const usuario = usuarioFromApto(apto.codigo);

    if (aptoIds.has(apto.id) || usuarios.has(usuario)) {
      skipped += 1;
      console.log(`= ${usuario} ya existe`);
      continue;
    }

    const email = usuarioToEmail(usuario);
    const password = temporaryPassword(12);

    if (dryRun) {
      console.log(`+ ${usuario} (simulación)`);
      created += 1;
      continue;
    }

    let userId = "";
    let createdAuth = false;

    const { data: authResult, error: authError } =
      await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
        user_metadata: { usuario },
      });

    if (authError) {
      const existing = await findAuthUser(email);
      if (!existing) {
        failed += 1;
        console.error(`! ${usuario}: ${authError.message}`);
        continue;
      }

      userId = existing.id;
      const { error: updateError } = await admin.auth.admin.updateUserById(
        userId,
        { password, email_confirm: true },
      );
      if (updateError) {
        failed += 1;
        console.error(`! ${usuario}: ${updateError.message}`);
        continue;
      }
    } else {
      userId = authResult.user.id;
      createdAuth = true;
    }

    const { error: profileError } = await admin.from("perfiles").insert({
      auth_uid: userId,
      cedula: null,
      usuario,
      rol: "VECINO",
      apto_id: apto.id,
      activo: true,
      debe_cambiar_password: true,
      seguridad_configurada: false,
    });

    if (profileError) {
      failed += 1;
      console.error(`! ${usuario}: ${profileError.message}`);
      if (createdAuth) {
        await admin.auth.admin.deleteUser(userId);
      }
      continue;
    }

    rows.push({
      usuario,
      apartamento: apto.codigo,
      email,
      password,
    });
    created += 1;
    console.log(`+ ${usuario} (${apto.codigo})`);

    await delay(120);
  }

  if (rows.length > 0) {
    const personalDir = resolve(root, "documentacion", "data", "personal");
    mkdirSync(personalDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    const output = resolve(personalDir, `credenciales-aptos-${stamp}.csv`);
    const lines = [
      "usuario,apartamento,email,clave_temporal,primer_ingreso",
      ...rows.map((row) =>
        [
          row.usuario,
          row.apartamento,
          row.email,
          row.password,
          "si",
        ]
          .map(csvValue)
          .join(","),
      ),
    ];

    writeFileSync(output, `\uFEFF${lines.join("\r\n")}\r\n`, "utf8");
    console.log(`\nCredenciales: ${output}`);
  }

  console.log(
    `\nResumen: ${created} creadas, ${skipped} existentes, ${failed} fallidas.`,
  );

  if (failed > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
