# Plan — Módulo de Locales (Fase 5)

> Plan detallado del módulo de **Locales comerciales** (RF-36–RF-40), cuarto módulo de Fase 5 tras Cobranza, Padrón y Gas. Documento de planificación: no se ha ejecutado todavía.

| Campo | Valor |
|---|---|
| Fecha | 20/12/2026 |
| Estado | Ejecutado — RF-36/37/39 e ingresos de RF-40 implementados y verificados |
| Módulo | Locales comerciales (RF-36–RF-40) |
| Migración aplicada | 21 · `20261221000200_locales.sql` |
| Referencias | [`Pendientes.md`](Pendientes.md) §3 · [`LUMA.md`](LUMA.md) §6 · [`Implementaciones.md`](Implementaciones.md) §4.5 · [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) |
| Regla | Nada de datos personales ni claves en el repo |

---

## 1. Objetivo

Implementar la gestión de **locales comerciales** con cuenta propia (eventos), separada del recibo de condominio:

1. **RF-36:** registrar los ingresos de alquiler de locales en su cuenta propia, excluidos del recibo de condominio.
2. **RF-37:** registrar la cuota mensual por local en USD, su conversión a Bs, el encargado y el estado de adeudo.
3. **RF-39:** controlar el vencimiento de contratos (1 año) y el pago dentro de los primeros 5 días del mes.
4. **RF-40:** resumen mensual de ingresos de locales con saldo inicial y final (la parte de egresos se completa en el módulo de egresos/conciliación).

**Fuera de alcance de esta iteración (diferido):**

- **RF-38** (egresos de la cuenta de locales y su clasificación) y la parte de **egresos/saldo** de **RF-40**: dependen de la tabla `egresos` y del módulo de **Ingresos, egresos y conciliación** (RF-41–RF-47), donde también encaja el RF-34 (pago al proveedor de gas) diferido.
- Rol `R-LOC` (local comercial): eliminado del modelo (roles vigentes `ADMIN`, `VECINO`, `CONTADOR`). Los locales los gestiona `ADMIN`; `CONTADOR` consulta solo lectura.

## 2. Estado actual verificado

### 2.1 Esquema ya existente

- **`locales`** (migración `20261116000200_padron.sql`): `id`, `nombre` (único), `cuota_usd` (>= 0), `encargado`, `telefono`, `contrato_inicio`, `contrato_fin`, `activo`, `created_at`, `updated_at`.
- **`cuotas_locales`** (migración `20261116000300_finanzas.sql`): `id`, `local_id`, `periodo_id`, `monto_usd`, `monto_bs`, `pagado_usd`, `estado` (`estado_cuota`: `pendiente`/`parcial`/`pagada`/`exenta`/`cuenta_por_cobrar`), `created_at`, `updated_at`; `unique (local_id, periodo_id)`. **No tiene columna `clasificacion`.**
- **`pagos` / `pago_aplicaciones`** (migración `20261116000400_pagos.sql`): un pago de local usa `local_id`, `concepto = 'local'`, `periodo_id`, `monto_bs`, `tasa_bcv`, `monto_usd` (generado), `metodo`, `referencia`, `clasificacion`, `estado`, `comprobante_path`, `idempotency_key`, `detalles`; la aplicación usa `pago_aplicaciones.cuota_local_id`.
- **`egresos`**: `periodo_id`, `cuenta_origen` (`cuenta`: `condominio`/`locales`/`gas`), `imputado_a` (`imputacion_egreso`: `recibo_condominio`/`cuenta_locales`/`cuenta_gas`/`fuera_recibo`), entre otros. Base para RF-38 (diferido).
- **Vistas existentes:** `v_locales_mensual` (por periodo: `anio`, `mes`, `locales`, `total_usd`, `total_bs`, `pagado_usd`) con `security_invoker`.
- **RLS:** `locales` y `cuotas_locales` tienen `admin_all` y `contador_select`; `pagos`/`pago_aplicaciones` tienen `admin_all`, `contador_select` y `vecino_select` (este último no aplica a pagos de locales porque `apto_id` es nulo). Los locales no exponen datos a `VECINO`.

### 2.2 Datos seed (periodo 2026-07)

- **5 locales** en `locales`: PELUQUERIA (25 USD), SPA (40 USD), ANTENA (60 USD), REPUESTOS MOTOS (50 USD), DEPOSITO (30 USD).
- **5 cuotas** en `cuotas_locales` para 2026-07: 4 pagadas (Peluquería, Spa, Antena, Repuestos Motos) y DEPOSITO pendiente.
- **Pagos** `concepto = 'local'` con `pago_aplicaciones.cuota_local_id` para las 4 cuotas pagadas.
- **Cuadre esperado** (`expected-base-2026.json`): `locales.total_bs = 119790.84`; `verify` ya lo verifica en verde. Totales USD: 205,00 (175,00 pagado + 30,00 pendiente).
- El CRUD de locales (nombre, cuota USD, encargado, teléfono, contrato inicio/fin, activo) ya existe en `/panel/padron` (módulo Padrón y usuarios, 20/12/2026).

## 3. Decisiones propuestas (confirmar antes de ejecutar)

| # | Decisión | Recomendación |
|---|---|---|
| D1 | Alcance de la iteración | Implementar RF-36, RF-37, RF-39 y la parte de **ingresos** de RF-40; diferir RF-38 y la parte de egresos/saldo de RF-40 al módulo de egresos/conciliación (análogo al RF-34 diferido en Gas) |
| D2 | Flujo de pago | Pago por **cuota única** (un pago se aplica a la cuota de un local en un periodo), igual que Gas; sin distribución FIFO multi-cuota |
| D3 | Clasificación (banco/efectivo) | Derivarla de `pagos.clasificacion` en el reporte; no agregar columna a `cuotas_locales` |
| D4 | Vencimiento de pago (RF-39) | `fecha_limite_pago = make_date(anio, mes, 5)` (día 5 del mes del periodo); estado "vencida" si pendiente y hoy > fecha límite |
| D5 | Vencimiento de contrato (RF-39) | `contrato_fin` vencido si < hoy; "por vencer" si vence dentro de 60 días; sin fecha si `contrato_fin` es nula |
| D6 | Cuota del periodo | La cuota por defecto es `locales.cuota_usd` (editable en Padrón); la generación del periodo toma ese valor |

## 4. Diseño técnico

### 4.1 Migración SQL 21 — `20261221000200_locales.sql`

- **RPC `fn_generar_cuotas_locales(p_periodo_id uuid)`** → `integer` (creadas):
  - `SECURITY INVOKER`, `search_path = ''`, exige `public.is_admin()`.
  - Valida que el periodo exista y esté abierto.
  - Inserta en `cuotas_locales` una fila por cada local `activo = true` con `monto_usd = locales.cuota_usd`, `estado = 'pendiente'`, idempotente con `on conflict (local_id, periodo_id) do nothing`.
  - Devuelve el número de cuotas creadas.

- **RPC `fn_registrar_pago_local(...)`** → `jsonb`:
  - Firma: `p_idempotency_key text`, `p_local_id uuid`, `p_periodo_id uuid`, `p_monto_bs numeric`, `p_tasa_bcv numeric`, `p_fecha_pago date`, `p_metodo public.metodo_pago`, `p_referencia text`, `p_observacion text`, `p_confirmo_manual boolean`, `p_comprobante_path text`.
  - `SECURITY INVOKER`, `search_path = ''`, solo `ADMIN`; idempotencia por clave + hash de solicitud; `pg_advisory_xact_lock` por clave y por `(local_id, periodo_id)`.
  - Métodos permitidos: `transferencia` (→ clasificación `banco`, exige referencia) y `efectivo` (→ clasificación `efectivo`, exige confirmación manual y observación).
  - Valida: local existe, periodo existe y está abierto, cuota local del periodo existe, monto USD > 0, no excede el pendiente de la cuota.
  - Inserta el pago (`concepto = 'local'`, `local_id`, `estado = 'validado'`, `detalles` con hash/observación) y la aplicación (`cuota_local_id`, `monto_usd`).
  - Actualiza `cuotas_locales`: `pagado_usd = round(pagado_usd + monto_usd, 2)`, `monto_bs = round(monto_bs + p_monto_bs, 2)`, `estado = 'pagada'` si queda cubierta o `'parcial'` si no.
  - Comprobante opcional en bucket privado `comprobantes` (ruta `{local_id}/{clave}-{hash}.ext`, igual que Gas/Cobranza; el patrón de ruta acepta `local_id`).

- **Vista `v_locales_reporte`** (`security_invoker = true`):
  - Base `cuotas_locales` ⋈ `locales` ⋈ `periodos`.
  - Columnas: `periodo_id`, `anio`, `mes`, `local_id`, `local_nombre`, `encargado`, `contrato_inicio`, `contrato_fin`, `cuota_usd`, `monto_bs`, `pagado_usd`, `pendiente_usd = round(monto_usd - pagado_usd, 2)`, `estado`, `fecha_limite_pago = make_date(anio, mes, 5)`, `pagado_banco_bs`, `pagado_efectivo_bs` (subconsultas sobre `pagos`/`pago_aplicaciones` con `concepto = 'local'`).
  - `revoke all` de `public`/`anon`/`authenticated`; `grant select` a `authenticated`. La RLS de las tablas base filtra por rol (`ADMIN`/`CONTADOR`).

- **Permisos**: `revoke all` de `public`/`anon` en las dos RPC; `grant execute` a `authenticated` (mismo patrón que migración 20).

### 4.2 Tipos y librería

- `npm run db:types` tras la migración.
- `src/lib/locales.ts`: tipos (`LocalReporteRow`, `PagoLocalRow`, `PeriodoLocalOption`, `CuotaLocalPendiente`), etiquetas (`ESTADO_CUOTA_LABELS`, clasificación), `resumenLocales` (total/pagado/pendiente en USD y Bs, banco/efectivo), helpers de contrato (`estadoContrato(fin, hoy)` → `vigente`/`por_vencer`/`vencido`/`sin_fecha`) y de vencimiento de pago (`pagoVencido(estado, fechaLimite, hoy)`).

### 4.3 Acciones (Server Actions con Zod)

`src/app/panel/locales/actions.ts`:
- `generarCuotasLocales(formData)` — `requireAdmin`, llama `fn_generar_cuotas_locales`, `revalidatePath` y redirige con aviso.
- `registrarPagoLocal(prevState, formData)` — patrón de Gas/Cobranza: Zod, parseo de monto/tasa con `src/lib/cobranza-pagos.ts`, subida opcional de comprobante con verificación de firma, llamada a `fn_registrar_pago_local`, limpieza del comprobante si falla la RPC y redirección con aviso (creado/idempotente).

### 4.4 UI (Material UI v9, mobile-first)

- **`/panel/locales`** (solo `ADMIN` y `CONTADOR`; `VECINO` redirige a `/panel`):
  - Cabecera con filtro de periodo (`/panel/locales?periodo=`), botón "Registrar pago de local" (`ADMIN`).
  - Tarjetas resumen: locales/cuotas, total cuota USD (con Bs), recaudado (banco/efectivo) y pendiente.
  - Aviso de contratos: locales con contrato vencido o por vencer (RF-39).
  - Card "Cuotas de locales del periodo": tabla desde `v_locales_reporte` (local, encargado, cuota USD, pagado USD, pendiente USD, monto Bs, estado, contrato, límite de pago/vencimiento).
  - Botón "Generar cuotas de locales" (form action, `ADMIN`) cuando hay periodo seleccionado.
  - Card "Pagos de locales registrados": tabla desde `pagos` con `concepto = 'local'` del periodo (fecha, local, método, referencia, montos USD/Bs, tasa, clasificación, estado).
- **`/panel/locales/pagos/nuevo`** (solo `ADMIN`):
  - Selects de periodo y local (con cuota pendiente), monto Bs, tasa BCV, fecha, método (transferencia/efectivo), referencia/observación, confirmación manual para efectivo, comprobante opcional.
  - Muestra la cuota seleccionada (cuota, pagado, pendiente) y bloquea si el monto USD excede el pendiente.
- **`/panel/page.tsx`**: tarjeta "Locales" para `ADMIN`/`CONTADOR` (no para `VECINO`) hacia `/panel/locales`.

### 4.5 Validación de contrato en Padrón (opcional, RF-39)

- En `saveLocal` de `/panel/padron`, advertir/validar si `contrato_fin` está a más de un año de `contrato_inicio` o si el contrato está vencido; el CRUD de locales ya vive en `/panel/padron`.

## 5. Orden de ejecución

1. Migración 21 (`20261221000200_locales.sql`) → `npx supabase db push --remote --yes` → `npm run db:types`.
2. `src/lib/locales.ts`.
3. `src/app/panel/locales/actions.ts` y componentes de UI (`/panel/locales`, `/panel/locales/pagos/nuevo`) + tarjeta en `/panel`.
4. (Opcional) aviso de contrato en `saveLocal` de Padrón.
5. Verificación (`typecheck`, `lint`, `build`, `verify`, `check:supabase --strict`) y prueba manual.
6. Actualizar `Pendientes.md`, `Implementaciones.md`, `Checklist.md`, `Avance.md` y este documento.

## 6. Verificación y criterios de aceptación

- Migración 21 aplicada en remoto; `db:types` regenerado con las RPC y `v_locales_reporte`.
- `npm run typecheck` OK; `npm run lint` 0 errores (2 warnings preexistentes); `npm run build` OK incluyendo `/panel/locales` y `/panel/locales/pagos/nuevo`.
- `npm run verify` con 0 fallos y 2 advertencias toleradas (V-01, V-03); `Locales (Bs): 119790.84` en verde.
- `npm run check:supabase -- --strict` 0 errores / 0 advertencias.
- Prueba manual documentada: periodo 2026-07 con 5 cuotas; registrar un pago de prueba a DEPOSITO (30 USD) en un entorno sin afectar el cuadre esperado, o verificar la generación idempotente y el reporte; validar que los totales coinciden con `expected-base-2026.json`.
- RLS: `VECINO` sin acceso a locales; `CONTADOR` solo lectura; `ADMIN` gestiona.
- Avisos: la RPC es `SECURITY INVOKER` con `EXECUTE` acotado y la vista es `security_invoker`; reconsultar Advisors si el plan lo permite.

## 7. Riesgos y pendientes

- **RF-38 y egresos de RF-40 diferidos**: sin egresos de locales, el "saldo inicial/final" del resumen no se puede cerrar; queda para el módulo de egresos/conciliación (junto con RF-34 de gas).
- **Zona horaria**: usar `America/Caracas` para fechas de pago y vencimientos, igual que Cobranza/Gas.
- **Vencimiento de pago**: la regla "primeros 5 días del mes" debe confirmarse con la Junta; el plan la modela como día 5 del mes del periodo (D4).
- **Cuotas generadas en periodos cerrados**: la RPC debe rechazar periodos cerrados (o el UI deshabilitar la generación).
- **Contratos sin fecha**: `contrato_inicio`/`contrato_fin` son opcionales; el control de vencimiento debe mostrar "sin fecha" sin bloquear.
- **Documentación**: no olvidar actualizar `Implementaciones.md` §4.1 (migraciones), §4.5/§4.6, línea de tiempo y tabla de verificación al cerrar.

## 8. Documentos a actualizar al cerrar

- [`Pendientes.md`](Pendientes.md) §0, §3 (módulo Locales), §4.1 y §8.
- [`Implementaciones.md`](Implementaciones.md) §1, §2, §4.1, §4.x y §9.
- [`Checklist.md`](Checklist.md) §3/§4.
- [`Avance.md`](Avance.md).
- Este documento: pasar el estado a "Ejecutado" con la fecha y los resultados.

## 9. Resultado de la ejecución (20/12/2026)

- **Migración 21 aplicada en remoto** (`20261221000200_locales.sql`): RPC `fn_generar_cuotas_locales` y `fn_registrar_pago_local` (`SECURITY INVOKER`, `search_path=''`, solo `ADMIN`, `EXECUTE` solo `authenticated`), vista `v_locales_reporte` (`security_invoker`, con `cuota_local_id`, `fecha_limite_pago` y desglose `pagado_banco_bs`/`pagado_efectivo_bs`) y grants acotados. `db:types` regenerado con la vista y las RPC.
- **Código**: `src/lib/locales.ts` (tipos, etiquetas, `resumenLocales`, `estadoContrato`, `pagoVencido`, `contratoExcedeUnAnio`), `src/app/panel/locales/actions.ts` (`generarCuotasLocales`, `registrarPagoLocal`), rutas `/panel/locales` (ADMIN/CONTADOR) y `/panel/locales/pagos/nuevo` (ADMIN), tarjeta "Locales comerciales" en `/panel`, y aviso/validación de contrato en `saveLocal` de `/panel/padron`.
- **Verificación**: `npm run typecheck` OK; `npm run lint` 0 errores (2 warnings preexistentes); `npm run build` OK incluyendo `/panel/locales` y `/panel/locales/pagos/nuevo`; `npm run verify` 0 fallos y 2 advertencias toleradas (V-01/V-03) con `Locales (Bs): 119790.84`; `npm run check:supabase -- --strict` 0 errores/0 advertencias.
- **RLS**: prueba de API con `anon` → 401 en `v_locales_reporte`, `fn_generar_cuotas_locales` y `fn_registrar_pago_local`. `locales` y `cuotas_locales` solo tienen políticas `admin_all` y `contador_select` (sin `VECINO`); `CONTADOR` solo lectura y `ADMIN` gestiona. Advisors no reconsultados tras esta migración; las funciones nuevas son `SECURITY INVOKER` con privilegios acotados y la vista es `security_invoker`.
- **Pendiente diferido**: RF-38 (egresos de locales) y la parte de egresos/saldo de RF-40 para el módulo de egresos/conciliación (junto con RF-34). Prueba manual de pago de prueba sobre DEPOSITO no realizada en producción para no alterar el cuadre esperado; la generación idempotente se validó por `on conflict do nothing` y el reporte coincide con `expected-base-2026.json`.
