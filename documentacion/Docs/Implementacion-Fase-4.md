# Implementación · Fase 4 — Scaffold y migraciones

> **Registro histórico.** El estado técnico vigente, incluida la autenticación por apartamento y las verificaciones del 19/11/2026, está consolidado en [`Implementaciones.md`](Implementaciones.md). Si hay contradicción, prevalece el documento central. Actualización posterior: se añadieron las migraciones `20261119000600` y `20261119000700` y el total vigente es **15**.

| Campo | Valor |
|---|---|
| Fecha | 16/11/2026 |
| Estado | Histórico al 19/11/2026; Supabase remoto migrado, auth por apartamento y 101 cuentas vecinales listas. Estado vigente en [`Implementaciones.md`](Implementaciones.md) |
| Decisión | D-23 (ubicación, repo, Node 22), D-24 (stack base) y D-25 (MUI como UI principal) |
| Referencia | [`LUMA.md`](LUMA.md) §11 y §13 |

## 1. Stack instalado

- **Next.js 16.4.6** con App Router, Turbopack y React 19.3.0.
- **Material UI v9** (`@mui/material`, `@mui/icons-material`) como UI principal, con Emotion y `@mui/material-nextjs/v16-appRouter`.
- **Supabase JS + SSR** (`@supabase/supabase-js`, `@supabase/ssr`).
- **zod**, **react-hook-form**, **date-fns**.
- **exceljs** para lectura de Excel en lugar de `xlsx` (CVEs).
- **autoskills** (`midudev/autoskills`) con skills en `.agents/skills/` y MUI Skills oficiales.
- Node 22 fijado en `.nvmrc` y `package.json` (`engines`).

> En Next 16 la guardia de sesión va en `src/proxy.ts` (no `middleware.ts`) y
> `cookies()` es asíncrono. No se usa `cacheComponents`.
>
> Se retiraron shadcn/ui y Tailwind: la UI completa usa MUI y `CssBaseline`.
> `npm audit` queda en 0 vulnerabilidades.

## 2. Archivos creados

### Aplicación

| Archivo | Función |
|---|---|
| `src/app/page.tsx` | Landing pública en español (MUI) |
| `src/app/layout.tsx` | Layout, metadatos, `lang="es"` y `Providers` |
| `src/app/providers.tsx` | `AppRouterCacheProvider` + `ThemeProvider` + `CssBaseline` |
| `src/theme.ts` | Tema MUI con paleta, tipografía y componentes base |
| `src/components/next-link.tsx` | Wrapper cliente de `next/link` para `component={Link}` (Next 16) |
| `src/app/login/page.tsx` + `login-form.tsx` | Acceso por usuario de apartamento con `TextField` y `Alert` |
| `src/app/login/actions.ts` | Server actions `login` y `logout` |
| `src/app/panel/page.tsx` | Panel mínimo con perfil y rol |
| `src/app/api/health/route.ts` | Keep-alive / chequeo de base |
| `src/proxy.ts` | Refresco de sesión y redirección a `/login` sin sesión en `/panel` |
| `src/lib/env.ts` | Validación de variables de entorno |
| `src/lib/supabase/{client,server,admin}.ts` | Clientes browser, server y admin |
| `src/lib/auth.ts` | Usuario de apartamento → alias oculto y etiquetas de rol |
| `src/lib/format.ts` | Formato de montos y fechas |
| `src/types/db.ts` | Tipos de filas principales |

### Migraciones (`supabase/migrations/`)

| Archivo | Contenido |
|---|---|
| `…000100_enums.sql` | Enums, `pgcrypto` y `fn_set_updated_at` |
| `…000200_padron.sql` | Personas, aptos, vínculos, perfiles y locales |
| `…000300_finanzas.sql` | Periodos, recibos, gas, locales y cuotas especiales |
| `…000400_pagos.sql` | Pagos, aplicaciones, banco, egresos y otros ingresos |
| `…000500_comunicacion.sql` | Anuncios, incidencias, notas y auditoría |
| `…000600_vistas.sql` | Relación de cobranza, gas, locales, morosos y conciliación |
| `…000700_rls.sql` | Funciones `current_rol`, RLS por tabla y permisos |
| `…000800_triggers.sql` | `updated_at` y auditoría de tablas clave |
| `…000900_egresos_fecha_nullable.sql` | V-11: permite fecha nula en egresos sin fecha en la fuente |
| `…001000_egresos_tipos.sql` | V-12: amplía las categorías de `egresos.tipo` |
| `…001100_storage_policies.sql` | Buckets privados y políticas de Storage por rol |
| `20261119000400_auth_apto_seguridad.sql` | Usuarios de apartamento, onboarding, preguntas y resets |
| `20261119000500_fix_auditoria_perfiles.sql` | Corrige la auditoría de `perfiles` |

### Scripts

| Archivo | Función |
|---|---|
| `scripts/import-seed.mjs` | Importa la base 2026 de forma idempotente y crea el admin |
| `scripts/verify-cuadres.mjs` | Verifica totales y diferencias de centavos contra el JSON de control |

### Skills de agentes

| Fuente | Destino | Contenido |
|---|---|---|
| `npx autoskills` | `.agents/skills/` + `skills-lock.json` | 13 skills detectadas: React, Next.js, TypeScript, Supabase, Zod, RHF, Vercel, Node, frontend, accesibilidad y SEO |
| `mui/material-ui/skills` | `.agents/skills/material-ui-*` | `material-ui-nextjs`, `material-ui-theming`, `material-ui-styling` |

OpenCode descubre `.agents/skills/` de forma nativa. Las skills están
versionadas en el repo; `.claude/skills/` es un espejo para Claude Code,
ignorado por git, que se regenera con `npx autoskills`. Para actualizar:

```bash
npx autoskills -y
```

> La URL de Supabase debe ser la base (`https://<ref>.supabase.co`). Si se
> copia con `/rest/v1/`, el SDK duplica la ruta y todo falla con 401/404.

## 3. Comandos

```bash
npm install
copy .env.example .env.local
npm run check:supabase -- --strict
npx supabase login
npx supabase link --project-ref sofxlgfmgosnbggcfbdw
npm run db:push          # incluye --remote
npm run db:types         # incluye --remote
npm run seed -- --admin-user=admin --admin-password=<clave>
npm run verify
npm run lint
npm run typecheck
npm run validate
npm run build
```

## 4. Verificación local

- `npm run lint` → 0 errores (solo advertencias históricas del validador de Fase 3).
- `npm run typecheck` → sin errores.
- `npm run build` → compila, tipa y genera `/`, `/login`, `/panel`, `/api/health` y la guardia de proxy.
- `npm audit` → 0 vulnerabilidades.
- `npm run check:supabase -- --strict` (19/11/2026) → URL, anon, service, Auth, 3 buckets y conteos OK;
  0 errores y 0 advertencias.
- `npm run db:push` → 13 migraciones aplicadas en el proyecto remoto.
- `npm run seed` → dos ejecuciones idempotentes: 101 aptos, 100 recibos, 55 cuotas de gas,
  5 locales, 19 egresos y 127 pagos (126 aplicaciones).
- `npm run verify` → 0 fallos; V-01 (banco provisional) y V-03 (3 cuotas de gas) se reportan
  como advertencias toleradas. 17 diferencias de centavos ≤ 1,33 USD.
- Sin variables de Supabase, `/login` muestra el aviso de configuración y `/panel`
  redirige a `/login`; el build no requiere secretos.

## 5. Diferencias conocidas

| Tema | Estado |
|---|---|
| V-01 corte 11.255,68 Bs | Se importa la clasificación provisional; queda para la contadora |
| V-02 apto 67 | Sin fila de cobranza; no se inventa |
| V-03 gas | 55 de 58 cuotas; el verificador lo reporta como advertencia |
| V-05 personas | Solo se importa si existe `personas.csv` local |
| Egresos USD | 1.088,02 en base vs 1.088,03 esperado por redondeo fila a fila (tolerancia 0,05) |
| V-07 centavos | 17 recibos con diferencias ≤ 1,33 USD, toleradas y contadas |
| V-11 fechas de egresos | 9 filas sin fecha se guardan con `fecha = null`; no se inventa fecha |
| V-12 tipos de egreso | Se aceptan `servicio`, `compra`, `gasto`, `mantenimiento`, `interno`, `comision` y `provision` |
| Morosos públicos | Vista creada pero **sin permiso `anon`** hasta resolver P-40 |

## 6. Pendiente manual

1. [x] Crear el proyecto Supabase y cargar las claves en `.env.local`/`.env`.
2. [x] Vincular el CLI (`login` + `link`), ejecutar `db:push`, `db:types`, `seed` y `verify`.
3. [x] Crear buckets `comprobantes`, `fotos-averias` y `anuncios`.
4. [x] Crear el admin inicial con `npm run seed -- --admin-user=admin --admin-password=...`.
5. [x] Definir y versionar las políticas de Storage por rol.
6. [ ] Probar las políticas de Storage con `anon`, `VECINO`, `CONTADOR` y `ADMIN`.
7. [ ] Crear el proyecto Vercel, cargar variables y desplegar.
8. [ ] Verificar el cron diario de `/api/health` en Vercel.
9. [x] Crear las 101 cuentas vecinales con `npm run provision:aptos`.

Ver [`Checklist.md`](Checklist.md)
y [`Pendientes.md`](Pendientes.md).

## 7. Auth por apartamento y recuperación (19/11/2026)

Se reemplazó el login por cédula por una cuenta por apartamento. Supabase Auth conserva un correo sintético oculto, definido por `AUTH_EMAIL_TEMPLATE` (por defecto `admn.churuatatorre4+{usuario}@gmail.com`), porque Auth exige email o teléfono. No se envían correos; el alias es solo la identidad interna.

- Usuarios: `apto11`, `aptopb2`, `admin`; una cuenta compartida por apartamento.
- Migración `20261119000400_auth_apto_seguridad.sql`: `perfiles.usuario` único, `cedula` nullable, `debe_cambiar_password`, `seguridad_configurada`, tablas `perfil_seguridad`, `solicitudes_reset`, `intentos_reset` y `password_reset_log`, y gate de `current_rol()`/`current_apto_id()`.
- Migración `20261119000500_fix_auditoria_perfiles.sql`: la auditoría de perfiles usa `auth_uid` porque la tabla no tiene `id`.
- Primer ingreso: cambio de contraseña (mínimo 8), selección de 2 de 12 preguntas, respuestas con `scrypt` y confirmación obligatoria.
- Recuperación: si acierta las 2 respuestas cambia la clave; si no, solicita clave temporal a la Junta. Límite de 5 fallos por 15 minutos y bloqueo de 30; intentos auditados.
- Admin: `/panel/claves` lista solicitudes y permite reset manual; exige `ADMIN` y usa service role en servidor.
- Vecino: `/panel/seguridad` permite cambiar sus 2 preguntas y respuestas confirmando la contraseña actual.
- Batch: `npm run provision:aptos` crea las 101 cuentas existentes, una por apto, y escribe el CSV de claves en `documentacion/data/personal/` (ignorado por git).
- Verificado: alias `+authcheck` aceptado, gate RLS bloquea antes del primer ingreso y habilita `VECINO` después; 102 perfiles, 101 vecinos, 102 usuarios Auth, 0 alias incorrectos, 0 usuarios `@luma.local`.
- El admin inicial y las claves temporales no se versionan; las claves quedan en `documentacion/data/personal/`. Rotar el admin si se compartió por un canal inseguro.