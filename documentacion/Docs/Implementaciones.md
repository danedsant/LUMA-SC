# Implementaciones — LUMA

> **Documento central de implementación.** Consolida el estado técnico de las fases 3 y 4, el hardening SQL de Fase 5, los cambios de autenticación del 19/11/2026 y las verificaciones realizadas. Los documentos `Implementacion-2026-11-16.md` e `Implementacion-Fase-4.md` quedan como registros históricos; si contradicen este documento, prevalece este archivo.

| Campo | Valor |
|---|---|
| Última actualización | 20/12/2026 |
| Fase actual | Fase 4 técnica cerrada y desplegada; operación pendiente · Fase 5 MVP completa: hardening SQL (migración 17), Cobranza solo lectura (migración 18), registro/aplicación de pagos (migración 19), Padrón y usuarios, Gas (migración 20), Locales (migración 21), Ingresos, egresos y conciliación (migración 22), Cartelera (sin migración), Averías (migración 23), Reportes y exportación (sin migración) y Mensajes y notas (migración 24) aplicados el 20/12/2026 |
| Estado | App en producción en `https://luma-sc.vercel.app` (commit `24b3c2d`; commit del módulo de locales en `main` con deploy automático); auth por apartamento y 101 cuentas vecinales operativas; `v_estado_cuenta`, `v_mi_estado_cuenta`, Storage RLS, E2E de auth, `/api/health` y cron verificados; Supabase remoto con 24 migraciones; registro/aplicación atómica de pagos de condominio, padrón (`/panel/padron`), gas (`/panel/gas`), locales (`/panel/locales`), ingresos/egresos/conciliación (`/panel/egresos`), cartelera (`/panel/cartelera` y landing), averías (`/panel/averias` y landing), reportes (`/panel/reportes`, `/api/reportes/*`) y mensajes y notas (`/panel/notas`, observación general en `/panel/cobranza`) implementados; Advisors: Security 0 `ERROR` / 5 `WARN` / 2 `INFO` y Performance 0 `ERROR` / 27 `WARN` / 39 `INFO` (sin cambios tras la migración 20; no reconsultados tras la 21/22/23/24) |
| Referencias | [`LUMA.md`](LUMA.md) §3–§13 · [`Pendientes.md`](Pendientes.md) · [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) |
| Regla | No versionar claves, contraseñas ni datos personales |

---

## 1. Resumen ejecutivo

- La aplicación usa **Next.js 16.4.6**, React 19.3 y Material UI v9.
- Supabase remoto `sofxlgfmgosnbggcfbdw` tiene **24 migraciones** aplicadas, RLS, vistas con `security_invoker`, triggers y tres buckets privados.
- La base 2026 está importada de forma idempotente: **101 aptos, 100 recibos, 55 cuotas de gas, 5 locales y 19 egresos**.
- El acceso es por **usuario de apartamento** (`apto11`, `aptopb2`, etc.) o `admin`; no por cédula.
- Supabase Auth usa un **alias Gmail oculto** definido por `AUTH_EMAIL_TEMPLATE`; no se envían correos.
- Existen **102 perfiles**: 1 admin y 101 vecinos; **102 usuarios Auth**; 0 alias incorrectos y 0 usuarios `@luma.local`.
- El primer ingreso exige cambiar la clave y configurar **2 de 12 preguntas de seguridad**.
- La recuperación automática requiere las 2 respuestas correctas; el administrador puede emitir una clave temporal desde `/panel/claves`.
- Fase 4 técnica cerrada el 17/12/2026: app desplegada y verificada en producción. Pendientes operativos: respaldo restaurado, segundo admin, credenciales en gestor y cuenta `CONTADOR` real.
- **Fase 5 MVP completa:** **hardening SQL (migración 17)**, **Cobranza solo lectura (migración 18)**, **registro/aplicación de pagos de condominio (migración 19)**, **módulo de gas (migración 20)**, **módulo de locales (migración 21)**, **ingresos, egresos y conciliación (migración 22)**, **cartelera (sin migración)**, **averías (migración 23)**, **reportes y exportación (sin migración)** y **mensajes y notas (migración 24)** aplicados el 20/12/2026.
- El **módulo de reportes y exportación** (RF-48, RF-49, RF-50, RF-51) reutiliza `v_relacion_cobranza`, `v_finanzas_reporte` y `pagos`: `/panel/reportes` (`ADMIN`/`CONTADOR`) con relación de cobranza y cierres por clasificación, estado de cuenta por apartamento e ingresos/egresos por cuenta; exportación `.xlsx` (`write-excel-file`) y `.pdf` (`jspdf` + `jspdf-autotable`) vía `/api/reportes/cobranza`, `/api/reportes/finanzas` y `/api/reportes/apto`. RF-52 (tablero resumen) queda diferido.
- El **módulo de mensajes y notas** (RF-53/54, migración 24) agrega `periodos.observacion`, notas por apartamento y periodo con visibilidad al vecino y mensajes del vecino hacia la junta (políticas `notas_apto_contador_select` y `notas_apto_vecino_insert`); `src/lib/notas.ts`, Server Actions en `src/app/panel/notas/actions.ts`, ruta `/panel/notas` (`ADMIN`/`CONTADOR`/`VECINO`), bloque de observación general en `/panel/cobranza` (editable por `ADMIN`, visible en el estado de cuenta del `VECINO`) y en la exportación RF-48 (`.xlsx`/`.pdf`), y tarjeta en `/panel`.
- La **cartelera** (RF-10, RF-11) reutiliza `anuncios`, su RLS y el bucket `anuncios`: Server Actions `guardarAnuncio`, `publicarAnuncio` y `archivarAnuncio`; `/panel/cartelera` para `ADMIN`/`CONTADOR` y vista de lectura del `VECINO` (con adjunto); y sección de anuncios publicados en el landing `/` (`force-dynamic`, solo texto). RF-12 (recibo mensual como adjunto) y RF-13 (notificación por correo) quedan diferidos.
- El **módulo de averías** (RF-14, RF-15, RF-16, RF-17) usa las tablas `incidencias` e `incidencia_eventos` (con su RLS y el bucket `fotos-averias`), la RPC `fn_cambiar_estado_incidencia` (estado + responsable + bitácora atómica), la vista pública `v_incidencias_publicas` (sin datos del reportante) y las rutas `/panel/averias` y la sección pública del landing `/`; RF-18 (notificación por correo) queda diferido.
- El **módulo de locales** (RF-36, RF-37, RF-39 y lado de ingresos de RF-40) usa `locales.cuota_usd`, las RPC `fn_generar_cuotas_locales` y `fn_registrar_pago_local`, la vista `v_locales_reporte` y las rutas `/panel/locales` y `/panel/locales/pagos/nuevo`; RF-38 y el saldo de RF-40 se completaron en la migración 22.
- El **módulo de gas** (RF-31, RF-32, RF-33, RF-35) usa `aptos.servicio_gas`, las RPC `fn_configurar_periodo_gas`, `fn_generar_cuotas_gas` y `fn_registrar_pago_gas`, la vista `v_gas_reporte` y las rutas `/panel/gas` y `/panel/gas/pagos/nuevo`; RF-34 (pago al proveedor) se resuelve en la migración 22 vía egresos de la cuenta de gas.
- El **módulo de ingresos, egresos y conciliación** (RF-41, RF-42, RF-43, RF-47, y RF-34/38/40/44/45) usa las RPC `fn_registrar_egreso`, `fn_registrar_otro_ingreso`, `fn_registrar_movimiento_banco` y `fn_conciliar_movimiento`, las vistas `v_finanzas_reporte` y `v_locales_saldo` y las rutas `/panel/egresos`, `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo` y `/panel/egresos/movimientos/nuevo`; RF-46 y la conciliación por import CSV quedan diferidos.
- El registro de pagos de condominio usa la RPC atómica `fn_registrar_pago_condominio`, validación Zod, comprobante opcional en bucket privado y la ruta `/panel/cobranza/pagos/nuevo`; `VECINO` ya no puede insertar pagos ni aplicaciones directamente.
- **Post Fase 5 — Fase A ejecutada (20/12/2026):** pruebas automatizadas con **Vitest + Testing Library** (44 pruebas), **CI** en GitHub Actions (`.github/workflows/ci.yml`), estados `error`/`loading`/`not-found` globales y de panel, mejoras de **accesibilidad** en `/`, `/login`, `/panel` y `/panel/cobranza`, y pruebas **SQL de RLS versionadas** (`supabase/tests/rls_mensajes_notas.sql`, 14/14 en rollback). **B1/B2:** script `provision:admin` y runbook [`Siguiente-Paso-Operacion.md`](Siguiente-Paso-Operacion.md).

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
| 17/12/2026 | Vercel desplegado: `https://luma-sc.vercel.app`, commit `24b3c2d`; 5 variables en Production/Preview/Development |
| 17/12/2026 | `/api/health` 200 (`db: "ok"`), rutas públicas 200 y cron diario `/api/health` visible y ejecutado |
| 17/12/2026 | Auth URLs configuradas; accesos `ADMIN`, `apto11` y `CONTADOR` temporal verificados; cuenta temporal eliminada (0 perfiles `CONTADOR`) |
| 17/12/2026 | Advisors revisados: Security 0 `ERROR` / 14 `WARN` / 2 `INFO`; Performance 0 `ERROR` / 27 `WARN` / 39 `INFO` |
| 17/12/2026 | Fase 4 técnica cerrada; operación pendiente; hardening SQL como primera tarea de Fase 5 |
| 20/12/2026 | Hardening SQL (migración 17): `fn_set_updated_at` con `search_path=''`; `EXECUTE` revocado en helpers/trigger functions según mínimo privilegio; 17 migraciones remotas |
| 20/12/2026 | Advisors tras hardening: Security 0 `ERROR` / 5 `WARN` / 2 `INFO`; Performance 0 `ERROR` / 27 `WARN` / 39 `INFO`; `check:supabase --strict` 0/0 |
| 20/12/2026 | Cobranza solo lectura: migración 18 (`v_mi_estado_cuenta`) y `/panel/cobranza` para `ADMIN`/`CONTADOR`/`VECINO`; RLS y build verificados; Security sigue 0/5/2 |
| 20/12/2026 | Registro/aplicación de pagos de condominio: migración 19 (RPC atómica, triggers de validación/sincronización, idempotencia, sin inserción directa de `VECINO`), `/panel/cobranza/pagos/nuevo`, comprobante privado y pruebas SQL; Advisors sin cambios y verificaciones finales correctas |
| 20/12/2026 | Padrón y usuarios: `/panel/padron` para `ADMIN` con CRUD de apartamentos, personas, vínculos persona→apartamento y locales, y activación/desactivación de cuentas; usa RLS existente (`for all` para `ADMIN`); `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` correctos |
| 20/12/2026 | Módulo de gas: migración 20 (`aptos.servicio_gas`, RPC `fn_configurar_periodo_gas`, `fn_generar_cuotas_gas`, `fn_registrar_pago_gas`, vista `v_gas_reporte`), `src/lib/gas.ts`, `/panel/gas` (`ADMIN`/`CONTADOR` y vista del `VECINO`) y `/panel/gas/pagos/nuevo`; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` correctos |
| 20/12/2026 | Módulo de locales: migración 21 (RPC `fn_generar_cuotas_locales`, `fn_registrar_pago_local`, vista `v_locales_reporte`), `src/lib/locales.ts`, `/panel/locales` (`ADMIN`/`CONTADOR`), `/panel/locales/pagos/nuevo` (`ADMIN`), tarjeta en `/panel` y validación de contrato (1 año) en Padrón; `typecheck`, `lint`, `build`, `verify` (`Locales Bs` 119790.84) y `check:supabase --strict` correctos |
| 20/12/2026 | Ingresos, egresos y conciliación: migración 22 (RPC de egresos, otros ingresos, movimientos y conciliación manual; vistas `v_finanzas_reporte` y `v_locales_saldo`; `idempotency_key` y `saldo_banco`), `src/lib/egresos.ts`, `/panel/egresos` (`ADMIN`/`CONTADOR`), `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo`, `/panel/egresos/movimientos/nuevo` (`ADMIN`) y tarjeta en `/panel`; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` correctos |
| 20/12/2026 | Cartelera: sin migración (usa `anuncios`, RLS y bucket existentes); `src/lib/cartelera.ts`, `actions.ts` (crear/editar/publicar/archivar + adjunto), `/panel/cartelera` (`ADMIN`/`CONTADOR`/`VECINO`), tarjeta en `/panel` y sección de anuncios publicados en el landing `/`; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` correctos |
| 20/12/2026 | Averías: migración 23 (RPC `fn_cambiar_estado_incidencia` y vista pública `v_incidencias_publicas`), `src/lib/incidencias.ts`, `actions.ts` (reportar con foto + cambiar estado), `/panel/averias` (`ADMIN`/`CONTADOR`/`VECINO`), tarjeta en `/panel` y sección de incidencias en el landing `/`; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` correctos |
| 20/12/2026 | Reportes y exportación: sin migración (`v_relacion_cobranza`, `v_finanzas_reporte`, `pagos`); `src/lib/reportes.ts`, `reportes-export.ts` (`write-excel-file` + `jspdf`/`jspdf-autotable`), `/panel/reportes` (`ADMIN`/`CONTADOR`) con RF-48/49/50, endpoints `/api/reportes/cobranza`, `/finanzas` y `/apto`, tarjeta en `/panel`; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` correctos; migrado de `exceljs` a `write-excel-file` (`npm audit` 0) |
| 20/12/2026 | Mensajes y notas: migración 24 (`periodos.observacion`, `notas_apto_contador_select`, `notas_apto_vecino_insert`), `src/lib/notas.ts`, `src/app/panel/notas/actions.ts`, `/panel/notas` (`ADMIN`/`CONTADOR`/`VECINO`), observación general en `/panel/cobranza` y exportación RF-48, tarjeta en `/panel`; RLS SQL en rollback 14/14, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` correctos |
| 20/12/2026 | Post Fase 5 — Fase A (deuda técnica): Vitest + Testing Library (44 pruebas puros y de componente), CI en `.github/workflows/ci.yml` (Node 22; `check:supabase --strict` comentado), `error.tsx`/`loading.tsx`/`not-found.tsx` globales y de `/panel`, accesibilidad (skip link, `<main>`, `id` de observación, reduced-motion) y prueba SQL versionada `supabase/tests/rls_mensajes_notas.sql` (14/14 en rollback remoto) |

---

## 3. Stack y estructura

- **Next.js 16.4.6** con App Router, Turbopack y React 19.3.0.
- **Material UI v9**, Emotion y `@mui/material-nextjs/v16-appRouter`.
- **Supabase JS + SSR** (`@supabase/supabase-js`, `@supabase/ssr`).
- **zod**, **react-hook-form**, **date-fns**, **write-excel-file** y **jspdf** + **jspdf-autotable** (exportación de reportes).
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
| `20261220000100_hardening_advisors.sql` | `search_path` de `fn_set_updated_at` y mínimo privilegio de `EXECUTE` en funciones `SECURITY DEFINER` |
| `20261220000200_v_mi_estado_cuenta.sql` | Vista `v_mi_estado_cuenta` (`security_invoker`, filtro `current_apto_id()`, `SELECT` solo `authenticated`) |
| `20261220000300_cobranza_pagos.sql` | RPC `fn_registrar_pago_condominio`, índice antiduplicados, triggers de validación/sincronización de aplicaciones, revocación de inserción de pagos a `VECINO` |
| `20261221000100_gas.sql` | `aptos.servicio_gas` + backfill; RPC `fn_configurar_periodo_gas`, `fn_generar_cuotas_gas`, `fn_registrar_pago_gas`; vista `v_gas_reporte` y grants |
| `20261221000200_locales.sql` | RPC `fn_generar_cuotas_locales`, `fn_registrar_pago_local`; vista `v_locales_reporte` y grants |
| `20261221000300_egresos.sql` | RPC `fn_registrar_egreso`, `fn_registrar_otro_ingreso`, `fn_registrar_movimiento_banco`, `fn_conciliar_movimiento`; vistas `v_finanzas_reporte` y `v_locales_saldo`; `idempotency_key` y `saldo_banco` y grants |
| `20261221000400_averias.sql` | RPC `fn_cambiar_estado_incidencia` (estado + responsable + bitácora); vista pública `v_incidencias_publicas` (`security_barrier`) y grants |
| `20261221000500_mensajes_notas.sql` | `periodos.observacion`; políticas `notas_apto_contador_select` (solo lectura) y `notas_apto_vecino_insert` (mensaje interno en apto propio) |

Total: **24 migraciones** (8 base + 7 correctivas + 1 fix de trigger + 1 hardening de Advisors + 1 vista de estado de cuenta del vecino + 1 registro/aplicación de pagos + 1 módulo de gas + 1 módulo de locales + 1 módulo de egresos/conciliación + 1 módulo de averías + 1 módulo de mensajes y notas).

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
- `v_mi_estado_cuenta` (migración 18) es el estado de cuenta del vecino: `security_invoker`, filtro `r.apto_id = current_apto_id()`, `SELECT` solo para `authenticated` y `anon` denegado (401). El vecino solo obtiene sus propios recibos y pagos.

### 4.4 Registro y aplicación de pagos (migración 19)

- `fn_registrar_pago_condominio` es `SECURITY INVOKER`, `search_path=''` y exige `is_admin()`; registra pagos de condominio en estado `validado` dentro de una sola transacción.
- La clave de idempotencia se bloquea con advisory lock y se compara contra un hash de la solicitud; un reintento idéntico devuelve el pago existente sin duplicarlo y una clave reutilizada con datos distintos falla.
- La RPC bloquea la fila del pago candidato y los recibos seleccionados, valida que sean del mismo apartamento, que el periodo esté abierto, que la suma aplicada coincida exactamente con `monto_usd` y que ningún recibo quede sobregirado.
- `fn_validar_aplicacion_pago` impide cambiar el destino de una aplicación y valida pago, apto, estado, suma total y saldo; `fn_sync_recibo_snapshot` actualiza por delta `recibos_condominio.pagos_usd` y `saldo_actual_usd` en insert/update/delete.
- El índice único parcial `pago_aplicaciones_recibo_uq` evita aplicar dos veces el mismo pago al mismo recibo. Las aplicaciones de origen `seed` omiten la validación de saldo para conservar los históricos negativos documentados.
- Se eliminó la política `pagos_vecino_insert`: un `VECINO` ya no inserta pagos directamente; los pagos de condominio se registran solo desde el panel `ADMIN`.
- La interfaz `/panel/cobranza/pagos/nuevo` valida con Zod, calcula el monto USD con aritmética de centavos, propone distribución FIFO por antigüedad y permite editarla, exige referencias para transferencia/otro y confirmación manual con observación para efectivo/cruce.
- El comprobante opcional admite PDF/JPG/PNG/WebP hasta 5 MB, verifica la firma binaria y se guarda en `comprobantes/{apto_id}/{clave}-{hash}.ext`; si la RPC falla se elimina el archivo recién subido.
- Clasificación actual: `efectivo` y `cruce` según el método; `transferencia`/`otro` pasan a `extemporaneo` solo si algún recibo aplicado tiene `fecha_limite` y la fecha del pago la supera. Con `fecha_limite` nula quedan en `banco`; la regla de fallback sigue pendiente de negocio.
- `scripts/import-seed.mjs` se adaptó para que el upsert de recibos y aplicaciones no descuadre los snapshots con los nuevos triggers, manteniendo la importación idempotente.

### 4.5 Módulo de gas (migración 20)

- **RF-31:** `aptos.servicio_gas boolean` marca los apartamentos con servicio; el backfill marcó los 55 con cuota existente (los 3 restantes son la brecha V-03, sin identificar en la fuente). El flag se puede activar/desactivar por apartamento desde `/panel/padron`.
- **RF-32:** `fn_configurar_periodo_gas` (solo `ADMIN`, `SECURITY INVOKER`, `search_path=''`) hace upsert de `periodos_gas` con modalidad `fija_usd`, `consumo_prorrateado` o `manual`, validando cuota/tarifa/litros/flete/total. `fn_generar_cuotas_gas` crea las cuotas del periodo para los aptos con `servicio_gas=true` y `activo=true`, de forma idempotente por `(apto_id, periodo_gas_id)`.
- **RF-33:** `fn_registrar_pago_gas` registra un pago de cuota única (transferencia→`banco`, efectivo→`efectivo`) con idempotencia por clave/hash, bloqueo por clave y por cuota, una sola aplicación a `cuota_gas_id`, y actualiza `pagado_usd`, `estado` (`parcial`/`pagada`) y `clasificacion`. El efectivo exige confirmación manual y observación; transferencia exige referencia. Comprobante opcional privado.
- **RF-35:** vista `v_gas_reporte` (`security_invoker`, filtrada por RLS) con monto, pagado, pendiente y clasificación por apartamento; `/panel/gas` muestra totales (cuota, recaudado banco/efectivo, pendiente y cuenta por cobrar) en USD y Bs; `VECINO` ve solo sus cuotas y pagos de gas.
- **RF-34** (pago al proveedor y comparación con lo recaudado) queda diferido a la iteración de egresos/conciliación.
- Error conocido: al ser un pago por cuota única, no se distribuye un pago entre varias cuotas; la modalidad `manual` aún no permite editar el monto por apartamento desde la UI.

### 4.6 Módulo de locales (migración 21)

- **RF-36/RF-37:** `fn_generar_cuotas_locales(p_periodo_id)` (solo `ADMIN`, `SECURITY INVOKER`, `search_path=''`) valida periodo abierto e inserta una cuota por cada local `activo` tomando `locales.cuota_usd`, de forma idempotente por `(local_id, periodo_id)`. `fn_registrar_pago_local` registra el pago de una cuota única por local (transferencia→`banco`, efectivo→`efectivo`) con idempotencia por clave/hash, bloqueo por clave y por cuota, una aplicación a `cuota_local_id`, y actualiza `cuotas_locales.pagado_usd`, `monto_bs` y `estado` (`parcial`/`pagada`). `cuotas_locales` no tiene columna `clasificacion`: se deriva de `pagos.clasificacion`.
- **RF-39:** control de vencimiento de contrato en `src/lib/locales.ts` (`estadoContrato`: vigente / por vencer ≤ 60 días / vencido / sin fecha; `pagoVencido` frente al día 5 del periodo) y validación de `contrato_fin` a más de un año en `saveLocal` de `/panel/padron`, con avisos no bloqueantes en el diálogo de local. `/panel/locales` muestra el aviso de contratos vencidos/por vencer y la columna de contrato y límite de pago.
- **RF-40 (ingresos):** vista `v_locales_reporte` (`security_invoker`) con cuota USD, monto Bs recibido, pagado, pendiente, estado, `fecha_limite_pago = make_date(anio, mes, 5)` y desglose `pagado_banco_bs`/`pagado_efectivo_bs` por `pago_aplicaciones ⋈ pagos` (`concepto='local'`). `/panel/locales` muestra tarjetas resumen (cuotas, total cuota, recaudado banco/efectivo, pendiente), tablas de cuotas y pagos del periodo, y el botón de generación (solo `ADMIN`, periodo abierto). `/panel/locales/pagos/nuevo` permite registrar pagos con comprobante opcional en `comprobantes/{local_id}/{clave}-{hash}.ext`, bloqueando montos que excedan el pendiente. `VECINO` no accede a locales; `CONTADOR` es solo lectura.
- **Diferido en la 21 y completado en la 22:** **RF-38** (egresos de la cuenta de locales) y el saldo inicial-final de **RF-40** se implementaron en el módulo de egresos/conciliación (migración 22).

### 4.7 Módulo de ingresos, egresos y conciliación (migración 22)

- **RF-41/RF-42/RF-34/RF-38:** `fn_registrar_egreso` (solo `ADMIN`, `SECURITY INVOKER`, `search_path=''`) inserta egresos con `cuenta_origen` (`condominio`/`locales`/`gas`), `imputado_a`, `tipo` (11 categorías), descripción, factura, fecha opcional, monto Bs, tasa opcional y monto USD (derivado de la tasa si se omite, o solo USD para provisiones). Idempotencia por `idempotency_key` (advisory lock). Los egresos de locales usan `cuenta_origen='locales'` y `imputado_a` `cuenta_locales`/`fuera_recibo` (RF-38); los de gas usan `cuenta_origen='gas'` e `imputado_a='cuenta_gas'` (RF-34).
- **RF-43:** `fn_registrar_otro_ingreso` registra ingresos por `cuenta` y `concepto` con Bs/USD, fecha y referencia, idempotente por clave.
- **RF-44 (manual) / RF-45:** `fn_registrar_movimiento_banco` registra movimientos del estado de cuenta (monto firmado, opcionalmente vinculado a un pago y con `saldo_banco` de referencia); `fn_conciliar_movimiento` vincula o desvincula un movimiento con un `pago_id`. `/panel/egresos` muestra el resumen de `v_conciliacion` (movimientos sin pago, pagos sin movimiento, monto sin conciliar), la tabla de movimientos y las acciones de vincular/desvincular; el saldo real (RF-45) se toma de la última fila con `saldo_banco`.
- **RF-47:** vista `v_finanzas_reporte` (`security_invoker`) con ingresos por cuenta (condominio/especial, gas, locales, otros) y egresos por cuenta y por tipo (fijos vs variables), en Bs y USD; `/panel/egresos` muestra el estado financiero mensual, totales y resultado.
- **RF-40 (cierre):** vista `v_locales_saldo` (`security_invoker`) con ingresos locales (pagos `concepto='local'`), egresos locales (`cuenta_origen='locales'`) y saldo inicial/final acumulado por periodo (window); `/panel/egresos` muestra la tarjeta de saldo de locales.
- **UI:** `/panel/egresos` (`ADMIN`/`CONTADOR`), `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo` y `/panel/egresos/movimientos/nuevo` (`ADMIN`), con Zod, `requireAdmin`, idempotencia de formularios y tarjeta en `/panel`. `VECINO` sin acceso; `CONTADOR` solo lectura.
- **Decisión D-C:** los RPC no sobrescriben los snapshots `periodos.egresos_usd_recibo`/`egresos_bs_banco`; se calculan en vistas para evitar doble contabilidad con el seed.
- **Diferido:** RF-46 (pagos en cuentas personales) y la conciliación por import CSV.

### 4.8 Cartelera (sin migración)

- Reutiliza la tabla `anuncios` (`titulo`, `cuerpo`, `adjunto_path`, `publicado_por`, `fecha_publicacion`, `estado` `borrador`/`publicado`/`archivado`), su RLS (`anuncios_admin_all`, `anuncios_contador_select`, `anuncios_publicos` para `anon`/`authenticated` con `estado = 'publicado'`) y el bucket privado `anuncios`.
- **Server Actions** (`src/app/panel/cartelera/actions.ts`, Zod + `requireAdmin`): `guardarAnuncio` (crear/editar con `publicado_por` y `fecha_publicacion`, adjunto opcional PDF/JPG/PNG/WebP hasta 5 MB con verificación de firma y reemplazo/limpieza), `publicarAnuncio` y `archivarAnuncio`.
- **UI**: `/panel/cartelera` con gestión para `ADMIN`, solo lectura para `CONTADOR` y vista del vecino (`VECINO`, RF-11) con descarga de adjunto por URL firmada; tarjeta funcional "Cartelera" en `/panel`; sección "Cartelera" en el landing `/` (`force-dynamic`) con los últimos 5 publicados (solo texto; `anon` lee publicados por RLS y no puede escribir).
- **Diferido:** RF-12 (publicación del recibo mensual como adjunto) depende del PDF de RF-48; RF-13 (notificación por correo) es prioridad "Futuro".

### 4.9 Módulo de averías (migración 23)

- **RF-14:** `reportarIncidencia` (Server Action, VECINO): categoría (ascensor/iluminación/filtración/otro), ubicación opcional, descripción, `es_anonimo` y foto opcional (JPG/PNG/WebP hasta 5 MB con verificación de firma) en `fotos-averias/{auth_uid}/{uuid}-{hash}.ext`. Inserta en `incidencias` con `reportante_id = auth.uid()` y `apto_id` del perfil; RLS `incidencias_vecino_insert` lo permite.
- **RF-15/RF-16:** `fn_cambiar_estado_incidencia(p_incidencia_id, p_nuevo_estado, p_observacion, p_asignado_a)` (`SECURITY INVOKER`, `search_path=''`, `is_admin`): actualiza `estado` y `asignado_a` e inserta el evento en `incidencia_eventos` (con `autor_id = auth.uid()`) en una sola transacción. Estado libre entre los 4 valores del enum; la UI propone el siguiente (Pendiente → En proceso → Resuelto → Cerrado). La bitácora se muestra en `/panel/averias`.
- **RF-17:** vista pública `v_incidencias_publicas` (`security_barrier`, `security definer` como excepción documentada a las vistas `security_invoker`): expone solo `id`, `categoria`, `ubicacion`, `descripcion`, `estado`, `created_at`, `updated_at` (sin `apto_id`, `reportante_id`, `es_anonimo`, `asignado_a` ni `foto_path`); `select` a `anon` y `authenticated`. Sección "Estado de las incidencias" en el landing `/` con los últimos 5.
- **UI:** `/panel/averias` para `VECINO` (sus incidencias + reportar), `ADMIN` (tablero, resumen por estado, cambio de estado/responsable e historial) y `CONTADOR` (solo lectura); tarjeta "Averías" en `/panel`. `VECINO` solo ve las propias por RLS; `anon` no obtiene filas de `incidencias` y no puede insertar ni ejecutar la RPC.
- **Diferido:** RF-18 (notificación al reportante al cambiar el estado) por no haber envío de correos.

### 4.10 Reportes y exportación (sin migración)

- **RF-48:** `/panel/reportes` muestra la relación de cobranza del periodo (saldo anterior, cuota, ajuste, pagos, saldo actual, provisional) desde `v_relacion_cobranza`, con totales y cierres por clasificación (banco, efectivo, cruce, extemporáneo, cuenta por cobrar, pendiente) calculados desde `pagos` (`concepto='condominio'`).
- **RF-49:** selector de apartamento en `/panel/reportes` con su histórico de recibos (`v_relacion_cobranza` por `apto_codigo`) y movimientos (`pagos` por `apto_id`).
- **RF-50:** resumen de ingresos y egresos por cuenta del periodo desde `v_finanzas_reporte`, con totales, resultado y egresos fijos/variables.
- **RF-51:** exportación `.xlsx` (`write-excel-file`, multi-hoja, formatos `#,##0.00`/`#,##0.0000` y negrita en cabeceras/totales) y `.pdf` (`jspdf` + `jspdf-autotable`, orientación horizontal, fuentes estándar con acentos) mediante los route handlers `GET /api/reportes/cobranza`, `/api/reportes/finanzas` y `/api/reportes/apto` (`?periodo=|apto=`, `&formato=xlsx|pdf`). Cada handler exige sesión con rol `ADMIN`/`CONTADOR` y valida los parámetros; devuelve el archivo con `Content-Disposition: attachment`. Se migró de `exceljs` a `write-excel-file` para dejar `npm audit` en 0.
- **UI:** `/panel/reportes` (`ADMIN`/`CONTADOR`) con filtros de periodo y apartamento y botones Excel/PDF; tarjeta "Reportes y exportación" en `/panel`.
- **Diferido:** RF-52 (tablero resumen para la junta), prioridad "Futuro".

### 4.11 Módulo de mensajes y notas (migración 24)

- **RF-53:** la tabla existente `notas_apto` (por `apto_id` y `periodo_id` opcional) se complementa con `notas_apto_contador_select` (el `CONTADOR` lee en solo lectura) y `notas_apto_vecino_insert` (el `VECINO` crea mensajes internos en su propio apartamento: `apto_id = current_apto_id()`, `autor_id = auth.uid()`, `visible_vecino = false`). `ADMIN` conserva gestión total; el vecino solo ve las notas con `visible_vecino = true` de su apto. Sin `updated_at` ni auditoría en `notas_apto` (documentado como riesgo).
- **RF-54:** nueva columna `periodos.observacion text` (editable por `ADMIN`; visible para el `VECINO` por la RLS existente de `periodos`). Se muestra en `/panel/cobranza` (bloque editable para `ADMIN`, lectura para `CONTADOR`, y en el estado de cuenta del `VECINO`) y se incluye en la exportación de la relación de cobranza (`.xlsx` hoja "Observación general" y `.pdf`).
- **Librería y acciones:** `src/lib/notas.ts` (tipos `NotaAptoRow`/`PeriodoObservacion`, `filtrarNotas`, `ordenarNotasPorFecha`, etiquetas de visibilidad) y `src/app/panel/notas/actions.ts` con Zod y guardas de rol: `guardarNota`, `eliminarNota`, `enviarMensajeVecino` y `guardarObservacionPeriodo`.
- **UI:** `/panel/notas` con listado y filtros por apartamento/periodo para `ADMIN`/`CONTADOR` (gestión completa solo `ADMIN`, chip "Visible al vecino") y vista del `VECINO` con sus notas visibles y formulario de mensaje; tarjeta "Mensajes y notas" en `/panel`.
- **RLS probada en rollback (14/14 OK):** `anon` no ve notas y no inserta; `VECINO` solo ve su nota visible, inserta su mensaje interno y se rechazan `visible_vecino=true`, apto ajeno, autor suplantado y update/delete; `CONTADOR` (sin apto) lee todas y no inserta; `ADMIN` gestiona todas; el vecino lee `periodos.observacion` y no puede editarla. Las pruebas revierten sin dejar datos.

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
| `VECINO` | Su apartamento, su recibo, sus pagos, sus averías, sus notas/mensajes y sus preguntas |
| `CONTADOR` | Solo lectura financiera, de comprobantes y de notas |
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
- El advisor de seguridad de Supabase queda en **0 `ERROR`, 5 `WARN` y 2 `INFO`** (20/12/2026, tras la migración 19, sin cambios frente a la 17 y 18). Advertencias restantes: 4 helpers RLS ejecutables por `authenticated` (necesarios para las políticas), Leaked Password Protection (requiere Pro) y dos tablas con RLS sin políticas (solo service role). La migración 17 fijó `search_path` de `fn_set_updated_at` y revocó `EXECUTE` de `PUBLIC`/`anon` en helpers y de `PUBLIC`/`anon`/`authenticated` en `fn_auditoria` y `rls_auto_enable`. `v_mi_estado_cuenta` (migración 18) usa `security_invoker` y filtro por `current_apto_id()`. La migración 19 registra pagos solo mediante `fn_registrar_pago_condominio` (`SECURITY INVOKER`, `is_admin()`), con RLS de aplicaciones y sin `INSERT` directo de `VECINO` en `pagos`.
- Performance Advisor: 0 `ERROR`, 27 `WARN` y 39 `INFO` (reconsultado el 20/12/2026 tras la migración 19, sin cambios); no bloquea el piloto y las optimizaciones quedan diferidas a Fase 5 con datos reales: medir con `EXPLAIN (ANALYZE, BUFFERS)`, añadir índices solo cuando una consulta lo justifique, no borrar aún los 21 `unused_index` y revisar las políticas RLS en una migración dedicada (ver [`Pendientes.md`](Pendientes.md) §4.1).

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
| `/panel/cobranza` | `page.tsx`, `admin-cobranza.tsx`, `mi-estado-cuenta.tsx`, `period-filter.tsx` | Cobranza: `ADMIN`/`CONTADOR` con relación y pagos; `VECINO` con su estado de cuenta; botón de registro solo para `ADMIN` |
| `/panel/cobranza/pagos/nuevo` | `page.tsx`, `pago-condominio-form.tsx`, `actions.ts` | Registro/aplicación de pagos de condominio con distribución FIFO editable, validación manual y comprobante opcional |
| `/panel/padron` | `page.tsx`, `padron-client.tsx`, `padron-forms.tsx`, `actions.ts` | Padrón: CRUD de apartamentos, personas, vínculos y locales, y activación/desactivación de cuentas (solo `ADMIN`) |
| `/panel/gas` | `page.tsx`, `gas-admin.tsx`, `gas-vecino.tsx`, `gas-period-filter.tsx`, `config-periodo-form.tsx`, `actions.ts` | Gas: configuración del periodo, cuotas, pagos y vista del vecino |
| `/panel/gas/pagos/nuevo` | `page.tsx`, `pago-gas-form.tsx`, `actions.ts` | Registro de pagos de gas por cuota única con comprobante opcional |
| `/panel/locales` | `page.tsx`, `locales-admin.tsx`, `locales-period-filter.tsx`, `actions.ts` | Locales: cuotas, contratos (RF-39), pagos del periodo y generación de cuotas (`ADMIN`/`CONTADOR`) |
| `/panel/locales/pagos/nuevo` | `page.tsx`, `pago-local-form.tsx`, `actions.ts` | Registro de pagos de alquiler de local con comprobante opcional (solo `ADMIN`) |
| `/panel/egresos` | `page.tsx`, `admin-egresos.tsx`, `period-filter.tsx`, `actions.ts` | Ingresos, egresos y conciliación: estado financiero (RF-47), saldo de locales (RF-40), gas proveedor (RF-34), egresos, otros ingresos y conciliación manual (RF-44/RF-45) (`ADMIN`/`CONTADOR`) |
| `/panel/egresos/nuevo` | `page.tsx`, `egreso-form.tsx`, `actions.ts` | Registro de egresos por cuenta e imputación (solo `ADMIN`) |
| `/panel/egresos/otros-ingresos/nuevo` | `page.tsx`, `otro-ingreso-form.tsx`, `actions.ts` | Registro de otros ingresos (solo `ADMIN`) |
| `/panel/egresos/movimientos/nuevo` | `page.tsx`, `movimiento-form.tsx`, `actions.ts` | Registro de movimientos bancarios y vínculo con pagos (solo `ADMIN`) |
| `/panel/cartelera` | `page.tsx`, `cartelera-admin.tsx`, `cartelera-vecino.tsx`, `anuncio-form.tsx`, `actions.ts` | Cartelera: gestión (`ADMIN`), solo lectura (`CONTADOR`) y vista del vecino (`VECINO`); adjunto opcional |
| `/panel/averias` | `page.tsx`, `averias-admin.tsx`, `averias-vecino.tsx`, `incidencia-form.tsx`, `cambiar-estado-form.tsx`, `actions.ts` | Averías: reporte (`VECINO` con foto), gestión (`ADMIN`: estado, responsable, bitácora) y lectura (`CONTADOR`) |
| `/panel/reportes` | `page.tsx`, `admin-reportes.tsx`, `filtros.tsx` | Reportes `ADMIN`/`CONTADOR`: relación de cobranza (RF-48), estado de cuenta por apartamento (RF-49), ingresos/egresos por cuenta (RF-50) y botones de exportación |
| `/api/reportes/cobranza`, `/api/reportes/finanzas`, `/api/reportes/apto` | `route.ts` (+ `src/lib/reportes*.ts`) | Descarga `.xlsx`/`.pdf` con guard `ADMIN`/`CONTADOR` |
| `/panel/notas` | `page.tsx`, `notas-admin.tsx`, `notas-vecino.tsx`, `nota-form.tsx`, `actions.ts` | Mensajes y notas: gestión (`ADMIN`), solo lectura (`CONTADOR`), notas visibles y envío de mensaje del `VECINO` |
| `/panel/cobranza` (observación) | `observacion-form.tsx` | Edición de `periodos.observacion` (RF-54) para `ADMIN`; lectura para `CONTADOR` y en el estado de cuenta del `VECINO` |

### 7.3 Scripts

| Script | Función |
|---|---|
| `scripts/import-seed.mjs` | Importación idempotente y `ensureAdmin()` con `--admin-user` |
| `scripts/provision-aptos.mjs` | Crea las 101 cuentas y el CSV temporal |
| `scripts/provision-contador.mjs` | Crea o elimina una cuenta temporal `CONTADOR` |
| `scripts/check-storage-rls.mjs` | Prueba la matriz de Storage RLS con `anon`, `VECINO`, `CONTADOR` y `ADMIN` |
| `scripts/verify-cuadres.mjs` | Verifica totales contra `expected-base-2026.json` |
| `scripts/check-supabase.mjs` | Verifica URL, claves, Auth, tablas, buckets y privacidad de `v_estado_cuenta`/`v_mi_estado_cuenta` |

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
| `npm run build` | Correcto; incluye `/` dinámico, login, panel, `/panel/cobranza`, `/panel/cobranza/pagos/nuevo`, `/panel/gas`, `/panel/gas/pagos/nuevo`, `/panel/locales`, `/panel/locales/pagos/nuevo`, `/panel/egresos`, `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo`, `/panel/egresos/movimientos/nuevo`, `/panel/cartelera`, `/panel/averias`, `/panel/notas`, `/panel/reportes`, `/api/reportes/cobranza`, `/api/reportes/finanzas`, `/api/reportes/apto` y `/api/health` |
| `npm run lint` | 0 errores; 2 warnings preexistentes en `documentacion/scripts/validate-seed.mjs` |
| `npm run verify` | 0 fallos; V-01 y V-03 toleradas |
| `npm run check:supabase -- --strict` | 0 errores y 0 advertencias |
| Migraciones remotas | 24 aplicadas; incluye hardening de Advisors (17), vista `v_mi_estado_cuenta` (18), registro/aplicación de pagos de condominio (19), módulo de gas (20), módulo de locales (21), módulo de egresos/conciliación (22), módulo de averías (23) y módulo de mensajes y notas (24) del 20/12/2026 |
| Conteos | 102 perfiles, 101 vecinos, 102 usuarios Auth |
| Alias | 0 incorrectos; 0 usuarios `@luma.local` |
| Gate RLS | `current_rol()` null antes del onboarding; `VECINO` después |
| RLS de admin | Solicitudes y logs accesibles; `perfil_seguridad` bloqueado para `authenticated` |
| Auth admin | Login verificado |
| Cuentas vecinales | 101 creadas; flags correctos |
| E2E de auth | 4.1–4.9 completados: onboarding, panel, RLS del apto, preguntas, recuperación, solicitud/reset admin, rate limit y limpieza |
| Rate limit | 5 fallos consecutivos → 6.º intento bloqueado 30 min; sin doble conteo |
| `v_estado_cuenta` | `security_invoker=true`; `anon` 401; `VECINO` 0 filas; `ADMIN`, `CONTADOR` y `service_role` con filas |
| `v_mi_estado_cuenta` | `security_invoker=true`; `anon` 401; `VECINO` autenticado: 1 fila propia y 0 ajenas; `ADMIN`: 2 periodos, 100 recibos en relación, 127 pagos, 35 morosos y 101 aptos |
| Cobranza solo lectura | `/panel/cobranza` compilada y protegida por rol/onboarding; `check:supabase --strict` 0/0 con privacidad de la vista; `typecheck` OK; `lint` 0 errores/2 warnings preexistentes |
| Registro/aplicación de pagos | Migración 19 aplicada; RPC atómica con idempotencia, triggers de validación y sincronización de saldos, índice antiduplicados y sin `INSERT` directo de `VECINO`; `/panel/cobranza/pagos/nuevo` compilada; pruebas SQL en rollback OK (pago válido, delta, reintento, conflictos, sobrepago, suma incorrecta, recibo ajeno, duplicado, fecha futura, confirmación manual, clasificación, ruta inválida, seed con saldo negativo y denegación a `VECINO`); `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK |
| Padrón y usuarios | `/panel/padron` compilada y protegida para `ADMIN`; CRUD de apartamentos (alícuota automática por balcón, cierre de titular previo), personas, vínculos persona→apartamento y locales, más activación/desactivación de cuentas (sin auto-desactivación del propio admin); Server Actions con Zod y RLS `for all` para `ADMIN`; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK |
| Módulo de gas | Migración 20 aplicada; `aptos.servicio_gas` con backfill de 55 aptos (V-03: 3 sin identificar); RPC `fn_configurar_periodo_gas`, `fn_generar_cuotas_gas` y `fn_registrar_pago_gas` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`) y vista `v_gas_reporte` (`security_invoker`); `/panel/gas` y `/panel/gas/pagos/nuevo` compiladas y protegidas por rol/onboarding; `v_gas_reporte` 2026-07: 55 cuotas, 363,00 USD facturados, 323,40 USD pagados y 39,60 USD pendientes; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK |
| Módulo de locales | Migración 21 aplicada; RPC `fn_generar_cuotas_locales` y `fn_registrar_pago_local` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, `EXECUTE` solo `authenticated`) y vista `v_locales_reporte` (`security_invoker`, con `cuota_local_id`, `fecha_limite_pago` y desglose banco/efectivo); `/panel/locales` (`ADMIN`/`CONTADOR`) y `/panel/locales/pagos/nuevo` (`ADMIN`) compiladas y protegidas por rol; tarjeta en `/panel` y validación de contrato (1 año) en Padrón; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` (`Locales Bs` 119790.84) y `check:supabase --strict` OK; `anon` 401 en la vista y las RPC; `locales`/`cuotas_locales` con RLS solo `ADMIN`/`CONTADOR` |
| Ingresos, egresos y conciliación | Migración 22 aplicada; RPC `fn_registrar_egreso`, `fn_registrar_otro_ingreso`, `fn_registrar_movimiento_banco` y `fn_conciliar_movimiento` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, `EXECUTE` solo `authenticated`) con `idempotency_key` y `saldo_banco`; vistas `v_finanzas_reporte` y `v_locales_saldo` (`security_invoker`); `/panel/egresos` (`ADMIN`/`CONTADOR`), `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo` y `/panel/egresos/movimientos/nuevo` (`ADMIN`) compiladas y protegidas por rol; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` (0 fallos; `Locales Bs` 119790.84; egresos intactos) y `check:supabase --strict` OK; `anon` 401 en las vistas y RPC; `v_finanzas_reporte` 2026-07 (egresos totales Bs 995.391,42; ingresos gas 219.122,82; locales 119.790,84) y `v_locales_saldo` (ingresos 119.790,84, egresos 67.108,00, saldo final 52.682,84) verificados |
| Cartelera | Sin migración; Server Actions `guardarAnuncio`/`publicarAnuncio`/`archivarAnuncio` (Zod + `requireAdmin`, adjunto con verificación de firma); `/panel/cartelera` (`ADMIN`/`CONTADOR`/`VECINO`) y landing `/` dinámico con últimos 5 publicados; `anon` lee solo publicados (RLS) y no puede escribir (401 en insert); `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK |
| Averías | Migración 23 aplicada; RPC `fn_cambiar_estado_incidencia` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, `EXECUTE` solo `authenticated`) y vista pública `v_incidencias_publicas` (`security_barrier`, sin datos del reportante); `src/lib/incidencias.ts`, `actions.ts` (reportar con foto + cambiar estado), `/panel/averias` (`ADMIN`/`CONTADOR`/`VECINO`), tarjeta en `/panel` y sección en landing `/`; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK; `anon` lee la vista pública, no obtiene filas de `incidencias` y no inserta (401) ni ejecuta la RPC (401) |
| Reportes y exportación | Sin migración; `/panel/reportes` (`ADMIN`/`CONTADOR`) con RF-48/49/50 y endpoints `/api/reportes/cobranza|/finanzas|/apto` (guard `ADMIN`/`CONTADOR`) que exportan `.xlsx` (`write-excel-file`) y `.pdf` (`jspdf` + `jspdf-autotable`); librerías probadas en Node (xlsx 3.835 B multi-hoja, pdf 4.902 B); `npm audit` 0; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK; RF-52 diferido |
| Mensajes y notas | Migración 24 aplicada; `periodos.observacion`, políticas `notas_apto_contador_select` y `notas_apto_vecino_insert`; `src/lib/notas.ts`, `src/app/panel/notas/actions.ts`, `/panel/notas` (`ADMIN`/`CONTADOR`/`VECINO`), observación general en `/panel/cobranza` (editable por `ADMIN` y visible en el estado de cuenta del `VECINO`) y en la exportación RF-48, tarjeta en `/panel`; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK; pruebas SQL de RLS en rollback 14/14 OK (`anon` 0 notas/sin insert; `VECINO` solo su nota visible, mensaje interno propio y rechazo de `visible_vecino=true`/apto ajeno/autor suplantado/update/delete; `CONTADOR` solo lectura; `ADMIN` gestión total; `periodos.observacion` legible por el vecino y no editable) |
| Storage RLS | `check:storage` 32/32 con `anon`, `VECINO`, `CONTADOR` y `ADMIN`; borrado de vecino denegado |
| Limpieza E2E | `apto11` en primer ingreso con clave temporal y CSV actualizado; 1 solicitud, 6 intentos y 4 logs borrados; `aptocontador` y `.env.e2e` eliminados |
| Vercel | Proyecto `luma-sc`; `https://luma-sc.vercel.app`; commit `24b3c2d`; build Ready; variables en Production, Preview y Development |
| `/api/health` | 200 con `{"ok":true,"service":"luma","db":"ok"}` |
| Rutas públicas en producción | `/`, `/login`, `/olvide-clave` y `/solicitar-reset` responden 200; acceso sin login de Vercel |
| Cron de keep-alive | `/api/health` con `0 12 * * *` visible y ejecutado en producción |
| Auth URLs | Site URL `https://luma-sc.vercel.app`; Redirect URLs `https://luma-sc.vercel.app/**` y `http://localhost:3000/**` |
| Accesos en producción | `ADMIN` correcto; `apto11` → `/primer-ingreso`; `CONTADOR` temporal solo lectura y luego eliminado (0 perfiles `CONTADOR`) |
| Hardening SQL (migración 17) | `fn_set_updated_at` con `search_path=''`; `anon` sin `EXECUTE`; `authenticated` conserva 4 helpers RLS y pierde `fn_auditoria` y `rls_auto_enable`; `check:supabase --strict` 0/0; `verify` 0 fallos/2 toleradas; `typecheck` OK; `lint` 0 errores/2 warnings preexistentes |
| Advisor de seguridad | 20/12/2026 tras migración 19: 0 `ERROR`, 5 `WARN`, 2 `INFO` (sin cambios frente a 17/18; 4 helpers RLS para `authenticated` y Leaked Password Protection; detalle en [`Pendientes.md`](Pendientes.md) §4.1) |
| Performance Advisor | 20/12/2026 tras migración 19: 0 `ERROR`, 27 `WARN`, 39 `INFO` (sin cambios; no bloquea el piloto; optimizaciones diferidas a Fase 5 con datos reales, ver [`Pendientes.md`](Pendientes.md) §4.1) |
| Fase 4 | Técnica cerrada el 17/12/2026 (implementación, despliegue y verificación) |
| Fase 5 | MVP completo: Hardening SQL (migración 17), Cobranza solo lectura (migración 18), registro/aplicación de pagos de condominio (migración 19), Padrón y usuarios, módulo de Gas (migración 20), módulo de Locales (migración 21), módulo de Ingresos, egresos y conciliación (migración 22), Cartelera (sin migración), módulo de Averías (migración 23), Reportes y exportación (sin migración) y módulo de Mensajes y notas (migración 24) aplicados el 20/12/2026 |

Nota: `check:storage` no se reejecutó el 20/12/2026 porque `E2E_VECINO_PASSWORD` ya no está disponible; Storage no fue modificado y la matriz 32/32 del 14/12/2026 sigue vigente.

No se ejecutó todavía (operación pendiente):

- Restauración de respaldo.
- Creación de segundo administrador.
- Traslado de credenciales a gestor y borrado de archivos locales.
- Cuenta `CONTADOR` real (pendiente de datos de la Junta).

---

## 10. Riesgos y límites actuales

| Riesgo | Mitigación |
|---|---|
| Operación sin cerrar (respaldo, segundo admin, credenciales) | Completar Checklist §1.6 antes del piloto |
| Credenciales en OneDrive | Trasladar a gestor de contraseñas y borrar archivos locales |
| Un solo administrador | Crear un segundo admin y documentar recuperación |
| `service_role` expuesta en un canal inseguro | Rotarla y actualizar `.env`/Vercel |
| Advertencias de funciones `SECURITY DEFINER` | 20/12/2026 tras migración 19: 0 `ERROR`, 5 `WARN`, 2 `INFO`; quedan 4 helpers RLS para `authenticated` y Leaked Password Protection; no convertir a invoker sin rediseñar RLS |
| Protección de contraseñas filtradas desactivada | Leaked Password Protection requiere Supabase Pro; en Free queda aceptada y documentada |
| Warnings de Performance Advisor | 20/12/2026: 0 `ERROR`, 27 `WARN`, 39 `INFO`; no bloquea el piloto; optimizar en Fase 5 tras medir consultas reales (ver [`Pendientes.md`](Pendientes.md) §4.1) |
| Extemporaneidad sin `fecha_limite` | Los periodos de producción tienen `fecha_limite` nula; transferencias y pagos “otro” quedan en `banco` hasta definir la regla de negocio y, si corresponde, un fallback |
| Datos V-01, V-02, V-03 y V-05 | Cerrar con la Junta/contadora antes del piloto |
| P-40 sin revisión legal | Mantener `v_morosos_publico` sin acceso `anon` |

---

## 11. Siguiente paso

La **Fase 4 técnica quedó cerrada** el 17/12/2026 con el despliegue en Vercel y las verificaciones de producción. Evidencia completa en [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) §6.

El **hardening SQL (migración 17)** quedó aplicado en remoto el 20/12/2026:

1. ✅ `search_path` de `fn_set_updated_at` fijado en `''`.
2. ✅ `EXECUTE` revocado de `PUBLIC` y `anon` en los helpers RLS, manteniendo `authenticated`; revocado de `PUBLIC`, `anon` y `authenticated` en `fn_auditoria` y `rls_auto_enable`.
3. ✅ Privilegios, `check:supabase --strict`, `verify` y Advisors reconsultados (Security 0 `ERROR`, 5 `WARN`, 2 `INFO`; Performance sin cambios).

La **Cobranza solo lectura (migración 18)** quedó aplicada en remoto el 20/12/2026:

1. ✅ `v_mi_estado_cuenta` con `security_invoker`, filtro `current_apto_id()`, `SELECT` solo para `authenticated` y `anon` denegado.
2. ✅ `/panel/cobranza` para `ADMIN`/`CONTADOR` (relación, pagos y deuda acumulada) y `VECINO` (estado de cuenta propio), con guardas de rol y onboarding.
3. ✅ RLS SQL, `check:supabase --strict`, `verify`, `typecheck`, `lint` y `build` verificados.

El **registro/aplicación de pagos de condominio (migración 19)** quedó implementado y aplicado en remoto el 20/12/2026:

1. ✅ `fn_registrar_pago_condominio` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`) con idempotencia por clave/hash, bloqueos y aplicación atómica de pagos validados.
2. ✅ Triggers de validación de aplicaciones y sincronización por delta de `pagos_usd`/`saldo_actual_usd`, índice antiduplicados y retiro de la inserción directa de pagos para `VECINO`.
3. ✅ `/panel/cobranza/pagos/nuevo` con formulario MUI, distribución FIFO editable, referencias, confirmación manual y comprobante privado opcional.
4. ✅ Pruebas SQL en rollback, `typecheck`, `lint`, `build`, `verify`, `check:supabase --strict` y Advisors verificados; `import-seed.mjs` adaptado al trigger de aplicaciones.

El **módulo de gas (migración 20)** quedó implementado y aplicado en remoto el 20/12/2026:

1. ✅ `aptos.servicio_gas` con backfill de los 55 aptos con cuota (V-03: 3 sin identificar) y `fn_configurar_periodo_gas` para modalidades `fija_usd`/`consumo_prorrateado`/`manual`.
2. ✅ `fn_generar_cuotas_gas` idempotente y `fn_registrar_pago_gas` atómica/idempotente por cuota única (banco/efectivo), con `v_gas_reporte`.
3. ✅ `/panel/gas` (`ADMIN`/`CONTADOR` y vista del `VECINO`), `/panel/gas/pagos/nuevo` y tarjeta de Gas en `/panel`.
4. ✅ `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` verificados. RF-34 queda diferido a egresos/conciliación.

El **módulo de locales (migración 21)** quedó implementado y aplicado en remoto el 20/12/2026:

1. ✅ `fn_generar_cuotas_locales` idempotente (solo `ADMIN`) y `fn_registrar_pago_local` atómica/idempotente por cuota única (banco/efectivo), más vista `v_locales_reporte` (`security_invoker`) con `fecha_limite_pago` y desglose banco/efectivo.
2. ✅ `src/lib/locales.ts` con resumen, estado de contrato (`vigente`/`por_vencer`/`vencido`/`sin_fecha`) y vencimiento de pago; `actions.ts` con Zod, `requireAdmin`, comprobante opcional privado e idempotencia.
3. ✅ `/panel/locales` (`ADMIN`/`CONTADOR`) y `/panel/locales/pagos/nuevo` (`ADMIN`), tarjeta de Locales en `/panel` y validación de contrato (1 año) en `saveLocal` de Padrón.
4. ✅ `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` (`Locales Bs` 119790.84) y `check:supabase --strict` verificados; `anon` 401 en la vista y las RPC. RF-38 y los egresos/saldo de RF-40 quedan diferidos a egresos/conciliación.

El **módulo de ingresos, egresos y conciliación (migración 22)** quedó implementado y aplicado en remoto el 20/12/2026:

1. ✅ RPC `fn_registrar_egreso`, `fn_registrar_otro_ingreso`, `fn_registrar_movimiento_banco` y `fn_conciliar_movimiento` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, idempotentes por clave) con `idempotency_key` en `egresos`/`otros_ingresos`/`movimientos_banco` y `saldo_banco` para RF-45.
2. ✅ Vistas `v_finanzas_reporte` (RF-47) y `v_locales_saldo` (cierre RF-40) con `security_invoker`; `v_finanzas_reporte` y `v_locales_saldo` validados sobre 2026-07; `anon` 401 en vistas y RPC.
3. ✅ `/panel/egresos` (`ADMIN`/`CONTADOR`) con estado financiero, saldo de locales, gas proveedor vs recaudado (RF-34), egresos, otros ingresos y conciliación manual; `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo` y `/panel/egresos/movimientos/nuevo` (`ADMIN`); tarjeta en `/panel`.
4. ✅ `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` verificados. RF-46 y la conciliación por import CSV quedan diferidos.

La **cartelera (sin migración)** quedó implementada el 20/12/2026:

1. ✅ Server Actions `guardarAnuncio`, `publicarAnuncio` y `archivarAnuncio` (Zod + `requireAdmin`), con adjunto opcional en el bucket `anuncios` y `publicado_por`/`fecha_publicacion`.
2. ✅ `/panel/cartelera` para `ADMIN`/`CONTADOR` (gestión/solo lectura) y `VECINO` (RF-11, con adjunto por URL firmada), tarjeta en `/panel` y sección "Cartelera" en el landing `/` (`force-dynamic`, solo texto).
3. ✅ `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` verificados; `anon` lee solo publicados (RLS) y no puede insertar. RF-12 y RF-13 quedan diferidos.

El **módulo de averías (migración 23)** quedó implementado y aplicado en remoto el 20/12/2026:

1. ✅ RPC `fn_cambiar_estado_incidencia` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`) con actualización de estado/responsable y bitácora atómica; vista pública `v_incidencias_publicas` (`security_barrier`, sin datos del reportante).
2. ✅ `src/lib/incidencias.ts`, `actions.ts` (`reportarIncidencia` con foto opcional verificada + `cambiarEstadoIncidencia`).
3. ✅ `/panel/averias` (`VECINO` reporta/sigue, `ADMIN` gestiona con estado libre y responsable, `CONTADOR` solo lectura), tarjeta en `/panel` y sección de incidencias en el landing `/`.
4. ✅ `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` verificados; `anon` lee la vista pública y no escribe. RF-18 queda diferido.

El **módulo de reportes y exportación (sin migración)** quedó implementado el 20/12/2026:

1. ✅ `/panel/reportes` (`ADMIN`/`CONTADOR`): relación de cobranza con totales y cierres por clasificación (RF-48), estado de cuenta por apartamento con histórico y movimientos (RF-49) e ingresos/egresos por cuenta (RF-50).
2. ✅ `src/lib/reportes.ts` (helpers puros) y `src/lib/reportes-export.ts` (`.xlsx` con `write-excel-file` y `.pdf` con `jspdf` + `jspdf-autotable`); `jspdf`/`jspdf-autotable` y `write-excel-file` agregados a `package.json` (se retiró `exceljs`; `npm audit` 0).
3. ✅ Endpoints `GET /api/reportes/cobranza`, `/api/reportes/finanzas` y `/api/reportes/apto` con guard `ADMIN`/`CONTADOR` y descarga `Content-Disposition`; tarjeta en `/panel`.
4. ✅ Librerías probadas en Node; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` verificados. RF-52 diferido.

El **módulo de mensajes y notas (migración 24)** quedó implementado y aplicado en remoto el 20/12/2026:

1. ✅ `periodos.observacion text` y políticas `notas_apto_contador_select` (solo lectura) y `notas_apto_vecino_insert` (mensaje interno en apto propio); `db:types` regenerado.
2. ✅ `src/lib/notas.ts` y `src/app/panel/notas/actions.ts` (Zod + guardas): `guardarNota`, `eliminarNota`, `enviarMensajeVecino` y `guardarObservacionPeriodo`.
3. ✅ `/panel/notas` (`ADMIN` gestiona, `CONTADOR` solo lectura, `VECINO` lee notas visibles y envía mensajes), bloque de observación general en `/panel/cobranza` (editable por `ADMIN`, visible en el estado de cuenta del `VECINO`), observación en la exportación RF-48 y tarjeta en `/panel`.
4. ✅ Pruebas SQL de RLS en rollback 14/14 OK, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` verificados. Fase 5 MVP completa.

Queda además definir la regla de extemporaneidad cuando `fecha_limite` es nula y P-07 (reportes de egresos), y completar el cierre operativo (respaldo restaurado, segundo administrador, credenciales en gestor) y la cuenta `CONTADOR` real pendiente de los datos de la contadora.
