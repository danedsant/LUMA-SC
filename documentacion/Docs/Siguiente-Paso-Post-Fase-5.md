# Plan — Después de Fase 5 (cierre operativo, datos, calidad y RF diferidos)

> Plan de trabajo posterior al cierre del MVP de Fase 5 (20/12/2026). Cubre los cuatro frentes confirmados: cierre operativo, datos faltantes, deuda técnica/calidad y los RF diferidos (RF-52, RF-55, RF-56 y RF-57).

| Campo | Valor |
|---|---|
| Fecha | 20/12/2026 |
| Estado | En ejecución — Fase A y B1/B2 ejecutadas (20/12/2026); Fase B manual, B3/B4 y Fase C pendientes |
| Alcance | Cierre operativo y datos faltantes · Deuda técnica y calidad · RF-52, RF-55, RF-56 y RF-57 |
| Referencias | [`Pendientes.md`](Pendientes.md) §1.6, §2 y §4 · [`Implementaciones.md`](Implementaciones.md) · [`Checklist.md`](Checklist.md) §1.6 · [`LUMA.md`](LUMA.md) §13 |
| Regla | Nada de datos personales ni claves en el repo |

---

## 1. Contexto

La **Fase 5 MVP está completa** (20/12/2026): Cobranza (migraciones 18 y 19), Padrón y usuarios, Gas (20), Locales (21), Ingresos/egresos/conciliación (22), Cartelera, Averías (23), Reportes y exportación y Mensajes y notas (24). Hay 24 migraciones aplicadas en remoto y `verify` cierra con 0 fallos (V-01/V-03 toleradas).

Lo que queda se agrupa en:

1. **Cierre operativo** que bloquea el piloto (Fase 6): respaldo restaurado, segundo administrador, credenciales en gestor, cuenta `CONTADOR` real y documentación de traspaso.
2. **Datos faltantes** de la Junta/contadora (V-01, V-02, V-03, V-05, V-06) y la regla de extemporaneidad con `fecha_limite` nula (P-14/P-15/P-16).
3. **Deuda técnica y calidad**: pruebas automatizadas, CI, estados de error/carga, accesibilidad y pruebas SQL versionadas.
4. **RF diferidos**: RF-52 (tablero resumen), RF-55 (cuotas especiales), RF-56 (movimientos internos) y RF-57 (bandeja de pagos sin asignar).

## 2. Decisiones confirmadas

| # | Decisión |
|---|---|
| D1 | Se abordan los cuatro frentes: cierre operativo, datos faltantes, deuda técnica y RF diferidos. |
| D2 | Se implementan **todos** los RF diferidos: RF-52, RF-55, RF-56 y RF-57. |
| D3 | El CI se configura **sin `check:supabase --strict`** por ahora (se deja condicional/comentado hasta cargar los secrets del repo). |
| D4 | El modelo ya existente se reutiliza: `cuotas_especiales`, `pago_aplicaciones.cuota_especial_id` y el enum `concepto_pago` (`especial`); `movimientos_banco` existe para RF-57. |

## 3. Fase A — Deuda técnica y calidad (código)

### A1. Pruebas automatizadas (Vitest + Testing Library)

- **Dependencias de desarrollo:** `vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom` (y `@vitejs/plugin-react` si hace falta para TSX).
- **Configuración:** `vitest.config.ts` (alias `@` → `src`, `environment: "jsdom"`, `setupFiles: ["./src/test/setup.ts"]` con `@testing-library/jest-dom`).
- **Scripts** en `package.json`: `"test": "vitest run"` y `"test:watch": "vitest"`.
- **Pruebas de helpers puros (sin BD):**
  - `src/lib/__tests__/reportes.test.ts`: `cierresCobranza`, `resumenRelacion`, `resumenFinanzas`, `round2`, `num`.
  - `src/lib/__tests__/cobranza-pagos.test.ts`: `calcUsdCents`, `parseUsdCents`, `parseMontoBsCents`, `parseTasaBcvUnits`, `parseReferencias`, `fechaHoyCaracas`.
  - `src/lib/__tests__/format.test.ts`: `formatBs`, `formatUsd`, `formatDate`, `formatDateTime`.
  - `src/lib/__tests__/notas.test.ts`: `filtrarNotas`, `ordenarNotasPorFecha`, `etiquetaVisibilidadNota`.
  - `src/lib/__tests__/locales.test.ts`: `estadoContrato`, `contratoExcedeUnAnio`, `pagoVencido`, `resumenLocales`.
- **Al menos un test de componente** con Testing Library sobre un componente presentacional sin red (p. ej. un formulario simple o una tarjeta).
- Evitar `globals: true` o declarar los tipos para no romper `typecheck`.

### A2. CI en GitHub Actions

- Crear `.github/workflows/ci.yml` con `push`/`pull_request` sobre `main`, Node 22 (`.nvmrc`) y `npm ci`.
- Pasos: `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test`, `npm run validate`.
- `check:supabase --strict` **no se ejecuta todavía**: se deja como paso comentado o condicionado a la existencia de los secrets (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`).
- Verificar que `next build` funcione en CI sin `.env` (todas las páginas son dinámicas); si requiere variables, usar placeholders no secretos.

### A3. Estados de error, carga y no encontrado

- Globales: `src/app/error.tsx` (client, con `reset`), `src/app/loading.tsx` y `src/app/not-found.tsx`.
- En el panel: `src/app/panel/loading.tsx` y `src/app/panel/error.tsx`.
- Estilo MUI coherente con el panel, mobile-first y accesible.

### A4. Accesibilidad

- Auditar con la skill `accessibility`: landing `/`, `/login`, `/panel` y `/panel/cobranza`.
- Corregir foco, orden de tabulación, contraste, etiquetas de formularios y mensajes de error.
- Revalidar con `lint` y `build`.

### A5. Pruebas SQL de RLS versionadas

- Crear `supabase/tests/` y versionar la prueba de rollback de mensajes y notas (`rls_mensajes_notas.sql`).
- Documentar cómo ejecutarla contra remoto con `supabase db query --remote --yes --file ...` (recuerda: siempre en `begin ... rollback`).
- Ampliar la carpeta con pruebas RLS de otros módulos cuando se incorporen los RF nuevos.

## 4. Fase B — Cierre operativo y datos faltantes

### B1. Segundo administrador

- Nuevo `scripts/provision-admin.mjs` con el patrón de `scripts/provision-contador.mjs` (service role + Auth admin + `perfiles` con rol `ADMIN`), con `--usuario`, `--dry-run` y salida de credencial temporal a `documentacion/data/personal/` (gitignored).
- **Manual (Daniel):** ejecutarlo y documentar la recuperación del segundo admin.

### B2. Runbook operativo

- Crear `documentacion/Docs/Siguiente-Paso-Operacion.md` con:
  - Respaldo → restauración de prueba en un proyecto/entorno aparte.
  - Rotación de claves y procedimiento ante exposición.
  - Paso de credenciales a un gestor de contraseñas y borrado de `documentacion/data/personal/`.
  - Región de Supabase, límites del plan Free y traspaso final (D-18/D-20).
  - Decisión sobre Supabase Pro para activar Leaked Password Protection.

### B3. Kit de datos para la Junta

- Preparar una entrega concreta para la Junta/contadora:
  - **V-01:** criterio del corte banco/extemporáneo (11.255,68 Bs).
  - **V-02:** cobranza del apto 67.
  - **V-03:** las 3 cuotas de gas faltantes (`gas_julio.csv`).
  - **V-05:** `personas.csv` (cédulas y nombres) usando `personas.example.csv` como plantilla.
  - **V-06:** decisión sobre datos de contacto y consentimiento.
- Borrador de la **regla de extemporaneidad** (P-14/P-15/P-16): opciones y fallback recomendado si la Junta decide aplicarlo con `fecha_limite` nula.
- Una vez recibidos los datos: aplicarlos en local, `npm run validate`, `npm run seed` (idempotente) y `npm run verify`.

### B4. Cuenta `CONTADOR` real

- Cuando la Junta entregue los datos de la contadora: `npm run provision:contador -- --usuario=<usuario>` y verificar solo lectura.
- **Manual (Daniel):** entregar credenciales por canal privado.

## 5. Fase C — RF diferidos (migraciones + RPC + UI)

Numeración de migraciones: la última aplicada es `20261221000500_mensajes_notas.sql`; las nuevas se numeran desde `20261222000100`.

### C1. RF-52 — Tablero resumen (sin migración)

- **Objetivo:** tablero de KPIs para la Junta: recaudación del periodo, morosidad e incidencias abiertas.
- **Datos (solo lectura, reutilizando vistas):** `v_finanzas_reporte`, `v_relacion_cobranza`, `v_morosos`, `incidencias` (conteo por estado) y `v_conciliacion`.
- **UI:** nueva ruta `/panel/tablero` (`ADMIN`/`CONTADOR`) con tarjetas de indicadores y enlaces a los módulos; tarjeta en `/panel`.
- **Librería:** `src/lib/tablero.ts` con helpers puros y test en Fase A.

### C2. RF-55 — Cuotas especiales (migración `20261222000100_cuotas_especiales.sql`)

- **Modelo existente:** `cuotas_especiales (apto_id, periodo_id, concepto, monto_usd, aprobado_por, motivo, estado)`; `pago_aplicaciones.cuota_especial_id`; enum `concepto_pago` ya incluye `especial`; RLS existente (admin all, contador select, vecino select propio).
- **Decisión de implementación:** derivar `pagado_usd`/`pendiente_usd` de `pago_aplicaciones` mediante vista y actualizar `estado` en la RPC (sin agregar columna `pagado_usd` a la tabla).
- **RPC (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`):**
  - `fn_registrar_cuota_especial` (crear/editar por `apto_id`, `periodo_id`, `concepto`; valida monto, aprobador y motivo).
  - `fn_registrar_pago_especial` (pago con `concepto='especial'`, una aplicación a `cuota_especial_id`, idempotencia por clave/hash, comprobante opcional privado; actualiza `estado` a `parcial`/`pagada`).
- **Vista:** `v_cuotas_especiales_reporte` (`security_invoker`) con apto, periodo, concepto, monto, pagado, pendiente y estado.
- **UI:** `/panel/especiales` (`ADMIN` gestiona, `CONTADOR` solo lectura) y `/panel/especiales/pagos/nuevo` (`ADMIN`); tarjeta en `/panel`. Mostrar las cuotas propias al `VECINO` en `/panel/cobranza` (la RLS ya lo permite) si el tiempo alcanza.

### C3. RF-56 — Movimientos internos (migración `20261222000200_movimientos_internos.sql`)

- **Objetivo:** registrar movimientos internos (p. ej. compra de divisa) sin afectar el recibo de condominio.
- **Decisión propuesta:** crear tabla `movimientos_internos` (cuenta, fecha, descripción, monto Bs, tasa, monto USD, tipo, referencia, `idempotency_key`) con RLS (admin all, contador select) en lugar de sobrecargar `movimientos_banco`.
- **RPC:** `fn_registrar_movimiento_interno` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, idempotente por clave).
- **Vista:** `v_movimientos_internos` (`security_invoker`).
- **UI:** sección/ruta de finanzas (p. ej. `/panel/egresos/internos/nuevo` y listado en `/panel/egresos` o una tarjeta en `/panel`); `CONTADOR` solo lectura. No altera recibos, egresos ni otros ingresos.

### C4. RF-57 — Bandeja de pagos sin asignar (sin migración, sobre lo existente)

- **Objetivo:** bandeja de pagos bancarios sin asignar para referencias no reportadas (ej. Ref. 668374).
- **Base existente:** `movimientos_banco` (`pago_id` nulo = sin conciliar, `referencia`, `origen`) y la RPC existente `fn_conciliar_movimiento`; el enum `estado_pago` ya incluye `sin_asignar`.
- **UI:** ruta/sección `/panel/egresos/sin-asignar` (`ADMIN`/`CONTADOR`) que lista movimientos con `pago_id is null` (filtrables por cuenta/referencia) y permite vincularlos a un pago con `fn_conciliar_movimiento` (reutilizando `src/app/panel/egresos/actions.ts`). Si hace falta, vista `v_pagos_sin_asignar` (`security_invoker`) sobre `movimientos_banco`.

## 6. Orden de ejecución

1. **Fase A** (A1–A5): pruebas, CI, error/loading/not-found, accesibilidad y `supabase/tests/` versionadas.
2. **Fase B** (B1–B4): script de segundo admin, runbook operativo y kit de datos; lo manual en paralelo.
3. **Fase C** (C1–C4): RF-52, RF-55, RF-56 y RF-57, cada uno con migración → `db:push` → `db:types` → librería → Server Actions → UI → RLS → verificaciones → docs.
4. **Fase 6:** piloto en paralelo con Excel y acta de validación (D-20) cuando el cierre operativo y los datos estén listos.
5. **Fase 7:** despliegue y traspaso de cuentas.

## 7. Verificación y criterios de aceptación

- **Fase A:** `npm run test` OK; CI en verde (`lint`, `typecheck`, `build`, `test`, `validate`); `error/loading/not-found` presentes y compilando; auditoría de accesibilidad con hallazgos corregidos; `supabase/tests/` versionado.
- **Fase B:** script de segundo admin probado en `--dry-run`; runbook revisado; kit de datos entregado; `validate`/`verify` OK tras cargar datos; cuenta `CONTADOR` real creada cuando lleguen los datos.
- **Fase C:** para cada RF: migración (si aplica) aplicada en remoto, `db:types` regenerado, `typecheck`, `lint` (0 errores), `build` con la ruta nueva, `verify` (0 fallos, V-01/V-03 toleradas), `check:supabase --strict` 0/0 y pruebas SQL de RLS en rollback; `anon` sin acceso a datos nuevos; `VECINO` solo lo propio; `CONTADOR` solo lectura; `ADMIN` gestión.
- **Documentación:** `Pendientes.md`, `Implementaciones.md`, `Checklist.md`, `Avance.md`, `LUMA.md` y este documento actualizados al cerrar cada frente.

## 8. Riesgos y decisiones abiertas

- **Datos de la Junta:** V-01/V-02/V-03/V-05/V-06 pueden retrasar el piloto; no bloquean la Fase A ni los RF diferidos.
- **Extemporaneidad con `fecha_limite` nula:** sin decisión de negocio, transferencias y pagos "otro" siguen clasificando en `banco`.
- **RF-56:** definir con la Junta qué movimientos internos se registran y si deben impactar algún reporte (por defecto, no afectan el recibo).
- **RF-57:** confirmar si la bandeja reutiliza movimientos existentes o si se alimenta desde el import del estado de cuenta.
- **CI sin Supabase:** el paso `check:supabase --strict` queda pendiente de los secrets del repositorio.
- **Operación manual:** respaldo restaurado, credenciales en gestor y segundo admin dependen de acciones en Supabase/Vercel/gestor de contraseñas.

## 9. Documentos a actualizar al cerrar

- [`Pendientes.md`](Pendientes.md) §0, §1.6, §2, §3, §4 y §8.
- [`Implementaciones.md`](Implementaciones.md) §1, §2, §4.1, §4.x, §7.2, §9 y §11.
- [`Checklist.md`](Checklist.md) §1.6, §6 y §7.
- [`Avance.md`](Avance.md).
- [`LUMA.md`](LUMA.md) §13.
- Este documento: pasar el estado a "Ejecutado" con la fecha y los resultados de cada fase.

---

## 10. Registro de ejecución (20/12/2026)

### Fase A — Ejecutada

- **A1:** Vitest + Testing Library (`vitest.config.mts`, `src/test/setup.ts`, scripts `test`/`test:watch`); 44 pruebas (puras de `format`, `cobranza-pagos`, `reportes`, `notas`, `locales` y componente `PeriodFilter`).
- **A2:** `.github/workflows/ci.yml` (Node 22; `lint`, `typecheck`, `build`, `test`, `validate`; `check:supabase --strict` comentado hasta cargar secrets).
- **A3:** `src/app/error.tsx`, `loading.tsx`, `not-found.tsx`, `panel/error.tsx` y `panel/loading.tsx` (MUI, mobile-first, `retry` de Next 16).
- **A4:** `SkipLink` y `<main id="contenido">` en `/`, `/panel` y `/panel/cobranza`; `id` en el campo de observación; `prefers-reduced-motion` en `globals.css`.
- **A5:** `supabase/tests/rls_mensajes_notas.sql` (14/14 OK en rollback remoto; comprobado que no deja datos ni cambios de esquema).
- **Verificación:** `npm run test` 44/44; `typecheck` OK; `lint` 0 errores (2 warnings preexistentes); `build` OK (incluye `/_not-found`); `validate` OK.

### Fase B — B1/B2 ejecutadas; manual y B3/B4 pendientes

- **B1:** `scripts/provision-admin.mjs` + `npm run provision:admin` (`--usuario`, `--dry-run`, `--password`); `--dry-run` probado (`aptoadmin2`).
- **B2:** [`Siguiente-Paso-Operacion.md`](Siguiente-Paso-Operacion.md) con respaldo/restauración, rotación de claves, gestor de contraseñas, segundo admin y recuperación, región/límites Free, traspaso D-18/D-20 y decisión Pro/Leaked Password.
- **Pendiente (Daniel):** ejecutar respaldo/restauración, crear segundo admin real, mover credenciales y borrar `documentacion/data/personal/`, registrar región/plan y decisión Pro; **B3** (kit de datos) y **B4** (`CONTADOR` real) cuando la Junta entregue los datos.

### Fase C — Pendiente

- **C1** RF-52, **C2** RF-55, **C3** RF-56 y **C4** RF-57 sin iniciar.
