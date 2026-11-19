# Checklist de cuentas — Supabase y Vercel

> **Uso interno.** Marcar cada casilla a medida que se completa. **Nunca** pegar claves, contraseñas ni `service_role` en este documento, en el chat o en el repositorio (que es público). Los valores viven en `.env.local`/`.env` y en las variables de entorno de Vercel.

| Campo | Valor |
|---|---|
| Proyecto | LUMA — Torre 4, La Churuata |
| Fecha de apertura | 16/11/2026 |
| Última revisión | 19/11/2026 |
| Responsable | Equipo LUMA (Daniel, Isabella, Luis) |
| Costo | $0 (planes Free/Hobby) |
| Decisión | D-18 (cuentas a nombre de los estudiantes con traspaso final) |

Datos del proyecto (no son secretos):

| Dato | Valor |
|---|---|
| `project-ref` | `sofxlgfmgosnbggcfbdw` |
| URL base | `https://sofxlgfmgosnbggcfbdw.supabase.co` (sin `/rest/v1`) |
| Región | Por confirmar en el dashboard |

---

## 1. Supabase (≈ 15 min)

### Cuenta y proyecto
- [x] Crear cuenta con GitHub y activar 2FA. *(manual)*
- [x] Crear organización `luma` (plan Free). *(manual; nombre por confirmar)*
- [x] Crear proyecto `luma`. *(verificado por URL y Auth)*
- [x] Guardar la contraseña de la base en el gestor de contraseñas del equipo. *(manual)*
- [x] Copiar `Project URL`, `anon key` y `service_role key` a `.env.local`/`.env`. *(verificado con `npm run check:supabase`)*
- [x] Corregir la URL base: debe terminar en `.supabase.co`, **sin** `/rest/v1/`.

### Autenticación
- [x] Auth → Providers → Email activo. *(verificado)*
- [x] Desactivar registro público (`Allow new users to sign up` = off). *(verificado)*
- [x] Desactivar confirmación de correo (se usan correos sintéticos `${cedula}@luma.local`). *(verificado)*
- [ ] Site URL: `http://localhost:3000` al inicio; luego el dominio de Vercel.
- [ ] Redirect URLs: `http://localhost:3000/**` y `https://<proyecto>.vercel.app/**`.
- [ ] JWT expiry: 3600 s.

### Storage
- [x] Crear buckets privados `comprobantes`, `fotos-averias` y `anuncios`. *(verificado)*
- [ ] Definir políticas: el vecino solo lee/escribe lo suyo; `ADMIN` todo; `CONTADOR` solo lectura.
- [ ] Versionar la creación de buckets y sus políticas en una migración.

### CLI y migraciones (sin Docker)
- [ ] `npx supabase login`
- [ ] `npx supabase link --project-ref sofxlgfmgosnbggcfbdw`
- [ ] `npx supabase db push` (aplica `supabase/migrations/`)
- [ ] `npx supabase gen types typescript --linked > src/types/db.ts`

### Operación
- [ ] Keep-alive: cron diario de Vercel a `/api/health` (configurado en `vercel.json`, falta desplegar).
- [ ] Respaldo: `pg_dump` programado + prueba de restauración antes del piloto.
- [ ] Revisar límites Free: 500 MB de base, 1 GB de Storage, pausa por inactividad.
- [ ] Anotar región en el acta de traspaso (D-18).

---

## 2. Vercel (≈ 10 min)

### Cuenta y proyecto
- [ ] Crear cuenta con GitHub (plan Hobby).
- [ ] Importar el repositorio `danedsant/LUMA-SC`.
- [ ] Framework: Next.js · Root Directory: `.` · Build: `npm run build` · Install: `npm install`.
- [ ] Node 22 (`engines` en `package.json` y `.nvmrc`).

### Variables de entorno
Configurar en **Production**, **Preview** y **Development**:
- [ ] `NEXT_PUBLIC_SUPABASE_URL` (sin `/rest/v1`)
- [ ] `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- [ ] `SUPABASE_SERVICE_ROLE_KEY` (solo servidor; nunca `NEXT_PUBLIC_`)

### Despliegue
- [ ] Deploy inicial correcto y URL de producción anotada.
- [ ] Desactivar Deployment Protection para el dominio público.
- [ ] Verificar `vercel.json` con el cron diario de keep-alive.
- [ ] Verificar `GET /api/health` → 200.
- [ ] Probar login `ADMIN` y RLS con `VECINO` y `CONTADOR`.

### Riesgos y traspaso
- [ ] Documentar que Hobby no es para uso comercial; plan B: Cloudflare Pages.
- [ ] Documentar que la disponibilidad depende de terceros gratuitos (RNF-04).
- [ ] Al cierre: transferir proyecto/repo, rotar claves y firmar acta (D-18).

---

## 3. Criterios de aceptación

- [x] `npm run build`, `npm run lint`, `npm run typecheck` y `npm run validate` sin errores.
- [x] `npm run check:supabase` sin errores de configuración (tablas aún pendientes).
- [ ] Migraciones aplicadas en Supabase remoto.
- [ ] Seed importado dos veces sin duplicar (idempotencia T-02).
- [ ] 13/13 cuadres del validador reproducidos por `scripts/verify-cuadres.mjs`.
- [ ] `/api/health` responde 200.
- [ ] RLS: `VECINO` solo ve su apartamento; `CONTADOR` solo lectura; `ADMIN` total.
- [ ] Storage: políticas probadas con anon, `VECINO`, `CONTADOR` y `ADMIN`.
- [ ] Respaldo restaurado en un proyecto de prueba.

## 4. Registro de avance

| Fecha | Paso | Estado | Nota |
|---|---|---|---|
| 16/11/2026 | Checklist creado | ✅ | Pendiente ejecución manual de cuentas |
| 19/11/2026 | Supabase creado | ✅ | `project-ref` verificado; URL corregida sin `/rest/v1` |
| 19/11/2026 | Auth y buckets | ✅ | Email activo, signup off, autoconfirm on; 3 buckets privados |
| 19/11/2026 | Claves en `.env` | ✅ | Anon y service válidas; `npm run check:supabase` OK |
| | CLI vinculado | ⬜ | Falta `npx supabase login` y `link` |
| | Migraciones aplicadas | ⬜ | `aptos` aún no existe en PostgREST |
| | Seed importado | ⬜ | |
| | Políticas de Storage | ⬜ | |
| | Vercel importado | ⬜ | |
| | Health + RLS verificados | ⬜ | |
| | Traspaso firmado | ⬜ | |
