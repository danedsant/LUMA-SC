#!/usr/bin/env node
/**
 * Verifica la configuración de Supabase sin escribir datos.
 *
 * Uso:
 *   node scripts/check-supabase.mjs
 *   node scripts/check-supabase.mjs --strict
 *
 * Requiere en .env.local o .env:
 *   NEXT_PUBLIC_SUPABASE_URL
 *   NEXT_PUBLIC_SUPABASE_ANON_KEY
 *   SUPABASE_SERVICE_ROLE_KEY
 */
import { existsSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
for (const file of [".env.local", ".env"]) {
  const path = resolve(root, file);
  if (existsSync(path)) {
    process.loadEnvFile(path);
    break;
  }
}

const strict = process.argv.includes("--strict");
const rawUrl = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").trim();
const anonKey = (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "").trim();
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "").trim();

const errors = [];
const warnings = [];
const lines = [];

function pass(message) {
  lines.push(`  OK   ${message}`);
}

function warn(message) {
  warnings.push(message);
  lines.push(`  WARN ${message}`);
}

function fail(message) {
  errors.push(message);
  lines.push(`  FAIL ${message}`);
}

const baseUrl = rawUrl
  .replace(/\/rest\/v1\/?$/i, "")
  .replace(/\/+$/, "");

if (!rawUrl) {
  fail("Falta NEXT_PUBLIC_SUPABASE_URL.");
} else if (rawUrl !== baseUrl) {
  warn("La URL incluye /rest/v1; quítalo y deja solo https://<ref>.supabase.co.");
} else if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(baseUrl)) {
  fail(`URL inesperada: ${baseUrl}`);
} else {
  pass(`URL base: ${baseUrl}`);
}

if (!anonKey) fail("Falta NEXT_PUBLIC_SUPABASE_ANON_KEY.");
if (!serviceKey) fail("Falta SUPABASE_SERVICE_ROLE_KEY.");

async function request(path, key, { withBearer = true, headers = {} } = {}) {
  const requestHeaders = { apikey: key, ...headers };
  if (withBearer) requestHeaders.Authorization = `Bearer ${key}`;

  const response = await fetch(`${baseUrl}${path}`, {
    headers: requestHeaders,
    signal: AbortSignal.timeout(20000),
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { response, text, json };
}

async function checkAuthSettings() {
  if (!anonKey || !baseUrl) return;
  const { response, json } = await request("/auth/v1/settings", anonKey, {
    withBearer: false,
  });
  if (response.status !== 200) {
    fail(`La clave anon no responde en Auth (${response.status}).`);
    return;
  }
  pass("Clave anon válida en Auth.");
  if (json?.disable_signup === true) {
    pass("Registro público desactivado.");
  } else {
    warn("El registro público parece activo.");
  }
  if (json?.mailer_autoconfirm === true) {
    pass("Confirmación de correo desactivada.");
  } else {
    warn("La confirmación de correo parece activa.");
  }
  if (json?.external?.email === true) {
    pass("Proveedor Email activo.");
  } else {
    warn("El proveedor Email no aparece activo.");
  }
}

async function checkServiceAuth() {
  if (!serviceKey || !baseUrl) return;
  const { response } = await request("/auth/v1/admin/users?per_page=1", serviceKey);
  if (response.status === 200) {
    pass("Clave de servicio válida en Auth admin.");
  } else {
    fail(`La clave de servicio no autentica en Auth admin (${response.status}).`);
  }
}

async function checkTables() {
  if (!serviceKey || !baseUrl) return;

  const expected = new Map([
    ["aptos", 101],
    ["personas", 0],
    ["recibos_condominio", 100],
    ["cuotas_gas", 55],
    ["cuotas_locales", 5],
    ["egresos", 19],
  ]);

  let missing = 0;
  for (const [table, expectedCount] of expected) {
    const { response } = await request(
      `/rest/v1/${table}?select=*&limit=1`,
      serviceKey,
      { headers: { Prefer: "count=exact" } },
    );

    if (response.status === 200 || response.status === 206) {
      const contentRange = response.headers.get("content-range") ?? "";
      const count = Number(contentRange.split("/").at(-1));
      if (Number.isFinite(count)) {
        if (expectedCount > 0 && count !== expectedCount) {
          warn(`${table}: ${count} filas (esperado ${expectedCount}).`);
        } else {
          pass(`${table}: ${count} filas.`);
        }
      } else {
        pass(`${table}: accesible.`);
      }
      continue;
    }

    if (response.status === 401) {
      fail(`${table}: 401 con la clave de servicio (PostgREST).`);
      return;
    }

    if (response.status === 404) {
      missing += 1;
      continue;
    }

    warn(`${table}: respuesta ${response.status}.`);
  }

  if (missing > 0) {
    const message = `${missing} tabla(s) no existen: ejecuta npm run db:push.`;
    if (strict) fail(message);
    else warn(message);
  }
}

async function checkBuckets() {
  if (!serviceKey || !baseUrl) return;
  const { response, json } = await request("/storage/v1/bucket", serviceKey);

  if (response.status === 401) {
    fail("La clave de servicio no autentica en Storage (401).");
    return;
  }
  if (response.status !== 200 || !Array.isArray(json)) {
    fail(`Storage respondió ${response.status}.`);
    return;
  }

  const names = new Set(json.map((bucket) => bucket.name));
  const expected = ["comprobantes", "fotos-averias", "anuncios"];
  for (const name of expected) {
    if (names.has(name)) pass(`Bucket ${name} presente.`);
    else fail(`Falta el bucket ${name}.`);
  }
}

async function checkPublicMorosos() {
  if (!anonKey || !baseUrl) return;
  const { response, json } = await request(
    "/rest/v1/v_morosos_publico?select=*&limit=1",
    anonKey,
  );

  if (response.status === 200 && Array.isArray(json) && json.length > 0) {
    warn("v_morosos_publico devuelve filas a anon; revisar P-40.");
  } else if (response.status === 200) {
    pass("v_morosos_publico sin filas para anon.");
  } else {
    pass(`v_morosos_publico no accesible para anon (${response.status}).`);
  }
}

async function checkEstadoCuentaAnon() {
  if (!anonKey || !baseUrl) return;
  const { response } = await request(
    "/rest/v1/v_estado_cuenta?select=periodo_id&limit=1",
    anonKey,
  );

  if (response.status === 200) {
    fail("v_estado_cuenta es accesible para anon; debe ser privada.");
  } else if (response.status === 404) {
    fail("v_estado_cuenta no existe o no está expuesta en la API.");
  } else {
    pass(`v_estado_cuenta no accesible para anon (${response.status}).`);
  }
}

async function checkMiEstadoCuentaAnon() {
  if (!anonKey || !baseUrl) return;
  const { response } = await request(
    "/rest/v1/v_mi_estado_cuenta?select=recibo_id&limit=1",
    anonKey,
  );

  if (response.status === 200) {
    fail("v_mi_estado_cuenta es accesible para anon; debe ser privada.");
  } else if (response.status === 404) {
    fail("v_mi_estado_cuenta no existe o no está expuesta en la API.");
  } else {
    pass(`v_mi_estado_cuenta no accesible para anon (${response.status}).`);
  }
}

async function main() {
  await checkAuthSettings();
  await checkServiceAuth();
  await checkTables();
  await checkBuckets();
  await checkPublicMorosos();
  await checkEstadoCuentaAnon();
  await checkMiEstadoCuentaAnon();

  console.log("LUMA · chequeo de Supabase");
  console.log(lines.join("\n"));
  console.log(
    `\nResultado: ${errors.length} error(es), ${warnings.length} advertencia(s).`,
  );

  if (errors.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`Error inesperado: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
});
