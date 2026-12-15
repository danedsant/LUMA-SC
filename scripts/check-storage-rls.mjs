#!/usr/bin/env node
/**
 * Valida la matriz de Storage RLS con anon, VECINO, CONTADOR y ADMIN.
 *
 * Uso:
 *   node scripts/check-storage-rls.mjs
 *
 * Credenciales (en .env.e2e, .env.local o .env — .env.e2e tiene prioridad):
 *   E2E_VECINO_PASSWORD=...
 *   E2E_CONTADOR_PASSWORD=...
 *   E2E_ADMIN_PASSWORD=...        opcional; prueba el rol ADMIN con sesión real
 *
 * Opcionales:
 *   --vecino=apto11               usuario del vecino piloto
 *   --contador=aptocontador       usuario CONTADOR (si no, toma el primero activo)
 *   --admin=admin
 *
 * Requiere NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY,
 * SUPABASE_SERVICE_ROLE_KEY y AUTH_EMAIL_TEMPLATE.
 * Crea archivos e2e-* y los elimina al terminar.
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

import { createClient } from "@supabase/supabase-js";

const root = resolve(import.meta.dirname, "..");

for (const file of [".env.local", ".env", ".env.e2e"]) {
  const path = resolve(root, file);
  if (existsSync(path)) {
    process.loadEnvFile(path);
  }
}

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const template =
  process.env.AUTH_EMAIL_TEMPLATE?.trim() ||
  "admn.churuatatorre4+{usuario}@gmail.com";

if (!url || !anonKey || !serviceKey) {
  console.error(
    "Faltan NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY o SUPABASE_SERVICE_ROLE_KEY.",
  );
  process.exit(1);
}

if (!template.includes("{usuario}")) {
  console.error("AUTH_EMAIL_TEMPLATE debe incluir {usuario}.");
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

const vecinoUsuario = normalizeUsuario(
  String(args.vecino ?? "apto11"),
);
const contadorArg =
  typeof args.contador === "string" ? normalizeUsuario(args.contador) : null;
const adminUsuario = normalizeUsuario(String(args.admin ?? "admin"));

const vecinoPassword =
  process.env.E2E_VECINO_PASSWORD ?? String(args["vecino-password"] ?? "");
const contadorPassword =
  process.env.E2E_CONTADOR_PASSWORD ?? String(args["contador-password"] ?? "");
const adminPassword =
  process.env.E2E_ADMIN_PASSWORD ?? String(args["admin-password"] ?? "");

if (!vecinoPassword) {
  console.error(
    "Falta E2E_VECINO_PASSWORD (clave actual del vecino piloto).",
  );
  process.exit(1);
}
if (!contadorPassword) {
  console.error(
    "Falta E2E_CONTADOR_PASSWORD (ejecuta primero npm run provision:contador).",
  );
  process.exit(1);
}

const service = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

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

function emailFor(usuario) {
  return template.replaceAll("{usuario}", usuario);
}

function createAnon() {
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

async function signIn(usuario, password, label) {
  const client = createAnon();
  const { data, error } = await client.auth.signInWithPassword({
    email: emailFor(usuario),
    password,
  });
  if (error || !data.user) {
    throw new Error(
      `No se pudo iniciar sesión como ${label} (${usuario}): ${error?.message ?? "sin usuario"}`,
    );
  }
  return client;
}

async function getProfile(usuario) {
  const { data, error } = await service
    .from("perfiles")
    .select("auth_uid, usuario, rol, apto_id, activo")
    .eq("usuario", usuario)
    .maybeSingle();
  if (error) throw error;
  return data;
}

const results = [];
let failures = 0;

function pass(name, detail = "") {
  results.push({ name, ok: true });
  console.log(`  OK   ${name}${detail ? ` (${detail})` : ""}`);
}

function fail(name, detail = "") {
  failures += 1;
  results.push({ name, ok: false, detail });
  console.log(`  FAIL ${name}${detail ? ` — ${detail}` : ""}`);
}

async function expectAllowed(name, operation) {
  try {
    const { error } = await operation();
    if (error) fail(name, error.message);
    else pass(name);
  } catch (error) {
    fail(name, error instanceof Error ? error.message : String(error));
  }
}

async function expectDenied(name, operation) {
  try {
    const { error } = await operation();
    if (error) pass(name, error.message);
    else fail(name, "la operación no devolvió error");
  } catch (error) {
    pass(name, error instanceof Error ? error.message : "excepción");
  }
}

async function readText(client, bucket, path) {
  const { data, error } = await client.storage.from(bucket).download(path);
  if (error) return { error };
  return { text: await data.text() };
}

async function main() {
  const vecino = await getProfile(vecinoUsuario);
  if (!vecino || vecino.rol !== "VECINO" || !vecino.apto_id) {
    throw new Error(
      `El vecino ${vecinoUsuario} no existe, no es VECINO o no tiene apartamento.`,
    );
  }

  let contadorUsuario = contadorArg;
  if (!contadorUsuario) {
    const { data, error } = await service
      .from("perfiles")
      .select("usuario")
      .eq("rol", "CONTADOR")
      .eq("activo", true)
      .not("usuario", "is", null)
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    contadorUsuario = data?.usuario ?? "";
  }

  if (!contadorUsuario) {
    throw new Error(
      "No hay cuenta CONTADOR activa. Ejecuta npm run provision:contador.",
    );
  }

  const { data: otros, error: otrosError } = await service
    .from("perfiles")
    .select("auth_uid, apto_id, usuario")
    .eq("rol", "VECINO")
    .not("apto_id", "is", null)
    .neq("auth_uid", vecino.auth_uid)
    .limit(1);
  if (otrosError) throw otrosError;

  const otro = otros?.[0];
  if (!otro) throw new Error("No hay otro apartamento para la prueba negativa.");

  console.log(
    `Storage RLS · vecino=${vecinoUsuario} contador=${contadorUsuario} otro=${otro.usuario}\n`,
  );

  const anon = createAnon();
  const vecinoClient = await signIn(vecinoUsuario, vecinoPassword, "VECINO");
  const contadorClient = await signIn(
    contadorUsuario,
    contadorPassword,
    "CONTADOR",
  );

  let adminClient = service;
  let adminRole = "service_role";
  if (adminPassword) {
    adminClient = await signIn(adminUsuario, adminPassword, "ADMIN");
    adminRole = "ADMIN";
  } else {
    console.log(
      "WARN sin E2E_ADMIN_PASSWORD: los casos ADMIN se ejecutan con service_role.\n",
    );
  }

  const stamp = `e2e-${new Date().toISOString().slice(0, 10)}-${Date.now()}`;
  const paths = {
    comprobantes: {
      admin: `${vecino.apto_id}/${stamp}-admin.txt`,
      vecino: `${vecino.apto_id}/${stamp}-vecino.txt`,
      contador: `${vecino.apto_id}/${stamp}-contador.txt`,
      anon: `${vecino.apto_id}/${stamp}-anon.txt`,
      foreignVecino: `${otro.apto_id}/${stamp}-vecino.txt`,
      base: `${vecino.apto_id}/${stamp}-base.txt`,
      foreignBase: `${otro.apto_id}/${stamp}-base.txt`,
    },
    "fotos-averias": {
      admin: `${vecino.auth_uid}/${stamp}-admin.txt`,
      vecino: `${vecino.auth_uid}/${stamp}-vecino.txt`,
      contador: `${vecino.auth_uid}/${stamp}-contador.txt`,
      anon: `${vecino.auth_uid}/${stamp}-anon.txt`,
      foreignVecino: `${otro.auth_uid}/${stamp}-vecino.txt`,
      base: `${vecino.auth_uid}/${stamp}-base.txt`,
      foreignBase: `${otro.auth_uid}/${stamp}-base.txt`,
    },
    anuncios: {
      admin: `${stamp}-admin.txt`,
      vecino: `${stamp}-vecino.txt`,
      contador: `${stamp}-contador.txt`,
      anon: `${stamp}-anon.txt`,
      base: `${stamp}-base.txt`,
    },
  };

  const cleanup = async () => {
    for (const [bucket, entries] of Object.entries(paths)) {
      const list = Object.values(entries);
      const { error } = await service.storage.from(bucket).remove(list);
      if (error) console.error(`Limpieza ${bucket}: ${error.message}`);
    }
  };

  try {
    console.log("Preparación (service_role)");
    const seeds = [
      ["comprobantes", paths.comprobantes.base, "base-comprobante"],
      ["comprobantes", paths.comprobantes.foreignBase, "base-ajeno"],
      ["fotos-averias", paths["fotos-averias"].base, "base-foto"],
      ["fotos-averias", paths["fotos-averias"].foreignBase, "base-foto-ajena"],
      ["anuncios", paths.anuncios.base, "base-anuncio"],
    ];
    for (const [bucket, path, content] of seeds) {
      const { error } = await service.storage
        .from(bucket)
        .upload(path, content, { upsert: true });
      if (error) throw new Error(`Semilla ${bucket}/${path}: ${error.message}`);
    }
    console.log("  OK   objetos de prueba creados\n");

    console.log("Casos anon");
    await expectDenied("anon lee comprobantes", () =>
      anon.storage.from("comprobantes").download(paths.comprobantes.base),
    );
    await expectDenied("anon lee fotos-averias", () =>
      anon.storage.from("fotos-averias").download(paths["fotos-averias"].base),
    );
    await expectDenied("anon lee anuncios", () =>
      anon.storage.from("anuncios").download(paths.anuncios.base),
    );
    await expectDenied("anon sube comprobantes", () =>
      anon.storage
        .from("comprobantes")
        .upload(paths.comprobantes.anon, "anon", { upsert: true }),
    );
    await expectDenied("anon sube fotos-averias", () =>
      anon.storage
        .from("fotos-averias")
        .upload(paths["fotos-averias"].anon, "anon", { upsert: true }),
    );
    await expectDenied("anon sube anuncios", () =>
      anon.storage
        .from("anuncios")
        .upload(paths.anuncios.anon, "anon", { upsert: true }),
    );

    console.log("\nCasos VECINO");
    await expectAllowed("vecino sube comprobante propio", () =>
      vecinoClient.storage
        .from("comprobantes")
        .upload(paths.comprobantes.vecino, "vecino", { upsert: true }),
    );
    await expectAllowed("vecino lee comprobante propio", () =>
      vecinoClient.storage.from("comprobantes").download(paths.comprobantes.base),
    );
    await expectDenied("vecino lee comprobante ajeno", () =>
      vecinoClient.storage
        .from("comprobantes")
        .download(paths.comprobantes.foreignBase),
    );
    await expectDenied("vecino sube comprobante ajeno", () =>
      vecinoClient.storage
        .from("comprobantes")
        .upload(paths.comprobantes.foreignVecino, "vecino", { upsert: true }),
    );
    await expectAllowed("vecino sube foto propia", () =>
      vecinoClient.storage
        .from("fotos-averias")
        .upload(paths["fotos-averias"].vecino, "vecino", { upsert: true }),
    );
    await expectAllowed("vecino lee foto propia", () =>
      vecinoClient.storage
        .from("fotos-averias")
        .download(paths["fotos-averias"].base),
    );
    await expectDenied("vecino lee foto ajena", () =>
      vecinoClient.storage
        .from("fotos-averias")
        .download(paths["fotos-averias"].foreignBase),
    );
    await expectDenied("vecino sube foto ajena", () =>
      vecinoClient.storage
        .from("fotos-averias")
        .upload(paths["fotos-averias"].foreignVecino, "vecino", {
          upsert: true,
        }),
    );
    await expectAllowed("vecino lee anuncios", () =>
      vecinoClient.storage.from("anuncios").download(paths.anuncios.base),
    );
    await expectDenied("vecino sube anuncios", () =>
      vecinoClient.storage
        .from("anuncios")
        .upload(paths.anuncios.vecino, "vecino", { upsert: true }),
    );

    for (const [bucket, key] of [
      ["comprobantes", "comprobantes"],
      ["fotos-averias", "fotos-averias"],
    ]) {
      const path = paths[key].vecino;
      const { error: updateError } = await vecinoClient.storage
        .from(bucket)
        .update(path, "modificado", { upsert: false });
      if (updateError) pass(`vecino actualiza ${bucket} propio`, updateError.message);
      else {
        const { text } = await readText(service, bucket, path);
        if (text === "modificado") fail(`vecino actualiza ${bucket} propio`, "se modificó el archivo");
        else pass(`vecino actualiza ${bucket} propio`, "sin efecto");
      }

      await vecinoClient.storage.from(bucket).remove([path]);
      const { error: readError } = await readText(service, bucket, path);
      const deleted =
        Boolean(readError) &&
        (String(readError.statusCode) === "404" ||
          /not found/i.test(readError.message));
      if (!readError) pass(`vecino borra ${bucket} propio`, "sin efecto");
      else if (deleted) fail(`vecino borra ${bucket} propio`, "se borró el archivo");
      else
        fail(
          `vecino borra ${bucket} propio`,
          `no se pudo verificar: ${readError.message}`,
        );
    }

    console.log("\nCasos CONTADOR");
    await expectAllowed("contador lee comprobantes", () =>
      contadorClient.storage
        .from("comprobantes")
        .download(paths.comprobantes.base),
    );
    await expectAllowed("contador lee fotos-averias", () =>
      contadorClient.storage
        .from("fotos-averias")
        .download(paths["fotos-averias"].base),
    );
    await expectAllowed("contador lee anuncios", () =>
      contadorClient.storage.from("anuncios").download(paths.anuncios.base),
    );
    await expectDenied("contador sube comprobantes", () =>
      contadorClient.storage
        .from("comprobantes")
        .upload(paths.comprobantes.contador, "contador", { upsert: true }),
    );
    await expectDenied("contador sube fotos-averias", () =>
      contadorClient.storage
        .from("fotos-averias")
        .upload(paths["fotos-averias"].contador, "contador", { upsert: true }),
    );
    await expectDenied("contador sube anuncios", () =>
      contadorClient.storage
        .from("anuncios")
        .upload(paths.anuncios.contador, "contador", { upsert: true }),
    );

    console.log(`\nCasos ADMIN (${adminRole})`);
    await expectAllowed("admin sube comprobantes", () =>
      adminClient.storage
        .from("comprobantes")
        .upload(paths.comprobantes.admin, "admin", { upsert: true }),
    );
    await expectAllowed("admin sube fotos-averias", () =>
      adminClient.storage
        .from("fotos-averias")
        .upload(paths["fotos-averias"].admin, "admin", { upsert: true }),
    );
    await expectAllowed("admin sube anuncios", () =>
      adminClient.storage
        .from("anuncios")
        .upload(paths.anuncios.admin, "admin", { upsert: true }),
    );
    await expectAllowed("admin lee comprobantes", () =>
      adminClient.storage
        .from("comprobantes")
        .download(paths.comprobantes.base),
    );
    await expectAllowed("admin lee fotos-averias", () =>
      adminClient.storage
        .from("fotos-averias")
        .download(paths["fotos-averias"].base),
    );
    await expectAllowed("admin borra archivos de prueba", async () => {
      const resultsToDelete = await Promise.all([
        adminClient.storage
          .from("comprobantes")
          .remove([paths.comprobantes.admin]),
        adminClient.storage
          .from("fotos-averias")
          .remove([paths["fotos-averias"].admin]),
        adminClient.storage.from("anuncios").remove([paths.anuncios.admin]),
      ]);
      return { error: resultsToDelete.find((result) => result.error)?.error ?? null };
    });
  } finally {
    await cleanup();
    console.log("\nLimpieza completada.");
  }

  console.log(
    `\nResumen: ${results.length - failures} OK, ${failures} fallos.`,
  );
  if (failures > 0) process.exitCode = 1;
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
