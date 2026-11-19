# Implementación · Fase 4 — Scaffold y migraciones

| Campo | Valor |
|---|---|
| Fecha | 16/11/2026 |
| Estado | 🟡 Configuración de Supabase verificada (19/11/2026); faltan `db:push`, seed y Vercel |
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
| `src/app/login/page.tsx` + `login-form.tsx` | Acceso por cédula con `TextField` y `Alert` |
| `src/app/login/actions.ts` | Server actions `login` y `logout` |
| `src/app/panel/page.tsx` | Panel mínimo con perfil y rol |
| `src/app/api/health/route.ts` | Keep-alive / chequeo de base |
| `src/proxy.ts` | Refresco de sesión y protección de `/panel`, `/admin` |
| `src/lib/env.ts` | Validación de variables de entorno |
| `src/lib/supabase/{client,server,admin}.ts` | Clientes browser, server y admin |
| `src/lib/auth.ts` | Cédula → correo sintético y etiquetas de rol |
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
npm run check:supabase
npx supabase login
npx supabase link --project-ref sofxlgfmgosnbggcfbdw
npm run db:push
npm run db:types
npm run seed -- --admin-cedula=<cedula> --admin-password=<clave>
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
- `npm run check:supabase` (19/11/2026) → URL, anon, service, Auth y 3 buckets OK;
  1 advertencia esperada: las 6 tablas revisadas aún no existen hasta `db:push`.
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
| V-07 centavos | Hasta 17 recibos con diferencias ≤ 1,33 USD, toleradas y contadas |
| Morosos públicos | Vista creada pero **sin permiso `anon`** hasta resolver P-40 |

## 6. Pendiente manual

1. [x] Crear el proyecto Supabase y cargar las claves en `.env.local`/`.env`.
2. [ ] Vincular el CLI (`login` + `link`) y ejecutar `db:push`, `seed` y `verify`.
3. [x] Crear buckets `comprobantes`, `fotos-averias` y `anuncios`.
4. [ ] Definir y versionar las políticas de Storage por rol.
5. [ ] Crear el proyecto Vercel, cargar variables y desplegar.
6. [ ] Verificar el cron diario de `/api/health` en Vercel.
7. [ ] Cargar usuarios vecinos definitivos (hoy solo se crea el admin).

Ver [`Checklist-Cuentas-Supabase-Vercel.md`](Checklist-Cuentas-Supabase-Vercel.md)
y [`Pendientes.md`](Pendientes.md).
