# Runbook — Operación, respaldo, credenciales y traspaso (post Fase 5)

| Campo | Valor |
|---|---|
| Fecha | 20/12/2026 |
| Estado | Runbook operativo — acciones manuales pendientes de ejecución (Daniel) |
| Alcance | Respaldo y restauración de prueba · Rotación de claves · Gestor de contraseñas · Segundo administrador · Cuenta `CONTADOR` real · Región/límites Free · Traspaso (D-18/D-20) · Decisión Pro/Leaked Password Protection |
| Referencias | [`Siguiente-Paso-Post-Fase-5.md`](Siguiente-Paso-Post-Fase-5.md) §4 (B1–B4) · [`Pendientes.md`](Pendientes.md) §4, §5 y §8 · [`Checklist.md`](Checklist.md) §1.6 · [`LUMA.md`](LUMA.md) §10.8 y §15.3 |
| Regla | Nada de datos personales ni claves en el repo |

---

## 0. Responsables y reglas

- **Daniel** ejecuta las acciones manuales en Supabase, Vercel y el gestor de contraseñas.
- Las claves y credenciales temporales **solo** viven en `documentacion/data/personal/` (ignorado por git) mientras dura la operación; luego se mueven al gestor de contraseñas y se borran del equipo.
- Nunca se imprimen claves en consola ni se versionan. Al cerrar cada bloque, anotar fecha y evidencia en §10.

---

## 1. Respaldo y restauración de prueba

### 1.1 Política

- El plan **Free** de Supabase no incluye backups automáticos descargables ni Point-in-Time Recovery (PITR); esos respaldos requieren plan Pro (ver §6).
- Mientras se use Free, el respaldo es **manual y periódico** (mínimo semanal durante el piloto) con `supabase db dump`, guardado cifrado fuera del repo (gestor/nube de la Junta).
- También deben respaldarse los buckets privados (`comprobantes`, `fotos-averias`, `anuncios`), que no salen en el dump de la base.

### 1.2 Crear el respaldo (base de datos)

```powershell
# Con el proyecto vinculado (npx supabase link --project-ref sofxlgfmgosnbggcfbdw)
npx supabase db dump --linked -f "respaldo-luma-AAAA-MM-DD.sql"
```

- Guardar el archivo **cifrado** (ZIP con contraseña o gestor) fuera del repo y de `documentacion/data/personal/`.
- No commitear el respaldo.

### 1.3 Respaldo de Storage

- Descargar manualmente los objetos de los buckets `comprobantes`, `fotos-averias` y `anuncios` desde el dashboard (Storage → bucket → seleccionar → descargar) o con un script de solo lectura con `service_role` fuera del repo.
- Guardar junto al respaldo SQL con la misma fecha.

### 1.4 Restauración de prueba (en un entorno aparte)

1. Crear un **proyecto Supabase de prueba** (o usar un entorno local con `npx supabase start`).
2. Aplicar el esquema y los datos del respaldo en ese entorno (psql o `supabase db reset` con el dump).
3. Verificar que existen las tablas, vistas, RLS, funciones y los conteos esperados (101 aptos, 100 recibos, 55 cuotas de gas, 5 locales, 19 egresos; ver `npm run verify`).
4. Probar al menos: login de un usuario de prueba/ADMIN, lectura de `/panel/cobranza` y descarga de un comprobante desde Storage de prueba.
5. Anotar fecha, archivo usado y resultado. Eliminar el proyecto de prueba al terminar.

**Criterio de cierre:** restauración verificada en un proyecto/entorno aparte, sin tocar producción.

---

## 2. Rotación de claves y procedimiento ante exposición

### 2.1 Qué claves existen

| Secreto | Dónde vive | Rotación |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Vercel + `.env.local` | No es secreto (no rotar) |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel + `.env.local` | Supabase → Project Settings → API → Reset `anon` (cambia también la URL del endpoint de Auth/Storage si se resetea el JWT secret) |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel + `.env.local` (solo servidor/scripts) | Supabase → Project Settings → API → Reset `service_role` |
| Contraseña de base de datos | Gestor de contraseñas | Supabase → Project Settings → Database → Reset database password |
| `AUTH_EMAIL_TEMPLATE` | Vercel + `.env.local` | Alias de Gmail oculto; si se expone, cambiar alias |
| `RESET_IP_SALT` | Vercel + `.env.local` | Generar un valor aleatorio nuevo (`openssl rand -hex 32`) |
| Usuario/clave `admin` y cuentas | Gestor de contraseñas | `provision-admin`/`provision-contador` o `/panel/claves` |

### 2.2 Procedimiento de rotación

1. Generar/resetear el secreto en Supabase o Vercel según la tabla.
2. Actualizar las variables en **Production, Preview y Development** de Vercel.
3. Actualizar `.env.local` local (nunca commitear).
4. Redeploy de Vercel y verificar `/api/health` (`ok: true`, `db: "ok"`).
5. Ejecutar `npm run check:supabase -- --strict`: 0 errores y 0 advertencias.

### 2.3 Procedimiento ante exposición de una clave

1. **Rotar de inmediato** la clave expuesta (§2.2) y, si es `service_role` o la contraseña de la base, rotar ambas.
2. Revisar accesos a Supabase (Auth → Users y logs de Auth; `auditoria` en la base) buscando altas o cambios no reconocidos.
3. Cerrar sesiones afectadas (Supabase → Authentication → Users → cerrar sesión global desde el dashboard si aplica).
4. Cambiar credenciales de los usuarios administradores y de la cuenta `CONTADOR` si corresponde.
5. Revisar que el repo y el historial de git no contengan la clave; si está en el historial, rotarla igualmente y documentar.
6. Anotar fecha, clave afectada, acciones y verificación en §10.

---

## 3. Credenciales en gestor de contraseñas y borrado de locales

1. Crear la bóveda/carpeta de LUMA en el gestor de contraseñas del equipo y compartirla de forma segura con la Junta.
2. Cargar: URL y claves de Supabase (`anon`, `service_role`), contraseña de base de datos, variables de Vercel (`AUTH_EMAIL_TEMPLATE`, `RESET_IP_SALT`), credenciales de `admin`, segundo administrador, `CONTADOR` real y el CSV de claves temporales de los apartamentos.
3. Verificar que `documentacion/data/personal/` contiene los archivos esperados antes de borrar; opcionalmente respaldar cifrado en el gestor.
4. Borrar los archivos locales de `documentacion/data/personal/` (`Remove-Item -Recurse -Force documentacion\data\personal`).
5. Confirmar con `git status` que no hay secretos rastreados ni archivos nuevos en el repo.

**Criterio de cierre:** credenciales en el gestor, carpeta `documentacion/data/personal/` vacía/eliminada y repo limpio.

---

## 4. Segundo administrador (B1)

Objetivo: evitar dependencia de un solo administrador (riesgo documentado en `Pendientes.md` §7).

- El campo `perfiles.usuario` exige el formato `admin` o `apto[a-z0-9]+`; el segundo admin usa un usuario con prefijo `apto` (p. ej. `aptoadmin2`).
- El script es `scripts/provision-admin.mjs` (`npm run provision:admin`), con `--usuario`, `--dry-run` y `--password` opcional.

```powershell
# Simular
npm run provision:admin -- --usuario=aptoadmin2 --dry-run

# Crear/actualizar (la clave temporal se escribe en documentacion/data/personal/)
npm run provision:admin -- --usuario=aptoadmin2
```

1. Probar login en `/panel` con el segundo admin y verificar que accede a las rutas `ADMIN`.
2. Guardar las credenciales en el gestor de contraseñas y borrar el archivo temporal (§3).
3. Anotar el usuario (no la clave) en §10.

### Recuperación de administradores

- **Un admin conserva acceso:** desde `/panel/claves` puede generar una clave temporal a la cuenta bloqueada, o ejecutar `npm run provision:admin -- --usuario=<usuario> --password=<nueva>` para restablecerla.
- **Ambos admins bloqueados:** ejecutar en el equipo con la `service_role` configurada:

  ```powershell
  npm run provision:admin -- --usuario=<usuario> --password=<nueva-clave>
  ```

  (o restablecer la contraseña desde Supabase → Authentication → Users). Documentar el incidente en §10.

**Criterio de cierre:** segundo administrador creado, login verificado y recuperación documentada.

---

## 5. Cuenta `CONTADOR` real (B4)

- Cuando la Junta entregue los datos de la contadora:

  ```powershell
  npm run provision:contador -- --usuario=<usuario>
  ```

- Verificar solo lectura (puede ver cobranza, gas, locales, egresos, reportes y notas; no crea ni edita).
- Entregar credenciales por canal privado y moverlas al gestor de contraseñas.
- La cuenta temporal de prueba ya no existe; esta es la cuenta real.

---

## 6. Región de Supabase, límites del plan Free y traspaso (D-18/D-20)

### 6.1 Región

- Anotar la región del proyecto (Supabase → Project Settings → General → Region): `________________`.
- Recomendación: la más cercana a Venezuela (`South America (São Paulo)` si está disponible; confirmar en el dashboard).

### 6.2 Límites del plan Free a vigilar

- Tamaño de base (500 MB), almacenamiento (1 GB), ancho de banda y usuarios activos mensuales del plan Free.
- **Pausa por inactividad:** los proyectos Free pueden pausarse tras un periodo sin actividad; el cron diario de `/api/health` (Vercel) ayuda a mantener actividad, pero verificar el estado del proyecto periódicamente.
- Sin backups automáticos ni PITR; sin Leaked Password Protection (§7).

### 6.3 Piloto en paralelo (D-20)

- Operar un mes en paralelo con Excel antes de depender solo del sistema.
- Registrar diferencias y cerrar el acta de validación del piloto.

### 6.4 Traspaso final (D-18)

1. Definir con la Junta si las cuentas de Supabase/Vercel/GitHub se transfieren o se crean nuevas a su nombre.
2. Si se transfieren: cambiar titularidad y **rotar todas las claves** (§2.2) durante la transferencia.
3. Actualizar variables en Vercel, verificar `/api/health`, `npm run check:supabase -- --strict` y `npm run verify`.
4. Revocar accesos de los estudiantes tras la entrega.
5. Firmar acta de traspaso (D-18) y adjuntar evidencia.

---

## 7. Decisión sobre Supabase Pro (Leaked Password Protection)

- **Leaked Password Protection** requiere Supabase **Pro** o superior; en Free no está disponible y queda como advertencia aceptada en los Advisors de seguridad.
- Pro también habilita backups automáticos y PITR (reduce el riesgo del respaldo manual de §1).
- **Recomendación:** evaluar Pro antes del piloto si la Junta puede asumir el costo; si se aprueba, activar en Supabase → Authentication → Providers/Password → *Check leaked passwords*, sin cambios de código.
- Si se decide seguir en Free: dejar constancia de la decisión y mantener el respaldo manual (§1) y el cron diario.
- **Decisión de la Junta:** `________________` (fecha: `__________`).

---

## 8. Checklist de cierre operativo

- [ ] Respaldo de base y Storage ejecutado y restauración de prueba verificada en entorno aparte.
- [ ] Rotación de claves documentada y procedimiento ante exposición revisado.
- [ ] Credenciales movidas a gestor de contraseñas y `documentacion/data/personal/` borrado.
- [ ] Segundo administrador creado y recuperación documentada.
- [ ] Cuenta `CONTADOR` real creada cuando la Junta entregue los datos.
- [ ] Región y límites del plan Free registrados; mitigación de pausa verificada.
- [ ] Decisión Pro / Leaked Password Protection registrada.
- [ ] Acta de validación del piloto (D-20) firmada tras el mes en paralelo.
- [ ] Acta de traspaso final (D-18) firmada y accesos revocados.

---

## 9. Referencias rápidas de comandos

| Comando | Uso |
|---|---|
| `npx supabase db dump --linked -f <archivo>.sql` | Respaldo de base de datos |
| `npm run provision:admin -- --usuario=<usuario> --dry-run` | Simular segundo administrador |
| `npm run provision:admin -- --usuario=<usuario>` | Crear/actualizar administrador |
| `npm run provision:contador -- --usuario=<usuario>` | Crear cuenta `CONTADOR` real |
| `npm run check:supabase -- --strict` | Verificar configuración y claves |
| `npm run verify` | Verificar cuadres contra la base |

---

## 10. Registro de evidencia

| Fecha | Acción | Responsable | Resultado / evidencia |
|---|---|---|---|
| | Respuesta y restauración de prueba | Daniel | Pendiente |
| | Segundo administrador (`<usuario>`) | Daniel | Pendiente |
| | Credenciales en gestor + borrado local | Daniel | Pendiente |
| | Región y plan Free revisados | Daniel | Pendiente |
| | Decisión Pro / Leaked Password | Junta | Pendiente |
| | Cuenta `CONTADOR` real | Daniel | Pendiente (datos de la Junta) |
| | Acta piloto (D-20) | Junta | Pendiente |
| | Acta traspaso (D-18) | Junta | Pendiente |
