# Checklist — LUMA

> **Uso interno y documento de continuidad.** Marcar cada casilla al completarla. **Nunca** pegar claves, contraseñas ni `service_role` en este documento, en el chat o en el repositorio. Los valores viven en `.env.local`/`.env` y en Vercel.

| Campo | Valor |
|---|---|
| Proyecto | LUMA — Torre 4, La Churuata |
| Fecha de apertura | 16/11/2026 |
| Última revisión | 16/12/2026 |
| Responsable | Equipo LUMA (Daniel, Isabella, Luis) |
| Costo | $0 (planes Free/Hobby) |
| Decisión | D-18 (cuentas a nombre de los estudiantes con traspaso final) |
| Estado técnico | [`Implementaciones.md`](Implementaciones.md) |
| Siguiente paso | [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) (§1.5 y §5) |

Datos del proyecto (no son secretos):

| Dato | Valor |
|---|---|
| `project-ref` | `sofxlgfmgosnbggcfbdw` |
| URL base | `https://sofxlgfmgosnbggcfbdw.supabase.co` (sin `/rest/v1`) |
| Repositorio | `danedsant/LUMA-SC` |
| Región | Por confirmar en el dashboard |

---

## 0. Estado real

| Área | Estado | Evidencia |
|---|---|---|
| Proyecto Supabase | Listo | `project-ref` y URL verificados |
| Migraciones | Listo | 16 aplicadas en remoto |
| Auth por apartamento | Listo | Admin + 101 cuentas vecinales; 102 perfiles |
| Seguridad de `v_estado_cuenta` | Listo | `security_invoker`, solo ADMIN/CONTADOR/servicio; `anon` 401; `CONTADOR` verificado con 2 filas |
| Advisors de Supabase | Parcial | Sin hallazgos `ERROR`; quedan advertencias de funciones y Leaked Password Protection |
| Validación local | Listo | `lint`, `typecheck`, `build`, `validate`, `verify` y `check:supabase --strict` |
| Variables locales de auth | Listo | `.env` con URL, anon, service, plantilla y `RESET_IP_SALT`; no versionadas |
| E2E de auth | Listo | Onboarding, panel, preguntas, recuperación, reset admin, rate limit (5 fallos → 6.º bloqueado) y limpieza |
| Storage RLS | Listo | `check:storage` 32/32 con `anon`, `VECINO`, `CONTADOR` y `ADMIN` |
| Cuenta `CONTADOR` | Listo | Temporal `aptocontador` creada, verificada y eliminada el 16/12/2026; 0 perfiles `CONTADOR` |
| Vercel | Pendiente | Sin importar ni desplegar |
| Respaldo y restauración | Pendiente | Sin probar |
| Credenciales | Pendiente | Archivos locales en OneDrive; mover a gestor y borrar |
| Fase 5 | Pendiente | Inicia por Cobranza |

**Conclusión:** base, vista, Storage y el E2E de auth están listos. Para cerrar la Fase 4 faltan Vercel y la operación.

**Siguiente paso:** desplegar en Vercel (§1.5). El esquema de Fase 5 agregará `v_mi_estado_cuenta`.

---

## 1. Para continuar ahora

### 1.1 Completar variables locales
- [x] Agregar `AUTH_EMAIL_TEMPLATE` al `.env` local, con el alias que usa Supabase Auth y `{usuario}` como marcador. *(Existe un fallback en el código; configurarlo explícitamente.)*
- [x] Agregar `RESET_IP_SALT` al `.env` local, con una sal propia y distinta de la de producción. *(Sin esta variable se usa `luma-reset-ip`.)*
- [x] No versionar ni pegar esos valores.
- [x] Confirmar que `npm run check:supabase -- --strict` sigue en 0 errores y 0 advertencias.

### 1.2 Ejecutar E2E de auth
- [x] Seguir [`Siguiente-Paso-E2E-Auth-Storage.md`](Siguiente-Paso-E2E-Auth-Storage.md).
- [x] Probar `apto11`: clave temporal, primer ingreso, panel, cambio de preguntas y recuperación.
- [x] Probar solicitud de reset y reset administrativo. *(Dos ciclos: 4.6 y 4.9.)*
- [x] Probar rate limit con una cuenta de prueba. *(5 fallos consecutivos; 6.º intento bloqueado 30 min; corregido doble conteo en `recentFailures`, commit `8d06a4e`.)*
- [x] Confirmar que `v_estado_cuenta` no devuelve filas a `VECINO`.
- [x] Registrar evidencia y limpiar cuentas/archivos de prueba. *(16/12/2026: `apto11` en primer ingreso con clave temporal nueva y CSV actualizado; borrados 1 solicitud, 6 intentos y 4 logs de `apto11`; `aptocontador`, `.env.e2e` y archivo temporal eliminados.)*

### 1.3 Crear y probar `CONTADOR`
- [x] Crear una cuenta temporal con `npm run provision:contador` (service role).
- [x] Asignarle perfil `CONTADOR`.
- [x] Verificar que lee `v_estado_cuenta` y los comprobantes, pero no escribe.
- [x] Eliminar la cuenta al terminar con `npm run provision:contador -- --cleanup`. *(16/12/2026: `aptocontador` eliminada; 0 perfiles `CONTADOR`.)*

### 1.4 Probar Storage RLS
- [x] Crear `.env.e2e` local (ignorado por git) con `E2E_VECINO_PASSWORD`, `E2E_CONTADOR_PASSWORD` y, si se quiere probar el rol `ADMIN`, `E2E_ADMIN_PASSWORD`. *(Eliminado al cerrar el E2E.)*
- [x] Ejecutar `npm run check:storage` cuando `apto11` ya completó el primer ingreso.
- [x] `anon`: sin acceso a los tres buckets.
- [x] `VECINO`: solo su carpeta en `comprobantes` y `fotos-averias`; lectura de `anuncios`.
- [x] `CONTADOR`: lectura, sin escritura.
- [x] `ADMIN`: lectura, escritura y borrado.
- [x] Borrar todos los archivos con prefijo de prueba.

### 1.5 Desplegar en Vercel
Seguir paso a paso [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md).
- [ ] Importar `danedsant/LUMA-SC` con root directory `.`.
- [ ] Configurar Node 22 y `npm run build`.
- [ ] Cargar las cinco variables en Production, Preview y Development.
- [ ] Configurar Site URL y Redirect URLs en Supabase.
- [ ] Verificar `GET /api/health` → 200.
- [ ] Verificar el cron diario de keep-alive.
- [ ] Probar login `ADMIN`, `VECINO` y `CONTADOR` en producción.
- [ ] Revisar Advisors después del despliegue.

### 1.6 Cerrar operación
- [ ] Programar y restaurar un respaldo de prueba.
- [ ] Crear un segundo administrador.
- [ ] Mover credenciales a un gestor de contraseñas y borrar los archivos locales.
- [ ] Rotar claves si alguna se compartió por un canal inseguro.
- [ ] Activar Leaked Password Protection.
- [ ] Revisar las advertencias de funciones `SECURITY DEFINER` y `search_path`.
- [ ] Documentar región, límites Free y traspaso final.

### 1.7 Iniciar Fase 5
- [ ] Cobranza: periodos, recibos, pagos, aplicaciones y saldos.
- [ ] Mantener `v_estado_cuenta` para `ADMIN`/`CONTADOR`.
- [ ] Crear `v_mi_estado_cuenta` para el vecino, filtrada por `current_apto_id()`.
- [ ] Cada módulo con Server Actions, Zod, RLS probada y caso manual documentado.

---

## 2. Supabase — estado y pendientes

### 2.1 Cuenta y proyecto
- [x] Crear cuenta con GitHub y activar 2FA. *(manual)*
- [x] Crear organización `luma` (plan Free). *(manual; nombre por confirmar)*
- [x] Crear proyecto `luma`. *(verificado por URL y Auth)*
- [x] Guardar la contraseña de la base en el gestor de contraseñas del equipo. *(manual)*
- [x] Copiar `Project URL`, `anon key` y `service_role key` a `.env.local`/`.env`. *(verificado con `npm run check:supabase`)*
- [x] Configurar `AUTH_EMAIL_TEMPLATE` y `RESET_IP_SALT` en `.env.local`/`.env`.
- [x] Corregir la URL base: debe terminar en `.supabase.co`, **sin** `/rest/v1/`.

### 2.2 Autenticación
- [x] Email activo. *(verificado)*
- [x] Registro público desactivado. *(verificado)*
- [x] Confirmación de correo desactivada. *(verificado)*
- [ ] Site URL: `http://localhost:3000` al inicio; luego el dominio de Vercel.
- [ ] Redirect URLs: `http://localhost:3000/**` y `https://<proyecto>.vercel.app/**`.
- [ ] JWT expiry: 3600 s.
- [ ] Leaked Password Protection activado.

### 2.3 Base de datos
- [x] 16 migraciones aplicadas en remoto: 8 base + 7 correctivas + fix de trigger `perfil_seguridad`.
- [x] RLS, triggers, vistas y buckets versionados.
- [x] `v_estado_cuenta` con `security_invoker=true`.
- [x] `v_estado_cuenta` solo devuelve filas a `ADMIN`, `CONTADOR`, `service_role` y `postgres`.
- [x] `authenticated` solo tiene `SELECT` sobre `v_estado_cuenta`; `anon` no tiene acceso.
- [x] Advisor de seguridad sin hallazgos `ERROR`.
- [ ] Fijar `search_path` de `fn_set_updated_at`.
- [ ] Revisar `EXECUTE` de las funciones `SECURITY DEFINER` restantes.
- [x] `npm run db:types` ejecutado.
- [x] Seed idempotente ejecutado dos veces: 101 aptos, 100 recibos, 55 cuotas de gas, 5 locales, 19 egresos.
- [x] `npm run verify` con 0 fallos y 2 advertencias toleradas: V-01 y V-03.
- [x] Admin inicial creado y login verificado.

### 2.4 Storage
- [x] Buckets privados `comprobantes`, `fotos-averias` y `anuncios`.
- [x] Políticas versionadas en migración.
- [x] Probar la matriz de roles con `anon`, `VECINO`, `CONTADOR` y `ADMIN`. *(32/32 en `check:storage`.)*
- [x] Verificar que no quedan archivos de prueba.

### 2.5 Operación
- [ ] Keep-alive: cron diario de Vercel a `/api/health`.
- [ ] Respaldo programado y restauración probada.
- [ ] Revisar límites Free: 500 MB de base, 1 GB de Storage y pausa por inactividad.
- [ ] Anotar región en el acta de traspaso.

---

## 3. E2E de auth — estado de casos

| Caso | Estado | Nota |
|---|---|---|
| Login temporal de `apto11` | Listo | Clave temporal válida; redirige a `/primer-ingreso` |
| Acceso directo a `/panel` sin onboarding | Listo | Bloqueado |
| Onboarding completo | Listo | Clave y 2 preguntas guardadas; panel habilitado |
| RLS del apartamento | Listo | API: 1 apto propio; 0 recibos ajenos; 1 recibo propio |
| Cambio de preguntas | Listo | Trigger corregido; guarda 2 preguntas nuevas |
| Recuperación con respuestas | Listo | Permite cambiar la clave; aviso de éxito en `/login?cambio=1` |
| Solicitud de reset | Listo | Visible para admin y resuelta desde `/panel/claves` |
| Reset administrativo | Listo | Clave temporal emitida en 4.6 y 4.9; onboarding y flags correctos |
| Rate limit | Listo | 5 fallos consecutivos y 6.º intento bloqueado 30 min; doble conteo corregido (`8d06a4e`) |
| `v_estado_cuenta` con `anon` | Listo | 401 |
| `v_estado_cuenta` con `VECINO` | Listo | 0 filas |
| `v_estado_cuenta` con `ADMIN`/servicio | Listo | Filas |
| `v_estado_cuenta` con `CONTADOR` | Listo | 2 filas con sesión real |
| Limpieza de auth | Listo | `apto11` en primer ingreso; 1 solicitud, 6 intentos y 4 logs borrados; `aptocontador` eliminada |

La vista fue probada con clientes reales para `anon`, `VECINO`, `ADMIN`, `CONTADOR` y `service_role`. Storage RLS está verificado vía API (32/32) y se ejercitó en el E2E de auth.

---

## 4. Storage RLS — matriz verificada

`npm run check:storage` del 14/12/2026: **32 OK, 0 fallos** (los archivos de prueba se crean y eliminan automáticamente).

| Bucket | `anon` | `VECINO` propio | `VECINO` ajeno | `CONTADOR` | `ADMIN` |
|---|---|---|---|---|---|
| `comprobantes` lectura | OK | OK | OK | OK | OK |
| `comprobantes` escritura | OK | OK | OK | OK | OK |
| `fotos-averias` lectura | OK | OK | OK | OK | OK |
| `fotos-averias` escritura | OK | OK | OK | OK | OK |
| `anuncios` lectura | OK | OK | OK | OK | OK |
| `anuncios` escritura | OK | OK | OK | OK | OK |

Resultado: el vecino solo opera en su carpeta, puede leer `anuncios`, `CONTADOR` solo lee, `ADMIN` gestiona todo y `anon` queda denegado. También se verificó que `VECINO` no puede actualizar ni borrar sus propios archivos.

---

## 5. Vercel — pendientes

**Runbook:** [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) (paso a paso, variables, verificación y rollback).

### Cuenta y proyecto
- [ ] Crear cuenta con GitHub (plan Hobby).
- [ ] Importar `danedsant/LUMA-SC`.
- [ ] Framework Next.js, root directory `.`, install `npm install`, build `npm run build`.
- [ ] Node 22.

### Variables de entorno
Configurar en Production, Preview y Development:
- [ ] `NEXT_PUBLIC_SUPABASE_URL` (sin `/rest/v1`)
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] `SUPABASE_SERVICE_ROLE_KEY` (solo servidor)
- [ ] `AUTH_EMAIL_TEMPLATE`
- [ ] `RESET_IP_SALT`

### Despliegue
- [ ] Deploy inicial correcto y URL anotada.
- [ ] Desactivar Deployment Protection para el dominio público.
- [ ] Verificar `vercel.json` y el cron diario.
- [ ] Verificar `GET /api/health` → 200.
- [ ] Probar login y RLS con `ADMIN`, `VECINO` y `CONTADOR`. *(El `CONTADOR` temporal se crea, prueba y elimina en el runbook; la cuenta real de la contadora queda pendiente de los datos de la Junta.)*

### Traspaso
- [ ] Documentar que Hobby no es para uso comercial; plan B: Cloudflare Pages.
- [ ] Documentar dependencia de servicios gratuitos (RNF-04).
- [ ] Transferir proyecto/repo, rotar claves y firmar acta (D-18).

---

## 6. Criterios de aceptación

- [x] `npm run build`, `npm run lint`, `npm run typecheck` y `npm run validate` sin errores.
- [x] `npm run check:supabase -- --strict` con 0 errores y 0 advertencias.
- [x] 16 migraciones aplicadas en Supabase remoto.
- [x] Seed importado dos veces sin duplicar.
- [x] 13/13 cuadres del validador y `verify` con 0 fallos; V-01/V-03 toleradas.
- [x] `v_estado_cuenta`: `anon` denegado, `VECINO` sin filas globales, `ADMIN`/servicio con acceso.
- [x] E2E de auth: primer ingreso, recuperación, solicitud y reset administrativo.
- [x] Rate limit: bloqueo después de 5 fallos.
- [x] Storage: políticas probadas con `anon`, `VECINO`, `CONTADOR` y `ADMIN`.
- [x] `CONTADOR` lee `v_estado_cuenta` y no escribe. *(Verificado antes de eliminar la cuenta temporal.)*
- [ ] `/api/health` responde 200 en producción.
- [ ] RLS: `VECINO` solo ve su apartamento; `CONTADOR` solo lectura; `ADMIN` total.
- [ ] Respaldo restaurado en un proyecto de prueba.
- [ ] Credenciales en gestor de contraseñas y archivos locales eliminados.
- [ ] Segundo administrador creado y recuperación documentada.

---

## 7. Registro de avance

| Fecha | Paso | Estado | Nota |
|---|---|---|---|
| 16/11/2026 | Checklist creado | Hecho | Pendiente ejecución manual de cuentas |
| 19/11/2026 | Supabase creado | Hecho | `project-ref` verificado; URL corregida sin `/rest/v1` |
| 19/11/2026 | Auth y buckets | Hecho | Email activo, signup off, autoconfirm on; 3 buckets privados |
| 19/11/2026 | Claves en `.env` | Parcial | URL, anon y service válidas; faltan variables de auth y el salt usa fallback |
| 19/11/2026 | CLI vinculado | Hecho | `supabase@3.2.0`; `db:push` con `--remote` |
| 19/11/2026 | Migraciones aplicadas | Hecho | 15 migraciones; tablas, vistas, RLS y triggers activos |
| 23/11/2026 | Seguridad de vistas | Hecho | `v_estado_cuenta` con `security_invoker`; advisor sin `ERROR`; `anon` 401 |
| 19/11/2026 | Seed importado | Hecho | Dos ejecuciones idempotentes; 101/100/55/5/19 filas |
| 19/11/2026 | Datos verificados | Hecho | `verify` OK; V-01 banco provisional y V-03 gas toleradas |
| 19/11/2026 | Admin inicial | Hecho | Creado y login verificado |
| 23/11/2026 | Checklist renombrado | Hecho | Ahora es `Checklist.md` y refleja el estado real |
| 14/12/2026 | CONTADOR temporal | Hecho | `aptocontador` activo; `v_estado_cuenta` 2 filas; escritura denegada por RLS |
| 14/12/2026 | Credenciales E2E | Hecho | `.env.e2e` local ignorado; `check:storage` lo carga |
| 14/12/2026 | Vista por rol | Hecho | `anon` denegado; `VECINO` 0 filas; `ADMIN` y `CONTADOR` 2 filas |
| 14/12/2026 | Storage RLS | Hecho | `check:storage` 32 OK, 0 fallos; borrado de vecino denegado |
| 14/12/2026 | Trigger `perfil_seguridad` | Hecho | Migración 0016: `actualizado_en`; cambio de preguntas guarda |
| 14/12/2026 | Aviso de clave cambiada | Hecho | `/login?cambio=1` muestra confirmación |
| 16/12/2026 | Rate limit | Hecho | 5 fallos → 6.º bloqueado; fix doble conteo `8d06a4e` |
| 16/12/2026 | Reset final `apto11` | Hecho | Clave temporal nueva, primer ingreso, CSV actualizado con respaldo |
| 16/12/2026 | Limpieza E2E | Hecho | 1 solicitud, 6 intentos y 4 logs borrados; `aptocontador`, `.env.e2e` y temporales eliminados |
| 16/12/2026 | E2E de auth | Hecho | 4.1–4.9 completados; evidencia en §3 |
| Pendiente | Vercel importado | Pendiente | Sin desplegar |
| Pendiente | Health + RLS en producción | Pendiente | Depende de Vercel |
| Pendiente | Respaldo restaurado | Pendiente | Antes del piloto |
| Pendiente | Traspaso firmado | Pendiente | Al cierre |

---

## 8. Auth por apartamento

- [x] Admin `admin` creado; clave en archivo local, nunca en el repo.
- [x] 101 cuentas vecinales creadas con `npm run provision:aptos`; claves temporales en `documentacion/data/personal/`.
- [x] Alias oculto implementado en el código con fallback de `AUTH_EMAIL_TEMPLATE`; no se envían correos.
- [x] `AUTH_EMAIL_TEMPLATE` cargado en el `.env` local.
- [x] Gate RLS: el vecino no accede hasta cambiar clave y configurar 2 preguntas.
- [x] Recuperación con preguntas, límite de intentos y reset administrativo en `/panel/claves`.
- [x] Crear una cuenta `CONTADOR` temporal y eliminarla al terminar.
- [x] Probar Storage RLS con `anon`, `VECINO`, `CONTADOR` y `ADMIN`.
- [x] Probar el flujo completo de auth en navegador y registrar evidencia.
- [ ] Probar el flujo completo en Vercel y entregar credenciales por canal privado.
