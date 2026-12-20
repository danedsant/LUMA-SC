# Siguiente paso — E2E de Fase 5 (módulos M2–M11)

> Runbook manual y reproducible para probar de punta a punta los módulos de Fase 5 en navegador, por rol, con datos de prueba identificables y limpieza verificable. No es una prueba automatizada: complementa `npm run test`, `npm run verify`, `npm run check:storage` y las pruebas SQL de `supabase/tests/`.

| Campo | Valor |
|---|---|
| Fecha | 20/12/2026 |
| Estado | Runbook propuesto — pendiente de ejecución |
| Responsable | Daniel / equipo LUMA |
| Alcance | Módulos de Fase 5 (M2 Padrón · M3 Cobranza · M4 Gas · M5 Locales · M6 Egresos · M7 Cartelera · M8 Averías · M9 Reportes · M10 Mensajes/notas · M11 Claves) en **local** + **smoke en producción** |
| Referencias | [`Siguiente-Paso-E2E-Auth-Storage.md`](Siguiente-Paso-E2E-Auth-Storage.md) · [`Implementaciones.md`](Implementaciones.md) · [`Pendientes.md`](Pendientes.md) · [`Checklist.md`](Checklist.md) |
| Regla | No pegar claves, contraseñas ni datos personales en este documento |

> **Fuera de alcance:** el flujo completo de auth/onboarding/recuperación y la matriz de Storage RLS ya se ejecutaron en [`Siguiente-Paso-E2E-Auth-Storage.md`](Siguiente-Paso-E2E-Auth-Storage.md). Aquí solo se usan los roles necesarios para probar los módulos.

---

## ⚠️ 0. Nota de riesgo crítica — generación global de cuotas (gas y locales)

**Leer antes de ejecutar M4, M5 y la limpieza.** Esta es la advertencia más importante del runbook.

Las RPC de generación **no están limitadas al registro de prueba**: crean cuotas para **todos** los registros elegibles del periodo.

- `fn_generar_cuotas_gas(p_periodo_gas_id)` inserta una cuota por **cada apartamento** con `activo = true` y `servicio_gas = true` del periodo de gas (`insert ... select ... from aptos where servicio_gas and activo ... on conflict do nothing`). Hoy son **55 apartamentos**.
- `fn_generar_cuotas_locales(p_periodo_id)` inserta una cuota por **cada local** con `activo = true` del periodo (`insert ... select ... from locales where activo ... on conflict do nothing`). Hoy son **5 locales**.

**Implicaciones:**

1. Es **idempotente** (`on conflict do nothing`), pero **no es reversible desde la UI** y afecta a todos los apartamentos/locales del periodo, no solo a `E2E-01` / `E2E-L1`.
2. Si se ejecuta sobre **2026-07** (periodo real de gas y locales que ya tiene **55 cuotas de gas y 5 cuotas de locales**), se toca un periodo con datos reales. **No hacerlo.**
3. **Periodo recomendado para la prueba: `2026-06`.** Al 20/12/2026 está `abierto` y tiene **0 `periodos_gas`, 0 `cuotas_gas` y 0 `cuotas_locales`**, por lo que la generación solo crea cuotas en un periodo que luego se limpia por completo (ver §9).
4. Antes de generar, **registrar el conteo base** (§3.4). Después de generar, verificar el conteo y **limpiar borrando `periodos_gas` y `cuotas_locales` del periodo `2026-06`** (§9).
5. No ejecutar la generación en un periodo cerrado (`fn_generar_cuotas_locales` lo rechaza) ni sobre `2026-07`.

> **Regla operativa:** M4 y M5 se ejecutan **solo** sobre el periodo `2026-06`; nunca sobre `2026-07`. Si algo no cuadra, detenerse y limpiar el periodo `2026-06` antes de continuar.

---

## 1. Objetivo

1. Verificar en navegador que cada módulo de Fase 5 funciona para su rol (gestión `ADMIN`, solo lectura `CONTADOR`, vista propia `VECINO`) y niega el acceso a los demás.
2. Verificar los flujos de escritura (alta/edición/pago/exportación) y sus validaciones principales.
3. Confirmar el aislamiento de acceso (rutas `ADMIN`, vistas de `CONTADOR`, vista del `VECINO`, `anon`).
4. Dejar evidencia y limpiar **todo** dato de prueba.
5. Hacer un smoke de solo lectura en producción.

## 2. Roles y cuentas

| Rol | Cuenta | Uso en el runbook |
|---|---|---|
| `ADMIN` | `admin` | Gestión y verificación de todos los módulos |
| `CONTADOR` | Temporal con `npm run provision:contador -- --usuario=aptocontador` | Solo lectura y accesos denegados |
| `VECINO` | `apto11` (onboarded) | Vista propia, envío de mensajes, reporte de avería |
| `anon` | Sin sesión (ventana privada) | Acceso denegado a rutas/panel |

No usar datos personales reales. Recordar eliminar la cuenta `CONTADOR` temporal al final (`--cleanup`).

## 3. Precondiciones

### 3.1 Verificación automática previa

- [ ] `npm run check:supabase -- --strict` → 0 errores y 0 advertencias.
- [ ] `npm run verify` → 0 fallos; V-01 y V-03 toleradas.
- [ ] `npm run test` → 44/44.
- [ ] `npm run check:storage` → 32/32 (requiere `.env.e2e` y `apto11` onboarded; ver E2E de auth/Storage).
- [ ] `npm run build` OK (si se quiere validar el estado previo).
- [ ] App local levantada con `npm run dev` (usa el Supabase remoto: **los cambios son reales**, por eso hay que limpiar).

### 3.2 Cuentas y sesiones

- [ ] `admin` inicia sesión en `/login` y llega a `/panel`.
- [ ] `apto11` está onboarded (`debe_cambiar_password = false`, `seguridad_configurada = true`) y tiene clave conocida.
- [ ] Crear `CONTADOR` temporal: `npm run provision:contador -- --usuario=aptocontador` (clave en `documentacion/data/personal/`).
- [ ] Guardar en el gestor/archivo temporal las credenciales de las tres cuentas; no pegarlas aquí.

### 3.3 Datos base confirmados (20/12/2026)

| Dato | Valor |
|---|---|
| Periodos | `2026-06` (abierto, sin gas/locales) y `2026-07` (abierto, gas 55 y locales 5) |
| `apto11` en `2026-06` | 1 recibo, saldo actual `9.30` USD, 1 cuenta `VECINO` |
| `apto 67` en `2026-06` | 0 recibos (V-02 conocida) |
| Apartamentos con gas | 55 |
| Locales activos | 5 |

> Periodos y `apto11`: **no** ejecutar gas/locales sobre `2026-07` (ver §0).

### 3.4 Conteo base (solo lectura, anotar antes de empezar)

```powershell
npx supabase db query --remote --read-only "select p.anio, p.mes, p.estado, (select count(*) from public.periodos_gas pg where pg.periodo_id=p.id) as periodos_gas, (select count(*) from public.cuotas_gas cg join public.periodos_gas pg2 on pg2.id=cg.periodo_gas_id where pg2.periodo_id=p.id) as cuotas_gas, (select count(*) from public.cuotas_locales cl where cl.periodo_id=p.id) as cuotas_locales from public.periodos p where p.anio=2026 and p.mes in (6,7) order by p.mes"
```

Anotar en §10: para `2026-06` se espera `periodos_gas = 0`, `cuotas_gas = 0`, `cuotas_locales = 0`.

## 4. Datos de prueba

Prefijo único de la sesión: **`E2E-<AAAA-MM-DD>`** (sustituir la fecha del día). Usar el mismo prefijo en todo.

| Dato | Valor |
|---|---|
| Apartamento de prueba | Código `E2E-01`, piso `1`, tipo `apartamento`, estado `ocupado` |
| Persona de prueba | Cédula `E2E-P1`, nombre `Prueba E2E` (sin datos reales) |
| Local de prueba | Nombre `E2E-L1`, cuota USD `10.00` |
| Periodo para gas/locales | `2026-06` (**solo**, ver §0) |
| Pago de condominio | Apartamento `11`, referencia `E2E-<fecha>`, monto ≤ saldo `9.30` USD |
| Textos de egresos/otros/movimientos | Descripción/concepto/factura/referencia con prefijo `E2E-<fecha>` |
| Cartelera / Averías / Notas | Título/descripción/nota con prefijo `E2E-<fecha>` |
| Archivos adjuntos | PDF/imagen de texto sin datos personales, `< 5 MB` |

## 5. Matriz de acceso rutas × roles

Resultado esperado (las rutas no permitidas **redirigen a `/panel`**; `anon` sin sesión **redirige a `/login`**):

| Ruta | ADMIN | CONTADOR | VECINO | anon |
|---|---|---|---|---|
| `/panel/padron` | ✅ gestión | ⛔ → `/panel` | ⛔ → `/panel` | ⛔ → `/login` |
| `/panel/cobranza` | ✅ gestión | ✅ solo lectura | ✅ su estado de cuenta | ⛔ → `/login` |
| `/panel/cobranza/pagos/nuevo` | ✅ | ⛔ | ⛔ | ⛔ |
| `/panel/gas` | ✅ gestión | ✅ solo lectura | ✅ su gas | ⛔ → `/login` |
| `/panel/gas/pagos/nuevo` | ✅ | ⛔ | ⛔ | ⛔ |
| `/panel/locales` | ✅ gestión | ✅ solo lectura | ⛔ → `/panel` | ⛔ → `/login` |
| `/panel/locales/pagos/nuevo` | ✅ | ⛔ | ⛔ | ⛔ |
| `/panel/egresos` | ✅ gestión | ✅ solo lectura | ⛔ → `/panel` | ⛔ → `/login` |
| `/panel/egresos/{nuevo,otros-ingresos/nuevo,movimientos/nuevo}` | ✅ | ⛔ | ⛔ | ⛔ |
| `/panel/cartelera` | ✅ gestión | ✅ solo lectura | ✅ lectura vecino | ⛔ → `/login` |
| `/panel/averias` | ✅ gestión | ✅ solo lectura | ✅ reportar/ver propias | ⛔ → `/login` |
| `/panel/reportes` | ✅ | ✅ | ⛔ → `/panel` | ⛔ → `/login` |
| `/api/reportes/*` | ✅ | ✅ | ⛔ 403 | ⛔ 401 |
| `/panel/notas` | ✅ gestión | ✅ solo lectura | ✅ visibles + mensaje | ⛔ → `/login` |
| `/panel/claves` | ✅ | ⛔ → `/panel` | ⛔ → `/panel` | ⛔ → `/login` |

> Verificación rápida de la matriz: iniciar sesión con cada rol y abrir las rutas en la tabla; anotar en §10 cualquier desviación.

---

## 6. Bloques E2E

### M2 — Padrón y usuarios (`/panel/padron`, solo ADMIN)

1. [ ] Con `ADMIN`, abrir `/panel/padron`; confirmar las secciones (Apartamentos, Personas, Vínculos, Locales, Cuentas).
2. [ ] Crear apartamento: botón **Nuevo apartamento** → Código `E2E-01`, Piso `1`, Tipo `apartamento`, Estado `ocupado` → **Guardar**. Verificar que aparece en la tabla (balcón/alícuota calculados).
3. [ ] Activar gas del apto de prueba: en la fila de `E2E-01`, botón **Dar gas** (debe quedar `servicio_gas = true`). *Necesario para M4.*
4. [ ] Crear persona: **Nueva persona** → Cédula `E2E-P1`, Nombre `Prueba E2E` → **Guardar**.
5. [ ] Crear vínculo: **Nuevo vínculo** → Apartamento `E2E-01`, Persona `E2E-P1`, Rol `propietario`, marcar **Es titular** → **Guardar**. Verificar la fila en Vínculos.
6. [ ] Crear local: **Nuevo local** → Nombre `E2E-L1`, Cuota mensual `10.00`, fechas de contrato dentro de 1 año (p. ej. inicio hoy, fin +6 meses) → **Guardar**. Verificar que aparece activo.
7. [ ] Validación de contrato: intentar editar `E2E-L1` con fin > inicio + 1 año; debe rechazarse.
8. [ ] Cuentas: verificar que la sección lista los usuarios; **opcional**: desactivar y reactivar una cuenta de un apartamento distinto de `apto11` (no `admin`), confirmando que vuelve a quedar activa.
9. [ ] Negativos: con `CONTADOR` y con `VECINO` abrir `/panel/padron` → redirige a `/panel`.

**Esperado:** CRUD funciona, el apto queda con gas, el contrato > 1 año se rechaza y solo `ADMIN` entra.

### M3 — Cobranza y pago de condominio

1. [ ] Con `ADMIN`, `/panel/cobranza`: verificar selector de periodo, tarjetas resumen, relación de cobranza, deuda acumulada y pagos del periodo.
2. [ ] Abrir **Registrar pago** (`/panel/cobranza/pagos/nuevo`).
3. [ ] Completar: Apartamento `11`, Periodo del pago `2026-06`, Fecha del pago hoy, Método `transferencia`, Monto recibido (Bs) equivalente a **1.00 USD** a la tasa indicada, Tasa BCV coherente, Referencia `E2E-<fecha>`.
4. [ ] Verificar la distribución FIFO sugerida sobre el recibo pendiente (saldo `9.30` USD) y enviar.
5. [ ] Esperado: redirección a `/panel/cobranza` con aviso de pago registrado; el pago aparece en "Pagos registrados" con referencia `E2E-<fecha>`; el saldo del recibo baja (≈ `8.30`).
6. [ ] Reenviar el mismo formulario (si se conserva) o repetir con la misma clave/valores para verificar comportamiento idempotente si la UI lo permite; no duplicar.
7. [ ] Validaciones: probar monto que exceda el saldo y fecha futura; deben rechazarse.
8. [ ] Con `CONTADOR`: ve el pago y las tablas, pero **no** aparece **Registrar pago** (y `/panel/cobranza/pagos/nuevo` lo redirige).
9. [ ] Con `VECINO` (`apto11`): ve **su** estado de cuenta; no ve botones de registro ni datos de otros apartamentos.

**Esperado:** pago aplicado al recibo, UI correcta por rol y validaciones activas.

### M4 — Gas (`/panel/gas`) — ⚠️ leer §0 antes de generar

> **Solo usar el periodo `2026-06`.** La generación creará cuotas para todos los aptos con gas (≈ 56, incluido `E2E-01`). No usar `2026-07`.

1. [ ] Con `ADMIN`, `/panel/gas`; seleccionar periodo `2026-06`.
2. [ ] Configurar el periodo de gas: Modalidad `fija_usd`, Cuota por apartamento (USD) p. ej. `1.00` → **Guardar configuración**. Verificar mensaje de guardado (crea `periodos_gas` para `2026-06`).
3. [ ] Pulsar **Generar cuotas de gas** para `2026-06`. Esperar el mensaje de éxito.
4. [ ] Verificar que `E2E-01` aparece con su cuota y que el total de cuotas es coherente con los aptos con gas activos (≈ 56). *Anotar el número creado.*
5. [ ] Abrir **Registrar pago de gas** (`/panel/gas/pagos/nuevo`): Periodo de gas `2026-06`, Apartamento `E2E-01`, Fecha hoy, Método `efectivo` (o transferencia con referencia), Monto (Bs), Tasa BCV, Referencia `E2E-<fecha>`. Si el método lo pide, marcar **Confirmo la validación manual**.
6. [ ] Esperado: pago registrado; la cuota de `E2E-01` pasa a estado pagada/parcial y el pago aparece en "Pagos de gas registrados".
7. [ ] Con `CONTADOR`: lectura de `/panel/gas`, sin botones de configuración/generación/pago.
8. [ ] Con `VECINO` (`apto11`): en `/panel/gas` ve **su** gas (cuotas/pagos propios) y no los de otros.
9. [ ] Con `VECINO`, abrir `/panel/gas/pagos/nuevo` → redirige a `/panel`.

**Esperado:** configuración, generación (global e idempotente sobre `2026-06`), pago de `E2E-01` y vistas por rol.

### M5 — Locales (`/panel/locales`) — ⚠️ leer §0 antes de generar

> **Solo usar el periodo `2026-06`.** La generación creará cuotas para todos los locales activos (≈ 6, incluido `E2E-L1`). No usar `2026-07`.

1. [ ] Con `ADMIN`, `/panel/locales`; seleccionar periodo `2026-06` (el local `E2E-L1` debe existir desde M2 y estar activo).
2. [ ] Pulsar **Generar cuotas de locales** para `2026-06`.
3. [ ] Verificar que aparecen cuotas para los locales activos (≈ 6, incluido `E2E-L1` con cuota `10.00` USD). *Anotar el número creado.*
4. [ ] Abrir **Registrar pago de local** (`/panel/locales/pagos/nuevo`): Periodo `2026-06`, Local `E2E-L1`, Fecha hoy, Método `transferencia` (o efectivo + confirmación manual), Monto (Bs) equivalente a `10.00` USD, Tasa BCV, Referencia `E2E-<fecha>`.
5. [ ] Esperado: pago registrado; la cuota de `E2E-L1` queda pagada; el pago aparece en "Pagos de locales registrados".
6. [ ] Negativos: con `VECINO` abrir `/panel/locales` → redirige a `/panel`; con `CONTADOR` abre en solo lectura sin botones de generación/pago; `/panel/locales/pagos/nuevo` con `CONTADOR` → redirige a `/panel`.

**Esperado:** generación global e idempotente sobre `2026-06`, pago de `E2E-L1` y roles correctos.

### M6 — Ingresos, egresos y conciliación (`/panel/egresos`)

1. [ ] Con `ADMIN`, `/panel/egresos`; seleccionar periodo `2026-06` y verificar estado financiero mensual (tarjetas Ingresos/Egresos/Resultado/Saldo real), tablas de egresos, otros ingresos y movimientos.
2. [ ] **Nuevo egreso** (`/panel/egresos/nuevo`): Periodo `2026-06`, Fecha hoy, Cuenta de origen `Condominio`, Imputación `fuera_recibo` (para no alterar el recibo), Tipo `variable`, Descripción `E2E-<fecha> egreso`, Factura `E2E-<fecha>`, Monto (Bs) p. ej. `100.00`, Tasa BCV → guardar. Verificarlo en la tabla de egresos.
3. [ ] **Otro ingreso** (`/panel/egresos/otros-ingresos/nuevo`): Periodo `2026-06`, Cuenta `Condominio`, Concepto `E2E-<fecha> ingreso`, Fecha hoy, Referencia `E2E-<fecha>`, Monto (Bs) p. ej. `50.00` → guardar. Verificarlo en la tabla.
4. [ ] **Movimiento bancario** (`/panel/egresos/movimientos/nuevo`): Periodo `2026-06`, Cuenta `Condominio`, Fecha hoy, Pago vinculado `Sin pago`, Descripción `E2E-<fecha> movimiento`, Referencia `E2E-<fecha>`, Monto (Bs), Tasa BCV, Saldo del estado de cuenta (opcional) → guardar. Verificarlo en "Movimientos bancarios" como *Por conciliar*.
5. [ ] **Conciliar** ese movimiento con el pago de prueba de M3 (referencia `E2E-<fecha>`) usando el formulario de conciliación de la fila. Esperado: aviso "Conciliación actualizada" y la fila pasa a *Conciliado*.
6. [ ] Con `CONTADOR`: ve el estado financiero y las tablas en solo lectura, sin botones de alta ni conciliación; las rutas `nuevo` lo redirigen.
7. [ ] Con `VECINO`: `/panel/egresos` redirige a `/panel`.

**Esperado:** altas registradas, conciliación funcional y solo `ADMIN` escribe.

### M7 — Cartelera (`/panel/cartelera` y landing `/`)

1. [ ] Con `ADMIN`, `/panel/cartelera`; **Nuevo anuncio** → Título `E2E-<fecha> anuncio`, Cuerpo de prueba, Estado `borrador`, adjunto opcional (PDF/imagen de prueba `< 5 MB`) → **Guardar**.
2. [ ] **Publicar** el anuncio. Esperado: queda publicado y visible en la vista del panel.
3. [ ] Abrir el landing `/` (o recargar): el anuncio aparece en la sección **Cartelera** (solo texto).
4. [ ] Con `CONTADOR`: `/panel/cartelera` en solo lectura (sin crear/editar/publicar/archivar).
5. [ ] Con `VECINO` (`apto11`): `/panel/cartelera` muestra los anuncios publicados (vista vecino), sin acciones de gestión.
6. [ ] **Archivar** el anuncio (ADMIN) y verificar que desaparece del landing y de la vista pública.
7. [ ] Adjunto: verificar que un archivo con tipo no permitido (p. ej. `.exe`/`.txt`) se rechaza.

**Esperado:** crear → publicar → visible en `/` → archivar; roles correctos.

### M8 — Averías (`/panel/averias` y landing `/`)

1. [ ] Con `VECINO` (`apto11`), `/panel/averias` → **Reportar avería**: Categoría, Ubicación, Descripción `E2E-<fecha> avería`, foto opcional de prueba → **Reportar avería**.
2. [ ] Verificar que la avería aparece en la vista del vecino con estado `pendiente`.
3. [ ] Abrir el landing `/`: la avería aparece en la sección pública de incidencias (sin datos del reportante).
4. [ ] Con `ADMIN`, `/panel/averias`: abrir la avería y en **Actualizar avería** cambiar Nuevo estado (p. ej. `en_proceso`), Responsable/proveedor y Observación → **Guardar**. Verificar que el estado cambia y se agrega la bitácora/historial.
5. [ ] Cambiar de nuevo a `resuelto` y verificar que el landing refleja el estado.
6. [ ] Con `CONTADOR`: lectura de `/panel/averias`, sin acciones de gestión.
7. [ ] Validación: intentar reportar sin descripción → debe rechazarse.

**Esperado:** reporte del vecino, sección pública, gestión del ADMIN con bitácora y solo lectura del CONTADOR.

### M9 — Reportes y exportación (`/panel/reportes`)

1. [ ] Con `ADMIN`, `/panel/reportes`; seleccionar periodo `2026-06`: verificación de relación de cobranza + cierres (RF-48), estado de cuenta por apartamento (RF-49) y finanzas por cuenta (RF-50).
2. [ ] Descargar **Excel** (`formato=xlsx`) y **PDF** de la relación de cobranza desde la UI. Verificar que el archivo se descarga y abre (el `.xlsx` incluye la observación del periodo si existe).
3. [ ] Cambiar el apartamento seleccionado (p. ej. `11`) y revisar el estado de cuenta por apartamento (RF-49).
4. [ ] Revisar ingresos/egresos por cuenta (RF-50).
5. [ ] Verificar directamente `/api/reportes/cobranza`, `/api/reportes/finanzas` y `/api/reportes/apto` con sesión `ADMIN` (descarga) y con `CONTADOR` (permitido).
6. [ ] Negativos: con `VECINO`, `/panel/reportes` redirige a `/panel` y `/api/reportes/*` responde **403** (`Sin permiso`). Sin sesión (`anon`), responde **401** (`No autenticado`).
7. [ ] Revisar que la exportación de cobranza incluye la observación general del periodo si se configuró en M10 (hacer M10 antes de la exportación final, o repetir este paso).

**Esperado:** reportes y descargas funcionan para `ADMIN`/`CONTADOR` y quedan denegados para `VECINO`/`anon`.

### M10 — Mensajes y notas (`/panel/notas` y `/panel/cobranza`)

1. [ ] Con `ADMIN`, `/panel/notas` → **Nueva nota**: Apartamento `11`, Periodo `2026-06`, Nota `E2E-<fecha> visible`, marcar **Visible para el vecino** → **Guardar**.
2. [ ] Crear una segunda nota interna: Apartamento `11`, Periodo `2026-06`, Nota `E2E-<fecha> interna`, **sin** marcar visible → **Guardar**.
3. [ ] Con `VECINO` (`apto11`), `/panel/notas`: ve la nota **visible** `E2E-<fecha> visible` y **no** ve la interna.
4. [ ] El vecino envía un **Mensaje** `E2E-<fecha> mensaje`: aparece el aviso "Mensaje enviado a la junta".
5. [ ] Con `ADMIN` (o `CONTADOR`), `/panel/notas`: el mensaje del vecino aparece como nota interna del apto `11`.
6. [ ] Observación general: con `ADMIN` en `/panel/cobranza` (periodo `2026-06`) → bloque **Observación general del periodo**, escribir `E2E-<fecha> observación` → **Guardar observación**; verificar el aviso de guardado.
7. [ ] Con `VECINO` (`apto11`) en `/panel/cobranza`: la observación general del periodo se muestra en su estado de cuenta y **no** puede editarla.
8. [ ] Con `CONTADOR`: `/panel/notas` en solo lectura (sin crear/eliminar ni enviar); no puede editar la observación general.
9. [ ] Eliminar (ADMIN) una nota de prueba y verificar que desaparece.
10. [ ] Negativos: el vecino no puede crear una nota visible ni escribir en otro apartamento (la UI no lo ofrece; el backend ya está cubierto por `supabase/tests/rls_mensajes_notas.sql`).

**Esperado:** visibilidad correcta, mensaje del vecino, observación general visible en cobranza y roles respetados.

### M11 — Claves (`/panel/claves`, solo ADMIN)

1. [ ] Con `ADMIN`, `/panel/claves`: verificar que carga la bandeja de solicitudes de reset y el formulario de clave temporal.
2. [ ] Con `CONTADOR` y `VECINO`, abrir `/panel/claves` → redirige a `/panel`.
3. [ ] **Opcional / seguro:** si existe una solicitud de prueba real o una cuenta que se pueda resetear (no `apto11` ni `admin`), generar una clave temporal y verificar que la cuenta queda con `debe_cambiar_password = true`; al final restaurar/re-onboarding o eliminar la cuenta de prueba. Si no hay cuenta segura, limitar este bloque a verificar acceso y UI (el flujo funcional de reset ya quedó cubierto en el E2E de auth).

**Esperado:** solo `ADMIN` accede a la gestión de claves.

---

## 7. Smoke en producción (solo lectura, sin datos de prueba)

Url: `https://luma-sc.vercel.app`. **No crear datos de prueba en producción.**

1. [ ] `GET /api/health` → 200 con `{"ok":true,"service":"luma","db":"ok"}`.
2. [ ] Landing `/` → 200; secciones y footer visibles.
3. [ ] `/login` → 200; iniciar sesión como `admin`.
4. [ ] `/panel` → carga y muestra las tarjetas de módulos disponibles para `ADMIN`.
5. [ ] Abrir `/panel/cobranza`, `/panel/gas`, `/panel/locales`, `/panel/egresos`, `/panel/cartelera`, `/panel/averias`, `/panel/reportes`, `/panel/notas` y `/panel/padron`: cargan sin error 500 y con datos (solo lectura; no guardar).
6. [ ] `/panel/cobranza` con `apto11` (si se tiene su clave) o verificar que las rutas públicas `/olvide-clave` y `/solicitar-reset` responden 200.
7. [ ] Cerrar sesión.

**Esperado:** producción responde 200 y las rutas de módulos renderizan sin errores.

---

## 8. Limpieza (obligatoria al terminar)

> Hacer la limpieza del test en el mismo orden. El borrado de `pagos` dispara el trigger `fn_sync_recibo_snapshot`, que **revierte** `pagos_usd`/`saldo_actual_usd` del recibo (verificado en `pago_aplicaciones`). El borrado de `periodos_gas`/`aptos`/`locales` usa los `on delete cascade` existentes.

### 8.1 Limpieza vía UI/scripts

- [ ] `ADMIN`: archivar/eliminar anuncio `E2E-...`; eliminar notas `E2E-...`; revertir la observación general del periodo `2026-06` a su valor base (normalmente vacío).
- [ ] Eliminar `CONTADOR` temporal: `npm run provision:contador -- --usuario=aptocontador --cleanup`.
- [ ] Si se probó M11 con una cuenta de prueba, dejar esa cuenta como estaba o eliminarla.

### 8.2 Limpieza SQL (service role, revisar antes de ejecutar)

Reemplazar `<FECHA>` por la fecha usada (p. ej. `2026-12-20`). Ejecutar y **verificar** los conteos después:

```powershell
npx supabase db query --remote --yes "begin;
-- 1) Pagos de prueba (condominio en apto 11, gas en E2E-01, locales en E2E-L1)
delete from public.pagos
where (apto_id in (select id from public.aptos where codigo like 'E2E-%')
   or local_id in (select id from public.locales where nombre like 'E2E-%')
   or referencia like 'E2E-%'
   or detalles->>'observacion' like 'E2E-%');
-- 2) Gas y locales generados en 2026-06 (NO tocar 2026-07)
delete from public.cuotas_locales
where periodo_id = (select id from public.periodos where anio = 2026 and mes = 6);
delete from public.periodos_gas
where periodo_id = (select id from public.periodos where anio = 2026 and mes = 6);
-- 3) Egresos, otros ingresos y movimientos de prueba
delete from public.movimientos_banco
where descripcion like 'E2E-%' or referencia like 'E2E-%';
delete from public.egresos
where descripcion like 'E2E-%' or factura like 'E2E-%' or observacion like 'E2E-%';
delete from public.otros_ingresos
where concepto like 'E2E-%' or referencia like 'E2E-%';
-- 4) Notas, averías y anuncios de prueba
delete from public.notas_apto where nota like 'E2E-%';
delete from public.incidencias where descripcion like 'E2E-%';
delete from public.anuncios where titulo like 'E2E-%';
-- 5) Vínculos, aptos, locales y personas de prueba
delete from public.apto_personas
where apto_id in (select id from public.aptos where codigo like 'E2E-%')
   or cedula like 'E2E-%';
update public.perfiles set apto_id = null
where apto_id in (select id from public.aptos where codigo like 'E2E-%');
delete from public.aptos where codigo like 'E2E-%';
delete from public.locales where nombre like 'E2E-%';
delete from public.personas where cedula like 'E2E-%';
commit;"
```

- [ ] Verificar en §10 (conteos posteriores):
  - `periodos_gas` de `2026-06` = `0`, `cuotas_gas` de `2026-06` = `0`, `cuotas_locales` de `2026-06` = `0`.
  - `2026-07` sin cambios: `periodos_gas` = `1`, `cuotas_gas` = `55`, `cuotas_locales` = `5`.
  - `aptos` con `codigo like 'E2E-%'` = `0`; `locales` con `nombre like 'E2E-%'` = `0`; `personas` con `cedula like 'E2E-%'` = `0`.
  - `apto11` en `2026-06` recupera su saldo base (`9.30` USD) tras borrar el pago de prueba.
- [ ] `npm run verify` → 0 fallos (V-01/V-03 toleradas).
- [ ] `npm run check:supabase -- --strict` → 0/0.
- [ ] Confirmar que la cuenta `CONTADOR` temporal quedó eliminada (0 perfiles `CONTADOR`).

> **Si algo falla en la limpieza, detenerse:** no cerrar el runbook con datos de prueba en la base. Revisar §0 (gas/locales solo debieron tocarse en `2026-06`).

---

## 9. Evidencia

Registrar el resultado de cada bloque:

| # | Caso | Resultado esperado | Resultado obtenido | Evidencia |
|---|---|---|---|---|
| P1 | Matriz de rutas × roles | Tabla de §5 | | |
| M2 | Padrón: CRUD apto/persona/vínculo/local + gas + contrato | OK / rechazo contrato > 1 año | | |
| M3 | Cobranza: pago a apto 11 en `2026-06` | Pago aplicado, saldo baja | | |
| M4 | Gas: config + generar + pago `E2E-01` (solo `2026-06`) | Cuotas creadas y pago aplicado | | |
| M5 | Locales: generar + pago `E2E-L1` (solo `2026-06`) | Cuotas creadas y pago aplicado | | |
| M6 | Egresos: egreso + otro ingreso + movimiento + conciliación | Registrado y conciliado | | |
| M7 | Cartelera: crear → publicar → `/` → archivar | Visible y luego oculto | | |
| M8 | Averías: reporte vecino → ADMIN estado + bitácora | Estado y bitácora actualizados | | |
| M9 | Reportes: RF-48/49/50 + xlsx/pdf + `/api/reportes/*` | Descargas OK; VECINO/anon denegados | | |
| M10 | Notas/mensajes + observación general | Visibilidad y permisos correctos | | |
| M11 | Claves: acceso solo ADMIN | Solo ADMIN entra | | |
| PROD | Smoke de producción | 200 y rutas sin 500 | | |
| LIMP | Limpieza | Conteos base restaurados; `verify` OK | | |

Anotar también:
- Conteo base (§3.4) de `2026-06` y `2026-07`: `______`
- Conteo tras generar gas/locales en `2026-06`: cuotas creadas gas `____`, locales `____`
- Saldo de `apto11` en `2026-06` antes/después: `9.30` → `____`

## 10. Criterios de aceptación

- [ ] Cada módulo funciona para su rol y deniega a los demás según §5.
- [ ] Los flujos de escritura (padrón, pagos, egresos, cartelera, averías, notas, observación) se ejecutan y validan.
- [ ] Las exportaciones `.xlsx`/`.pdf` y `/api/reportes/*` funcionan para `ADMIN`/`CONTADOR` y se deniegan a `VECINO`/`anon`.
- [ ] Gas y locales se generaron **solo** sobre `2026-06` y `2026-07` quedó intacto.
- [ ] La limpieza deja `2026-06` sin `periodos_gas`/`cuotas_gas`/`cuotas_locales`, `apto11` con saldo base y 0 registros `E2E-*`.
- [ ] La cuenta `CONTADOR` temporal fue eliminada.
- [ ] El smoke de producción respondió 200 sin errores.
- [ ] Los resultados quedaron registrados en §9 y en [`Checklist.md`](Checklist.md).

## 11. Después de cerrar

1. Actualizar [`Checklist.md`](Checklist.md) §7 y [`Implementaciones.md`](Implementaciones.md) con la fecha y el resultado.
2. Si se encontró un fallo, abrir el incidente en [`Pendientes.md`](Pendientes.md) y corregir antes del piloto.
3. Continuar con la Fase C (RF-52, RF-55, RF-56, RF-57) según [`Siguiente-Paso-Post-Fase-5.md`](Siguiente-Paso-Post-Fase-5.md).
