# Pendientes — LUMA

| Campo | Valor |
|---|---|
| Fecha | 20/12/2026 |
| Fase | Fase 4 técnica cerrada y desplegada; operación pendiente · Fase 5 MVP completa: hardening SQL (17), Cobranza solo lectura (18), registro/aplicación de pagos de condominio (19), Padrón y usuarios, Gas (20), Locales (21), Ingresos, egresos y conciliación (22), Cartelera (sin migración), Averías (23), Reportes y exportación (sin migración) y Mensajes y notas (24) aplicados el 20/12/2026 |
| Referencia | [`Implementaciones.md`](Implementaciones.md) · [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) · [`Siguiente-Paso-Post-Fase-5.md`](Siguiente-Paso-Post-Fase-5.md) · [`LUMA.md`](LUMA.md) §13 |
| Regla | Nada de datos personales ni claves en el repo |

## 0. Estado verificado (actualizado 20/12/2026)

- Proyecto Supabase `sofxlgfmgosnbggcfbdw` activo; URL base corregida (sin `/rest/v1`).
- Claves anon y service válidas; `npm run check:supabase -- --strict` con 0 errores y 0 advertencias.
- Auth: Email activo, registro público desactivado y autoconfirmación activa; Site URL `https://luma-sc.vercel.app` y Redirect URLs `https://luma-sc.vercel.app/**` + `http://localhost:3000/**`.
- Buckets privados `comprobantes`, `fotos-averias` y `anuncios` presentes.
- Migraciones aplicadas en remoto: 23 (8 base + 7 correctivas + fix de trigger `perfil_seguridad` + hardening de Advisors + vista `v_mi_estado_cuenta` + registro/aplicación de pagos de condominio + módulo de gas + módulo de locales + módulo de egresos/conciliación + módulo de averías); tablas, vistas, RLS y triggers activos.
- Seed idempotente ejecutado dos veces: 101 aptos, 100 recibos, 55 cuotas de gas, 5 locales y 19 egresos.
- `npm run verify` en OK: 0 fallos y 2 advertencias toleradas (V-01 y V-03).
- Auth por apartamento: admin y 101 cuentas creados; gate RLS probado a nivel de base.
- `v_estado_cuenta` corregida: `security_invoker`, solo ADMIN/CONTADOR/servicio, `anon` denegado y advisor sin `ERROR`.
- `v_mi_estado_cuenta` creada (migración 18): `security_invoker`, `SELECT` solo `authenticated`, filtrada por `current_apto_id()`; `anon` 401. `/panel/cobranza` implementada para `ADMIN`/`CONTADOR`/`VECINO`.
- Registro/aplicación de pagos de condominio implementado (migración 19): RPC `fn_registrar_pago_condominio` atómica e idempotente solo para `ADMIN`, triggers de validación y sincronización de saldos, ruta `/panel/cobranza/pagos/nuevo` con distribución FIFO editable y comprobante opcional privado; `VECINO` sin inserción directa en `pagos`.
- Gas implementado (migración 20): `aptos.servicio_gas` con backfill de 55 aptos (V-03: 3 sin identificar) y toggle en `/panel/padron`, RPC `fn_configurar_periodo_gas`, `fn_generar_cuotas_gas` y `fn_registrar_pago_gas` (atómica/idempotente, solo `ADMIN`), vista `v_gas_reporte`, rutas `/panel/gas` (ADMIN/CONTADOR y vista del VECINO) y `/panel/gas/pagos/nuevo`; RF-34 (pago al proveedor) diferido a egresos/conciliación.
- Locales implementado (migración 21): RPC `fn_generar_cuotas_locales` y `fn_registrar_pago_local` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`), vista `v_locales_reporte` (`security_invoker`, con `fecha_limite_pago` y desglose banco/efectivo), rutas `/panel/locales` (`ADMIN`/`CONTADOR`) y `/panel/locales/pagos/nuevo` (`ADMIN`), tarjeta en `/panel` y validación de contrato (1 año) en `saveLocal` de `/panel/padron`; `anon` 401 en la vista y las RPC; `verify` con `Locales (Bs): 119790.84`. RF-38 y el saldo de RF-40 se completaron en la migración 22.
- Ingresos, egresos y conciliación implementado (migración 22): RPC `fn_registrar_egreso`, `fn_registrar_otro_ingreso`, `fn_registrar_movimiento_banco` y `fn_conciliar_movimiento` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`) con idempotencia por clave; vistas `v_finanzas_reporte` (estado financiero mensual, RF-47) y `v_locales_saldo` (saldo inicial/final de locales, cierre RF-40); `/panel/egresos` (`ADMIN`/`CONTADOR`), `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo` y `/panel/egresos/movimientos/nuevo` (`ADMIN`); tarjeta en `/panel`. RF-34 (gas proveedor vs recaudado) y RF-38 (egresos de locales) resueltos vía egresos por cuenta; conciliación manual (RF-44) y saldo de referencia (RF-45) vía `movimientos_banco.saldo_banco`. RF-46 y la conciliación por import CSV quedan diferidos. `anon` 401 en vistas y RPC.
- Seed adaptado al trigger de aplicaciones; pruebas SQL en rollback, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` correctos. No se ejecutó `npm run seed` en producción en esta iteración.
- E2E de auth completado (4.1–4.9): onboarding, recuperación, reset admin, rate limit y limpieza; `apto11` en primer ingreso con clave temporal y CSV actualizado.
- Storage RLS 32/32; cuenta `CONTADOR` temporal verificada y eliminada (0 perfiles `CONTADOR`).
- Vercel desplegado: proyecto `luma-sc`, URL `https://luma-sc.vercel.app`, commit `24b3c2d`; cinco variables cargadas en Production, Preview y Development.
- `/api/health` responde 200 con `{"ok":true,"service":"luma","db":"ok"}`; rutas públicas `/`, `/login`, `/olvide-clave` y `/solicitar-reset` responden 200; cron diario `/api/health` (`0 12 * * *`) visible y ejecutado.
- Accesos de producción verificados: `ADMIN`, `apto11` (→ `/primer-ingreso`) y `CONTADOR` temporal solo lectura; cuenta temporal eliminada con `--cleanup` (0 perfiles `CONTADOR`).
- Advisors reconsultados el 20/12/2026 tras la migración 19: Security 0 `ERROR`, 5 `WARN`, 2 `INFO`; Performance 0 `ERROR`, 27 `WARN`, 39 `INFO` (sin cambios frente a las migraciones 17/18). Detalle en §4.1.
- Cartelera implementada (sin migración; usa `anuncios`, RLS y bucket `anuncios` existentes): Server Actions `guardarAnuncio`, `publicarAnuncio` y `archivarAnuncio` (Zod + `requireAdmin`, adjunto opcional con verificación de firma); `/panel/cartelera` con gestión (`ADMIN`), solo lectura (`CONTADOR`) y vista del vecino (`VECINO`, RF-11); tarjeta en `/panel`; sección "Cartelera" en el landing `/` con los últimos anuncios publicados (`force-dynamic`, solo texto; `anon` lee publicados por RLS y no puede escribir). RF-12 (recibo mensual como adjunto) y RF-13 (correo) diferidos.
- Averías implementada (migración 23): RPC `fn_cambiar_estado_incidencia` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, actualiza estado/responsable e inserta evento de bitácora en una transacción) y vista pública `v_incidencias_publicas` (`security_barrier`, sin datos del reportante, para RF-17); `/panel/averias` con reporte del `VECINO` (categoría, ubicación, descripción, anónima, foto opcional en `fotos-averias/{auth_uid}/...`), gestión del `ADMIN` (estado libre, responsable e historial) y solo lectura del `CONTADOR`; tarjeta en `/panel` y sección pública en el landing `/`. `anon` lee la vista pública (sin filas de `incidencias`), no inserta ni ejecuta la RPC. RF-18 (notificación por correo) diferido.
- Reportes y exportación implementado (sin migración; reutiliza `v_relacion_cobranza`, `v_finanzas_reporte` y `pagos`): `/panel/reportes` (`ADMIN`/`CONTADOR`) con relación de cobranza + totales/cierres por clasificación (RF-48), estado de cuenta por apartamento con histórico y movimientos (RF-49) e ingresos/egresos por cuenta (RF-50); endpoints `/api/reportes/cobranza`, `/api/reportes/finanzas` y `/api/reportes/apto` con guard `ADMIN`/`CONTADOR` que exportan `.xlsx` (`write-excel-file`) y `.pdf` (`jspdf` + `jspdf-autotable`); tarjeta en `/panel`. RF-52 (tablero resumen) diferido.
- Mensajes y notas implementado (migración 24, 20/12/2026): `periodos.observacion`, políticas `notas_apto_contador_select` (solo lectura) y `notas_apto_vecino_insert` (mensaje interno en apto propio); `src/lib/notas.ts`; Server Actions `guardarNota`, `eliminarNota`, `enviarMensajeVecino` y `guardarObservacionPeriodo`; `/panel/notas` (`ADMIN` gestiona, `CONTADOR` solo lectura, `VECINO` lee notas visibles y envía mensajes); bloque "Observación general del periodo" en `/panel/cobranza` (editable por `ADMIN`, visible en el estado de cuenta del `VECINO`) y en la exportación RF-48 (`.xlsx`/`.pdf`); tarjeta en `/panel`. RLS probada en rollback (14/14 OK).
- **Fase 4 técnica cerrada** (implementación, despliegue y verificación); **Fase 5 MVP completa: hardening SQL (17), Cobranza solo lectura (18), registro/aplicación de pagos de condominio (19), Padrón y usuarios, Gas (20), Locales (21), Ingresos, egresos y conciliación (22), Cartelera, Averías (23), Reportes y exportación y Mensajes y notas (24) implementados**.
- **Post Fase 5 (20/12/2026):** Fase A de deuda técnica ejecutada (Vitest + Testing Library con 44 pruebas, CI en `.github/workflows/ci.yml`, `error/loading/not-found` globales y de panel, accesibilidad en `/`, `/login`, `/panel` y `/panel/cobranza`, y `supabase/tests/rls_mensajes_notas.sql` 14/14 en rollback remoto) y B1/B2 (script `provision:admin` y runbook [`Siguiente-Paso-Operacion.md`](Siguiente-Paso-Operacion.md)). Pendientes: ejecución manual del cierre operativo, B3/B4 y Fase C (RF-52/55/56/57).
- Runbook E2E de Fase 5 (M2–M11) listo en [`Siguiente-Paso-E2E-Fase5.md`](Siguiente-Paso-E2E-Fase5.md) — pendiente de ejecución (local + smoke en producción).
- Siguiente paso: **cierre operativo manual (Daniel), datos faltantes y Fase C (RF-52, RF-55, RF-56, RF-57)**. La cuenta `CONTADOR` real sigue pendiente de los datos de la contadora y la regla de extemporaneidad con `fecha_limite` nula sigue abierta.

## 1. Ruta crítica (bloquea el piloto)

| # | Pendiente | Responsable | Estado | Criterio de cierre |
|---|---|---|---|---|
| 1 | Crear proyecto Supabase | Daniel | Hecho | Proyecto activo y `project-ref` anotado |
| 2 | Cargar claves y corregir URL base en `.env.local`/`.env` | Daniel | Hecho | `npm run check:supabase` sin errores |
| 3 | `npx supabase login` + `link --project-ref sofxlgfmgosnbggcfbdw` | Daniel | Hecho | `supabase/.temp/project-ref` creado |
| 4 | `npm run db:push` | Daniel | Hecho | 24 migraciones aplicadas sin error (incluye hardening 17, vista `v_mi_estado_cuenta` 18, registro/aplicación de pagos 19, gas 20, locales 21, egresos/conciliación 22, averías 23 y mensajes y notas 24 del 20/12/2026) |
| 5 | `npm run seed -- --admin-user=admin --admin-password=<clave>` | Daniel | Hecho | Admin `admin` creado y login verificado |
| 6 | `npm run verify` | Daniel | Hecho | 0 fallos; V-01 y V-03 toleradas |
| 7 | Políticas de Storage por rol | Daniel | Hecho | 3 buckets privados; `check:storage` 32/32 con `anon`, `VECINO`, `CONTADOR` y `ADMIN` |
| 8 | Crear proyecto Vercel, variables y deploy | Daniel | Hecho | `https://luma-sc.vercel.app`, commit `24b3c2d`, variables en Producción/Preview/Development; `/`, `/login` y `/api/health` verificados; evidencia en [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) §6 |
| 9 | Verificar cron diario de `/api/health` | Daniel | Hecho | `/api/health` con `0 12 * * *` visible y ejecutado en logs |
| 10 | Crear cuentas vecinales (101) | Daniel | Hecho | `npm run provision:aptos`; claves en `documentacion/data/personal/` |
| 11 | Prueba E2E de auth y Storage RLS | Daniel | Hecho | Storage 32/32 y flujo de auth 4.1–4.9 completados |
| 12 | Corregir `v_estado_cuenta` (`security_invoker` y grants) | Daniel | Hecho | Advisor sin `ERROR`; `anon` 401; `VECINO` 0 filas |
| 13 | Cargar `AUTH_EMAIL_TEMPLATE` y `RESET_IP_SALT` en `.env` local | Daniel | Hecho | Login local y rate limit operativos |

Guía: [`Checklist.md`](Checklist.md).
Verificación rápida: `npm run check:supabase` (usa `--strict` cuando las tablas ya existan).

## 2. Datos faltantes

| ID | Falta | Impacto | Acción |
|---|---|---|---|
| V-01 | Criterio del corte de 11.255,68 Bs | Saldo anterior de recibos | Tolerada en `verify` (banco provisional 658.073,86); consultar a la contadora (P-09) |
| V-02 | Cobranza del apto 67 | Estado de cuenta incompleto | Conseguir el reporte o registrar el pago |
| V-03 | 3 cuotas de gas de 58 | Total de gas subestimado | Completar `gas_julio.csv` |
| V-05 | `personas.csv` (cédulas y nombres) | Sin padrón nominal; no bloquea el login por apartamento | Entregar plantilla `personas.example.csv` a la Junta |
| V-06 | Datos de contacto | Notificaciones | Definir si se usan correo/teléfono y su consentimiento |
| V-07 | Centavos en 17 recibos | Diferencias ≤ 1,33 USD | Toleradas; umbral del verificador > 0,02 USD |
| V-09/V-10 | Reglas de negocio abiertas | Reportes y morosidad | Cerrar con la Junta antes de Fase 5 |
| V-11 | 9 egresos sin fecha en la fuente | Fecha nula en `egresos` | Se conserva `null`; no inventar fecha contable |
| V-12 | Categorías de egreso ampliadas | `servicio`, `compra`, `gasto`, etc. | Check de `tipo` actualizado en migración `20261119000200` |
| P-40 | Revisión legal del reporte público de morosos | Bloquea publicar `v_morosos_publico` | Validar con asesoría legal; hoy sin grant a `anon` |
| P-14/P-15/P-16 | Fecha límite y criterio de extemporaneidad | Los periodos de producción tienen `fecha_limite` nula; transferencias y pagos “otro” quedan en `banco` | Definir la regla con la Junta; si aplica, agregar fallback y recalcular reportes |

## 3. Fase 5 — módulos MVP (orden propuesto)

| Orden | Módulo | RF | Entregable mínimo |
|---|---|---|---|
| 0 | **Hardening SQL (hecho)** | Seguridad de base | Migración 17 aplicada el 20/12/2026: `search_path` de `fn_set_updated_at`; revocación de `EXECUTE` según mínimo privilegio; verificación de privilegios y Advisors (ver §4.1) |
| 1 | Cobranza de condominio | RF-19–RF-30 | Implementado (migraciones 18 y 19): periodos, recibos, pagos, aplicaciones atómicas, estado de cuenta global/propio y registro desde panel `ADMIN`; pendiente regla de extemporaneidad con `fecha_limite` nula y reportes/exportación |
| 2 | Padrón y usuarios | RF-06–RF-09 | Implementado (20/12/2026): `/panel/padron` para `ADMIN` con CRUD de apartamentos, personas, vínculos y locales, y activación/desactivación de cuentas; creación de cuentas vecinales vía `provision:aptos` |
| 3 | Gas | RF-31–RF-35 | Implementado (migración 20, 20/12/2026): `aptos.servicio_gas` (55 de 58; 3 pendientes de V-03), configuración del periodo (fija USD / prorrateado / manual), generación idempotente de cuotas, pago por cuota única (banco/efectivo), `/panel/gas`, `/panel/gas/pagos/nuevo` y reporte `v_gas_reporte`. RF-34 (pago al proveedor) diferido a egresos/conciliación |
| 4 | Locales | RF-36–RF-40 | Implementado (migración 21, 20/12/2026): RPC `fn_generar_cuotas_locales` y `fn_registrar_pago_local`, vista `v_locales_reporte`, `/panel/locales` (ADMIN/CONTADOR) y `/panel/locales/pagos/nuevo` (ADMIN), validación de contrato (1 año) en Padrón. RF-36/37/39 y lado de ingresos de RF-40; RF-38 y egresos de RF-40 diferidos a egresos/conciliación. Detalle en [`Siguiente-Paso-Locales.md`](Siguiente-Paso-Locales.md) §9 |
| 5 | Ingresos, egresos y conciliación | RF-41–RF-47 | Implementado (migración 22, 20/12/2026): RPC de egresos, otros ingresos, movimientos y conciliación manual (idempotentes, solo `ADMIN`), vistas `v_finanzas_reporte` (RF-47) y `v_locales_saldo` (cierre RF-40), `/panel/egresos` (`ADMIN`/`CONTADOR`) y `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo`, `/panel/egresos/movimientos/nuevo` (`ADMIN`). Incluye RF-34 (gas proveedor vs recaudado) y RF-38 (egresos de locales). RF-46 (cuentas personales) y conciliación por import CSV diferidos |
| 6 | Cartelera | RF-10–RF-13 | Implementado (sin migración, 20/12/2026): `/panel/cartelera` con gestión (`ADMIN`: crear/editar/publicar/archivar + adjunto), solo lectura (`CONTADOR`) y vista del vecino (`VECINO`, RF-11); sección de anuncios publicados en el landing `/`. RF-12 (recibo mensual adjunto) y RF-13 (correo) diferidos |
| 7 | Averías | RF-14–RF-18 | Implementado (migración 23, 20/12/2026): RPC `fn_cambiar_estado_incidencia` (estado + responsable + bitácora atómica) y vista pública `v_incidencias_publicas` (RF-17); `/panel/averias` (reporte `VECINO` con foto opcional, gestión `ADMIN`, lectura `CONTADOR`), tarjeta en `/panel` y sección en el landing `/`. RF-18 (notificación) diferido |
| 8 | Reportes y exportación | RF-48–RF-52 | Implementado (sin migración, 20/12/2026): `/panel/reportes` (`ADMIN`/`CONTADOR`) con relación de cobranza + cierres (RF-48), estado de cuenta por apartamento (RF-49) e ingresos/egresos por cuenta (RF-50); exportación Excel/PDF vía `/api/reportes/cobranza`, `/api/reportes/finanzas` y `/api/reportes/apto`. RF-51 Excel+PDF; RF-52 (tablero) diferido |
| 9 | Mensajes y notas | RF-53–RF-54 | Implementado (migración 24, 20/12/2026): `periodos.observacion`; políticas `notas_apto_contador_select` y `notas_apto_vecino_insert`; `src/lib/notas.ts`; `/panel/notas` (gestión `ADMIN`, solo lectura `CONTADOR`, vista y mensaje del `VECINO`); observación general en `/panel/cobranza` y en la exportación RF-48; tarjeta en `/panel`. Detalle en [`Siguiente-Paso-Mensajes-Notas.md`](Siguiente-Paso-Mensajes-Notas.md) §9 |

Decisión del 19/11/2026: iniciar Fase 5 por **Cobranza** (hay datos 2026 y es el
núcleo del sistema). Padrón queda como soporte para altas, datos de contacto y
gestión de cuentas; el login por apartamento ya está operativo.

Decisión del 17/12/2026: la **primera tarea de Fase 5** es el **hardening SQL**
(migración 17) de los warnings de Advisors. Ejecutado el 20/12/2026; el primer
módulo funcional sigue siendo **Cobranza**.

Estado del 20/12/2026: **Cobranza de condominio** (migraciones 18 y 19), **Padrón y usuarios** (`/panel/padron`), **Gas** (migración 20, `/panel/gas`), **Locales** (migración 21, `/panel/locales`), **Ingresos, egresos y conciliación** (migración 22, `/panel/egresos`), **Cartelera** (`/panel/cartelera` y landing `/`), **Averías** (migración 23, `/panel/averias` y landing `/`), **Reportes y exportación** (`/panel/reportes` y `/api/reportes/*`) y **Mensajes y notas** (migración 24, `/panel/notas`, observación general del periodo en `/panel/cobranza` y exportación) implementados. **Fase 5 MVP completa**; siguiente foco: cierre operativo, datos faltantes, deuda técnica y RF diferidos. Plan en [`Siguiente-Paso-Post-Fase-5.md`](Siguiente-Paso-Post-Fase-5.md).

Cada módulo debe incluir: Server Actions/route handlers, validación Zod, RLS
probada, estados de carga/error y al menos un caso de prueba manual documentado.

## 4. Deuda técnica y calidad

- [x] Regenerar `src/types/db.ts` con `npm run db:types` tras `db:push` y eliminar tipos manuales.
- [x] Añadir pruebas automatizadas (Vitest + Testing Library) para montos, cuadres y RLS. *(20/12/2026: Vitest + Testing Library; 44 pruebas en `src/lib/__tests__` y `src/app/panel/cobranza/__tests__`.)*
- [x] Configurar CI en GitHub Actions: `lint`, `typecheck`, `build`, `validate`, `check:supabase --strict`. *(20/12/2026: `.github/workflows/ci.yml` con Node 22; `check:supabase --strict` queda comentado hasta cargar los secrets del repo.)*
- [x] Añadir `error.tsx`, `loading.tsx` y `not-found.tsx` por segmento. *(20/12/2026: globales y de `/panel`.)*
- [x] Revisar accesibilidad (foco, contraste, teclado) con la skill `accessibility`. *(20/12/2026: skip link, `<main>`, `id` de campo de observación y reduced-motion en `/`, `/login`, `/panel` y `/panel/cobranza`.)*
- [ ] Definir política de respaldo/restauración de Supabase y probarla. *(20/12/2026: política y runbook en [`Siguiente-Paso-Operacion.md`](Siguiente-Paso-Operacion.md) §1; restauración de prueba manual pendiente.)*
- [ ] Evaluar `next/image` y optimización de adjuntos en Storage.
- [ ] Revisar límites de Vercel Hobby (cron, tiempo de función, ancho de banda).
- [x] Rotar claves si alguna se expone y documentar el procedimiento. *(20/12/2026: procedimiento en [`Siguiente-Paso-Operacion.md`](Siguiente-Paso-Operacion.md) §2.)*
- [x] Añadir `supabase/tests/` con pruebas SQL de RLS si el plan lo permite. *(20/12/2026: `supabase/tests/rls_mensajes_notas.sql`, 14/14 OK en rollback remoto.)*
- [x] **`npm audit` (0 vulnerabilidades):** el módulo de reportes migró de `exceljs@4.4.0` (7 avisos transitivos sin fix válido: `archiver`, `unzipper`, `glob`, `rimraf`, `zip-stream`, `minimatch`) a `write-excel-file@4.1.21` (`fflate` + `archiver-node`), dejando `npm audit` en 0; `.pdf` con `jspdf` + `jspdf-autotable` sin avisos.

### 4.1 Advisors de Supabase — revisión del 20/12/2026 tras migración 19

**Security Advisor: 0 `ERROR`, 5 `WARN`, 2 `INFO`**

- [x] **Migración 17 (hardening SQL) aplicada el 20/12/2026:**
  - `fn_set_updated_at`: `search_path` fijado en `''` (solo usa `now()` de `pg_catalog`).
  - `EXECUTE` revocado de `PUBLIC` y `anon` en `current_apto_id`, `current_rol`, `is_admin` e `is_contador`; `authenticated` conserva `EXECUTE` (las políticas RLS los invocan).
  - `EXECUTE` revocado de `PUBLIC`, `anon` y `authenticated` en `fn_auditoria` y `rls_auto_enable`; el event trigger `ensure_rls` quedó intacto.
  - Privilegios verificados en `pg_proc`: `anon` sin acceso a helpers ni trigger functions; `authenticated` conserva los 4 helpers RLS y pierde `fn_auditoria` y `rls_auto_enable`.
  - `npm run check:supabase -- --strict` → 0 errores, 0 advertencias; `npm run verify` → 0 fallos, 2 toleradas; `npm run typecheck` OK; `npm run lint` 0 errores, 2 warnings preexistentes.
  - Resultado (20/12/2026): **5 `WARN`** de seguridad — 4 `authenticated_security_definer_function_executable` (helpers RLS necesarios) y 1 `auth_leaked_password_protection` — más 2 `INFO`; 0 `ERROR`. Antes (17/12/2026): 0 `ERROR`, 14 `WARN`, 2 `INFO`.
- [x] **Migración 18 (Cobranza solo lectura) aplicada el 20/12/2026:** `v_mi_estado_cuenta` con `security_invoker=true`, filtro `current_apto_id()`, `SELECT` solo `authenticated` y `anon` 401; `check:supabase --strict` 0/0. Security Advisor sin cambios (0 `ERROR`, 5 `WARN`, 2 `INFO`); Performance no se reconsultó tras la vista.
- [x] **Migración 19 (registro/aplicación de pagos) aplicada el 20/12/2026:** RPC `fn_registrar_pago_condominio` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`), triggers de validación/sincronización, índice antiduplicados y sin `INSERT` directo de `VECINO` en `pagos`; pruebas SQL en rollback, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK. Advisors reconsultados sin cambios: Security 0 `ERROR`, 5 `WARN`, 2 `INFO`; Performance 0 `ERROR`, 27 `WARN`, 39 `INFO`.
- [x] **Migración 20 (módulo de gas) aplicada el 20/12/2026:** `aptos.servicio_gas` con backfill de 55 aptos (V-03: 3 sin identificar); RPC `fn_configurar_periodo_gas`, `fn_generar_cuotas_gas` y `fn_registrar_pago_gas` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, `EXECUTE` restringido a `authenticated`); vista `v_gas_reporte` (`security_invoker`) y `/panel/gas` + `/panel/gas/pagos/nuevo`; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK. Advisors no reconsultados tras esta migración; las funciones nuevas son `SECURITY INVOKER` con privilegios acotados y la vista es `security_invoker`.
- [x] **Migración 21 (módulo de locales) aplicada el 20/12/2026:** RPC `fn_generar_cuotas_locales` y `fn_registrar_pago_local` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, `EXECUTE` restringido a `authenticated`); vista `v_locales_reporte` (`security_invoker`) y `/panel/locales` + `/panel/locales/pagos/nuevo`; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` (Locales Bs 119790.84) y `check:supabase --strict` OK; `anon` 401 en la vista y las RPC. Advisors no reconsultados tras esta migración; las funciones nuevas son `SECURITY INVOKER` con privilegios acotados y la vista es `security_invoker`.
- [x] **Migración 22 (ingresos, egresos y conciliación) aplicada el 20/12/2026:** RPC `fn_registrar_egreso`, `fn_registrar_otro_ingreso`, `fn_registrar_movimiento_banco` y `fn_conciliar_movimiento` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, `EXECUTE` restringido a `authenticated`), con `idempotency_key` en `egresos`/`otros_ingresos`/`movimientos_banco` y `saldo_banco` para RF-45; vistas `v_finanzas_reporte` y `v_locales_saldo` (`security_invoker`); rutas `/panel/egresos` (`ADMIN`/`CONTADOR`), `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo` y `/panel/egresos/movimientos/nuevo` (`ADMIN`); `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` (0 fallos; Locales Bs 119790.84; egresos intactos) y `check:supabase --strict` OK; `anon` 401 en vistas y RPC. Advisors no reconsultados tras esta migración; funciones `SECURITY INVOKER` con privilegios acotados y vistas `security_invoker`.
- [x] **Migración 23 (módulo de averías) aplicada el 20/12/2026:** RPC `fn_cambiar_estado_incidencia` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, `EXECUTE` restringido a `authenticated`) y vista pública `v_incidencias_publicas` (`security_barrier`, solo columnas seguras, `select` para `anon`/`authenticated`); rutas `/panel/averias` (`ADMIN`/`CONTADOR`/`VECINO`), tarjeta en `/panel` y sección en el landing `/`; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK; `anon` lee la vista pública y no obtiene filas de `incidencias`, no inserta (401) ni ejecuta la RPC (401). Advisors no reconsultados; función `SECURITY INVOKER` con privilegios acotados y vista `security_barrier` (excepción documentada a las vistas públicas).
- [x] **Migración 24 (mensajes y notas) aplicada el 20/12/2026:** `periodos.observacion text`; políticas `notas_apto_contador_select` (`is_contador()`) y `notas_apto_vecino_insert` (`apto_id = current_apto_id()`, `autor_id = auth.uid()`, `visible_vecino = false`); `src/lib/notas.ts`, `src/app/panel/notas/actions.ts`, `/panel/notas` (`ADMIN`/`CONTADOR`/`VECINO`), bloque de observación en `/panel/cobranza` (editable por `ADMIN`, visible en el estado de cuenta del `VECINO`) y observación en la exportación RF-48 (`.xlsx`/`.pdf`); tarjeta en `/panel`; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK; pruebas SQL en rollback (14/14 OK): `anon` 0 notas y sin insert; `VECINO` solo su nota visible, inserta mensaje interno propio y se rechazan `visible_vecino=true`, apto ajeno, autor suplantado y update/delete; `CONTADOR` (sin apto) lee todo y no inserta; `ADMIN` gestiona todo; `VECINO` lee `periodos.observacion` y no puede editarla. Advisors no reconsultados; RLS existente de `periodos` cubre la nueva columna.
- [ ] **Leaked Password Protection:** requiere Supabase Pro o superior; no disponible en Free. Decisión pendiente de la Junta; mientras siga Free queda como advertencia aceptada y documentada. Si se cambia a Pro, activar en Auth sin cambios de código.
- [ ] **Performance Advisor (0 `ERROR`, 27 `WARN`, 39 `INFO`) — diferido a Fase 5:** `multiple_permissive_policies` (22 WARN; revisar consolidación con volumen real), `auth_rls_initplan` (5 WARN; optimizar políticas con `(select ...)`), `unindexed_foreign_keys` (18 INFO) y `unused_index` (21 INFO; no borrar aún, el tráfico es bajo). Reconsultado el 20/12/2026 sin cambios.
  - **Decisión del 20/12/2026:** no optimizar antes del piloto. No hay cuellos de velocidad medidos y el volumen es bajo (101 aptos, 102 perfiles); el objetivo no es llevar el contador de Advisors a cero.
  - **Cómo abordarlo en Fase 5:** medir primero con `EXPLAIN (ANALYZE, BUFFERS)` las consultas reales (especialmente Cobranza); añadir índices para claves foráneas solo cuando una consulta lo justifique; no borrar todavía los 21 `unused_index`.
  - **Políticas RLS:** revisar las 5 de `auth_rls_initplan` y las 22 de `multiple_permissive_policies` en una migración dedicada cuando el volumen o las consultas lo justifiquen, con regresión de RLS, `npm run verify` y `npm run check:supabase -- --strict`.
- [x] `rls_enabled_no_policy` (2 INFO): `intentos_reset` y `perfil_seguridad` sin políticas es intencional (solo service role).

## 5. Documentación y cierre

- [ ] Capturar inventario de `documentacion/Docs/Scaneos/` en `Inventario.md` (si falta).
- [ ] Redactar manual de usuario y de administración (RNF-20).
- [ ] Preparar acta de validación del piloto en paralelo (D-20).
- [ ] Actualizar `Implementaciones.md`, `Avance.md`, `LUMA.md` y este archivo al cerrar cada módulo.
- [ ] Transferir cuentas de Supabase/Vercel a la Junta al finalizar.

## 6. Definition of done de la Fase 4

- [x] Migraciones, RLS, vistas y triggers versionados en el repo.
- [x] Importador y verificador implementados.
- [x] Landing, login y panel con MUI; ruta `/api/health` implementada.
- [x] `npm run lint`, `npm run typecheck`, `npm run build` y `npm run validate` correctos.
- [x] `npm audit` en 0 vulnerabilidades.
- [x] autoskills + MUI Skills versionadas en `.agents/skills` (`.claude/` ignorado).
- [x] Proyecto Supabase creado y claves verificadas con `npm run check:supabase`.
- [x] Migraciones aplicadas en Supabase.
- [x] `v_estado_cuenta` corregida y advisor de seguridad sin `ERROR`.
- [x] Seed ejecutado y verificado en la nube (idempotencia incluida).
- [x] Admin inicial creado con `npm run seed -- --admin-user=admin --admin-password=...`.
- [x] Flujo E2E de auth probado en navegador y documentado (4.1–4.9).
- [x] Storage RLS probado con `anon`, `VECINO`, `CONTADOR` y `ADMIN`.
- [x] `/api/health` responde 200 contra la base *(`https://luma-sc.vercel.app/api/health`; `db: "ok"`)*.
- [x] Deploy en Vercel con variables y cron *(`https://luma-sc.vercel.app`, commit `24b3c2d`; cron diario visible y ejecutado)*.
- [x] Datos base verificados y 101 cuentas vecinales cargadas.

## 7. Riesgos vigentes

| Riesgo | Mitigación |
|---|---|
| Operación sin cerrar (respaldo, segundo admin, gestor de credenciales) | Completar Checklist §1.6 y Pendientes §8 antes del piloto |
| Advertencias de `SECURITY DEFINER`/`search_path` | 20/12/2026 tras migración 19: 0 `ERROR`, 5 `WARN`, 2 `INFO` (sin cambios frente a 17/18); quedan 4 helpers RLS necesarios para `authenticated`, Leaked Password Protection y las excepciones documentadas |
| Protección de contraseñas filtradas desactivada | Leaked Password Protection requiere Supabase Pro; en Free queda aceptada; decidir upgrade con la Junta |
| Warnings de Performance Advisor | 20/12/2026: 0 `ERROR`, 27 `WARN`, 39 `INFO`; no bloquea el piloto; optimizar en Fase 5 tras medir consultas reales (ver §4.1) |
| Credenciales en OneDrive | Moverlas a un gestor de contraseñas y borrar los archivos locales |
| Migraciones nuevas sin aplicar | Usar `npm run db:push` (ya incluye `--remote`) y revisar el historial |
| Clave de servicio con alcance limitado | Repetir `check:supabase`; si falla, usar `service_role` legacy |
| Datos personales incompletos (V-05) | No bloquear el modelo; cargar después con RLS probada |
| Reporte público de morosos sin base legal | Mantenerlo deshabilitado hasta P-40 |
| Diferencias de centavos | Tolerancias documentadas y verificador reproducible |
| Dependencia de un solo administrador | Crear al menos dos admins y documentar recuperación |
| Repo en OneDrive sincronizado desde dos equipos | Revisar `git status` antes de editar o commitear |

## 8. Auth por apartamento (19/11/2026)

- [x] Admin `admin` creado y login verificado.
- [x] 101 cuentas vecinales creadas; CSV de claves en `documentacion/data/personal/` (gitignored).
- [x] Migraciones `20261119000400_auth_apto_seguridad.sql` y `20261119000500_fix_auditoria_perfiles.sql` aplicadas.
- [x] Gate RLS probado: `current_rol()` nulo antes del primer ingreso y `VECINO` después.
- [x] Alias `+apto11` aceptado por Supabase Auth; sin usuarios `@luma.local`.
- [x] `/panel/seguridad` permite al vecino actualizar sus preguntas.
- [x] Ejecutar [`Siguiente-Paso-E2E-Auth-Storage.md`](Siguiente-Paso-E2E-Auth-Storage.md): onboarding, recuperación, reset admin, rate limit y Storage RLS. *(Completado el 16/12/2026; ver Checklist §3 y §7.)*
- [x] Probar el flujo desplegado en Vercel *(`ADMIN`, `apto11` → `/primer-ingreso` y `CONTADOR` temporal solo lectura; 17/12/2026)*.
- [x] Aplicar el hardening SQL (migración 17) y verificar privilegios, `check:supabase --strict` y Advisors *(20/12/2026; Security 0 ERROR, 5 WARN, 2 INFO)*.
- [x] Aplicar la migración 18 y verificar `v_mi_estado_cuenta`, `/panel/cobranza`, RLS, build y `check:supabase --strict` *(20/12/2026)*.
- [x] Aplicar la migración 19 y verificar RPC atómica, triggers, `/panel/cobranza/pagos/nuevo`, pruebas SQL, build y `check:supabase --strict` *(20/12/2026)*.
- [x] Aplicar la migración 20 (gas), regenerar tipos y verificar `/panel/gas`, `/panel/gas/pagos/nuevo`, vista `v_gas_reporte`, `build` y `check:supabase --strict` *(20/12/2026)*.
- [x] Aplicar la migración 21 (locales), regenerar tipos y verificar `/panel/locales`, `/panel/locales/pagos/nuevo`, vista `v_locales_reporte`, RPC (anon 401), `build`, `verify` y `check:supabase --strict` *(20/12/2026)*.
- [x] Aplicar la migración 22 (egresos/conciliación), regenerar tipos y verificar `/panel/egresos`, `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo`, `/panel/egresos/movimientos/nuevo`, vistas `v_finanzas_reporte`/`v_locales_saldo`, RPC (anon 401), `build`, `verify` y `check:supabase --strict` *(20/12/2026)*.
- [x] Aplicar la migración 23 (averías), regenerar tipos y verificar `/panel/averias`, vista `v_incidencias_publicas`, RPC `fn_cambiar_estado_incidencia`, sección en landing, RLS (anon lee vista y no escribe), `build`, `verify` y `check:supabase --strict` *(20/12/2026)*.
- [x] Implementar Reportes y exportación (RF-48/49/50/51) sin migración: `/panel/reportes` y endpoints `/api/reportes/cobranza|finanzas|apto` con exportación Excel/PDF y guard `ADMIN`/`CONTADOR`; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK *(20/12/2026)*.
- [x] Implementar Cartelera (RF-10/RF-11) sin migración: `/panel/cartelera` (ADMIN/CONTADOR/VECINO), tarjeta en `/panel`, sección en landing `/`; `anon` lee solo publicados (RLS) y no puede escribir; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK *(20/12/2026)*.
- [x] Implementar Mensajes y notas (RF-53/RF-54) con migración 24: `periodos.observacion`, políticas de `CONTADOR` y de inserción del `VECINO`, `/panel/notas`, observación general en `/panel/cobranza` y exportación RF-48, tarjeta en `/panel`; pruebas SQL de RLS en rollback, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` OK *(20/12/2026)*.
- [ ] Entregar credenciales por canal privado y trasladarlas a un gestor de contraseñas.
- [ ] Crear la cuenta `CONTADOR` real cuando la Junta entregue los datos de la contadora. *(La prueba temporal de producción se creó y eliminó en el runbook; no reemplaza esta cuenta.)*
- [ ] Crear un segundo administrador y documentar la recuperación. *(20/12/2026: script `provision:admin` con `--dry-run` probado y recuperación documentada en [`Siguiente-Paso-Operacion.md`](Siguiente-Paso-Operacion.md) §4; creación manual pendiente.)*