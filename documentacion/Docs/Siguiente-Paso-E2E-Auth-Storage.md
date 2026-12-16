# Siguiente paso — E2E de auth y Storage RLS

> Runbook para cerrar los dos pendientes que bloquean el despliegue: el flujo completo de autenticación en navegador y las políticas de Storage por rol. No es una prueba automatizada; es una prueba manual reproducible con evidencia.

| Campo | Valor |
|---|---|
| Fecha | 19/11/2026 |
| Estado | Completado el 16/12/2026 (evidencia en [`Checklist.md`](Checklist.md) §3 y §7) |
| Responsable | Daniel / equipo LUMA |
| Referencias | [`Implementaciones.md`](Implementaciones.md) · [`Pendientes.md`](Pendientes.md) · [`Checklist.md`](Checklist.md) |
| Regla | No pegar claves, contraseñas ni datos personales en este documento |

> **Ejecutado el 16/12/2026.** Las casillas se conservan como guía del procedimiento; el resultado consolidado está en [`Checklist.md`](Checklist.md) §3 y §7.

---

## 1. Objetivo

1. Verificar en navegador que un vecino puede completar el primer ingreso, acceder a su apartamento, cambiar sus preguntas y recuperar la clave.
2. Verificar que el administrador puede gestionar una solicitud de clave temporal.
3. Verificar que las políticas de Storage cumplen el aislamiento por rol.
4. Dejar evidencia y limpiar las cuentas/archivos de prueba.

## 2. Precondiciones

- [ ] Proyecto Supabase remoto activo y 16 migraciones aplicadas.
- [ ] `npm run check:supabase -- --strict` con 0 errores y 0 advertencias.
- [ ] App local levantada con `npm run dev`.
- [ ] Variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `AUTH_EMAIL_TEMPLATE` y `RESET_IP_SALT` cargadas.
- [ ] Admin `admin` con login verificado.
- [ ] Clave temporal vigente de `apto11` en el CSV de `documentacion/data/personal/`.
- [ ] Copia de seguridad del CSV de credenciales antes de modificar `apto11`.
- [ ] Buckets `comprobantes`, `fotos-averias` y `anuncios` privados.
- [ ] Cuenta `CONTADOR` de prueba disponible o creada para esta sesión.

> **Variables locales:** las cinco variables ya están cargadas en `.env`; no versionarlas ni pegarlas en documentos.

> **Cuenta `CONTADOR`:** hoy no hay una cuenta de contador en producción. Crear una temporal con service role, asignarle un perfil `CONTADOR` y eliminarla al final. No usar datos reales de la contadora.

## 3. Datos de prueba

| Dato | Valor |
|---|---|
| Vecino piloto | `apto11` |
| Admin | `admin` |
| Archivo de comprobante | Texto de prueba, sin datos personales |
| Archivo de avería | Imagen o texto de prueba, sin datos personales |
| Archivo de anuncio | Texto de prueba |
| Prefijo de archivos | `e2e-19-11-2026` |

No usar comprobantes reales ni nombres/cédulas de vecinos.

---

## 4. Prueba E2E de auth

### 4.1 Estado inicial

- [ ] Verificar en Supabase que `perfiles` de `apto11` tiene `debe_cambiar_password = true`.
- [ ] Verificar que `seguridad_configurada = false`.
- [ ] Verificar que no existe fila en `perfil_seguridad` para `apto11`.
- [ ] Confirmar que la clave temporal del CSV funciona.

### 4.2 Login y bloqueo del primer ingreso

1. [ ] Abrir `/login`.
2. [ ] Entrar con `apto11` y su clave temporal.
3. [ ] Verificar redirección a `/primer-ingreso`.
4. [ ] Intentar abrir `/panel` directamente.
5. [ ] Verificar que vuelve a `/primer-ingreso` o queda bloqueado.

**Resultado esperado:** el vecino no accede al panel ni a datos del apartamento antes de completar el onboarding.

### 4.3 Primer ingreso

1. [ ] Probar clave de menos de 8 caracteres; debe rechazarse.
2. [ ] Probar confirmación distinta; debe rechazarse.
3. [ ] Seleccionar 2 preguntas diferentes.
4. [ ] Probar seleccionar la misma pregunta dos veces; debe rechazarse.
5. [ ] Verificar la advertencia si se eligen las preguntas 11 y 12; no debe bloquear.
6. [ ] Registrar respuestas válidas.
7. [ ] Confirmar la declaración de recuperación.
8. [ ] Enviar el formulario.
9. [ ] Verificar redirección al panel.

**Resultado esperado:** `debe_cambiar_password = false`, `seguridad_configurada = true` y una fila nueva en `perfil_seguridad` con hashes.

### 4.4 Acceso y aislamiento del vecino

1. [ ] Verificar que el panel muestra el apartamento correcto.
2. [ ] Verificar que puede ver sus datos y no los de otro apartamento.
3. [ ] Intentar acceder a una ruta de otro apartamento o a un ID ajeno; debe denegarse.
4. [ ] Cerrar sesión y volver a entrar con la nueva clave.
5. [ ] Verificar que ya no redirige a `/primer-ingreso`.

### 4.5 Cambio de preguntas

1. [ ] Abrir `/panel/seguridad`.
2. [ ] Probar con contraseña actual incorrecta; debe rechazarse.
3. [ ] Cambiar a otras 2 preguntas y respuestas.
4. [ ] Guardar con la contraseña correcta.
5. [ ] Cerrar sesión.
6. [ ] En `/olvide-clave`, verificar que las preguntas nuevas son las que se muestran.
7. [ ] Probar una respuesta incorrecta; debe fallar sin revelar cuál es la incorrecta.
8. [ ] Probar ambas respuestas correctas; debe permitir cambiar la clave.

### 4.6 Solicitud y reset administrativo

1. [ ] En `/solicitar-reset`, enviar una solicitud para `apto11`.
2. [ ] Verificar que la solicitud aparece en `/panel/claves` como admin.
3. [ ] Generar una clave temporal.
4. [ ] Verificar que `debe_cambiar_password` vuelve a `true`.
5. [ ] Verificar que `seguridad_configurada` vuelve a `false` si el reset limpia la seguridad.
6. [ ] Cerrar sesión e iniciar con la clave temporal.
7. [ ] Verificar redirección a `/primer-ingreso`.
8. [ ] Repetir el onboarding con una clave definitiva de prueba.
9. [ ] Verificar que el login funciona y el panel abre.

### 4.7 Rate limit

No bloquear `apto11` durante el resto de la prueba. Usar una cuenta de prueba adicional o ejecutar este caso al final.

1. [ ] Realizar 5 intentos fallidos de recuperación para el mismo usuario/IP.
2. [ ] Verificar que el intento 6 se rechaza con un mensaje de espera.
3. [ ] Verificar el registro en `intentos_reset`.
4. [ ] Confirmar que el bloqueo es de 30 minutos.
5. [ ] No borrar los intentos si se usan como evidencia; si se limpian, dejar constancia.

### 4.8 Vista financiera `v_estado_cuenta`

1. [ ] Con `anon`, consultar `/rest/v1/v_estado_cuenta?select=periodo_id&limit=1`; debe responder 401/403.
2. [ ] Con `VECINO` (`apto11`), consultar la vista; debe devolver 0 filas.
3. [ ] Con `ADMIN`, consultar la vista; debe devolver filas.
4. [ ] Con `CONTADOR`, consultar la vista; debe devolver filas.
5. [ ] Confirmar en Supabase Advisors que no hay hallazgos `ERROR`.
6. [ ] Confirmar que `v_estado_cuenta` tiene `security_invoker=true` y solo `SELECT` para `authenticated`.

**Resultado esperado:** la vista global no expone datos a vecinos ni a `anon`; ADMIN/CONTADOR conservan la lectura financiera.

### 4.9 Limpieza de auth

- [x] Resetear `apto11` a una clave temporal nueva.
- [x] Dejar `apto11` en estado de primer ingreso.
- [x] Actualizar su fila en el CSV de credenciales.
- [x] Eliminar la cuenta `CONTADOR` temporal con `npm run provision:contador -- --cleanup`.
- [x] Eliminar solicitudes de prueba que no deban quedar en la bandeja.
- [x] Conservar los logs de auditoría necesarios como evidencia.
- [x] Confirmar que no quedaron cuentas de prueba adicionales.

---

## 5. Prueba de Storage RLS

### 5.1 Matriz esperada

| Bucket | Operación | `anon` | `VECINO` propio | `VECINO` ajeno | `CONTADOR` | `ADMIN` |
|---|---|---|---|---|---|---|
| `comprobantes` | Leer | Denegado | Permitido | Denegado | Permitido | Permitido |
| `comprobantes` | Subir | Denegado | Permitido | Denegado | Denegado | Permitido |
| `comprobantes` | Actualizar/borrar | Denegado | Denegado | Denegado | Denegado | Permitido |
| `fotos-averias` | Leer | Denegado | Permitido | Denegado | Permitido | Permitido |
| `fotos-averias` | Subir | Denegado | Permitido | Denegado | Denegado | Permitido |
| `fotos-averias` | Actualizar/borrar | Denegado | Denegado | Denegado | Denegado | Permitido |
| `anuncios` | Leer | Denegado | Permitido | Permitido | Permitido | Permitido |
| `anuncios` | Subir | Denegado | Denegado | Denegado | Denegado | Permitido |
| `anuncios` | Actualizar/borrar | Denegado | Denegado | Denegado | Denegado | Permitido |

> En `anuncios`, la lectura es para cualquier usuario autenticado, no solo para el vecino dueño del archivo.

### 5.2 Preparación

- [ ] Obtener el `apto_id` de `apto11`.
- [ ] Obtener el `auth_uid` de `apto11`.
- [ ] Crear la cuenta `CONTADOR` temporal con `npm run provision:contador`.
- [ ] Crear `.env.e2e` local (ignorado por git) con `E2E_VECINO_PASSWORD`, `E2E_CONTADOR_PASSWORD` y, opcionalmente, `E2E_ADMIN_PASSWORD`; ejecutar `npm run check:storage` con `apto11` ya onboarded.
- [ ] Preparar tres archivos de texto/imagen sin datos personales.

Rutas de prueba:

```text
comprobantes/<apto11_id>/e2e-19-11-2026.txt
fotos-averias/<apto11_uid>/e2e-19-11-2026.txt
anuncios/e2e-19-11-2026.txt
```

Ruta ajena para la prueba negativa:

```text
comprobantes/<otro_apto_id>/e2e-19-11-2026.txt
fotos-averias/<otro_uid>/e2e-19-11-2026.txt
```

### 5.3 Casos con `anon`

1. [ ] Intentar leer un objeto de `comprobantes`.
2. [ ] Intentar leer un objeto de `fotos-averias`.
3. [ ] Intentar leer un objeto de `anuncios`.
4. [ ] Intentar subir a los tres buckets.

**Resultado esperado:** todas las operaciones denegadas.

### 5.4 Casos con `VECINO`

1. [ ] Subir a `comprobantes/<apto11_id>/`.
2. [ ] Leer el archivo propio.
3. [ ] Intentar leer `comprobantes/<otro_apto_id>/`.
4. [ ] Intentar subir a `comprobantes/<otro_apto_id>/`.
5. [ ] Intentar actualizar o borrar el archivo propio.
6. [ ] Repetir las operaciones equivalentes en `fotos-averias` usando `auth_uid`.
7. [ ] Leer `anuncios`.
8. [ ] Intentar subir a `anuncios`.

**Resultado esperado:** solo lectura/escritura en su carpeta; lectura de anuncios; sin actualización/borrado propio; sin escritura en anuncios.

### 5.5 Casos con `CONTADOR`

1. [ ] Leer un comprobante de `apto11`.
2. [ ] Leer una foto de `fotos-averias`.
3. [ ] Leer un anuncio.
4. [ ] Intentar subir a `comprobantes`.
5. [ ] Intentar subir a `fotos-averias`.
6. [ ] Intentar subir a `anuncios`.

**Resultado esperado:** lectura permitida; escritura denegada en los tres buckets.

### 5.6 Casos con `ADMIN`

1. [ ] Leer y subir en `comprobantes`.
2. [ ] Leer y subir en `fotos-averias`.
3. [ ] Leer y subir en `anuncios`.
4. [ ] Borrar los archivos de prueba.

**Resultado esperado:** todas las operaciones permitidas.

### 5.7 Limpieza de Storage

- [ ] Borrar todos los objetos con prefijo `e2e-19-11-2026`.
- [ ] Verificar que los buckets quedan sin archivos de prueba.
- [ ] Eliminar la cuenta `CONTADOR` temporal con `npm run provision:contador -- --cleanup`.
- [ ] Confirmar que no se expusieron datos reales.

---

## 6. Evidencia

Registrar en esta tabla:

| # | Caso | Resultado esperado | Resultado obtenido | Evidencia |
|---|---|---|---|---|
| A1 | Login temporal de `apto11` | Redirige a `/primer-ingreso` | | |
| A2 | Acceso directo a `/panel` sin onboarding | Bloqueado | | |
| A3 | Onboarding completo | Panel habilitado | | |
| A4 | RLS de su apartamento | Solo su apartamento | | |
| A5 | Cambio de preguntas | Preguntas nuevas activas | | |
| A6 | Recuperación con respuestas | Permite nueva clave | | |
| A7 | Solicitud de reset | Visible para admin | | |
| A8 | Reset administrativo | Clave temporal y onboarding | | |
| A9 | Rate limit | Bloqueo tras 5 fallos | | |
| A10 | `v_estado_cuenta` con `anon` | Denegado | | |
| A11 | `v_estado_cuenta` con `VECINO` | 0 filas | | |
| A12 | `v_estado_cuenta` con `ADMIN`/`CONTADOR` | Filas | | |
| S1 | `anon` en Storage | Denegado | | |
| S2 | `VECINO` carpeta propia | Permitido | | |
| S3 | `VECINO` carpeta ajena | Denegado | | |
| S4 | `CONTADOR` lectura | Permitido | | |
| S5 | `CONTADOR` escritura | Denegado | | |
| S6 | `ADMIN` total | Permitido | | |

---

## 7. Criterios de aceptación

- [ ] El vecino no accede a datos antes de completar el primer ingreso.
- [ ] El onboarding guarda clave, preguntas y flags correctamente.
- [ ] La recuperación con 2 respuestas funciona; la incorrecta falla.
- [ ] El reset administrativo genera clave temporal y obliga onboarding.
- [ ] El rate limit bloquea después de 5 fallos.
- [ ] `v_estado_cuenta` no responde a `anon` y devuelve 0 filas a `VECINO`.
- [ ] `ADMIN` y `CONTADOR` leen `v_estado_cuenta`; advisor sin `ERROR`.
- [ ] `anon` no accede a ningún bucket privado.
- [ ] `VECINO` solo opera en su carpeta.
- [ ] `CONTADOR` solo lee.
- [ ] `ADMIN` puede leer, subir y borrar.
- [ ] No quedan cuentas ni archivos de prueba.
- [ ] `apto11` queda con una clave temporal nueva y su CSV actualizado.
- [ ] Los resultados se registran en [`Checklist.md`](Checklist.md).

## 8. Después de cerrar

1. Actualizar [`Pendientes.md`](Pendientes.md) y [`Implementaciones.md`](Implementaciones.md).
2. Desplegar en Vercel siguiendo [`Siguiente-Paso-Vercel.md`](Siguiente-Paso-Vercel.md) con las variables completas.
3. Verificar `/api/health` y el cron diario.
4. Iniciar Fase 5 por Cobranza.
