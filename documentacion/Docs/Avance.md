# Avance — LUMA (Documento central)

> **Documento consolidado:** el contenido canónico y las decisiones vigentes están en [`LUMA.md`](LUMA.md). Este archivo se mantiene como tablero de estado del proyecto.

| Campo | Valor |
|---|---|
| Proyecto | **LUMA** — Sistema de información web para la gestión comunicacional y el control de incidencias y cobranza |
| Comunidad | Conjunto Residencial La Churuata, Torre 4 — RIF J-31119491-6 |
| Programa | Servicio Comunitario UNEG — Ingeniería Informática, Sede Puerto Ordaz (120 h, 03/07/2026 – 30/10/2026) |
| Equipo | Daniel Villalba, Isabella Rodríguez, Luis Millán |
| Asesores | Académico: Prof. Germain Salazar Yépez · Comunitario: Lcda. Jheizzi Bethermy |
| Última actualización | 20/12/2026 |

---

## 1. Estado general

**Fase actual: Fase 4 técnica cerrada y desplegada; operación pendiente · Fase 5 MVP completa: hardening SQL (migración 17), Cobranza solo lectura (migración 18), registro/aplicación de pagos (migración 19), Padrón y usuarios, Gas (migración 20), Locales (migración 21), Ingresos, egresos y conciliación (migración 22), Cartelera, Averías (migración 23), Reportes y exportación y Mensajes y notas (migración 24) aplicados el 20/12/2026** (Fases 0–3 cerradas).

**Cierre del 16/11/2026:** `node documentacion/scripts/validate-seed.mjs documentacion/data/base-2026` → **0 errores y 13 cuadres**. Se corrigieron los PB a `planta_baja`, se incorporó `activo` al modelo/validador (V-08) y V-01/V-02/V-03/V-07 quedaron como excepciones toleradas y documentadas. `personas.csv` sigue vacío por falta de datos (V-05). Detalle en [`Implementacion-2026-11-16.md`](Implementacion-2026-11-16.md).

**Fase 4 (16/11/2026 · cierre remoto 19/11/2026):** app Next.js 16.4.6 + **Material UI v9** en la raíz, 16 migraciones `supabase/migrations/` con RLS, vistas con `security_invoker` y auditoría, scripts `import-seed.mjs`, `provision-aptos.mjs`, `verify-cuadres.mjs` y `check-supabase.mjs`; `npm run lint`, `npm run typecheck`, `npm run build`, `npm run validate` y `npm audit` correctos. Proyecto Supabase migrado, seed idempotente ejecutado dos veces y `verify` con 0 fallos (V-01/V-03 toleradas); tipos regenerados. El admin y las 101 cuentas vecinales ya están creados; `v_estado_cuenta` corregida, Storage RLS 32/32 y advisor sin `ERROR`. Skills de agentes (autoskills + MUI Skills) versionadas en `.agents/skills/`. Detalle en [`Implementaciones.md`](Implementaciones.md) y pendientes en [`Pendientes.md`](Pendientes.md).

**Seguridad de vistas (19/11/2026):** `v_estado_cuenta` pasó a `security_invoker`, quedó limitada a `ADMIN`/`CONTADOR`/servicio y `anon` quedó denegado. Supabase Advisors ya no reporta hallazgos `ERROR`; las advertencias de funciones `SECURITY DEFINER` y `search_path` quedan como deuda técnica documentada.

**Verificación del 14/12/2026:** cuenta `CONTADOR` temporal (`aptocontador`) creada y con lectura de `v_estado_cuenta` (2 filas); `anon` denegado, `VECINO` 0 filas; Storage RLS 32/32 con `anon`, `VECINO`, `CONTADOR` y `ADMIN`; `apto11` completó el onboarding.

**Cierre del E2E (16/12/2026):** flujo 4.1–4.9 completado; se corrigió el doble conteo del rate limit (`8d06a4e`), se verificó el bloqueo tras 5 fallos, se resetearon `apto11` y su CSV, se eliminó `aptocontador` y se limpiaron 1 solicitud, 6 intentos y 4 logs de prueba. `apto11` queda en primer ingreso.

**Cierre técnico de Fase 4 (17/12/2026):** app desplegada en Vercel (`https://luma-sc.vercel.app`, commit `24b3c2d`, variables en Production/Preview/Development); `/api/health` 200 con `db: "ok"` y cron diario `0 12 * * *` visible y ejecutado; Auth URLs configuradas; accesos `ADMIN`, `apto11` (→ `/primer-ingreso`) y `CONTADOR` temporal verificados y este último eliminado (0 perfiles `CONTADOR`). Advisors revisados: Security **0 `ERROR`, 14 `WARN`, 2 `INFO`**; Performance **0 `ERROR`, 27 `WARN`, 39 `INFO`**. Quedan operación pendiente (respaldo restaurado, segundo admin, credenciales en gestor) y cuenta `CONTADOR` real. El **hardening SQL (migración 17)** quedó como **primera tarea de Fase 5**.

**Hardening SQL de Advisors (20/12/2026):** migración 17 aplicada en remoto; `fn_set_updated_at` con `search_path = ''`; `EXECUTE` revocado según mínimo privilegio en helpers RLS y funciones de trigger/event trigger; `anon` sin acceso; `authenticated` conserva los 4 helpers RLS. Advisors: Security **0 `ERROR`, 5 `WARN`, 2 `INFO`**; Performance **0 `ERROR`, 27 `WARN`, 39 `INFO`**; `check:supabase --strict` 0/0, `verify` 0 fallos/2 toleradas y `typecheck` OK.

**Cobranza solo lectura (20/12/2026):** migración 18 aplicada en remoto con `v_mi_estado_cuenta` (`security_invoker`, filtro `current_apto_id()`, `SELECT` solo `authenticated`, `anon` 401). `/panel/cobranza` muestra a `ADMIN`/`CONTADOR` el selector de periodo, la relación de cobranza, pagos y deuda acumulada; `VECINO` ve solo su estado de cuenta, recibos y pagos propios (guardas de onboarding y rol). Verificado con `typecheck`, `lint` (0 errores, 2 warnings preexistentes), `build` (incluye `/panel/cobranza`), `verify`, `check:supabase --strict` y pruebas SQL de RLS (`VECINO` 1 fila propia y 0 ajenas; Admin 2 periodos, 100 recibos en relación, 127 pagos, 35 morosos y 101 aptos). Security Advisor sin cambios (0/5/2); Performance no se reconsultó tras la vista nueva.

**Registro y aplicación de pagos de condominio (20/12/2026):** migración 19 aplicada en remoto con `fn_registrar_pago_condominio` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, idempotencia por clave y hash de solicitud, bloqueos y aplicación atómica), triggers de validación y sincronización de `pagos_usd`/`saldo_actual_usd`, índice antiduplicados y eliminación de la política que permitía a `VECINO` insertar pagos. Se agregó `/panel/cobranza/pagos/nuevo` con formulario MUI, distribución FIFO editable, referencias, validación manual para efectivo/cruce y comprobante opcional de hasta 5 MB con verificación de firma; Server Action con Zod y `src/lib/cobranza-pagos.ts` con los cálculos. `import-seed.mjs` se adaptó al trigger sin perder idempotencia. Verificado con pruebas SQL en rollback (pago válido, delta de recibos, reintento idempotente, conflictos, sobrepago, suma incorrecta, recibo ajeno, duplicado, fecha futura, confirmación manual, clasificación, ruta inválida, seed con saldo negativo y denegación a `VECINO`), `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict`; Advisors sin cambios. Limitación conocida: con `fecha_limite` nula, transferencias y pagos “otro” quedan en `banco`; la regla de extemporaneidad sigue pendiente de negocio.

**Padrón y usuarios (20/12/2026):** ruta `/panel/padron` solo para `ADMIN` con CRUD de apartamentos (alícuota automática según balcón, cierre del titular anterior al asignar uno nuevo), personas, vínculos persona→apartamento y locales comerciales, más activación/desactivación de cuentas (sin poder desactivar la propia cuenta de admin). Usa Server Actions con Zod y la RLS existente (`for all` para `ADMIN`), sin migración nueva. La creación de cuentas vecinales sigue vía `npm run provision:aptos` y las claves temporales en `/panel/claves`. Verificado con `typecheck`, `lint`, `build` (incluye `/panel/padron`), `verify` y `check:supabase --strict`.

**Gas (20/12/2026):** migración 20 aplicada en remoto (`aptos.servicio_gas` con backfill de 55 aptos, RPC `fn_configurar_periodo_gas`/`fn_generar_cuotas_gas`/`fn_registrar_pago_gas` y vista `v_gas_reporte`). `/panel/gas` (ADMIN/CONTADOR y vista del VECINO) y `/panel/gas/pagos/nuevo` con pago por cuota única, comprobante opcional privado y tarjeta en `/panel`. RF-34 (pago al proveedor) se resuelve en la migración 22. Verificado con `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict`.

**Locales (20/12/2026):** migración 21 aplicada en remoto (RPC `fn_generar_cuotas_locales` y `fn_registrar_pago_local`, `SECURITY INVOKER`/`search_path=''`/solo `ADMIN`, vista `v_locales_reporte` `security_invoker` con `fecha_limite_pago` y desglose banco/efectivo). `/panel/locales` (ADMIN/CONTADOR) con tarjetas, aviso de contratos (RF-39), tablas de cuotas y pagos y generación de cuotas; `/panel/locales/pagos/nuevo` (ADMIN) con pago por cuota única y comprobante opcional; tarjeta en `/panel`; validación de contrato a 1 año en `saveLocal` de Padrón. `VECINO` sin acceso; `anon` 401 en vista y RPC. RF-38 y saldo de RF-40 se completaron en la migración 22. Verificado con `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` (`Locales Bs` 119790.84) y `check:supabase --strict`.

**Ingresos, egresos y conciliación (20/12/2026):** migración 22 aplicada en remoto (RPC `fn_registrar_egreso`, `fn_registrar_otro_ingreso`, `fn_registrar_movimiento_banco` y `fn_conciliar_movimiento`, idempotentes y solo `ADMIN`; vistas `v_finanzas_reporte` para RF-47 y `v_locales_saldo` para cerrar RF-40; `idempotency_key` en egresos/otros ingresos/movimientos y `saldo_banco` para RF-45). `/panel/egresos` (ADMIN/CONTADOR) con estado financiero, saldo de locales, gas proveedor vs recaudado (RF-34), egresos, otros ingresos y conciliación manual (RF-44); `/panel/egresos/nuevo`, `/panel/egresos/otros-ingresos/nuevo` y `/panel/egresos/movimientos/nuevo` (ADMIN); tarjeta en `/panel`. `anon` 401 en vistas y RPC. RF-46 y la conciliación por import CSV quedan diferidos. Verificado con `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict`.

**Cartelera (20/12/2026):** sin migración (reutiliza `anuncios`, su RLS y el bucket `anuncios`). Server Actions `guardarAnuncio`, `publicarAnuncio` y `archivarAnuncio` (Zod + `requireAdmin`, adjunto opcional con verificación de firma); `/panel/cartelera` con gestión (`ADMIN`), solo lectura (`CONTADOR`) y vista del vecino (`VECINO`, RF-11, adjunto por URL firmada); tarjeta funcional en `/panel`; sección "Cartelera" en el landing `/` (`force-dynamic`, últimos 5 publicados, solo texto). `anon` lee solo publicados por RLS y no puede escribir. RF-12 (recibo mensual adjunto) y RF-13 (correo) quedan diferidos. Verificado con `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict`.

**Averías (20/12/2026):** migración 23 aplicada en remoto (RPC `fn_cambiar_estado_incidencia`, `SECURITY INVOKER`/`search_path=''`/solo `ADMIN`, que actualiza estado/responsable e inserta el evento de bitácora en una transacción; y vista pública `v_incidencias_publicas` `security_barrier` sin datos del reportante para RF-17). `src/lib/incidencias.ts` y `actions.ts` (`reportarIncidencia` con foto opcional verificada en `fotos-averias/{auth_uid}/...` y `cambiarEstadoIncidencia`). `/panel/averias` con reporte del `VECINO`, gestión del `ADMIN` (estado libre, responsable e historial) y solo lectura del `CONTADOR`; tarjeta en `/panel` y sección de incidencias en el landing `/`. `anon` lee la vista pública y no obtiene filas de `incidencias` ni puede escribir. RF-18 (notificación) diferido. Verificado con `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict`.

**Reportes y exportación (20/12/2026):** sin migración (reutiliza `v_relacion_cobranza`, `v_finanzas_reporte` y `pagos`). `/panel/reportes` (ADMIN/CONTADOR) con relación de cobranza + totales y cierres por clasificación (RF-48), estado de cuenta por apartamento con histórico y movimientos (RF-49) e ingresos/egresos por cuenta (RF-50). Exportación `.xlsx` (`write-excel-file`, tras retirar `exceljs`; `npm audit` 0) y `.pdf` (`jspdf` + `jspdf-autotable`) mediante `/api/reportes/cobranza`, `/api/reportes/finanzas` y `/api/reportes/apto` con guard `ADMIN`/`CONTADOR`; tarjeta en `/panel`. RF-52 (tablero) diferido. Verificado con `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict`; librerías probadas en Node.

**Mensajes y notas (20/12/2026):** migración 24 aplicada en remoto con `periodos.observacion` y las políticas `notas_apto_contador_select` (solo lectura) y `notas_apto_vecino_insert` (mensaje interno del vecino en su propio apartamento, `visible_vecino = false`). `src/lib/notas.ts` y `src/app/panel/notas/actions.ts` (`guardarNota`, `eliminarNota`, `enviarMensajeVecino`, `guardarObservacionPeriodo`). `/panel/notas` permite gestionar notas a `ADMIN`, lectura a `CONTADOR` y al `VECINO` ver sus notas visibles y enviar mensajes; bloque de observación general del periodo en `/panel/cobranza` (editable por `ADMIN`, visible en el estado de cuenta del `VECINO`) y en la exportación RF-48 (`.xlsx`/`.pdf`); tarjeta en `/panel`. Pruebas SQL de RLS en rollback 14/14 OK; `db:push`, `db:types`, `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` correctos. Fase 5 MVP completa.

**Post Fase 5 — Fase A y B1/B2 (20/12/2026):** deuda técnica ejecutada: Vitest + Testing Library con 44 pruebas (`src/lib/__tests__` y `src/app/panel/cobranza/__tests__`), CI en `.github/workflows/ci.yml` (Node 22; `check:supabase --strict` comentado), `error.tsx`/`loading.tsx`/`not-found.tsx` globales y de panel, accesibilidad en `/`, `/login`, `/panel` y `/panel/cobranza` (skip link, `<main>`, `id` de observación y reduced-motion) y `supabase/tests/rls_mensajes_notas.sql` (14/14 en rollback remoto, sin dejar datos). Cierre operativo: script `scripts/provision-admin.mjs` (`provision:admin`, `--dry-run` probado) y runbook [`Siguiente-Paso-Operacion.md`](Siguiente-Paso-Operacion.md) (respaldo/restauración, rotación de claves, gestor de contraseñas, segundo admin y recuperación, región/límites Free, traspaso D-18/D-20 y decisión Pro/Leaked Password). `typecheck`, `lint` (0 errores), `build` (incluye `/_not-found`) y `validate` OK. Pendientes: acciones manuales del cierre operativo, B3/B4 y Fase C (RF-52/55/56/57).

| Documento | Estado | Descripción |
|---|---|---|
| [`LUMA.md`](LUMA.md) | ✅ Canónico | Alcance, requisitos, 52 preguntas, decisiones D-01 a D-25, arquitectura, modelo de datos y plan |
| [`Elicitacion.md`](Elicitacion.md) | 📚 Fuente | Fuentes, actores, hallazgos por dominio, reglas de negocio, cuadres aritméticos, gaps |
| [`Requisitos Funcionales .md`](<Requisitos Funcionales .md>) | ✅ Creado | 54 RF + 21 RNF organizados en 10 módulos, con trazabilidad |
| [`Alcance.md`](Alcance.md) | ✅ Creado | Alcance funcional y de datos, exclusiones, supuestos, dependencias, éxito |
| [`Preguntas y Dudas.md`](<Preguntas y Dudas.md>) | ✅ Consolidado | 52 preguntas + V-01 a V-10; sin bloqueantes para modelar (P-40 bloquea publicar morosos) |
| [`Implementaciones.md`](Implementaciones.md) | ✅ Vigente | Estado técnico consolidado de fases 3 y 4, auth, verificaciones y riesgos |
| [`Siguiente-Paso-E2E-Auth-Storage.md`](Siguiente-Paso-E2E-Auth-Storage.md) | ✅ Completado | Runbook E2E de auth y Storage RLS ejecutado (4.1–4.9) |
| [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) | ✅ Completado | Runbook de Vercel ejecutado (17/12/2026); evidencia V1–V9 y URL/commit |
| [`Siguiente-Paso-Mensajes-Notas.md`](Siguiente-Paso-Mensajes-Notas.md) | ✅ Ejecutado | Plan y resultado del módulo de mensajes y notas (migración 24, 20/12/2026) |
| [`Implementacion-2026-11-16.md`](Implementacion-2026-11-16.md) | 📚 Histórico | Base 2026 congelada, validador sin errores y repo versionado |
| [`Implementacion-Fase-4.md`](Implementacion-Fase-4.md) | 📚 Histórico | Scaffold Next.js 16, migraciones Supabase, RLS, importador y verificador |
| [`Pendientes.md`](Pendientes.md) | 🔜 Tablero | Pendientes manuales, datos faltantes y deuda técnica priorizada |
| `documentacion/data/` + `documentacion/scripts/` | ✅ Congelado | 101 aptos, cobranza junio, gas, locales y egresos; validador sin errores (16/11/2026) |
| `Avance.md` | ✅ Este documento | Tablero de estado |

**Fuentes de entrada** (no modificadas): `documentacion/Docs/Notas/*` (anteproyecto, reunión día 1, notas raw) y `documentacion/Docs/Scaneos/Reunion 19-08/*` (7 reportes administrativos y 1 nota manuscrita).

---

## 2. Qué es el sistema (consolidado)

Una **aplicación web responsive** que reemplaza el manejo manual en Excel y los grupos de WhatsApp de la Torre 4, con dos grandes bloques:

1. **Gestión comunicacional e incidencias**: cartelera digital (anuncios, normativas, recibos) y reporte de averías con estados y seguimiento.
2. **Gestión financiera y de cobranza** (el grueso real de los requisitos): cobranza de condominio por alícuota, cuota de gas aparte, locales comerciales con cuenta propia, verificación de comprobantes, histórico de saldos, impagos, ingresos/egresos y conciliación bancaria.

**Usuarios**: Junta/Administración · Propietarios titulares con cuenta · Inquilinos/contactos sin acceso · Locales comerciales sin login · Contador (solo lectura).

**Datos maestros (de los escaneos)**: Padrón de apartamentos (PB-x … 128, con/sin balcón), 5 locales (Peluquería 25 USD, Spa 40, Depósito 30, Repuestos Motos 50, Antena 60), 58 usuarios de gas, alícuotas 0,982140 % / 0,998545 %, cuentas Banco Del Sur `0157-0013-1337-1301-3013` y locales `0908`, correo oficial `admn.churuatatorre4@gmail.com`.

---

## 3. Alcance en una página (resumen de `Alcance.md`)

**Incluido (fase 1):** usuarios y roles · padrón · cartelera digital · averías · cobranza de condominio · cuota de gas · locales · ingresos/egresos y conciliación (parcial) · reportes y exportación · mensajes/notas/observaciones.

**Carga inicial:** histórico de pagos y saldos de junio 2026, más gas, locales, ingresos y egresos de julio 2026, desde los reportes Excel/JPG.

**Excluido:** pasarelas de pago, nómina/facturación, app nativa, telemetría de ascensores/cámaras, otras torres, facturación por consumo de agua/gas, reservas de áreas, asambleas electrónicas, reemplazo total de Excel.

**Supuestos clave:** la Junta entrega los Excel históricos y estados de cuenta; la cuota la define la Junta según egresos del mes; hay encuesta vecinal pendiente; hosting sin costo durante el proyecto.

---

## 4. Requisitos en una página (resumen de `Requisitos Funcionales .md`)

| Módulo | RF | Prioridad |
|---|---|---|
| A. Usuarios y acceso | RF-01 … RF-05 | M |
| B. Padrón | RF-06 … RF-09 | M |
| C. Cartelera digital | RF-10 … RF-13 | M/A |
| D. Reporte de averías | RF-14 … RF-18 | M/A |
| E. Cobranza de condominio | RF-19 … RF-30 | M (núcleo) |
| F. Cuota de gas | RF-31 … RF-35 | M |
| G. Locales comerciales | RF-36 … RF-40 | M/A |
| H. Ingresos/egresos y conciliación | RF-41 … RF-47 | M/A |
| I. Reportes y consultas | RF-48 … RF-52 | M/A |
| J. Mensajes, notas y observaciones | RF-53 … RF-54 | M |

**No funcionales destacados:** mobile-first (RNF-01), interfaz en español sin conocimientos técnicos (RNF-02), disponibilidad 99 % (RNF-04), < 3 s en móvil (RNF-05), seguridad/roles (RNF-07/08), respaldos (RNF-13), **reproducir los cuadres de los reportes Excel** (RNF-14), manual de usuario y capacitación (RNF-20).

---

## 5. Reglas de negocio confirmadas (resumen de `Elicitacion.md` §6)

1. Condominio y gas son cobros **separados**; el agua no llega a todos los apartamentos.
2. La cuota de condominio **varía cada mes** = alícuota del apartamento × egresos del mes *(hipótesis verificada aritméticamente, pendiente de confirmación — P-02)*.
3. Cada pago guarda **su propia tasa BCV** (depósitos entre 633 y 755 Bs/$ en julio 2026).
4. Saldos negativos, **extemporáneos**, **abonos en cuotas**, **pagos adelantados** y **descuentos por servicios** son escenarios reales y recurrentes.
5. Locales: ingresos a **cuenta propia (eventos)**, jamás en el recibo de condominio.
6. Todo movimiento interno debe **conciliarse** con el estado de cuenta bancario; el saldo real es el de la **última fila**.
7. Pagos devueltos, referencias sin fecha y transferencias por cuentas personales de administradores **requieren flujo de validación**.

### Cuadres financieros verificados (base de cualquier módulo)

| Conjunto | Resultado |
|---|---|
| Cobranza junio: 753.635,90 = 669.329,54 (banco) + 6.500 (efectivo) + 6.333,60 (cruce) + 71.472,76 (extemporáneo) | ✔ |
| Gas julio: 223.512,85 = 214.822,82 (banco) + 4.300 (efectivo) + 4.390,03 (cta/cobrar) | ✔ |
| Ingresos julio: 50.861,41 + 669.329,54 + 214.822,82 + 119.790,84 = 1.054.804,61 | ✔ |
| Alícuota: 1.088,03 USD × 0,982140 % = 10,69 · × 0,998545 % = 10,86 | ✔ |
| Dos reportes de egresos (995.391,42 Bs vs ≈ 709.599,72 Bs) | ✘ pendiente (P-07) |

---

## 6. Decisiones abiertas críticas

> **Actualizado en [`LUMA.md`](LUMA.md) §8 y §9.** Ya no hay bloqueantes para modelar o implementar. Quedan 3 reglas provisionales (P-02, P-07, P-08), 2 condicionales (P-09, P-13) y 8 abiertas no bloqueantes (P-06, P-11, P-23, P-25, P-26, P-31, P-33, P-40). La tabla siguiente es histórica.

| # | Pregunta | Bloquea |
|---|---|---|
| P-01 | Padrón real de apartamentos (96 vs lista hasta 128) | Modelo de datos |
| P-02 | Regla oficial de cálculo de la cuota (alícuota × egresos) | Módulo de cobranza |
| P-07 | Reporte de egresos oficial y diferencias entre los dos | Conciliación y reportes |
| P-08 | Significado de saldo negativo (crédito vs arrastre) | Saldos/histórico |
| P-12 | Tasa por pago vs tasa promedio mensual | Conversión Bs/USD |
| P-14/P-15/P-16 | Fecha límite, validación de capturas sin fecha y pagos fuera de plazo | Flujo de pagos |
| P-20/P-24 | Cuota de gas: fija 6,40 USD vs facturación por litros | Módulo de gas |
| P-35/P-36 | Identidad de los vecinos y usuarios por apartamento | Resuelta: usuario de apartamento, no cédula (19/11/2026) |
| P-43/P-44 | Stack tecnológico y hosting (no definidos en ningún doc) | Desarrollo |
| P-51 | Orden real de módulos: ¿histórico financiero primero? | Cronograma |

**Total: 52 preguntas — 23 🔴 bloqueantes, 25 🟡 importantes, 4 🔵 futuro.**

---

## 7. Cronograma vs. plan de trabajo

| Sem. | Plan (F3) | Estado |
|---|---|---|
| 1 (13–17/07) | Reunión inicial con la Junta | ✅ Realizada (acta 19/08/2026) |
| 2 (20–24/07) | Encuesta vecinal | ⚠️ No confirmada (P-49) |
| 3 (27–31/07) | **Levantamiento de requerimientos y especificación** | ✅ **Este avance** |
| 4 (03–07/08) | Modelado E-R y arquitectura | ⬜ Siguiente (requiere respuestas 🔴) |
| 5 (10–14/08) | Prototipos visuales mobile | ⬜ |
| 6 (17–21/08) | Usuarios, BD y autenticación | ⬜ |
| 7 (24–28/08) | Cartelera digital | ⬜ |
| 8 (31/08–04/09) | Reporte de averías | ⬜ |
| 9 (07–11/09) | Control de pagos | ⬜ |
| 10–11 (14–25/09) | Integración, pruebas de caja negra, correcciones | ⬜ |
| 12 (28/09–02/10) | Despliegue en servidor | ⬜ |
| 13 (05–09/10) | Carga de datos iniciales y piloto | ⬜ |
| 14 (12–16/10) | Manual rápido de usuario | ⬜ |
| 15 (19–23/10) | Entrega formal y carta de culminación | ⬜ |

> **Observación (16/11/2026):** la ventana académica 03/07–30/10/2026 ya venció y el software aún no se ha implementado; hay que replantear las fechas con los asesores conservando las dependencias de `LUMA.md` §13. La base 2026 ya está congelada y validada (Fase 3).

---

## 8. Próximos pasos

1. Replantear el cronograma con los asesores: la ventana 03/07–30/10/2026 ya venció.
2. ✅ Scaffold técnico (Fase 4): Next.js 16 + TypeScript + Material UI v9 en la raíz.
3. ✅ Proyecto Supabase vinculado, `npm run db:push` y `db:types` ejecutados; 24 migraciones con RLS, vistas con `security_invoker`, auditoría, hardening de Advisors, `v_mi_estado_cuenta`, registro/aplicación de pagos, gas, locales, egresos/conciliación, cartelera, averías, reportes/exportación y mensajes/notas (20/12/2026).
4. ✅ `npm run seed` idempotente y `npm run verify` OK (V-01/V-03 toleradas). Admin inicial y 101 cuentas vecinales creados.
5. ✅ E2E de auth 4.1–4.9 completado con `apto11` (onboarding, recuperación, reset, rate limit y limpieza); Storage 32/32.
6. ✅ Desplegar en Vercel siguiendo [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md); variables en Production/Preview/Development, `/api/health` 200 con `db: "ok"` y cron diario verificado (17/12/2026; Fase 4 técnica cerrada).
7. ✅ **Primera tarea de Fase 5:** hardening SQL (migración 17) aplicado el 20/12/2026 — `search_path` de `fn_set_updated_at` y revocación de `EXECUTE` según mínimo privilegio; privilegios, `check:supabase --strict` y Advisors verificados (Security 0 ERROR, 5 WARN, 2 INFO).
8. ✅ **Cobranza solo lectura:** migración 18 y `/panel/cobranza` para `ADMIN`/`CONTADOR`/`VECINO`; privacidad de `v_mi_estado_cuenta`, build y RLS verificados.
9. ✅ **Registro/aplicación de pagos de condominio:** migración 19, RPC atómica, triggers de validación/sincronización, ruta `/panel/cobranza/pagos/nuevo` y pruebas SQL/UI; `typecheck`, `lint`, `build`, `verify` y `check:supabase --strict` correctos.
10. ✅ **Padrón y usuarios:** `/panel/padron` para `ADMIN` con CRUD de apartamentos, personas, vínculos y locales, y activación de cuentas; RLS y build verificados.
11. ✅ **Gas y Locales:** migraciones 20 y 21 aplicadas el 20/12/2026 con RPC, vistas, rutas `/panel/gas`, `/panel/gas/pagos/nuevo`, `/panel/locales` y `/panel/locales/pagos/nuevo`, tarjetas en `/panel` y verificación completa.
12. ✅ **Ingresos, egresos y conciliación:** migración 22 aplicada el 20/12/2026 con RPC de egresos/otros ingresos/movimientos/conciliación manual, vistas `v_finanzas_reporte` y `v_locales_saldo`, ruta `/panel/egresos` y subrutas, tarjeta en `/panel` y verificación completa; RF-34, RF-38 y saldo de RF-40 resueltos; RF-46 e import CSV diferidos.
13. ✅ **Cartelera:** `/panel/cartelera` (ADMIN/CONTADOR/VECINO), Server Actions de crear/editar/publicar/archivar con adjunto opcional, tarjeta en `/panel` y sección de anuncios publicados en el landing `/`; RF-12 y RF-13 diferidos.
14. ✅ **Averías:** migración 23 aplicada el 20/12/2026 con RPC de cambio de estado + bitácora y vista pública `v_incidencias_publicas` (RF-17), `/panel/averias` (reporte del vecino con foto, gestión del admin, lectura del contador), tarjeta en `/panel` y sección en el landing `/`; RF-18 diferido.
15. ✅ **Reportes y exportación:** `/panel/reportes` (ADMIN/CONTADOR) con RF-48/49/50 y endpoints `/api/reportes/cobranza|/finanzas|/apto` que exportan Excel y PDF; RF-52 diferido.
16. Cargar `personas.csv`, los 3 aptos de gas y el apto 67 cuando la Junta entregue esos datos (V-02, V-03, V-05).
17. ✅ **Mensajes y notas:** migración 24 aplicada el 20/12/2026 con `periodos.observacion`, políticas de `CONTADOR` y de mensaje del vecino, `/panel/notas` (`ADMIN`/`CONTADOR`/`VECINO`), observación general en `/panel/cobranza` y en la exportación RF-48, tarjeta en `/panel` y RLS verificada en rollback. Fase 5 MVP completa.
18. Ejecutar el mes de operación en paralelo con Excel y el traspaso de cuentas (D-18, D-20); cerrar antes del piloto la operación pendiente (respaldo restaurado, segundo admin, credenciales en gestor) y crear la cuenta `CONTADOR` real cuando la Junta entregue los datos.
