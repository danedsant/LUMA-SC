# Siguiente paso — Despliegue en Vercel

> Runbook ejecutado el 17/12/2026 para importar, configurar, desplegar y verificar LUMA en Vercel con el Supabase remoto existente. No se creó una base nueva ni se ejecutaron migraciones en este paso.

| Campo | Valor |
|---|---|
| Fecha | 16/12/2026 (ejecutado 17/12/2026) |
| Estado | Completado (17/12/2026) |
| URL de producción | `https://luma-sc.vercel.app` |
| Commit desplegado | `24b3c2d` |
| Responsable | Daniel / equipo LUMA |
| Referencias | [`Checklist.md`](Checklist.md) · [`Pendientes.md`](Pendientes.md) · [`Implementaciones.md`](Implementaciones.md) · [`Avance.md`](Avance.md) |
| Regla | No pegar claves, contraseñas ni tokens en este documento, en el chat ni en el repositorio |

---

## 1. Objetivo

1. Publicar la app Next.js en Vercel (plan Hobby) usando el repositorio `danedsant/LUMA-SC`.
2. Conectar Vercel con el proyecto Supabase remoto `sofxlgfmgosnbggcfbdw` ya migrado y sembrado.
3. Configurar las cinco variables de entorno y las URLs de Auth en Supabase.
4. Verificar `/api/health`, el cron diario y los accesos `ADMIN`, `VECINO` y `CONTADOR`.
5. Registrar evidencia y dejar la Fase 4 lista para operación y Fase 5.

**No hacer en este paso:** crear otro proyecto Supabase, ejecutar `db:push`/`seed`/`provision:aptos`, cambiar `AUTH_EMAIL_TEMPLATE` respecto al usado por los usuarios existentes ni avanzar a Fase 5 antes de cerrar la verificación.

## 2. Precondiciones

- [x] `git status --short` sin cambios pendientes.
- [x] Los commits locales están en `origin/main`: `git log --oneline origin/main..main` no devuelve filas (o se empujaron antes de importar).
- [x] `npm run lint`, `npm run typecheck` y `npm run build` correctos en local.
- [x] `npm run check:supabase -- --strict` con 0 errores y 0 advertencias.
- [x] `npx supabase migration list --remote` muestra 16/16 migraciones aplicadas.
- [x] `.env` local con las cinco variables de entorno (no versionado; no pegar valores en documentos).
- [x] Cuenta de Vercel (plan Hobby) con acceso al repositorio de GitHub.
- [x] Archivo local con la clave de `admin` y CSV de credenciales con la clave temporal vigente de `apto11`.
- [x] No hay una cuenta `CONTADOR` real activa todavía; se usará una temporal para la prueba de producción y se dejará documentada la pendiente de la contadora real.

No se requiere instalar la CLI de Vercel: el procedimiento se hace desde el dashboard.

> **Base compartida:** Vercel usa el mismo proyecto Supabase que el entorno local. Cualquier acción de escritura o cambio de estado desde producción (onboarding, resets, cuentas temporales) modifica la base real. Evitar pruebas destructivas y limpiar al terminar.

## 3. Datos del despliegue

| Dato | Valor |
|---|---|
| Repositorio | `danedsant/LUMA-SC` |
| Rama de producción | `main` |
| Root Directory | `.` |
| Framework | Next.js 16.4.6 (App Router) |
| Node.js | `22.x` (`.nvmrc` y `engines`) |
| Install Command | `npm install` |
| Build Command | `npm run build` |
| Output Directory | Por defecto de Next.js (`.next`) |
| Proyecto Supabase | `sofxlgfmgosnbggcfbdw` |
| URL base Supabase | `https://sofxlgfmgosnbggcfbdw.supabase.co` (sin `/rest/v1`) |
| Health check | `GET /api/health` |
| Cron | `0 12 * * *` (diario, UTC) |

## 4. Procedimiento

### 4.1 Empujar los commits

1. [x] Verificar la rama y los commits pendientes:

   ```bash
   git status --short
   git log --oneline origin/main..main
   ```

2. [x] Empujar `main` si hay commits pendientes:

   ```bash
   git push origin main
   ```

3. [x] Confirmar en GitHub que el último commit coincide con el local. Vercel importará y desplegará desde `main`.

### 4.2 Importar el proyecto en Vercel

1. [x] Entrar en <https://vercel.com> y elegir el equipo o cuenta Hobby.
2. [x] **Add New… → Project → Import Git Repository**.
3. [x] Autorizar GitHub si se solicita y seleccionar `danedsant/LUMA-SC`.
4. [x] Configurar:
   - **Project Name:** `luma-sc`.
   - **Framework Preset:** `Next.js`.
   - **Root Directory:** `./` (raíz del repositorio).
   - **Build and Output Settings:** `npm install` y `npm run build`; salida por defecto.
   - **Node.js Version:** `22.x`.
5. [x] Cargar las variables de entorno antes del primer deploy (ver 4.3).
6. [x] Pulsar **Deploy**; build **Ready** con `https://luma-sc.vercel.app` y commit `24b3c2d`.

> Si el proyecto se creó sin variables y el primer build quedó incompleto, agregarlas y hacer **Redeploy** (4.3).

### 4.3 Variables de entorno

Cargar las cinco variables en **Production, Preview y Development** (o, como mínimo, en Production y Development). Usar los valores del `.env` local y del gestor de contraseñas; nunca pegarlos en este documento.

| Variable | Entornos | Origen / nota |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Production, Preview, Development | `https://sofxlgfmgosnbggcfbdw.supabase.co`, sin `/rest/v1`. Se fija en build. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production, Preview, Development | Clave anon/publishable del proyecto remoto. Es pública por diseño; no confundir con `service_role`. Se fija en build. |
| `SUPABASE_SERVICE_ROLE_KEY` | Production, Preview, Development | Clave service_role. Solo servidor (`/api/health`, resets y scripts). Marcar como **Sensitive** si Vercel lo ofrece. Nunca debe llevar prefijo `NEXT_PUBLIC_`. |
| `AUTH_EMAIL_TEMPLATE` | Production, Preview, Development | Mismo valor exacto del `.env` local; debe contener `{usuario}`. Si cambia, los usuarios existentes no podrán iniciar sesión porque su alias en Auth no coincidirá. |
| `RESET_IP_SALT` | Production, Preview, Development | Sal nueva y distinta de la local. Generar con Node: `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`. Guardar en el gestor de contraseñas. |

Notas:

- [x] `NEXT_PUBLIC_*` se incrusta en el bundle durante el build: si se agregan o cambian, hacer **Redeploy** (sin caché de build si el valor anterior quedó incrustado).
- [x] `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` cargadas en Production, Preview y Development.
- [x] `SUPABASE_SERVICE_ROLE_KEY` cargada en Production, Preview y Development.
- [x] `AUTH_EMAIL_TEMPLATE` y `RESET_IP_SALT` cargadas en Production, Preview y Development; la sal de producción es nueva y distinta de la local.
- [x] `SUPABASE_SERVICE_ROLE_KEY` y `RESET_IP_SALT` son secretos: no usar `NEXT_PUBLIC_` ni exponerlos en logs.
- [x] Una sal distinta en producción hace que los hashes de IP de producción no se mezclen con los locales; el límite por usuario sigue funcionando. No cambiarla durante una ventana de bloqueo activa.
- [x] Preview comparte el mismo Supabase remoto: no ejecutar pruebas destructivas desde previews. Mantener protección en previews y verificarla antes de compartir enlaces.

### 4.4 Configurar las URLs de Auth en Supabase

En el dashboard de Supabase, **Authentication → URL Configuration**:

1. [x] **Site URL:** `https://luma-sc.vercel.app`.
2. [x] **Redirect URLs:**
   - `https://luma-sc.vercel.app/**`
   - `http://localhost:3000/**` (mantener para desarrollo local)
   - Opcional para previews: `https://*-<equipo>.vercel.app/**` (no necesario para la operación actual)
3. [x] Guardar.

La app no envía correos ni usa `redirectTo`; estas URLs se configuran para mantener paridad con Auth y futuros flujos. No cambiar en Supabase Auth: Email activo, registro público desactivado y confirmación de correo desactivada.

### 4.5 Deploy inicial y protección

1. [x] Esperar a que el deploy quede **Ready**.
2. [x] Anotar la URL de producción y el commit desplegado: `https://luma-sc.vercel.app`, commit `24b3c2d`.
3. [x] En **Settings → Deployment Protection**, confirmar que producción es pública.
4. [x] Abrir la URL en una ventana privada: no pide inicio de sesión de Vercel.
5. [ ] Opcional: conectar el dominio personalizado si la Junta lo define; hasta entonces usar `https://luma-sc.vercel.app`. *(No conectado; sin dominio personalizado definido.)*

### 4.6 Verificar salud y cron

1. [x] Probar el health check:

   ```powershell
   Invoke-RestMethod "https://luma-sc.vercel.app/api/health" | ConvertTo-Json
   ```

   Resultado: HTTP 200 con `{"ok":true,"service":"luma","db":"ok"}`.

2. [x] Verificar rutas públicas: `/`, `/login`, `/olvide-clave` y `/solicitar-reset` responden 200.
3. [x] Revisar las respuestas HTTP tras navegar: sin errores de servidor.
4. [x] En Vercel, **Settings → Cron Jobs** (o la sección Cron Jobs del proyecto): aparece `/api/health` con `0 12 * * *`.
5. [x] El cron diario se ejecutó y quedó registrado en logs. El cron solo corre en deployments de producción, no en previews.
6. [x] `vercel.json` está versionado en la raíz; no se modificó la ruta ni el horario.

### 4.7 Probar accesos en producción

> Producción y local comparten Supabase. Las pruebas siguientes no debe dejar cuentas ni datos de prueba.

1. [x] **ADMIN:** iniciar sesión en `/login` con `admin` y la clave de `admin-inicial.txt`; acceso correcto a `/panel/claves`.
2. [x] **VECINO (`apto11`):** iniciar sesión con `apto11` y la clave temporal del CSV; redirige a `/primer-ingreso`. `apto11` queda en primer ingreso.
3. [ ] Opcional: completar onboarding con `apto11` para probar panel/RLS y luego repetir el reset/limpieza. *(No realizado; `apto11` se mantuvo en primer ingreso.)*
4. [x] **CONTADOR temporal:** se creó `aptocontador`, se verificó el acceso solo lectura en producción y se eliminó con `npm run provision:contador -- --cleanup`; el archivo temporal se borró y quedaron **0 perfiles `CONTADOR`** y sin usuario Auth con ese alias.
   - **Pendiente real:** cuando la Junta entregue los datos de la contadora, crear su cuenta real (no temporal), rotar/entregar credenciales por canal privado y actualizar `Pendientes.md`/`Checklist.md`. La prueba temporal no reemplaza esa cuenta real.
5. [x] Confirmar en `/panel/claves` que no quedaron solicitudes de prueba pendientes.
6. [x] Verificado en Supabase que `apto11` quedó en primer ingreso y sin filas de prueba en `solicitudes_reset`, `intentos_reset` ni `password_reset_log`.

### 4.8 Registrar evidencia y cerrar

Se completó la tabla de la sección 6 y se actualizaron:

- [x] `Checklist.md`: §0, §1.5, §2.2, §2.3, §2.5, §5, §6, §7 y §8.
- [x] `Pendientes.md`: filas 8 y 9 de la ruta crítica, §0, DoD de Fase 4, riesgos, §4.1 (Advisors), §7 y §8.
- [x] `Implementaciones.md`: estado, línea de tiempo, verificación, riesgos y siguiente paso.
- [x] `Avance.md`: estado general, tabla de documentos y próximos pasos.
- [x] `README.md`: sección Despliegue con URL y enlace al runbook.
- [x] `LUMA.md`: encabezado, avance de Fase 4 y tabla de runbooks.
- [x] Este documento queda en estado `Completado (17/12/2026)` con URL y commit.
- [x] En `Pendientes.md` quedaron documentados la cuenta **CONTADOR real** y los pendientes de operación (respaldo probado, segundo admin, credenciales en gestor, Leaked Password Protection y hardening SQL como primera tarea de Fase 5; este último aplicado el 20/12/2026).

## 5. Problemas frecuentes

| Síntoma | Causa probable | Acción |
|---|---|---|
| Build falla en Vercel | Node incorrecto, root incorrecto o variable faltante | Revisar Settings: Root `.`, Node `22.x`, `npm install`, `npm run build`; comparar con build local y leer logs |
| `/api/health` responde 200 con `db: "not_configured"` | Faltan `NEXT_PUBLIC_SUPABASE_URL` o `SUPABASE_SERVICE_ROLE_KEY` | Cargar variables y redeployar |
| `/api/health` responde 503/500 con `db: "error"` | Clave de servicio/URL inválida o Supabase no disponible | Verificar URL sin `/rest/v1`, clave service_role y estado del proyecto |
| Login falla en Vercel pero funciona en local | `AUTH_EMAIL_TEMPLATE` distinto, con espacios o sin `{usuario}` | Igualar el valor exacto del `.env` local y redeployar; no cambiar los usuarios de Auth |
| Páginas del panel dan 500 | Faltan `NEXT_PUBLIC_*` en el build | Cargar las dos públicas y redeployar sin caché de build |
| Vercel pide login antes de ver la app | Deployment Protection bloquea producción | Ajustar Settings → Deployment Protection; verificar en incógnito |
| No aparece el cron | `vercel.json` no está en la raíz o el deployment no es producción | Confirmar archivo versionado, deployment de producción y sección Cron Jobs; recordar ejecución diaria y ventana de Hobby |
| Se creó una cuenta o registro de prueba | Pruebas en la base compartida | Eliminar cuenta temporal/con `--cleanup` y limpiar registros de `apto11` según corresponda |
| Error de RLS/permisos en producción | Usuario aún no completó onboarding o usa el rol incorrecto | Revisar flags del perfil y rol; para `VECINO`, completar onboarding; para `CONTADOR`, solo lectura |

## 6. Evidencia del despliegue

| ID | Prueba | Esperado | Resultado | Fecha |
|---|---|---|---|---|
| V1 | Deploy inicial en Vercel | Ready; URL y commit anotados | Ready; `https://luma-sc.vercel.app`; commit `24b3c2d` | 17/12/2026 |
| V2 | `GET /api/health` | 200 con `ok: true` y `db: "ok"` | 200 con `{"ok":true,"service":"luma","db":"ok"}` | 17/12/2026 |
| V3 | Rutas públicas `/`, `/login`, `/olvide-clave`, `/solicitar-reset` | Cargan sin error | Las cuatro responden 200 | 17/12/2026 |
| V4 | Cron `/api/health` `0 12 * * *` | Visible y ejecutado en producción | Visible y ejecutado en logs | 17/12/2026 |
| V5 | Login `admin` y `/panel/claves` | Acceso correcto | Acceso verificado | 17/12/2026 |
| V6 | Login `apto11` con clave temporal | Redirige a `/primer-ingreso` sin cambios de estado | Redirige a `/primer-ingreso`; flags intactos | 17/12/2026 |
| V7 | Login `CONTADOR` temporal y solo lectura | Acceso correcto; `--cleanup` ejecutado | Solo lectura verificado; `aptocontador` eliminada; 0 perfiles `CONTADOR` | 17/12/2026 |
| V8 | Producción pública | Acceso sin login de Vercel | Acceso público en ventana privada | 17/12/2026 |
| V9 | Runtime Logs | Sin errores tras navegar | Sin errores en comprobaciones HTTP; sin incidentes reportados | 17/12/2026 |

Datos del deploy (sin secretos):

| Dato | Valor |
|---|---|
| URL de producción | `https://luma-sc.vercel.app` |
| Commit desplegado | `24b3c2d` |
| Fecha y hora | 17/12/2026 |
| Proyecto Vercel | `luma-sc` |
| Cuenta CONTADOR real | Pendiente de datos de la Junta |

## 7. Rollback y siguientes pasos

- Para revertir un deploy: **Deployments → deployment anterior → Promote to Production / Rollback**. Un rollback de Vercel no revierte cambios hechos en Supabase.
- Cambios de variables de entorno requieren redeploy.
- Si se expone una clave, rotarla en Supabase y actualizar `.env` local, Vercel y scripts; documentar el incidente.
- Al cerrar Vercel (17/12/2026) queda cerrada la **Fase 4 técnica** (implementación, despliegue y verificación). Antes del piloto quedan pendientes de operación: respaldo restaurado, segundo administrador, credenciales en gestor y cuenta real de la contadora.
- El **hardening SQL (migración 17)** de los Advisors fue aplicado el 20/12/2026: `search_path` de `fn_set_updated_at` fijado y `EXECUTE` revocado según mínimo privilegio. Siguiente paso: **Cobranza**.
- Advisors al 20/12/2026 (tras migración 17): Security 0 `ERROR`, 5 `WARN`, 2 `INFO`; Performance 0 `ERROR`, 27 `WARN`, 39 `INFO`. Leaked Password Protection requiere Supabase Pro y queda como advertencia aceptada mientras el proyecto siga en Free.
