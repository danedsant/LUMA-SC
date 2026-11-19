# Pendientes — LUMA

| Campo | Valor |
|---|---|
| Fecha | 19/11/2026 |
| Fase | 4 cerrada en código y configuración · 5 por iniciar |
| Referencia | [`Implementacion-Fase-4.md`](Implementacion-Fase-4.md) · [`LUMA.md`](LUMA.md) §13 |
| Regla | Nada de datos personales ni claves en el repo |

## 0. Estado verificado (19/11/2026)

- Proyecto Supabase `sofxlgfmgosnbggcfbdw` activo; URL base corregida (sin `/rest/v1`).
- Claves anon y service válidas; `npm run check:supabase` sin errores de configuración.
- Auth: Email activo, registro público desactivado y autoconfirmación activa.
- Buckets privados `comprobantes`, `fotos-averias` y `anuncios` presentes.
- Tablas aún no existen en PostgREST: falta vincular el CLI y ejecutar `db:push`.
- Vercel no importado; cron solo definido en `vercel.json`.

## 1. Ruta crítica (bloquea el piloto)

| # | Pendiente | Responsable | Estado | Criterio de cierre |
|---|---|---|---|---|
| 1 | Crear proyecto Supabase | Daniel | Hecho | Proyecto activo y `project-ref` anotado |
| 2 | Cargar claves y corregir URL base en `.env.local`/`.env` | Daniel | Hecho | `npm run check:supabase` sin errores |
| 3 | `npx supabase login` + `link --project-ref sofxlgfmgosnbggcfbdw` | Daniel | Pendiente | `supabase/.temp/project-ref` creado |
| 4 | `npm run db:push` | Daniel | Pendiente | 8 migraciones aplicadas sin error |
| 5 | `npm run seed -- --admin-cedula=<cedula> --admin-password=<clave>` | Daniel | Pendiente | Admin creado y datos importados |
| 6 | `npm run verify` | Daniel | Pendiente | Cuadres dentro de tolerancia |
| 7 | Políticas de Storage por rol | Daniel | Pendiente | Buckets versionados y RLS de Storage probada |
| 8 | Crear proyecto Vercel, variables y deploy | Daniel | Pendiente | URL con `/`, `/login` y `/api/health` |
| 9 | Verificar cron diario de `/api/health` | Daniel | Pendiente | Ejecución registrada en logs |
| 10 | Cargar usuarios vecinos definitivos | Daniel + Junta | Pendiente | Cada vecino ve solo su apto |

Guía: [`Checklist-Cuentas-Supabase-Vercel.md`](Checklist-Cuentas-Supabase-Vercel.md).
Verificación rápida: `npm run check:supabase` (usa `--strict` cuando las tablas ya existan).

## 2. Datos faltantes

| ID | Falta | Impacto | Acción |
|---|---|---|---|
| V-01 | Criterio del corte de 11.255,68 Bs | Saldo anterior de recibos | Consultar a la contadora (P-09) y ajustar el importador |
| V-02 | Cobranza del apto 67 | Estado de cuenta incompleto | Conseguir el reporte o registrar el pago |
| V-03 | 3 cuotas de gas de 58 | Total de gas subestimado | Completar `gas_julio.csv` |
| V-05 | `personas.csv` (cédulas y nombres) | Sin login vecinal ni padrón nominal | Entregar plantilla `personas.example.csv` a la Junta |
| V-06 | Datos de contacto | Notificaciones | Definir si se usan correo/teléfono y su consentimiento |
| V-07 | Centavos en hasta 17 recibos | Diferencias ≤ 1,33 USD | Toleradas; revisar solo si la Junta lo exige |
| V-09/V-10 | Reglas de negocio abiertas | Reportes y morosidad | Cerrar con la Junta antes de Fase 5 |
| P-40 | Revisión legal del reporte público de morosos | Bloquea publicar `v_morosos_publico` | Validar con asesoría legal; hoy sin grant a `anon` |

## 3. Fase 5 — módulos MVP (orden propuesto)

| Orden | Módulo | RF | Entregable mínimo |
|---|---|---|---|
| 1 | Padrón y usuarios | RF-06–RF-09 | CRUD de aptos/personas, roles, activar/desactivar |
| 2 | Cobranza de condominio | RF-19–RF-30 | Periodos, recibos, pagos, aplicaciones, estado de cuenta y morosos |
| 3 | Gas | RF-31–RF-35 | Periodo mensual, cuota USD, pagos y reporte |
| 4 | Locales | RF-36–RF-40 | Cuenta por local, cuotas y pagos |
| 5 | Ingresos, egresos y conciliación | RF-41–RF-47 | Movimientos, egresos, otros ingresos y conciliación bancaria |
| 6 | Cartelera | RF-10–RF-13 | Anuncios con vigencia, adjuntos y publicación |
| 7 | Averías | RF-14–RF-18 | Reporte, estados, eventos y fotos |
| 8 | Reportes y exportación | RF-48–RF-52 | Estado de cuenta PDF/Excel, ingresos/egresos, morosos |
| 9 | Mensajes y notas | RF-53–RF-54 | Notas internas por apto y observaciones |

Decisión del 19/11/2026: iniciar Fase 5 por **Cobranza** (hay datos 2026 y es el
núcleo del sistema). Padrón queda como soporte para altas y login vecinal.

Cada módulo debe incluir: Server Actions/route handlers, validación Zod, RLS
probada, estados de carga/error y al menos un caso de prueba manual documentado.

## 4. Deuda técnica y calidad

- [ ] Regenerar `src/types/db.ts` con `npm run db:types` tras `db:push` y eliminar tipos manuales.
- [ ] Añadir pruebas automatizadas (Vitest + Testing Library) para montos, cuadres y RLS.
- [ ] Configurar CI en GitHub Actions: `lint`, `typecheck`, `build`, `validate`, `check:supabase --strict`.
- [ ] Añadir `error.tsx`, `loading.tsx` y `not-found.tsx` por segmento.
- [ ] Revisar accesibilidad (foco, contraste, teclado) con la skill `accessibility`.
- [ ] Definir política de respaldo/restauración de Supabase y probarla.
- [ ] Evaluar `next/image` y optimización de adjuntos en Storage.
- [ ] Revisar límites de Vercel Hobby (cron, tiempo de función, ancho de banda).
- [ ] Rotar claves si alguna se expone y documentar el procedimiento.
- [ ] Añadir `supabase/tests/` con pruebas SQL de RLS si el plan lo permite.

## 5. Documentación y cierre

- [ ] Capturar inventario de `documentacion/Docs/Scaneos/` en `Inventario.md` (si falta).
- [ ] Redactar manual de usuario y de administración (RNF-20).
- [ ] Preparar acta de validación del piloto en paralelo (D-20).
- [ ] Actualizar `Avance.md`, `LUMA.md` y este archivo al cerrar cada módulo.
- [ ] Transferir cuentas de Supabase/Vercel a la Junta al finalizar.

## 6. Definition of done de la Fase 4

- [x] Migraciones, RLS, vistas y triggers versionados en el repo.
- [x] Importador y verificador implementados.
- [x] Landing, login y panel con MUI; ruta `/api/health` implementada.
- [x] `npm run lint`, `npm run typecheck`, `npm run build` y `npm run validate` correctos.
- [x] `npm audit` en 0 vulnerabilidades.
- [x] autoskills + MUI Skills versionadas en `.agents/skills` (`.claude/` ignorado).
- [x] Proyecto Supabase creado y claves verificadas con `npm run check:supabase`.
- [ ] Migraciones aplicadas en Supabase.
- [ ] Seed ejecutado y verificado en la nube (idempotencia incluida).
- [ ] `/api/health` responde 200 contra la base.
- [ ] Deploy en Vercel con variables y cron.
- [ ] Datos base verificados y usuarios vecinos cargados.

## 7. Riesgos vigentes

| Riesgo | Mitigación |
|---|---|
| CLI sin vincular y tablas ausentes | Ejecutar `login` → `link` → `db:push` en una sola sesión |
| Clave de servicio con alcance limitado | Repetir `check:supabase`; si falla, usar `service_role` legacy |
| Datos personales incompletos (V-05) | No bloquear el modelo; cargar después con RLS probada |
| Reporte público de morosos sin base legal | Mantenerlo deshabilitado hasta P-40 |
| Diferencias de centavos | Tolerancias documentadas y verificador reproducible |
| Dependencia de un solo administrador | Crear al menos dos admins y documentar recuperación |
| Repo en OneDrive sincronizado desde dos equipos | Revisar `git status` antes de editar o commitear |
