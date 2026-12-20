# Plan — Módulo de Mensajes y Notas (Fase 5)

> Plan ejecutado el 20/12/2026: **Mensajes y notas** (RF-53–RF-54), último módulo de Fase 5 tras Reportes y exportación. Resultado en §9.

| Campo | Valor |
|---|---|
| Fecha | 20/12/2026 |
| Estado | Ejecutado — 20/12/2026 |
| Módulo | Mensajes y notas (RF-53–RF-54) |
| Migración | 24 · `20261221000500_mensajes_notas.sql` aplicada en remoto (20/12/2026) |
| Referencias | [`Pendientes.md`](Pendientes.md) §3 · [`Implementaciones.md`](Implementaciones.md) §4 · [`LUMA.md`](LUMA.md) §6 |
| Regla | Nada de datos personales ni claves en el repo |

---

## 1. Objetivo

Implementar el espacio de comunicación interna entre la Junta y los apartamentos:

1. **RF-53:** espacio de mensajes, notas y observaciones **por apartamento y por periodo**, visible para la junta.
2. **RF-54:** publicar **observaciones generales** del periodo en el recibo/estado de cuenta (exhortos de pago, datos de cuenta y tasa).

**Fuera de alcance:**

- Notificaciones por correo (RF-13 y RF-18 ya quedaron diferidos por no haber envío de correos).
- Cambios en la Cartelera (`anuncios`): ya cubre comunicados generales publicados y no se modifica.
- Edición de notas por parte del vecino (solo puede enviar mensajes nuevos; ver D2).

## 2. Estado actual verificado

### 2.1 Esquema ya existente

- **`notas_apto`** (migración `20261116000500_comunicacion.sql`): `id`, `apto_id` (not null, FK `aptos` on delete cascade), `periodo_id` (nullable, FK `periodos` on delete set null), `autor_id` (nullable, FK `perfiles(auth_uid)` on delete set null), `nota` (text not null), `visible_vecino` (boolean not null default false), `created_at`. Índice `notas_apto_apto_idx` (`apto_id`). No tiene `updated_at` ni trigger de auditoría.
- **`periodos`**: no tiene campo de observación general. Sí tiene `fecha_emision`, `fecha_limite`, `tasa_promedio`, `estado` y los snapshots `egresos_*`.
- **RLS actual de `notas_apto`** (`20261116000700_rls.sql`):
  - `notas_apto_admin_all` — `ADMIN` puede todo.
  - `notas_apto_vecino_select` — `VECINO` lee solo `apto_id = current_apto_id() and visible_vecino`.
  - **No existe** `notas_apto_contador_select` ni `notas_apto_vecino_insert`.
- **RLS de `periodos`**: `periodos_admin_all`, `periodos_contador_select` y `periodos_vecino_select` (`current_apto_id() is not null`), por lo que una columna `periodos.observacion` sería legible por el vecino sin cambios adicionales.
- **Cartelera**: `anuncios` ya permite publicar comunicados generales (`/panel/cartelera` y landing).
- **Cobranza/Reportes**: `/panel/cobranza` muestra recibos/estado por periodo para `ADMIN`/`CONTADOR`/`VECINO`; `/panel/reportes` exporta la relación de cobranza a `.xlsx`/`.pdf` (`src/lib/reportes-export.ts`).
- **`v_mi_estado_cuenta`** (vista del vecino) no incluye la observación general del periodo.

## 3. Decisiones propuestas (confirmar antes de ejecutar)

| # | Decisión | Recomendación |
|---|---|---|
| D1 | Administración de notas (RF-53) | `ADMIN` crea/edita/elimina notas por apartamento y periodo con `visible_vecino`; el `VECINO` lee solo las visibles de su apto |
| D2 | ¿El vecino puede enviar mensajes a la junta? | Sí: `notas_apto_vecino_insert` (su propio apto, `autor_id = auth.uid()`, `visible_vecino = false`); requiere migración 24 |
| D3 | Acceso del `CONTADOR` | Agregar `notas_apto_contador_select` (solo lectura) en migración 24 |
| D4 | Observación general del periodo (RF-54) | Agregar `periodos.observacion text` editable por `ADMIN`, visible en `/panel/cobranza` y en la exportación de la relación de cobranza |
| D5 | Alcance visible de RF-54 | En `/panel/cobranza` (recibo/estado de cuenta) para `ADMIN`/`CONTADOR`/`VECINO`; la Cartelera sigue con `anuncios` |
| D6 | Migración | 24 · `20261221000500_mensajes_notas.sql` (columna + políticas D2/D3) |

Si no se confirman D2 o D3, la migración solo agrega `periodos.observacion`; el módulo sigue funcionando con `ADMIN` gestionando notas y el vecino leyendo las visibles.

## 4. Diseño técnico

### 4.1 Migración 24 — `20261221000500_mensajes_notas.sql`

- `alter table public.periodos add column if not exists observacion text;`
- `create policy notas_apto_contador_select on public.notas_apto for select to authenticated using (public.is_contador());` (D3)
- `create policy notas_apto_vecino_insert on public.notas_apto for insert to authenticated with check (apto_id = public.current_apto_id() and autor_id = auth.uid() and visible_vecino = false);` (D2)
- Los `grant` ya existen (tablas concedidas a `authenticated`); la RLS es la frontera.

### 4.2 Tipos y librería

- `src/lib/notas.ts`: `NotaAptoRow` (desde `Database`), etiquetas y helpers de filtrado/orden (por periodo y fecha).
- `NotaConApto`/mapas de aptos y periodos para la UI (mismo patrón de `gas`/`locales`).

### 4.3 Acciones (Server Actions con Zod)

`src/app/panel/notas/actions.ts`:
- `guardarNota(prevState, formData)` — `requireAdmin`: crear/editar (`aptoId`, `periodoId` opcional, `nota`, `visibleVecino`); en creación fija `autor_id` del admin.
- `eliminarNota(formData)` — `ADMIN`.
- `enviarMensajeVecino(prevState, formData)` — `VECINO` (D2): crea una nota propia con `apto_id` del perfil y `visible_vecino = false`.
- `guardarObservacionPeriodo(prevState, formData)` — `ADMIN` (RF-54): actualiza `periodos.observacion`.

### 4.4 UI (Material UI v9, mobile-first)

- **`/panel/notas`**:
  - `ADMIN`/`CONTADOR`: lista de notas (filtros por apartamento y periodo), alta/edición/eliminación (`ADMIN`) y chip "Visible al vecino"; `CONTADOR` solo lectura.
  - `VECINO`: notas visibles de su apartamento; (si D2) formulario "Enviar mensaje a la junta".
- **`/panel/cobranza`**: bloque "Observación general del periodo" (RF-54) visible para todos los roles del módulo; `ADMIN` puede editar la observación.
- **`/panel/reportes` + exportación RF-48**: incluir `periodos.observacion` en la relación de cobranza (`.xlsx`/`.pdf`) cuando exista (en `src/lib/reportes-export.ts`).
- **`/panel/page.tsx`**: tarjeta "Mensajes y notas" hacia `/panel/notas`.

### 4.5 Consideraciones

- `notas_apto` no tiene `updated_at`: editar solo `nota`/`visible_vecino`.
- La política de inserción del vecino debe impedir `visible_vecino = true` y `apto_id` ajeno (validado en `with check`).
- La observación general del periodo se muestra en el recibo/estado de cuenta; no se publica en `anuncios` salvo que se decida publicar también un anuncio en la Cartelera.

## 5. Orden de ejecución

1. Confirmar decisiones D1–D6.
2. Migración 24 → `npm run db:push` → `npm run db:types`.
3. `src/lib/notas.ts`.
4. `src/app/panel/notas/actions.ts` y UI (`/panel/notas`, bloque en `/panel/cobranza`, tarjeta en `/panel`).
5. Observación general en la exportación RF-48 (`reportes-export.ts`).
6. Verificación (`typecheck`, `lint`, `build`, `verify`, `check:supabase --strict`) y docs.

## 6. Verificación y criterios de aceptación

- Migración 24 aplicada en remoto; `db:types` regenerado.
- `npm run typecheck` OK; `npm run lint` 0 errores (2 warnings preexistentes); `npm run build` OK incluyendo `/panel/notas`; `npm run verify` 0 fallos y 2 advertencias toleradas (V-01/V-03); `npm run check:supabase -- --strict` 0/0.
- RLS: `ADMIN` gestiona notas; `CONTADOR` solo lectura (si D3); `VECINO` solo ve `visible_vecino` de su apartamento; `VECINO` solo inserta en su apartamento con `visible_vecino = false` (si D2); `anon` sin acceso.
- Observación general de `periodos` visible en `/panel/cobranza` y presente en la exportación de la relación de cobranza.
- Documentación actualizada.

## 7. Riesgos y pendientes

- **Privacidad:** verificar que el vecino no pueda leer notas de otro apartamento ni notas internas (`visible_vecino = false`), y que no pueda insertar con `visible_vecino = true` (D2).
- **Sin `updated_at`/auditoría** en `notas_apto`: documentar que la edición no queda auditada.
- **RF-54 en cartelera:** la Cartelera ya cubre anuncios; la observación general se limita al recibo/estado de cuenta (salvo decisión contraria).
- **Cierre operativo** sigue pendiente (respaldo restaurado, segundo admin, credenciales en gestor, cuenta `CONTADOR` real) y los datos faltantes V-02/V-03/V-05.

## 8. Documentos a actualizar al cerrar

- [`Pendientes.md`](Pendientes.md) §0, §3 (módulo Mensajes y notas), §4.1 y §8.
- [`Implementaciones.md`](Implementaciones.md) §1, §2, §4.1, §4.x, §7.2, §9 y §11.
- [`Checklist.md`](Checklist.md) §1.7, §6 y §7.
- [`Avance.md`](Avance.md).
- Este documento: pasar el estado a "Ejecutado" con la fecha y los resultados.

## 9. Resultado de la ejecución (20/12/2026)

Decisiones confirmadas: D1–D6 con la recomendación propuesta (el vecino puede
enviar mensajes, el `CONTADOR` tiene solo lectura y `periodos.observacion` es
editable por `ADMIN`).

- **Migración 24** `20261221000500_mensajes_notas.sql` aplicada en remoto:
  `periodos.observacion text`, política `notas_apto_contador_select` y política
  `notas_apto_vecino_insert` (apto propio, `autor_id = auth.uid()`,
  `visible_vecino = false`). `db:types` regenerado.
- **Librería** `src/lib/notas.ts`: tipos de `notas_apto` y `periodos.observacion`,
  `filtrarNotas`, `ordenarNotasPorFecha` y etiquetas de visibilidad.
- **Server Actions** `src/app/panel/notas/actions.ts`: `guardarNota`,
  `eliminarNota`, `enviarMensajeVecino` y `guardarObservacionPeriodo` (Zod y
  guardas de rol).
- **UI:** `/panel/notas` (gestión `ADMIN`, solo lectura `CONTADOR` y vista del
  `VECINO` con envío de mensaje); bloque "Observación general del periodo" en
  `/panel/cobranza` (editable por `ADMIN` y visible para `ADMIN`/`CONTADOR`;
  el `VECINO` ve la observación del periodo en su estado de cuenta); tarjeta
  "Mensajes y notas" en `/panel`.
- **Exportación RF-48:** la observación general se incluye en la relación de
  cobranza `.xlsx` (hoja "Observación general") y `.pdf` cuando existe.
- **Verificación:** `typecheck` OK; `lint` 0 errores (2 warnings preexistentes);
  `build` OK con `/panel/notas`; `verify` 0 fallos y 2 toleradas;  
  `check:supabase --strict` 0/0; pruebas SQL de RLS en rollback (14/14 OK):
  `anon` ve 0 notas y no inserta; `VECINO` solo ve su nota visible e inserta
  mensajes internos propios (rechaza `visible_vecino=true`, apto ajeno y autor
  suplantado; no edita/elimina); `CONTADOR` lee todas las notas y no inserta;
  `ADMIN` ve y gestiona todas; el vecino lee `periodos.observacion` y no puede
  editarla.
- **Nota:** `notas_apto` no tiene `updated_at` ni trigger de auditoría, por lo
  que la edición de notas no queda auditada (riesgo asumido en §7).
