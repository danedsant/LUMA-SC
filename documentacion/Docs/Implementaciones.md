# Implementaciones — LUMA

> **Documento central de implementación.** Consolida el estado técnico de las fases 3 y 4, los cambios de autenticación del 19/11/2026 y las verificaciones realizadas. Los documentos `Implementacion-2026-11-16.md` e `Implementacion-Fase-4.md` quedan como registros históricos; si contradicen este documento, prevalece este archivo.

| Campo | Valor |
|---|---|
| Última actualización | 16/12/2026 |
| Fase actual | Fase 4 con auth, Storage y E2E cerrados; falta Vercel · Fase 5 por iniciar |
| Estado | Auth por apartamento y 101 cuentas vecinales operativas; `v_estado_cuenta`, Storage RLS y E2E de auth verificados; falta Vercel |
| Referencias | [`LUMA.md`](LUMA.md) §3–§13 · [`Pendientes.md`](Pendientes.md) · [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) |
| Regla | No versionar claves, contraseñas ni datos personales |

---

## 1. Resumen ejecutivo

- La aplicación usa **Next.js 16.4.6**, React 19.3 y Material UI v9.
- Supabase remoto `sofxlgfmgosnbggcfbdw` tiene **16 migraciones** aplicadas, RLS, vistas con `security_invoker`, triggers y tres buckets privados.
- La base 2026 está importada de forma idempotente: **101 aptos, 100 recibos, 55 cuotas de gas, 5 locales y 19 egresos**.
- El acceso es por **usuario de apartamento** (`apto11`, `aptopb2`, etc.) o `admin`; no por cédula.
- Supabase Auth usa un **alias Gmail oculto** definido por `AUTH_EMAIL_TEMPLATE`; no se envían correos.
- Existen **102 perfiles**: 1 admin y 101 vecinos; **102 usuarios Auth**; 0 alias incorrectos y 0 usuarios `@luma.local`.
- El primer ingreso exige cambiar la clave y configurar **2 de 12 preguntas de seguridad**.
- La recuperación automática requiere las 2 respuestas correctas; el administrador puede emitir una clave temporal desde `/panel/claves`.
- Pendientes inmediatos: despliegue en Vercel y operación (respaldo, credenciales, segundo admin).

---

## 2. Línea de tiempo

| Fecha | Hito |
|---|---|
| 16/11/2026 | Cierre de Fase 3: base 2026, validador y repositorio versionado |
| 16/11/2026 | Scaffold Next.js 16 + MUI v9 y migraciones iniciales |
| 19/11/2026 | Proyecto Supabase remoto vinculado y migrado |
| 19/11/2026 | Seed idempotente y verificación de cuadres |
| 19/11/2026 | Admin y 101 cuentas vecinales creados |
| 19/11/2026 | Auth por apartamento, preguntas de seguridad y resets implementados |
| 19/11/2026 | Gate RLS y políticas de administración probados a nivel de base |
| 19/11/2026 | Corregido el crítico de `v_estado_cuenta`: `security_invoker`, acceso ADMIN/CONTADOR y grants de solo lectura |
| 14/12/2026 | Storage RLS y `CONTADOR` verificados: 32/32 y vista con 2 filas |
| 16/12/2026 | E2E de auth 4.1–4.9 completado; rate limit corregido; `apto11` en primer ingreso; `CONTADOR` temporal eliminada |
| Pendiente | Despliegue en Vercel |

---

## 3. Stack y estructura

- **Next.js 16.4.6** con App Router, Turbopack y React 19.3.0.
- **Material UI v9**, Emotion y `@mui/material-nextjs/v16-appRouter`.
- **Supabase JS + SSR** (`@supabase/supabase-js`, `@supabase/ssr`).
- **zod**, **react-hook-form**, **date-fns** y **exceljs**.
- Node 22 fijado en `.nvmrc` y `package.json`.
- En Next 16 la guardia de sesión vive en `src/proxy.ts`; `cookies()` es asíncrono.

Estructura relevante:

```text
src/
  app/
    login/
    primer-ingreso/
    olvide-clave/
    solicitar-reset/
    panel/
      claves/
      seguridad/
    api/health/
  lib/
    auth.ts
    security/
    security-questions.ts
    supabase/
  proxy.ts
  types/db.ts
scripts/
  import-seed.mjs
  provision-aptos.mjs
  verify-cuadres.mjs
  check-supabase.mjs
supabase/
  migrations/
```

---

## 4. Base de datos y migraciones

### 4.1 Migraciones aplicadas

| Archivo | Contenido |
|---|---|
| `20261116000100_enums.sql` | Enums, `pgcrypto` y `fn_set_updated_at` |
| `20261116000200_padron.sql` | Personas, aptos, vínculos, perfiles y locales |
| `20261116000300_finanzas.sql` | Periodos, recibos, gas, locales y cuotas especiales |
| `20261116000400_pagos.sql` | Pagos, aplicaciones, banco, egresos y otros ingresos |
| `20261116000500_comunicacion.sql` | Anuncios, incidencias, notas y auditoría |
| `20261116000600_vistas.sql` | Vistas de cobranza, gas, locales, morosos y conciliación |
| `20261116000700_rls.sql` | `current_rol`, RLS por tabla y permisos |
| `20261116000800_triggers.sql` | `updated_at` y auditoría de tablas clave |
| `20261119000100_egresos_fecha_nullable.sql` | Permite fecha nula en egresos sin fecha en la fuente |
| `20261119000200_egresos_tipos.sql` | Amplía las categorías de `egresos.tipo` |
| `20261119000300_storage_policies.sql` | Buckets privados y políticas de Storage por rol |
| `20261119000400_auth_apto_seguridad.sql` | Usuarios de apartamento, onboarding, preguntas y resets |
| `20261119000500_fix_auditoria_perfiles.sql` | Corrige la auditoría de `perfiles` usando `auth_uid` |
| `20261119000600_fix_v_estado_cuenta_security.sql` | `security_invoker` y acceso financiero solo para ADMIN/CONTADOR/servicio |
| `20261119000700_fix_v_estado_cuenta_grants.sql` | Revoca privilegios de escritura y deja solo `SELECT` para `authenticated` |
| `20261216000100_fix_perfil_seguridad_updated_at.sql` | Trigger de `perfil_seguridad` usa `actualizado_en` y `search_path` fijo |

Total: **16 migraciones** (8 base + 7 correctivas + 1 fix de trigger).

### 4.2 Cambios de autenticación

La migración `20261119000400_auth_apto_seguridad.sql` agrega o modifica:

- `perfiles.usuario` único.
- `perfiles.cedula` nullable.
- `perfiles.debe_cambiar_password`.
- `perfiles.seguridad_configurada`.
- Tabla `perfil_seguridad` con preguntas y hashes.
- Tabla `solicitudes_reset` para solicitudes de clave temporal.
- Tabla `intentos_reset` para rate limit y auditoría.
- Tabla `password_reset_log` para resets ejecutados.
- Gate en `current_rol()` y `current_apto_id()`: si el vecino no completó el primer ingreso, las funciones devuelven `null` y RLS no le entrega datos.

### 4.3 Vistas y datos

- `verify` cierra con **0 fallos** y 2 advertencias toleradas: V-01 (corte banco provisional) y V-03 (3 cuotas de gas).
- V-02, V-05 y otras diferencias siguen documentadas en [`Pendientes.md`](Pendientes.md) y [`LUMA.md`](LUMA.md) §8.2.
- `v_morosos_publico` existe, pero no tiene permiso para `anon` hasta resolver P-40.
- Todas las vistas usan `security_invoker = true`; la RLS de las tablas base vuelve a aplicarse.
- `v_estado_cuenta` es un resumen financiero global: solo `ADMIN`, `CONTADOR` y roles de servicio obtienen filas. Un `VECINO` recibe 0 filas y `anon` queda denegado.
- El estado de cuenta del vecino se implementará como `v_mi_estado_cuenta`, filtrado por `current_apto_id()`, en Fase 5.

---

## 5. Flujo de acceso

### 5.1 Login

1. El usuario ingresa `apto11`, `aptopb2` o `admin` y su contraseña.
2. `src/lib/auth.ts` normaliza el usuario y construye el alias interno con `AUTH_EMAIL_TEMPLATE`.
3. Supabase Auth valida contra el alias; no se envía ningún correo.
4. `src/proxy.ts` refresca la sesión y redirige a `/login` cualquier acceso sin sesión a `/panel`; los roles y el onboarding se validan en cada página, no en el proxy.

### 5.2 Primer ingreso

1. Si `debe_cambiar_password` o `seguridad_configurada` están pendientes, el panel redirige a `/primer-ingreso`.
2. El vecino define una clave de mínimo 8 caracteres.
3. Selecciona exactamente 2 de 12 preguntas. Las preguntas 11 y 12 son débiles: si elige ambas, se muestra una advertencia, sin bloquear.
4. Registra las respuestas y confirma que son su única recuperación automática.
5. Se guardan los hashes, se marcan ambos flags y se habilita el acceso RLS.

### 5.3 Recuperación

- `/olvide-clave`: el vecino responde sus 2 preguntas; si ambas son correctas, define una nueva clave y `/login?cambio=1` muestra la confirmación.
- `/solicitar-reset`: si no recuerda las respuestas, solicita una clave temporal a la Junta.
- `/panel/claves`: el administrador revisa solicitudes y emite una clave temporal.
- La clave temporal obliga a pasar por `/primer-ingreso`.
- `/panel/seguridad`: el vecino cambia sus preguntas confirmando su contraseña actual.

### 5.4 Roles

| Rol | Acceso |
|---|---|
| `ADMIN` | Gestión total, solicitudes y resets |
| `VECINO` | Su apartamento, su recibo, sus pagos, sus averías y sus preguntas |
| `CONTADOR` | Solo lectura financiera y de comprobantes |
| `anon` | Solo contenido público; sin acceso a Storage privado |

La cuenta temporal `aptocontador` se usó para verificar el rol `CONTADOR` y se eliminó el 16/12/2026; el rol queda para la contadora real.

---

## 6. Seguridad

- Respuestas de seguridad con **scrypt**, salt individual y comparación `timingSafeEqual`.
- Normalización de respuestas: mayúsculas, tildes y espacios.
- Rate limit: **5 fallos en 15 minutos** por usuario o IP; se corrigió el doble conteo cuando usuario e IP coincidían (commit `8d06a4e`).
- Bloqueo: **30 minutos** desde el último fallo.
- Errores de recuperación genéricos para no revelar si el usuario existe.
- Intentos, solicitudes y resets quedan auditados.
- `perfil_seguridad` e `intentos_reset` solo se consultan con service role.
- `SUPABASE_SERVICE_ROLE_KEY` nunca lleva prefijo `NEXT_PUBLIC_` y solo se usa en servidor/scripts.
- El admin puede resetear una cuenta, pero no ve las respuestas ni los hashes.
- Las credenciales temporales se guardan fuera de git en `documentacion/data/personal/`.
- `v_estado_cuenta` fue corregida con `security_invoker = true`; antes se ejecutaba como su dueño y omitía RLS.
- La vista financiera global solo devuelve filas a `ADMIN`, `CONTADOR`, `service_role` y `postgres`.
- `authenticated` conserva únicamente `SELECT` sobre la vista; `anon` no tiene acceso.
- El advisor de seguridad de Supabase queda sin hallazgos `ERROR`; permanecen advertencias revisadas de funciones `SECURITY DEFINER` y `search_path`, documentadas como deuda técnica.

### 6.1 Storage

Buckets privados:

| Bucket | Ruta | Vecino | Contador | Admin |
|---|---|---|---|---|
| `comprobantes` | `{apto_id}/{archivo}` | Lee y sube solo su carpeta | Lee todo | Todo |
| `fotos-averias` | `{auth_uid}/{archivo}` | Lee y sube solo su carpeta | Lee todo | Todo |
| `anuncios` | `{archivo}` | Lee | Lee | Todo |

No hay políticas para `anon`; el acceso público queda denegado.

---

## 7. Archivos implementados

### 7.1 Auth y seguridad

| Archivo | Función |
|---|---|
| `src/lib/auth.ts` | Normalización de usuario, alias y etiquetas de rol |
| `src/lib/security-questions.ts` | Catálogo de 12 preguntas y reglas de preguntas débiles |
| `src/lib/security/answers.ts` | Hash y verificación de respuestas |
| `src/lib/security/reset.ts` | Perfiles, rate limit, intentos, solicitudes y resets |
| `src/lib/security/temp-password.ts` | Generación de claves temporales |
| `src/app/login/actions.ts` | Login y logout |
| `src/app/login/login-form.tsx` | Formulario de acceso |
| `src/app/login/page.tsx` | Página de login |

### 7.2 Rutas nuevas

| Ruta | Archivos principales | Función |
|---|---|---|
| `/primer-ingreso` | `page.tsx`, `actions.ts`, `first-login-form.tsx` | Cambio obligatorio de clave y preguntas |
| `/olvide-clave` | `page.tsx`, `actions.ts`, `forgot-password-form.tsx` | Recuperación con 2 respuestas |
| `/solicitar-reset` | `page.tsx`, `actions.ts`, `request-reset-form.tsx` | Solicitud de clave temporal |
| `/panel/claves` | `page.tsx`, `actions.ts`, `admin-reset-panel.tsx` | Solicitudes y resets del admin |
| `/panel/seguridad` | `page.tsx`, `actions.ts`, `update-security-form.tsx` | Cambio de preguntas del vecino |

### 7.3 Scripts

| Script | Función |
|---|---|
| `scripts/import-seed.mjs` | Importación idempotente y `ensureAdmin()` con `--admin-user` |
| `scripts/provision-aptos.mjs` | Crea las 101 cuentas y el CSV temporal |
| `scripts/provision-contador.mjs` | Crea o elimina una cuenta temporal `CONTADOR` |
| `scripts/check-storage-rls.mjs` | Prueba la matriz de Storage RLS con `anon`, `VECINO`, `CONTADOR` y `ADMIN` |
| `scripts/verify-cuadres.mjs` | Verifica totales contra `expected-base-2026.json` |
| `scripts/check-supabase.mjs` | Verifica URL, claves, Auth, tablas y buckets |

---

## 8. Comandos operativos

```bash
npm install
copy .env.example .env.local
npm run check:supabase -- --strict
npx supabase login
npx supabase link --project-ref sofxlgfmgosnbggcfbdw
npm run db:push
npm run db:types
npm run seed -- --admin-user=admin --admin-password=<clave>
npm run provision:aptos
npm run verify
npm run lint
npm run typecheck
npm run build
```

### 8.1 Variables de entorno

| Variable | Uso |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL base sin `/rest/v1` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Cliente y servidor |
| `SUPABASE_SERVICE_ROLE_KEY` | Solo servidor y scripts |
| `AUTH_EMAIL_TEMPLATE` | Alias Gmail oculto con `{usuario}` |
| `RESET_IP_SALT` | Sal para hashear IPs de intentos |

### 8.2 Credenciales

- Admin: `documentacion/data/personal/admin-inicial.txt` (ignorado por git).
- Vecinos: `documentacion/data/personal/credenciales-aptos-*.csv` (ignorado por git). La clave temporal de `apto11` se actualizó el 16/12/2026; hay un respaldo `.bak-2026-12-16T21-15-08-967Z.csv` en la misma carpeta.
- No pegar estos valores en documentos, issues, chat ni commits.
- Al cerrar la entrega, moverlos a un gestor de contraseñas y borrar los archivos locales.

---

## 9. Verificación realizada

| Comprobación | Resultado |
|---|---|
| `npm run typecheck` | Sin errores |
| `npm run build` | Correcto; incluye login, panel, rutas de auth y `/api/health` |
| `npm run lint` | 0 errores; 2 warnings preexistentes en `documentacion/scripts/validate-seed.mjs` |
| `npm run verify` | 0 fallos; V-01 y V-03 toleradas |
| `npm run check:supabase -- --strict` | 0 errores y 0 advertencias |
| Migraciones remotas | 16 aplicadas |
| Conteos | 102 perfiles, 101 vecinos, 102 usuarios Auth |
| Alias | 0 incorrectos; 0 usuarios `@luma.local` |
| Gate RLS | `current_rol()` null antes del onboarding; `VECINO` después |
| RLS de admin | Solicitudes y logs accesibles; `perfil_seguridad` bloqueado para `authenticated` |
| Auth admin | Login verificado |
| Cuentas vecinales | 101 creadas; flags correctos |
| E2E de auth | 4.1–4.9 completados: onboarding, panel, RLS del apto, preguntas, recuperación, solicitud/reset admin, rate limit y limpieza |
| Rate limit | 5 fallos consecutivos → 6.º intento bloqueado 30 min; sin doble conteo |
| `v_estado_cuenta` | `security_invoker=true`; `anon` 401; `VECINO` 0 filas; `ADMIN`, `CONTADOR` y `service_role` con filas |
| Storage RLS | `check:storage` 32/32 con `anon`, `VECINO`, `CONTADOR` y `ADMIN`; borrado de vecino denegado |
| Limpieza E2E | `apto11` en primer ingreso con clave temporal y CSV actualizado; 1 solicitud, 6 intentos y 4 logs borrados; `aptocontador` y `.env.e2e` eliminados |
| Advisor de seguridad | 0 hallazgos `ERROR`; quedan advertencias de funciones `SECURITY DEFINER` y `search_path` |

No se ejecutó todavía:

- Despliegue en Vercel ni verificación de `/api/health` contra producción.
- Restauración de respaldo.

---

## 10. Riesgos y límites actuales

| Riesgo | Mitigación |
|---|---|
| Auth validada solo en local | Repetir login y RLS en Vercel tras el primer deploy |
| Vercel sin desplegar | Importar, cargar variables y verificar health/cron |
| Credenciales en OneDrive | Trasladar a gestor de contraseñas y borrar archivos locales |
| Un solo administrador | Crear un segundo admin y documentar recuperación |
| `service_role` expuesta en un canal inseguro | Rotarla y actualizar `.env`/Vercel |
| Advertencias de funciones `SECURITY DEFINER` | Mantener `search_path` fijo y revisar `EXECUTE`; no convertirlas a invoker sin rediseñar RLS |
| `fn_set_updated_at` con `search_path` mutable | Fijar `search_path` en una migración de hardening |
| Protección de contraseñas filtradas desactivada | Activar Leaked Password Protection en Supabase Auth |
| Datos V-01, V-02, V-03 y V-05 | Cerrar con la Junta/contadora antes del piloto |
| P-40 sin revisión legal | Mantener `v_morosos_publico` sin acceso `anon` |

---

## 11. Siguiente paso

El E2E de auth (4.1–4.9), la limpieza y la matriz de Storage ya están completados. El siguiente trabajo es el despliegue, detallado paso a paso en [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md):

1. Importar `danedsant/LUMA-SC` en Vercel con root `.` y Node 22.
2. Cargar las cinco variables en Production, Preview y Development; configurar Site URL y Redirect URLs en Supabase.
3. Verificar `/api/health` (200 con `db: "ok"`), el cron diario y login/RLS con `ADMIN`, `VECINO` y `CONTADOR` temporal.
4. La cuenta `CONTADOR` real queda pendiente de los datos de la contadora; la temporal se elimina al terminar la prueba.

La Fase 5 inicia por **Cobranza**, según la decisión del 19/11/2026, una vez cerrado el despliegue.
