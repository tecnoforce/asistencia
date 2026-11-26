# Despliegue en Easypanel

Este documento describe el despliegue de producción de `asistencia` en Easypanel usando **dos servicios creados desde cero**: la app `asistencia` y la base de datos `asistencia-db`.

## 0. Decisiones de configuración

| Concepto | Valor |
|---|---|
| Repositorio | `https://github.com/tecnoforce/asistencia` |
| Rama | `main` |
| Proyecto Easypanel | `asistencia` |
| Servicio App | `asistencia` |
| Servicio Postgres | `asistencia-db` |
| Nombre de la BD lógica | `asistencia` |
| Imagen de Postgres | `postgres:16-alpine` |
| Dominio | El generado por Easypanel (no se requiere dominio propio) |
| `APP_URL` | `https://$(PRIMARY_DOMAIN)` |
| `ADMIN_EMAIL` | `admin@$(PRIMARY_DOMAIN)` |
| seed inicial | `RUN_SEED=true` en el primer despliegue |

`$(PRIMARY_DOMAIN)` es una variable mágica de Easypanel: se sustituye por el host del dominio principal del servicio. Por eso no hay que escribir a mano el dominio generado.

---

## 1. Preparación local y subida a GitHub

```powershell
cd D:\Test\asistencia

npm run typecheck
npm run lint
npm test
npm run build

git init -b main
git remote add origin https://github.com/tecnoforce/asistencia.git
git add .
git commit -m "chore(deploy): prepare EasyPanel deployment"

git fetch origin
git merge origin/main --allow-unrelated-histories
# Resolver README.md conservando la versión local (más completa).
git add README.md
git commit -m "merge: reconcile upstream README"

git push -u origin main
```

La autenticación de GitHub se hace con la sesión ya configurada de GitHub CLI (`gh auth status`). El token no se guarda en el repositorio ni se incluye en la URL remota.

---

## 2. Crear la base de datos `asistencia-db`

1. Abrir Easypanel y crear el proyecto `asistencia`.
2. Dentro del proyecto: **New Service → Postgres**.
3. Service name: `asistencia-db`.
4. Database name: `asistencia`.
5. User: dejar el valor por defecto `postgres`.
6. Password: dejar que Easypanel la genere.
7. Docker image: `postgres:16-alpine`.
8. Crear el servicio y esperar a que esté **running**.
9. Abrir **Credentials** y copiar la **internal connection URL**.

La URL incluye `sslmode=disable` porque es red privada; eso es correcto. Ajustar el schema antes de pegarla en la app:

- Sin query string: `...?schema=public`
- Con `?sslmode=disable`: `...&schema=public`

No exponer PostgreSQL públicamente salvo necesidad expresa.

---

## 3. Crear la app `asistencia`

1. **New Service → App**.
2. Service name: `asistencia`.
3. Source:
   - Type: **GitHub**
   - Owner/Repo: `tecnoforce/asistencia`
   - Branch: `main`
   - Path: `/`
4. Build:
   - Type: **Dockerfile**
   - Dockerfile path: `Dockerfile`
5. Ports: contenedor `3000`, protocolo `http`.
6. Environment: pegar el bloque de la sección 4.
7. Domains:
   - Usar el dominio autogenerado por Easypanel.
   - Marcarlo como **primary** (botón de estrella).
   - HTTPS activado.
8. Guardar y pulsar **Deploy**.
9. Si no arranca solo, pulsar **Start**.
10. Activar **Auto Deploy**.

> En Easypanel guardar ajustes no despliega automáticamente: hay que pulsar **Deploy**.

---

## 4. Variables de entorno

```dotenv
NODE_ENV=production
PORT=3000
RUN_SEED=true
DATABASE_URL=<URL_INTERNA_DE_CREDENTIALS_DE_asistencia-db>
AUTH_SECRET=<AUTH_SECRET_GENERADO>
APP_URL=https://$(PRIMARY_DOMAIN)
TZ=America/Mexico_City
ADMIN_EMAIL=admin@$(PRIMARY_DOMAIN)
ADMIN_PASSWORD=<ADMIN_PASSWORD_GENERADO>
NOMBRE_INSTITUCION=Secretaría de Salud
RATE_LIMIT_BUSCAR_POR_MIN=20
RATE_LIMIT_REGISTRAR_POR_MIN=10
```

Generar `AUTH_SECRET`:

```powershell
[Convert]::ToBase64String((1..48 | ForEach-Object { Get-Random -Minimum 0 -Maximum 256 }))
```

Notas:

- `APP_URL` debe coincidir con el `Origin` que envía el navegador; por eso se usa la variable mágica en lugar de un dominio escrito a mano.
- `NODE_ENV=production` activa cookies `secure`; el dominio de Easypanel already termina HTTPS.
- El seed crea el ADMIN y 10 empleados ficticios. Guardar `ADMIN_EMAIL` y `ADMIN_PASSWORD` antes del primer arranque: el seed no actualiza la contraseña de usuarios ya existentes.
- Tras el primer login, cambiar la contraseña desde el panel. Opcionalmente poner `RUN_SEED=false` y volver a desplegar.

---

## 5. Verificación

1. `https://$(PRIMARY_DOMAIN)/api/health` debe responder:

   ```json
   { "ok": true, "servicio": "asistencia-rh" }
   ```

2. `https://$(PRIMARY_DOMAIN)/asistencia` debe mostrar el kiosco. Empleado de prueba del seed: `17788`.

3. `https://$(PRIMARY_DOMAIN)/admin/login` debe aceptar `ADMIN_EMAIL` / `ADMIN_PASSWORD`.

4. Los logs deben mostrar:

   ```text
   [entrypoint] Aplicando migraciones de PostgreSQL...
   [entrypoint] Ejecutando seed idempotente...
   Seed completado: configuración, usuario ADMIN y 10 empleados ficticios.
   [entrypoint] Iniciando aplicación en el puerto 3000...
   ```

---

## 6. Backups y mantenimiento

- En `asistencia-db → Backups`: configurar storage provider, cron `0 23 * * *`, retención 30 días y probar un backup manual.
- No destruir `asistencia-db`: sus datos quedan en `/etc/easypanel/projects/asistencia/asistencia-db/data`.
- Opcional: montar un volumen persistente en `asistencia` sobre `/app/backups` para conservar exportaciones XLSX.

---

## 7. API opcional

Sustituir `$EP_URL` por la URL de Easypanel y `$EP_TOKEN` por un API token de Easypanel.

```bash
curl -X POST "$EP_URL/api/createPostgresService" \
  -H "Authorization: Bearer $EP_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "projectName": "asistencia",
    "serviceName": "asistencia-db",
    "databaseName": "asistencia",
    "image": "postgres:16-alpine"
  }'

curl -X POST "$EP_URL/api/createAppService" \
  -H "Authorization: Bearer $EP_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{ "projectName": "asistencia", "serviceName": "asistencia" }'

curl -X POST "$EP_URL/api/updateAppSourceGithub" \
  -H "Authorization: Bearer $EP_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "projectName": "asistencia",
    "serviceName": "asistencia",
    "owner": "tecnoforce",
    "repo": "asistencia",
    "ref": "main",
    "path": "/"
  }'
```

---

## 8. Problemas frecuentes

| Síntoma | Acción |
|---|---|
| `/api/health` devuelve 503 | Revisar `DATABASE_URL` y que `asistencia-db` esté corriendo |
| Logs con `P1001` | Esperar a la DB y hacer **Restart** de `asistencia` |
| Login falla | Comprobar que el seed corrió y que `ADMIN_EMAIL` no cambió después |
| Botones sin respuesta en el panel | **Force Rebuild** para evitar build mezclado con la CSP |
| `429` en el kiosco | Ajustar `RATE_LIMIT_*` o esperar un minuto |
