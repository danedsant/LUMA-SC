# LUMA — Torre 4, La Churuata

Sistema web de gestión para la Torre 4 del Conjunto Residencial La Churuata:
cartelera digital, reporte de averías, cobranza de condominio, gas y locales, y
transparencia de ingresos y egresos.

- **Stack:** Next.js 16 (App Router) · React 19 · Material UI v9 · Emotion
- **Datos y auth:** Supabase (Postgres + Auth + Storage)
- **Despliegue:** Vercel — https://luma-sc.vercel.app (Fase 4 técnica cerrada el 17/12/2026)
- **Skills de agentes:** `npx autoskills` + MUI Skills oficiales (`.agents/skills/`)
- **Documentación del proyecto:** [`documentacion/Docs/`](documentacion/Docs/)
- **Estado técnico consolidado:** [`documentacion/Docs/Implementaciones.md`](documentacion/Docs/Implementaciones.md)

## Requisitos

- Node.js 22 LTS (`.nvmrc`)
- Cuenta y proyecto en [Supabase](https://supabase.com)
- [Supabase CLI](https://supabase.com/docs/guides/cli) (`npx supabase`)
- Cuenta en [Vercel](https://vercel.com) para desplegar

## Puesta en marcha

1. Instala dependencias:

   ```bash
   npm install
   ```

2. Copia las variables de entorno y complétalas:

   ```bash
   copy .env.example .env.local
   ```

   | Variable | Dónde se usa | Origen |
   | --- | --- | --- |
   | `NEXT_PUBLIC_SUPABASE_URL` | Cliente y servidor | Supabase → Project Settings → API |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Cliente y servidor | Supabase → Project Settings → API |
   | `SUPABASE_SERVICE_ROLE_KEY` | Solo scripts y servidor | Supabase → Project Settings → API (nunca en el cliente) |
   | `AUTH_EMAIL_TEMPLATE` | Auth interno | Alias Gmail oculto con `{usuario}`; no se envían correos |
   | `RESET_IP_SALT` | Recuperación | Sal local para hashear IPs de intentos |

3. Verifica la configuración de Supabase:

   ```bash
   npm run check:supabase
   ```

4. Vincula el proyecto y aplica las migraciones:

   ```bash
   npx supabase login
   npx supabase link --project-ref sofxlgfmgosnbggcfbdw
   npm run db:push
   ```

5. Importa la base 2026, crea el administrador y provisiona las cuentas de apartamento:

   ```bash
   npm run seed -- --admin-user=admin --admin-password=<clave>
   npm run provision:aptos
   npm run verify
   ```

   Las claves temporales se guardan en `documentacion/data/personal/`, que está
   ignorado por git. No se imprimen en consola ni se versionan.

6. Levanta el entorno local:

   ```bash
   npm run dev
   ```

## Acceso

- El login usa un **usuario de apartamento** (`apto11`, `aptopb2`, etc.) o `admin`; no usa la cédula.
- Supabase Auth guarda un alias Gmail oculto definido por `AUTH_EMAIL_TEMPLATE`; la aplicación no envía correos.
- En el primer ingreso el vecino debe cambiar la contraseña y configurar 2 de 12 preguntas de seguridad.
- La recuperación automática está en `/olvide-clave`; si el vecino no recuerda las respuestas, `/solicitar-reset` genera una solicitud para la Junta.
- El administrador gestiona solicitudes y claves temporales en `/panel/claves`; el vecino cambia sus preguntas en `/panel/seguridad`.
- Las claves temporales viven en `documentacion/data/personal/`, fuera de git. No las publiques ni las commitees.

## Datos base

La base 2026 vive en `documentacion/data/base-2026/` (CSV) y se valida antes de
importar:

```bash
node documentacion/scripts/validate-seed.mjs documentacion/data/base-2026
```

`personas.csv` **no se versiona** (datos personales). Usa
`personas.example.csv` como plantilla local.

## Scripts

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Build de producción |
| `npm run lint` | ESLint |
| `npm run typecheck` | Verificación de tipos |
| `npm run test` | Pruebas unitarias y de componente (Vitest) |
| `npm run test:watch` | Pruebas en modo vigilancia |
| `npm run validate` | Valida los CSV de la base 2026 |
| `npm run seed` | Importa la base 2026 a Supabase (idempotente) |
| `npm run provision:aptos` | Crea las cuentas de apartamento y su CSV de claves |
| `npm run provision:admin` | Crea o actualiza un segundo administrador (`--dry-run`, `--usuario`) |
| `npm run provision:contador` | Crea o elimina (`--cleanup`) una cuenta temporal `CONTADOR` |
| `npm run check:storage` | Prueba la matriz de Storage RLS por rol (credenciales `E2E_*` en `.env.e2e`) |
| `npm run verify` | Verifica los cuadres contra `expected-base-2026.json` |
| `npm run check:supabase` | Verifica URL, claves, Auth, tablas, buckets y que `v_estado_cuenta` y `v_mi_estado_cuenta` no sean públicas (sin escribir) |
| `npm run db:push` | Aplica migraciones al proyecto vinculado |
| `npm run db:types` | Genera tipos TypeScript desde la base vinculada |

## Estructura

```text
src/
  app/            Landing, login, primer ingreso, recuperación, panel y api/health
  components/     `next-link` y componentes compartidos
  lib/            Supabase, auth, seguridad, formato y entorno
  proxy.ts        Guardia de sesión (Next 16)
  theme.ts        Tema MUI
supabase/
  migrations/     Esquema, vistas, RLS y triggers
  tests/          Pruebas SQL de RLS en rollback
scripts/          Importación y verificación de datos
documentacion/    Docs, datos y validador de la Fase 3
.agents/skills/   Skills de agentes versionadas (autoskills + MUI)
```

## Seguridad

- RLS activo en todas las tablas; los vecinos solo ven su apartamento.
- Los pagos de condominio solo se registran desde el panel `ADMIN` mediante la RPC atómica `fn_registrar_pago_condominio`; `VECINO` no puede insertar pagos ni aplicaciones directamente.
- Los triggers de `pago_aplicaciones` validan montos, saldos y destino y mantienen sincronizados `pagos_usd` y `saldo_actual_usd` de los recibos.
- Todas las vistas usan `security_invoker`; `v_estado_cuenta` solo devuelve filas a `ADMIN`/`CONTADOR` y `anon` no tiene acceso.
- `v_mi_estado_cuenta` filtra por `current_apto_id()`: cada `VECINO` solo ve su propio estado de cuenta, recibos y pagos; `anon` no tiene acceso.
- Hasta completar el primer ingreso, `current_rol()` y `current_apto_id()` devuelven `null` y bloquean el acceso a datos y Storage.
- Las respuestas de seguridad se guardan con `scrypt`; la recuperación tiene rate limit y auditoría.
- La `service_role` key solo se usa en scripts y en el servidor.
- No se versionan cédulas, teléfonos, correos ni claves.
- El reporte público de morosidad se publica **solo** como código de
  apartamento y monto (D-13), y queda pendiente de revisión legal (P-40).

## Despliegue

La app está desplegada en producción en **https://luma-sc.vercel.app** (proyecto Vercel `luma-sc`, commit `24b3c2d`). El E2E de auth y Storage RLS fue ejecutado (ver [`documentacion/Docs/Siguiente-Paso-E2E-Auth-Storage.md`](documentacion/Docs/Siguiente-Paso-E2E-Auth-Storage.md)) y el runbook de Vercel quedó completado con su evidencia en [`documentacion/Docs/Siguiente-Paso-Vercel.md`](documentacion/Docs/Siguiente-Paso-Vercel.md) §6.

- `/api/health` responde 200 con `ok: true`, `service: "luma"` y `db: "ok"`.
- El cron diario `/api/health` (`0 12 * * *`) está configurado en `vercel.json` y se ejecutó en producción.
- La Fase 4 técnica está cerrada; el **hardening SQL (migración 17)**, la **Cobranza solo lectura (migración 18)**, el **registro/aplicación de pagos de condominio (migración 19)** y el **Padrón y usuarios** (`/panel/padron`) ya están aplicados. Advisors de seguridad: 0 `ERROR`, 5 `WARN` y 2 `INFO` (sin cambios tras la migración nueva); Performance: 0 `ERROR` y 27 `WARN` (sin cambios). Siguen los demás módulos de Fase 5 (gas, locales y reportes). Detalle en [`documentacion/Docs/Pendientes.md`](documentacion/Docs/Pendientes.md) §4.1 y §3.

Variables requeridas en Vercel (Production, Preview y Development): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_EMAIL_TEMPLATE` y `RESET_IP_SALT`. Los valores nunca se versionan.
