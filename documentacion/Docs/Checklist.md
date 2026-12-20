# Checklist — LUMA

> **Uso interno y documento de continuidad.** Marcar cada casilla al completarla. **Nunca** pegar claves, contraseñas ni `service_role` en este documento, en el chat o en el repositorio. Los valores viven en `.env.local`/`.env` y en Vercel.

| Campo | Valor |
|---|---|
| Proyecto | LUMA — Torre 4, La Churuata |
| Fecha de apertura | 16/11/2026 |
| Última revisión | 20/12/2026 |
| Responsable | Equipo LUMA (Daniel, Isabella, Luis) |
| Costo | $0 (planes Free/Hobby) |
| Decisión | D-18 (cuentas a nombre de los estudiantes con traspaso final) |
| Estado técnico | [`Implementaciones.md`](Implementaciones.md) |
| Siguiente paso | Fase 5 MVP completa: Cobranza, Padrón, Gas, Locales, Ingresos/egresos/conciliación, Cartelera, Averías, Reportes y Mensajes/notas implementados · Siguiente: cierre operativo (§1.6) y datos faltantes |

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
| Migraciones | Listo | 24 aplicadas en remoto (incluye hardening 17, vista `v_mi_estado_cuenta` 18, registro/aplicación de pagos 19, gas 20, locales 21, egresos/conciliación 22, averías 23 y mensajes y notas 24 del 20/12/2026) |
| Auth por apartamento | Listo | Admin + 101 cuentas vecinales; 102 perfiles |
| Seguridad de `v_estado_cuenta` | Listo | `security_invoker`, solo ADMIN/CONTADOR/servicio; `anon` 401; `CONTADOR` verificado con 2 filas |
| Cobranza solo lectura | Listo | Migración 18: `v_mi_estado_cuenta` con `security_invoker` y filtro `current_apto_id()`; `/panel/cobranza` para `ADMIN`/`CONTADOR` y vista propia para `VECINO`; RLS probada (`VECINO` 1 fila propia, 0 ajenas) |
| Registro/aplicación de pagos | Listo | Migración 19: RPC `fn_registrar_pago_condominio` atómica e idempotente solo `ADMIN`; triggers de validación/sincronización; `/panel/cobranza/pagos/nuevo`; `VECINO` sin inserción directa; pruebas SQL, build y `check:supabase --strict` OK |
| Padrón y usuarios | Listo | `/panel/padron` solo `ADMIN`: CRUD de apartamentos, personas, vínculos y locales, y activación/desactivación de cuentas; RLS existente; build y `check:supabase --strict` OK |
| Gas | Listo | Migración 20: `aptos.servicio_gas`, RPC de configuración/generación/pago, vista `v_gas_reporte`, `/panel/gas` (ADMIN/CONTADOR y vista del VECINO) y `/panel/gas/pagos/nuevo`; RF-34 diferido |
| Locales | Listo | Migración 21: RPC `fn_generar_cuotas_locales`/`fn_registrar_pago_local`, vista `v_locales_reporte`, `/panel/locales` (ADMIN/CONTADOR) y `/panel/locales/pagos/nuevo` (ADMIN), validación de contrato (1 año) en Padrón; `anon` 401 en vista y RPC; RF-38 y saldo de RF-40 se completaron en la migración 22 |
| Ingresos, egresos y conciliación | Listo | Migración 22: RPC de egresos, otros ingresos, movimientos y conciliación manual (idempotentes solo ADMIN), vistas `v_finanzas_reporte` (RF-47) y `v_locales_saldo` (cierre RF-40), `/panel/egresos` (ADMIN/CONTADOR) y `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo`, `/panel/egresos/movimientos/nuevo` (ADMIN); incluye RF-34 y RF-38; `anon` 401 en vistas y RPC; RF-46 e import CSV diferidos |
| Cartelera | Listo | Sin migración: Server Actions crear/editar/publicar/archivar (Zod + ADMIN, adjunto opcional), `/panel/cartelera` (ADMIN/CONTADOR/VECINO) y sección en el landing `/` (solo publicados, `force-dynamic`); `anon` lee publicados y no puede escribir; RF-12 y RF-13 diferidos |
| Averías | Listo | Migración 23: RPC `fn_cambiar_estado_incidencia` (estado + responsable + bitácora atómica) y vista pública `v_incidencias_publicas` (RF-17); `/panel/averias` (VECINO reporta con foto, ADMIN gestiona, CONTADOR lee), tarjeta en `/panel` y sección en el landing `/`; `anon` lee la vista pública y no escribe; RF-18 diferido |
| Reportes y exportación | Listo | Sin migración: `/panel/reportes` (ADMIN/CONTADOR) con RF-48 (relación + cierres), RF-49 (por apartamento) y RF-50 (ingresos/egresos); endpoints `/api/reportes/cobranza|/finanzas|/apto` con guard ADMIN/CONTADOR que exportan `.xlsx` (`write-excel-file`) y `.pdf` (`jspdf` + `jspdf-autotable`); `npm audit` 0; RF-52 diferido |
| Mensajes y notas | Listo | Migración 24: `periodos.observacion`, políticas `notas_apto_contador_select` y `notas_apto_vecino_insert`; `/panel/notas` (ADMIN gestiona, CONTADOR lee, VECINO lee visibles y envía mensaje); observación general en `/panel/cobranza` y en la exportación RF-48 (`.xlsx`/`.pdf`); tarjeta en `/panel`; RLS en rollback 14/14 OK |
| Advisors de Supabase | Listo con deuda documentada | 20/12/2026 tras migración 19: Security 0 ERROR, 5 WARN, 2 INFO; Performance 0 ERROR, 27 WARN, 39 INFO (sin cambios). Ver §2.3 y [`Pendientes.md`](Pendientes.md) §4.1 |
| Validación local | Listo | `lint`, `typecheck`, `build`, `validate`, `verify` y `check:supabase --strict` |
| Variables locales de auth | Listo | `.env` con URL, anon, service, plantilla y `RESET_IP_SALT`; no versionadas |
| E2E de auth | Listo | Onboarding, panel, preguntas, recuperación, reset admin, rate limit (5 fallos → 6.º bloqueado) y limpieza |
| Storage RLS | Listo | `check:storage` 32/32 con `anon`, `VECINO`, `CONTADOR` y `ADMIN` |
| Cuenta `CONTADOR` | Listo | Temporal `aptocontador` creada, verificada y eliminada el 16/12/2026; 0 perfiles `CONTADOR` |
| Vercel | Listo | `https://luma-sc.vercel.app`, deploy `24b3c2d`; variables en Production, Preview y Development; `/api/health` 200 con `db: "ok"`; cron diario ejecutado; Auth URLs configuradas; accesos `ADMIN`, `apto11` y `CONTADOR` temporal verificados |
| Respaldo y restauración | Pendiente | Sin probar (operación) |
| Credenciales | Pendiente | Archivos locales en OneDrive; mover a gestor y borrar (operación) |
| Fase 5 | Completa (MVP) | Hardening SQL (17), Cobranza solo lectura (18), registro/aplicación de pagos (19), Padrón y usuarios, Gas (20), Locales (21), Ingresos, egresos y conciliación (22), Cartelera (sin migración), Averías (23), Reportes y exportación (sin migración) y Mensajes y notas (24) aplicados el 20/12/2026 (24 migraciones) |

**Conclusión:** Fase 4 técnica cerrada el 17/12/2026 (implementación, despliegue y verificación); hardening SQL (17), Cobranza (18 y 19), Padrón y usuarios, Gas (20), Locales (21), Ingresos, egresos y conciliación (22), Cartelera, Averías (23), Reportes y exportación y Mensajes y notas (24) aplicados el 20/12/2026. **Fase 5 MVP completa**; quedan pendientes el cierre operativo (§1.6) y la cuenta `CONTADOR` real.

**Siguiente paso:** cerrar la operación pendiente (§1.6), resolver la regla de extemporaneidad con `fecha_limite` nula y cargar los datos faltantes.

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
Runbook ejecutado: [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md).
- [x] Importar `danedsant/LUMA-SC` con root directory `.` *(proyecto `luma-sc`, framework Next.js)*.
- [x] Configurar Node 22 y `npm run build` *(build correcto)*.
- [x] Cargar las cinco variables en Production, Preview y Development *(17/12/2026; `RESET_IP_SALT` nueva de producción)*.
- [x] Configurar Site URL y Redirect URLs en Supabase *(17/12/2026: `https://luma-sc.vercel.app`, `https://luma-sc.vercel.app/**` y `http://localhost:3000/**`)*.
- [x] Verificar `GET /api/health` → 200 *(17/12/2026: `ok: true`, `service: "luma"`, `db: "ok"`)*.
- [x] Verificar el cron diario de keep-alive *(17/12/2026: `/api/health` con `0 12 * * *` visible y ejecutado)*.
- [x] Probar login `ADMIN`, `VECINO` y `CONTADOR` en producción *(17/12/2026: `ADMIN` y `apto11` → `/primer-ingreso`; `CONTADOR` temporal solo lectura, luego eliminado)*.
- [x] Revisar Advisors después del despliegue *(17/12/2026: Security 0 ERROR / 14 WARN / 2 INFO; Performance 0 ERROR / 27 WARN / 39 INFO; detalle en §2.3)*.

### 1.6 Cerrar operación
- [ ] Programar y restaurar un respaldo de prueba. *(Política y procedimiento en [`Siguiente-Paso-Operacion.md`](Siguiente-Paso-Operacion.md) §1; restauración de prueba manual pendiente.)*
- [ ] Crear un segundo administrador. *(Script `provision:admin` con `--dry-run` probado; ejecución manual pendiente.)*
- [ ] Mover credenciales a un gestor de contraseñas y borrar los archivos locales. *(Procedimiento en [`Siguiente-Paso-Operacion.md`](Siguiente-Paso-Operacion.md) §3.)*
- [ ] Rotar claves si alguna se compartió por un canal inseguro.
- [ ] Decidir con la Junta si se pasa a Supabase Pro para activar Leaked Password Protection; en Free (plan actual) no está disponible y queda como advertencia aceptada.
- [x] Revisar y documentar las advertencias de Advisors *(17/12/2026; ver §2.3 y [`Pendientes.md`](Pendientes.md) §4)*.
- [x] Aplicar el hardening SQL de bajo riesgo como primera tarea de Fase 5 *(20/12/2026: migración 17 aplicada; Security 0 ERROR, 5 WARN, 2 INFO)*.
- [ ] Documentar región, límites Free y traspaso final. *(Runbook en [`Siguiente-Paso-Operacion.md`](Siguiente-Paso-Operacion.md) §6; región y decisión manuales pendientes.)*

### 1.7 Iniciar Fase 5
- [x] **Primera tarea — hardening SQL (migración 17, aplicada el 20/12/2026):** `search_path` de `fn_set_updated_at` fijado en `''`; `EXECUTE` revocado de `PUBLIC`/`anon` en helpers RLS manteniendo `authenticated`; `EXECUTE` revocado de `PUBLIC`/`anon`/`authenticated` en `fn_auditoria` y `rls_auto_enable`; privilegios, `check:supabase --strict` y Advisors verificados.
- [x] **Cobranza — lectura (migración 18, 20/12/2026):** `v_mi_estado_cuenta` con `security_invoker` y filtro por `current_apto_id()`; `/panel/cobranza` para `ADMIN`/`CONTADOR`/`VECINO`; privacidad RLS y build verificados.
- [x] **Cobranza — registro/aplicación de pagos (migración 19, 20/12/2026):** RPC `fn_registrar_pago_condominio` atómica e idempotente solo `ADMIN`, triggers de validación/sincronización de saldos, `/panel/cobranza/pagos/nuevo`, comprobante opcional privado y pruebas SQL en rollback; `VECINO` sin inserción directa en `pagos`.
- [x] **Padrón y usuarios (20/12/2026):** `/panel/padron` solo `ADMIN` con CRUD de apartamentos, personas, vínculos persona→apartamento y locales, más activación/desactivación de cuentas (RLS `for all` para `ADMIN`; sin migración nueva).
- [x] **Gas (migración 20, 20/12/2026):** `aptos.servicio_gas`, RPC de configuración/generación/pago, vista `v_gas_reporte`, `/panel/gas` y `/panel/gas/pagos/nuevo`; RF-34 diferido a egresos/conciliación.
- [x] **Locales (migración 21, 20/12/2026):** RPC `fn_generar_cuotas_locales` y `fn_registrar_pago_local`, vista `v_locales_reporte`, `/panel/locales` (`ADMIN`/`CONTADOR`) y `/panel/locales/pagos/nuevo` (`ADMIN`), validación de contrato (1 año) en Padrón; RF-38 y saldo de RF-40 se completaron en la migración 22.
- [x] **Ingresos, egresos y conciliación (migración 22, 20/12/2026):** RPC de egresos, otros ingresos, movimientos y conciliación manual, vistas `v_finanzas_reporte` y `v_locales_saldo`, `/panel/egresos` (`ADMIN`/`CONTADOR`) y `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo`, `/panel/egresos/movimientos/nuevo` (`ADMIN`); RF-46 y conciliación por import CSV diferidos.
- [x] **Cartelera (sin migración, 20/12/2026):** Server Actions crear/editar/publicar/archivar con adjunto opcional, `/panel/cartelera` (`ADMIN`/`CONTADOR`/`VECINO`), tarjeta en `/panel` y sección de anuncios publicados en el landing `/`; RF-12 y RF-13 diferidos.
- [x] **Averías (migración 23, 20/12/2026):** RPC `fn_cambiar_estado_incidencia` (estado + responsable + bitácora atómica) y vista pública `v_incidencias_publicas` (RF-17); `/panel/averias` (`VECINO` reporta con foto, `ADMIN` gestiona, `CONTADOR` lee), tarjeta en `/panel` y sección en el landing `/`; RF-18 diferido.
- [x] **Reportes y exportación (sin migración, 20/12/2026):** `/panel/reportes` (`ADMIN`/`CONTADOR`) con RF-48/49/50; endpoints `/api/reportes/cobranza|/finanzas|/apto` con guard y exportación `.xlsx`/`.pdf`; RF-52 diferido.
- [x] **Mensajes y notas (migración 24, 20/12/2026):** `periodos.observacion`, políticas `notas_apto_contador_select` y `notas_apto_vecino_insert`; `/panel/notas` (`ADMIN`/`CONTADOR`/`VECINO`); observación general en `/panel/cobranza` y en la exportación RF-48; tarjeta en `/panel`; RLS SQL en rollback.
- [x] Mantener `v_estado_cuenta` para `ADMIN`/`CONTADOR`.
- [x] Crear `v_mi_estado_cuenta` para el vecino, filtrada por `current_apto_id()`.
- [x] Cada módulo con Server Actions, Zod, RLS probada y caso manual documentado. *(Cobranza, Padrón, Gas, Locales, Ingresos/egresos, Cartelera, Averías, Reportes y Mensajes/notas cumplen; RLS de notas probada en rollback.)*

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
- [x] Site URL: `https://luma-sc.vercel.app` *(17/12/2026)*.
- [x] Redirect URLs: `http://localhost:3000/**` y `https://luma-sc.vercel.app/**` *(17/12/2026)*.
- [ ] JWT expiry: 3600 s.
- [ ] Leaked Password Protection: requiere Supabase Pro; no disponible en Free. Decisión pendiente de la Junta; en Free queda como advertencia aceptada.

### 2.3 Base de datos
- [x] 24 migraciones aplicadas en remoto: 8 base + 7 correctivas + fix de trigger `perfil_seguridad` + hardening de Advisors + vista `v_mi_estado_cuenta` + registro/aplicación de pagos de condominio + módulo de gas + módulo de locales + módulo de egresos/conciliación + módulo de averías + módulo de mensajes y notas.
- [x] RLS, triggers, vistas y buckets versionados.
- [x] `v_estado_cuenta` con `security_invoker=true`.
- [x] `v_estado_cuenta` solo devuelve filas a `ADMIN`, `CONTADOR`, `service_role` y `postgres`.
- [x] `authenticated` solo tiene `SELECT` sobre `v_estado_cuenta`; `anon` no tiene acceso.
- [x] `v_mi_estado_cuenta` (migración 18) con `security_invoker=true` y filtro por `current_apto_id()`; `SELECT` solo `authenticated`, `anon` 401.
- [x] RLS de `v_mi_estado_cuenta` probada con `VECINO` (1 fila propia, 0 ajenas) y `ADMIN` (lectura del resumen global: 2 periodos, 100 recibos en relación, 127 pagos, 35 morosos y 101 aptos).
- [x] Migración 19: RPC `fn_registrar_pago_condominio` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`), triggers `fn_validar_aplicacion_pago` y `fn_sync_recibo_snapshot`, índice `pago_aplicaciones_recibo_uq` y retiro de `pagos_vecino_insert`.
- [x] RLS de pagos probada: `VECINO` no puede insertar en `pagos` ni ejecutar la RPC; las pruebas SQL de pago/aplicación se ejecutaron en rollback.
- [x] `npm run verify` y `npm run check:supabase -- --strict` sin errores ni advertencias el 20/12/2026.
- [x] `src/types/db.ts` regenerado tras la migración 19.
- [x] Advisor de seguridad revisado el 20/12/2026 tras la migración 19: 0 `ERROR`, 5 `WARN`, 2 `INFO`; sin cambios frente a 17/18.
- [x] Performance Advisor reconsultado el 20/12/2026 tras la migración 19: 0 `ERROR`, 27 `WARN`, 39 `INFO`; sin cambios, no bloquea el piloto y optimizaciones diferidas a Fase 5 con datos reales (decisión en [`Pendientes.md`](Pendientes.md) §4.1).
- [x] Fijar `search_path` de `fn_set_updated_at` en `''` *(migración 17, 20/12/2026)*.
- [x] Revisar y revocar `EXECUTE` de las funciones `SECURITY DEFINER` según mínimo privilegio *(migración 17, 20/12/2026)*: `anon` sin acceso; `authenticated` conserva los 4 helpers RLS y pierde `fn_auditoria` y `rls_auto_enable`.
- [x] `npm run db:types` ejecutado.
- [x] Seed idempotente ejecutado dos veces: 101 aptos, 100 recibos, 55 cuotas de gas, 5 locales, 19 egresos.
- [x] `npm run verify` con 0 fallos y 2 advertencias toleradas: V-01 y V-03.
- [x] Admin inicial creado y login verificado.

#### Hallazgos de Advisors (20/12/2026, tras migración 19)

Antes del hardening (17/12/2026): Security 0 `ERROR`, 14 `WARN`, 2 `INFO`. Tras aplicar las migraciones 17, 18 y 19 (20/12/2026), los resultados se mantienen:

**Security Advisor — 7 hallazgos: 0 `ERROR`, 5 `WARN`, 2 `INFO`**
- `authenticated_security_definer_function_executable` (4 WARN): `current_apto_id`, `current_rol`, `is_admin` e `is_contador` ejecutables por `authenticated`; son necesarios para las políticas RLS. `anon` ya no tiene `EXECUTE` sobre ellos.
- `auth_leaked_password_protection` (1 WARN): Leaked Password Protection requiere Supabase Pro; en Free queda como advertencia aceptada hasta decisión de la Junta.
- `rls_enabled_no_policy` (2 INFO): `intentos_reset` y `perfil_seguridad` tienen RLS sin políticas a propósito (acceso solo por service role).
- Resueltos con la migración 17: `function_search_path_mutable` de `fn_set_updated_at` y `EXECUTE` de `anon`/`authenticated` en `fn_auditoria` y `rls_auto_enable` (el event trigger `ensure_rls` quedó intacto).

**Performance Advisor — 66 hallazgos: 0 `ERROR`, 27 `WARN`, 39 `INFO`**
- `multiple_permissive_policies` (22 WARN): políticas permisivas por rol para la misma acción; diseño actual, sin fallo de seguridad. Revisar en Fase 5 con volumen real.
- `auth_rls_initplan` (5 WARN): las políticas reevalúan funciones `auth.*()` por fila; optimizar en Fase 5 con `(select ...)`.
- `unindexed_foreign_keys` (18 INFO): claves foráneas sin índice; evaluar en Fase 5 según consultas reales.
- `unused_index` (21 INFO): índices sin uso registrado; no borrar todavía porque el tráfico es bajo.

Performance se mantiene en 27 `WARN` y 39 `INFO`; **no bloquea el piloto** porque no hay cuellos de velocidad medidos y el volumen es bajo (101 aptos, 102 perfiles). Decisión del 20/12/2026: diferir las optimizaciones a Fase 5; medir con `EXPLAIN (ANALYZE, BUFFERS)`, añadir índices solo según consultas reales, no borrar aún los 21 `unused_index` y revisar las políticas RLS (5 `auth_rls_initplan` + 22 `multiple_permissive_policies`) en una migración dedicada con regresión de RLS, `npm run verify` y `npm run check:supabase -- --strict`.

### 2.4 Storage
- [x] Buckets privados `comprobantes`, `fotos-averias` y `anuncios`.
- [x] Políticas versionadas en migración.
- [x] Probar la matriz de roles con `anon`, `VECINO`, `CONTADOR` y `ADMIN`. *(32/32 en `check:storage`.)*
- [x] Verificar que no quedan archivos de prueba.

### 2.5 Operación
- [x] Keep-alive: cron diario de Vercel a `/api/health` *(17/12/2026: `0 12 * * *` visible y ejecutado)*.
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

## 5. Vercel — completado (17/12/2026)

**Runbook:** [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) (evidencia en §6).
**Producción:** `https://luma-sc.vercel.app` · commit `24b3c2d`.

### Cuenta y proyecto
- [x] Crear cuenta con GitHub (plan Hobby).
- [x] Importar `danedsant/LUMA-SC` *(proyecto `luma-sc`)*.
- [x] Framework Next.js, root directory `.`, install `npm install`, build `npm run build`.
- [x] Node 22.

### Variables de entorno
Cargadas en Production, Preview y Development:
- [x] `NEXT_PUBLIC_SUPABASE_URL` (sin `/rest/v1`)
- [x] `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [x] `SUPABASE_SERVICE_ROLE_KEY` (solo servidor)
- [x] `AUTH_EMAIL_TEMPLATE`
- [x] `RESET_IP_SALT` *(sal nueva de producción)*

### Despliegue
- [x] Deploy inicial correcto y URL anotada *(`https://luma-sc.vercel.app`, commit `24b3c2d`)*.
- [x] Desactivar Deployment Protection para el dominio público *(`/`, `/login`, `/olvide-clave` y `/solicitar-reset` responden 200)*.
- [x] Verificar `vercel.json` y el cron diario *(visible y ejecutado)*.
- [x] Verificar `GET /api/health` → 200 *(`{"ok":true,"service":"luma","db":"ok"}`)*.
- [x] Probar login y RLS con `ADMIN`, `VECINO` y `CONTADOR` *(17/12/2026: `ADMIN`; `apto11` → `/primer-ingreso`; `CONTADOR` temporal solo lectura, eliminado con `--cleanup`; 0 perfiles `CONTADOR`)*.

### Traspaso
- [ ] Documentar que Hobby no es para uso comercial; plan B: Cloudflare Pages.
- [ ] Documentar dependencia de servicios gratuitos (RNF-04).
- [ ] Transferir proyecto/repo, rotar claves y firmar acta (D-18).

---

## 6. Criterios de aceptación

- [x] `npm run build`, `npm run lint`, `npm run typecheck` y `npm run validate` sin errores.
- [x] `npm run check:supabase -- --strict` con 0 errores y 0 advertencias.
- [x] 24 migraciones aplicadas en Supabase remoto.
- [x] Registro/aplicación de pagos de condominio: RPC atómica e idempotente, triggers de saldo, UI `/panel/cobranza/pagos/nuevo`, comprobante privado y pruebas SQL en rollback.
- [x] Padrón y usuarios: `/panel/padron` con CRUD de apartamentos, personas, vínculos y locales, y activación/desactivación de cuentas (RLS `for all` para `ADMIN`).
- [x] Gas y Locales: RPC atómicas/idempotentes solo `ADMIN`, vistas `v_gas_reporte`/`v_locales_reporte` (`security_invoker`), rutas `/panel/gas`, `/panel/gas/pagos/nuevo`, `/panel/locales` y `/panel/locales/pagos/nuevo`, y comprobante privado opcional.
- [x] Ingresos, egresos y conciliación: RPC idempotentes solo `ADMIN` (egresos, otros ingresos, movimientos, conciliación manual), vistas `v_finanzas_reporte`/`v_locales_saldo` (`security_invoker`), rutas `/panel/egresos`, `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo` y `/panel/egresos/movimientos/nuevo`; `anon` 401 en vistas y RPC.
- [x] Cartelera: Server Actions con Zod y solo `ADMIN` (crear/editar/publicar/archivar + adjunto), `/panel/cartelera` para `ADMIN`/`CONTADOR`/`VECINO`, tarjeta en `/panel` y sección pública en `/`; `anon` lee solo publicados (RLS) y no puede escribir.
- [x] Averías: RPC atómica `fn_cambiar_estado_incidencia` (solo `ADMIN`), vista pública `v_incidencias_publicas` (`security_barrier`, sin datos del reportante), reporte del vecino con foto, `/panel/averias`, tarjeta en `/panel` y sección en `/`; `anon` lee la vista pública y no escribe.
- [x] Reportes y exportación: `/panel/reportes` (`ADMIN`/`CONTADOR`), exportación `.xlsx`/`.pdf` vía `/api/reportes/*` con guard de rol; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK.
- [x] Mensajes y notas: `periodos.observacion`, `/panel/notas` (`ADMIN`/`CONTADOR`/`VECINO`), observación general en `/panel/cobranza` y en la exportación RF-48; RLS probada en rollback (`anon` sin acceso, `VECINO` solo su nota visible y mensaje interno propio, `CONTADOR` solo lectura); `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK.
- [x] Seed importado dos veces sin duplicar.
- [x] 13/13 cuadres del validador y `verify` con 0 fallos; V-01/V-03 toleradas.
- [x] `v_estado_cuenta`: `anon` denegado, `VECINO` sin filas globales, `ADMIN`/servicio con acceso.
- [x] `v_mi_estado_cuenta`: `anon` denegado; `VECINO` solo ve su apartamento; RLS verificada con `ADMIN` y vecino autenticado.
- [x] E2E de auth: primer ingreso, recuperación, solicitud y reset administrativo.
- [x] Rate limit: bloqueo después de 5 fallos.
- [x] Storage: políticas probadas con `anon`, `VECINO`, `CONTADOR` y `ADMIN`.
- [x] `CONTADOR` lee `v_estado_cuenta` y no escribe. *(Verificado antes de eliminar la cuenta temporal.)*
- [x] `/api/health` responde 200 en producción *(`https://luma-sc.vercel.app/api/health`; `db: "ok"`)*.
- [x] RLS: `VECINO` solo ve su apartamento; `CONTADOR` solo lectura; `ADMIN` total *(`ADMIN`, `apto11` y `CONTADOR` temporal probados en producción; cuenta temporal eliminada)*.
- [ ] Respaldo restaurado en un proyecto de prueba. *(Runbook §1; manual pendiente.)*
- [ ] Credenciales en gestor de contraseñas y archivos locales eliminados. *(Runbook §3; manual pendiente.)*
- [ ] Segundo administrador creado y recuperación documentada. *(Script y recuperación listos; creación manual pendiente.)*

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
| 17/12/2026 | Deploy en Vercel | Hecho | Proyecto `luma-sc`; URL `https://luma-sc.vercel.app`; commit `24b3c2d`; variables en Production, Preview y Development |
| 17/12/2026 | Health y cron | Hecho | `/api/health` 200 con `db: "ok"`; cron diario `0 12 * * *` visible y ejecutado |
| 17/12/2026 | Auth y accesos en producción | Hecho | Site URL y Redirect URLs configuradas; accesos `ADMIN`, `apto11` y `CONTADOR` temporal verificados; `CONTADOR` temporal eliminado (0 perfiles) |
| 17/12/2026 | Advisors revisados | Hecho | Security 0 ERROR / 14 WARN / 2 INFO; Performance 0 ERROR / 27 WARN / 39 INFO; hardening pasa como primera tarea de Fase 5 |
| 17/12/2026 | Fase 4 técnica cerrada | Hecho | Implementación, despliegue y verificación cerrados; operación pendiente (§1.6) y cuenta `CONTADOR` real pendiente |
| 20/12/2026 | Hardening SQL (migración 17) | Hecho | `fn_set_updated_at` con `search_path=''`; `EXECUTE` revocado según mínimo privilegio; 17/17 migraciones en remoto |
| 20/12/2026 | Advisors tras hardening | Hecho | Security 0 ERROR / 5 WARN / 2 INFO; Performance 0 ERROR / 27 WARN / 39 INFO; `check:supabase --strict` 0/0 |
| 20/12/2026 | Cobranza solo lectura (migración 18) | Hecho | `v_mi_estado_cuenta` privada (`security_invoker`, filtro por apto); `/panel/cobranza` para ADMIN/CONTADOR/VECINO; `typecheck`, `lint`, `build`, `verify`, `check:supabase --strict` y RLS SQL OK |
| 20/12/2026 | Advisors tras migración 18 | Hecho | Security 0 ERROR / 5 WARN / 2 INFO sin cambios; Performance no reconsultado tras la vista |
| 20/12/2026 | Registro/aplicación de pagos (migración 19) | Hecho | RPC atómica/idempotente solo ADMIN, triggers de validación/sincronización, `/panel/cobranza/pagos/nuevo`, comprobante privado; pruebas SQL en rollback, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK |
| 20/12/2026 | Advisors tras migración 19 | Hecho | Security 0 ERROR / 5 WARN / 2 INFO; Performance 0 ERROR / 27 WARN / 39 INFO; sin cambios |
| 20/12/2026 | Padrón y usuarios | Hecho | `/panel/padron` solo ADMIN: CRUD de apartamentos, personas, vínculos y locales, y activación/desactivación de cuentas; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK |
| 20/12/2026 | Gas (migración 20) | Hecho | `aptos.servicio_gas`, RPC de gas, vista `v_gas_reporte`, `/panel/gas` y `/panel/gas/pagos/nuevo`; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK |
| 20/12/2026 | Locales (migración 21) | Hecho | RPC `fn_generar_cuotas_locales`/`fn_registrar_pago_local`, vista `v_locales_reporte`, `/panel/locales` y `/panel/locales/pagos/nuevo`, validación de contrato en Padrón; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` (`Locales Bs` 119790.84) y `check:supabase --strict` OK; `anon` 401 en la vista y las RPC |
| 20/12/2026 | Ingresos, egresos y conciliación (migración 22) | Hecho | RPC de egresos, otros ingresos, movimientos y conciliación manual; vistas `v_finanzas_reporte` y `v_locales_saldo`; `/panel/egresos` y subrutas; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK; `anon` 401 en vistas y RPC |
| 20/12/2026 | Cartelera (sin migración) | Hecho | Server Actions crear/editar/publicar/archivar (solo ADMIN, adjunto opcional); `/panel/cartelera` (ADMIN/CONTADOR/VECINO); tarjeta en `/panel` y sección en landing `/`; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK; `anon` lee solo publicados y no puede escribir |
| 20/12/2026 | Averías (migración 23) | Hecho | RPC `fn_cambiar_estado_incidencia` (estado + responsable + bitácora) y vista pública `v_incidencias_publicas`; reporte con foto; `/panel/averias` (ADMIN/CONTADOR/VECINO); tarjeta en `/panel` y sección en landing `/`; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK; `anon` lee la vista pública y no escribe |
| 20/12/2026 | Reportes y exportación (sin migración) | Hecho | `/panel/reportes` (ADMIN/CONTADOR) con RF-48/49/50; endpoints `/api/reportes/cobranza|/finanzas|/apto` con guard y exportación `.xlsx`/`.pdf` (`write-excel-file` + jspdf); `npm audit` 0; tarjeta en `/panel`; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK |
| 20/12/2026 | Mensajes y notas (migración 24) | Hecho | `periodos.observacion`, políticas `notas_apto_contador_select` y `notas_apto_vecino_insert`; `/panel/notas` (ADMIN/CONTADOR/VECINO); observación general en `/panel/cobranza` y en exportación RF-48; tarjeta en `/panel`; RLS SQL en rollback 14/14; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK |
| 20/12/2026 | Post Fase 5: Fase A + B1/B2 | Hecho | Vitest 44/44, CI `.github/workflows/ci.yml`, `error/loading/not-found` globales y de panel, accesibilidad, `supabase/tests/rls_mensajes_notas.sql` 14/14 en rollback, `provision:admin` (`--dry-run`) y runbook `Siguiente-Paso-Operacion.md`; `typecheck`/`lint`/`build`/`validate` OK |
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
- [x] Probar el flujo completo en Vercel *(`ADMIN`, `apto11` → `/primer-ingreso` y `CONTADOR` temporal solo lectura; 17/12/2026)*.
- [x] Implementar registro/aplicación de pagos de condominio con migración 19 y pruebas SQL en rollback *(20/12/2026)*.
- [x] Implementar módulos de Gas (migración 20), Locales (migración 21), Ingresos, egresos y conciliación (migración 22), Cartelera (sin migración), Averías (migración 23), Reportes y exportación (sin migración) y Mensajes y notas (migración 24) con RPC/vistas/rutas y verificación completa *(20/12/2026)*.
- [ ] Entregar credenciales por canal privado y moverlas a un gestor de contraseñas.
- [ ] Crear la cuenta `CONTADOR` real cuando la Junta entregue los datos de la contadora.
- [ ] Crear un segundo administrador y documentar la recuperación. *(Script `provision:admin` y runbook §4 listos; ejecución manual pendiente.)*
