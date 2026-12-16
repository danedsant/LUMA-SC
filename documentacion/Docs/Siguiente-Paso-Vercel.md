# Siguiente paso — Despliegue en Vercel

> Runbook paso a paso para importar, configurar, desplegar y verificar LUMA en Vercel con el Supabase remoto existente. No se crea una base nueva ni se ejecutan migraciones en este paso.

| Campo | Valor |
|---|---|
| Fecha | 16/12/2026 |
| Estado | Pendiente de ejecución |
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

- [ ] `git status --short` sin cambios pendientes.
- [ ] Los commits locales están en `origin/main`: `git log --oneline origin/main..main` no devuelve filas (o se empujaron antes de importar).
- [ ] `npm run lint`, `npm run typecheck` y `npm run build` correctos en local.
- [ ] `npm run check:supabase -- --strict` con 0 errores y 0 advertencias.
- [ ] `npx supabase migration list --remote` muestra 16/16 migraciones aplicadas.
- [ ] `.env` local con las cinco variables de entorno (no versionado; no pegar valores en documentos).
- [ ] Cuenta de Vercel (plan Hobby) con acceso al repositorio de GitHub.
- [ ] Archivo local con la clave de `admin` y CSV de credenciales con la clave temporal vigente de `apto11`.
- [ ] No hay una cuenta `CONTADOR` real activa todavía; se usará una temporal para la prueba de producción y se dejará documentada la pendiente de la contadora real.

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

1. [ ] Verificar la rama y los commits pendientes:

   ```bash
   git status --short
   git log --oneline origin/main..main
   ```

2. [ ] Empujar `main` si hay commits pendientes:

   ```bash
   git push origin main
   ```

3. [ ] Confirmar en GitHub que el último commit coincide con el local. Vercel importará y desplegará desde `main`.

### 4.2 Importar el proyecto en Vercel

1. [ ] Entrar en <https://vercel.com> y elegir el equipo o cuenta Hobby.
2. [ ] **Add New… → Project → Import Git Repository**.
3. [ ] Autorizar GitHub si se solicita y seleccionar `danedsant/LUMA-SC`.
4. [ ] Configurar:
   - **Project Name:** `luma-sc` (o el nombre disponible del equipo).
   - **Framework Preset:** `Next.js`.
   - **Root Directory:** `./` (raíz del repositorio).
   - **Build and Output Settings:** `npm install` y `npm run build`; salida por defecto.
   - **Node.js Version:** `22.x` (si no aparece en el import, se ajusta después en **Settings → General**).
5. [ ] Cargar las variables de entorno antes del primer deploy (ver 4.3).
6. [ ] Pulsar **Deploy**.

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

- [ ] `NEXT_PUBLIC_*` se incrusta en el bundle durante el build: si se agregan o cambian, hacer **Redeploy** (sin caché de build si el valor anterior quedó incrustado).
- [ ] `SUPABASE_SERVICE_ROLE_KEY` y `RESET_IP_SALT` son secretos: no usar `NEXT_PUBLIC_` ni exponerlos en logs.
- [ ] Una sal distinta en producción hace que los hashes de IP de producción no se mezclen con los locales; el límite por usuario sigue funcionando. No cambiarla durante una ventana de bloqueo activa.
- [ ] Preview comparte el mismo Supabase remoto: no ejecutar pruebas destructivas desde previews. Mantener protección en previews y verificarla antes de compartir enlaces.

### 4.4 Configurar las URLs de Auth en Supabase

En el dashboard de Supabase, **Authentication → URL Configuration**:

1. [ ] **Site URL:** `https://<proyecto>.vercel.app` (reemplazar por el dominio real asignado por Vercel).
2. [ ] **Redirect URLs:**
   - `https://<proyecto>.vercel.app/**`
   - `http://localhost:3000/**` (mantener para desarrollo local)
   - Opcional para previews: `https://*-<equipo>.vercel.app/**`
3. [ ] Guardar.

La app no envía correos ni usa `redirectTo`; estas URLs se configuran para mantener paridad con Auth y futuros flujos. Si el dominio final asignado por Vercel difiere del previsto, actualizar Site URL y Redirect URLs al terminar el deploy. No cambiar en Supabase Auth: Email activo, registro público desactivado y confirmación de correo desactivada.

### 4.5 Deploy inicial y protección

1. [ ] Esperar a que el deploy quede **Ready**. Revisar los logs de build si falla.
2. [ ] Anotar la URL de producción y el commit desplegado (Deployments → deployment → commit/SHA).
3. [ ] En **Settings → Deployment Protection**, confirmar que producción es pública: desactivar **Vercel Authentication** para Production o usar **Standard Protection** (solo previews).
4. [ ] Abrir la URL en una ventana privada: no debe pedir inicio de sesión de Vercel.
5. [ ] Opcional: conectar el dominio personalizado si la Junta lo define; hasta entonces usar `https://<proyecto>.vercel.app`.

### 4.6 Verificar salud y cron

1. [ ] Probar el health check:

   ```powershell
   Invoke-RestMethod "https://<proyecto>.vercel.app/api/health" | ConvertTo-Json
   ```

   Debe devolver `ok: true`, `service: "luma"` y **`db: "ok"`**. Un HTTP 200 con `db: "not_configured"` significa que faltan `NEXT_PUBLIC_SUPABASE_URL` o `SUPABASE_SERVICE_ROLE_KEY` en Vercel; agregarlas y redeployar. Un 503/500 con `db: "error"` indica clave/URL inválida o problema en Supabase.

2. [ ] Verificar rutas públicas: `/`, `/login`, `/olvide-clave` y `/solicitar-reset` deben cargar sin error 500.
3. [ ] Revisar **Runtime Logs** tras navegar: sin errores de servidor.
4. [ ] En Vercel, **Settings → Cron Jobs** (o la sección Cron Jobs del proyecto): debe aparecer `/api/health` con `0 12 * * *`.
5. [ ] Esperar la ejecución diaria (hora UTC; el plan Hobby puede ejecutarla dentro de una ventana) y confirmar la invocación en logs. El cron solo corre en deployments de producción, no en previews.
6. [ ] `vercel.json` ya está versionado en la raíz; no modificar la ruta ni el horario en este paso.

### 4.7 Probar accesos en producción

> Producción y local comparten Supabase. Las pruebas siguientes no deben dejar cuentas ni datos de prueba.

1. [ ] **ADMIN:** iniciar sesión en `/login` con `admin` y la clave de `admin-inicial.txt`. Confirmar redirección a `/panel`, abrir `/panel/claves` y cerrar sesión.
2. [ ] **VECINO (`apto11`):** iniciar sesión con `apto11` y la clave temporal del CSV. Debe redirigir a `/primer-ingreso`. **No completar el onboarding** salvo que se vaya a resetear después; el estado esperado de `apto11` al cerrar es primer ingreso.
3. [ ] Opcional, si se quiere probar panel/RLS como vecino en producción: completar onboarding con `apto11`, verificar `/panel` y sus datos, y luego ejecutar el procedimiento de reset/limpieza de `apto11` (reset admin con borrado de preguntas, actualizar CSV, borrar solicitudes/intentos/logs) para dejarlo de nuevo en primer ingreso.
4. [ ] **CONTADOR temporal:** sin cuenta real de contadora todavía, crear una temporal y eliminarla al terminar:
   - `npm run provision:contador` (crea `aptocontador` y escribe `documentacion/data/personal/contador-temporal-<fecha>.txt`; no usar si ya existe una cuenta real con ese usuario).
   - Iniciar sesión en producción con `aptocontador` y la clave del archivo temporal; verificar lectura/solo lectura y que no puede escribir.
   - `npm run provision:contador -- --cleanup`; borrar el archivo temporal; confirmar 0 perfiles `CONTADOR` y que no queda usuario Auth con ese alias.
   - **Pendiente real:** cuando la Junta entregue los datos de la contadora, crear su cuenta real (no temporal), rotar/entregar credenciales por canal privado y actualizar `Pendientes.md`/`Checklist.md`. La prueba temporal no reemplaza esa cuenta real; el checkbox de producción puede cerrarse con la temporal y dejar documentado el pendiente real.
5. [ ] Confirmar en `/panel/claves` que no quedaron solicitudes de prueba pendientes.
6. [ ] Si se completó onboarding o se hicieron pruebas con `apto11`, verificar en Supabase que quedó nuevamente en primer ingreso y que no hay filas de prueba en `solicitudes_reset`, `intentos_reset` ni `password_reset_log` de `apto11` fuera de lo esperado.

### 4.8 Registrar evidencia y cerrar

Completar la tabla de la sección 6 y actualizar:

- [ ] `Checklist.md`: §0 (Vercel `Listo`), §1.5 (casillas), §5 (checkboxes), §6 (criterios), §7 (registro de avance) y §2.2 (Site URL/Redirect URLs).
- [ ] `Pendientes.md`: filas 8 y 9 de la ruta crítica, §0, DoD de Fase 4 y riesgos (reemplazar “Auth validada solo en local”).
- [ ] `Implementaciones.md`: estado, línea de tiempo, verificación, riesgos y siguiente paso.
- [ ] `Avance.md`: estado general, tabla de documentos y próximos pasos.
- [ ] `README.md`: sección Despliegue con enlace a este runbook.
- [ ] `LUMA.md`: encabezado, avance de Fase 4 y tabla de runbooks.
- [ ] Cambiar el estado de este documento a `Completado` con fecha, URL y commit (sin secretos).
- [ ] Dejar en `Pendientes.md` el pendiente de la cuenta **CONTADOR real** y los pendientes de operación (respaldo probado, segundo admin, credenciales en gestor, Leaked Password Protection, revisión de `SECURITY DEFINER`/`search_path`).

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
| V1 | Deploy inicial en Vercel | Ready; URL y commit anotados | | |
| V2 | `GET /api/health` | 200 con `ok: true` y `db: "ok"` | | |
| V3 | Rutas públicas `/`, `/login`, `/olvide-clave`, `/solicitar-reset` | Cargan sin error | | |
| V4 | Cron `/api/health` `0 12 * * *` | Visible y ejecutado en producción | | |
| V5 | Login `admin` y `/panel/claves` | Acceso correcto | | |
| V6 | Login `apto11` con clave temporal | Redirige a `/primer-ingreso` sin cambios de estado | | |
| V7 | Login `CONTADOR` temporal y solo lectura | Acceso correcto; `--cleanup` ejecutado | | |
| V8 | Producción pública | Acceso sin login de Vercel | | |
| V9 | Runtime Logs | Sin errores tras navegar | | |

Datos del deploy (sin secretos):

| Dato | Valor |
|---|---|
| URL de producción | `https://` |
| Commit desplegado | |
| Fecha y hora | |
| Proyecto Vercel | |
| Cuenta CONTADOR real | Pendiente de datos de la Junta |

## 7. Rollback y siguientes pasos

- Para revertir un deploy: **Deployments → deployment anterior → Promote to Production / Rollback**. Un rollback de Vercel no revierte cambios hechos en Supabase.
- Cambios de variables de entorno requieren redeploy.
- Si se expone una clave, rotarla en Supabase y actualizar `.env` local, Vercel y scripts; documentar el incidente.
- Al cerrar Vercel, continuar con la operación (respaldo probado, segundo administrador, credenciales en gestor, Leaked Password Protection, revisión de funciones `SECURITY DEFINER`/`search_path`, cuenta real de contadora) y luego iniciar la Fase 5 por **Cobranza**.
