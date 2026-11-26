# Sistema de captura de asistencia (Recursos Humanos)

App de asistencia para Secretaria.

Aplicación web en español (México) con dos frentes:

- **Kiosco público** en `/asistencia`: el empleado captura solo su número de empleado, verifica sus datos generales y registra su asistencia.
- **Panel administrativo** en `/admin`: empleados, importación de Excel, asistencias, incidencias, reportes R1–R7, días inhábiles, usuarios, configuración y bitácora.

Toda la fecha y hora del registro se calculan en el servidor en `America/Mexico_City` (`dd/mm/aaaa`, hora 24 h). **Todos los datos incluidos en el código, seeds, fixtures y ejemplos son ficticios.**

## Stack

- Next.js 15 (App Router) + React 19 + TypeScript
- PostgreSQL 16 + Prisma 6
- Tailwind CSS v4 + componentes estilo shadcn/ui
- react-hook-form + zod, TanStack Table, Recharts, ExcelJS, Luxon
- JWT (`jose`) en cookie `httpOnly` + contraseñas argon2 (`@node-rs/argon2`)
- `rate-limiter-flexible`, Vitest, Playwright, Docker multi-stage

## Requisitos

- Node.js 22 o superior (probado con Node 22/24)
- Docker 29+ y Docker Compose v5+ (para la opción contenedorizada)
- PostgreSQL 16 (solo si se ejecuta sin Docker)

## Puesta en marcha con Docker (recomendado)

```powershell
docker compose up --build
```

- Aplicación: <http://localhost:3000>
- Kiosco: <http://localhost:3000/asistencia>
- Panel: <http://localhost:3000/admin>
- Base de datos: expuesta en el host en el puerto **5433** (el 5432 suele estar ocupado por una instalación local; el contenedor de la app conecta internamente a `db:5432`).

El contenedor aplica migraciones con `prisma migrate deploy` y ejecuta el seed idempotente una sola vez (`RUN_SEED=true`). El usuario inicial es ficticio:

| Correo | Contraseña | Rol |
|---|---|---|
| `admin@example.com` | `CambiaEstaContrasena123` | `ADMIN` |

**Cambia `AUTH_SECRET`, `ADMIN_PASSWORD` y las credenciales de PostgreSQL antes de usar la aplicación fuera de un entorno de desarrollo.**

Detener y limpiar:

```powershell
docker compose down
docker compose down -v   # elimina también el volumen pgdata
```

## Desarrollo local (sin contenedor de aplicación)

```powershell
cp .env.example .env
npm install
# Si usas el PostgreSQL de docker compose, ajusta DATABASE_URL a 127.0.0.1:5433
npm run db:migrate
npm run db:seed
npm run dev
```

Variables principales (ver `.env.example`):

| Variable | Descripción |
|---|---|
| `DATABASE_URL` | Cadena de conexión de PostgreSQL (schema `public`). |
| `AUTH_SECRET` | Secreto para firmar JWT; mínimo 32 caracteres. |
| `APP_URL` | Origen permitido para peticiones (`validarOrigin`) y URLs absolutas. |
| `TZ` | `America/Mexico_City`. |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Credenciales del primer usuario `ADMIN` creado por el seed. |
| `NOMBRE_INSTITUCION` | Nombre mostrado en el kiosco. |
| `RATE_LIMIT_BUSCAR_POR_MIN`, `RATE_LIMIT_REGISTRAR_POR_MIN` | Límites por IP y minuto (20 y 10 por defecto). |

## Despliegue en Easypanel

Producción con dos servicios creados desde cero dentro del proyecto `asistencia`:

| Objeto | Nombre |
|---|---|
| Proyecto | `asistencia` |
| App | `asistencia` |
| PostgreSQL | `asistencia-db` |
| Base de datos lógica | `asistencia` |

Resumen:

1. **New Service → Postgres** `asistencia-db`, database `asistencia`, imagen `postgres:16-alpine`, usuario default `postgres`, contraseña generada. Copiar la *internal connection URL* de **Credentials**.
2. **New Service → App** `asistencia`, Source **GitHub** `tecnoforce/asistencia`, rama `main`, Build **Dockerfile**, puerto interno `3000`.
3. Environment (sin dominio propio; Easypanel sustituye `$(PRIMARY_DOMAIN)`):

   ```dotenv
   NODE_ENV=production
   PORT=3000
   RUN_SEED=true
   DATABASE_URL=<URL_INTERNA_DE_CREDENTIALS_DE_asistencia-db>
   AUTH_SECRET=<secreto-de-al-menos-32-caracteres>
   APP_URL=https://$(PRIMARY_DOMAIN)
   TZ=America/Mexico_City
   ADMIN_EMAIL=admin@$(PRIMARY_DOMAIN)
   ADMIN_PASSWORD=<contraseña-larga-y-única>
   NOMBRE_INSTITUCION=Secretaría de Educación
   RATE_LIMIT_BUSCAR_POR_MIN=20
   RATE_LIMIT_REGISTRAR_POR_MIN=10
   ```

4. Marcar el dominio generado como **primary** con HTTPS, pulsar **Deploy** y luego **Start**.
5. Verificar `/api/health`, `/asistencia` y `/admin/login`. Activar **Auto Deploy** y backups diarios de PostgreSQL.

Si la URL copiada no tiene query string, añadir `?schema=public`; si ya trae `?sslmode=disable`, añadir `&schema=public`. `RUN_SEED=true` crea el ADMIN y 10 empleados ficticios la primera vez; el seed es idempotente pero no sobreescribe contraseñas existentes.

El paso a paso completo está en [`DEPLOY.md`](DEPLOY.md).

## Scripts

| Script | Uso |
|---|---|
| `npm run dev` | Servidor de desarrollo. |
| `npm run build` / `npm run start` | Compilación y servidor de producción (`output: standalone`). |
| `npm run typecheck` | Verificación de tipos (`tsc --noEmit`). |
| `npm run lint` / `npm run format` | ESLint plano / Prettier. |
| `npm test` | Pruebas unitarias y de integración (Vitest). |
| `npm run test:e2e` | Pruebas de extremo a extremo (Playwright, Chromium). |
| `npm run db:migrate` / `npm run db:deploy` | Migración de desarrollo / despliegue. |
| `npm run db:seed` | Seed idempotente (configuración, ADMIN y 10 empleados ficticios). |
| `npm run db:studio` | Prisma Studio. |
| `npm run fixture:generar` | Regenera `tests/fixtures/empleados_prueba.xlsx` (100 % ficticio). |
| `npm run import:limpiar` | Cancela simulaciones de importación con más de 24 h. |
| `npm run respaldo` | Exporta empleados y asistencias a `backups/*.xlsx`. |

### Tareas programadas (cron)

Los scripts de mantenimiento se ejecutan de forma independiente; no hay un cron dentro del contenedor. Ejemplos en el host:

```cron
# Cancelar simulaciones expiradas todos los días a las 02:00
0 2 * * * cd /ruta/asistencia && npm run import:limpiar >> logs/mantenimiento.log 2>&1

# Respaldo diario a las 23:30 (conservar los últimos 30 días)
30 23 * * * cd /ruta/asistencia && npm run respaldo >> logs/respaldo.log 2>&1 && find backups -name '*.xlsx' -mtime +30 -delete
```

En Windows puedes usar el **Programador de tareas** con `npm run import:limpiar` y `npm run respaldo`.

## Flujo del kiosco

1. El empleado captura su número (solo dígitos; sin PIN ni datos sensibles).
2. El servidor busca al empleado activo y devuelve únicamente número, nombre, puesto, área, cuadrante y municipio. Nunca expone CURP, RFC, NSS, domicilio ni teléfonos.
3. Al confirmar, el servidor calcula `fecha` y `hora`, valida la ventana del kiosco, la unicidad por empleado/día y el límite de peticiones.
4. Un segundo registro el mismo día responde `409` y muestra la hora del primero. Dos peticiones simultáneas producen exactamente un registro (restricción única + manejo de `P2002`).
5. El resultado se reinicia automáticamente a los 8 segundos, con botón manual «Nuevo registro».

## Importación de Excel

- Sube el archivo desde `/admin/importar`. Se detecta automáticamente la fila de encabezados (hoja `SLP CON VACANTES` del archivo de referencia).
- La simulación clasifica cada fila antes de escribir: `INVALIDO`, `DUPLICADO_EN_ARCHIVO`, `EXISTENTE`, `CONFLICTO`, `NUEVO` (en ese orden de precedencia).
- **Toda fila sin número de empleado asignado se omite por completo:** no se importa, no se clasifica y no aparece en el reporte. Esto incluye celdas vacías y las filas marcadas como `VACANTE` (en la columna de número o de nombre). Un número presente pero mal formado sí se reporta como `INVALIDO`.
- Se normalizan números con caracteres invisibles (`\u200B`), decimales `.0`, NSS de 10 dígitos, alias de municipio (`RIOVERDE` → `RIO VERDE`), fechas `dd/mm/aaaa`, ISO o seriales de Excel, teléfonos y CURP.
- Los empleados existentes **no se modifican**. Importar dos veces el mismo archivo inserta 0 registros la segunda vez.
- Las columnas de doping, credencial, importes y comentarios se ignoran.
- La simulación genera un reporte descargable con errores y advertencias; solo después de revisarlo se aplica la importación (transaccional).
- Las simulaciones expiran a las 24 h con `npm run import:limpiar`.

El fixture `tests/fixtures/empleados_prueba.xlsx` incluye una fila `VACANTE` y otra sin número (ambas ignoradas), un número con carácter invisible, un duplicado en archivo, un CURP en conflicto y una fila inválida.

## Panel administrativo y roles

| Permiso | ADMIN | RH | CONSULTA |
|---|---|---|---|
| Ver dashboard, empleados, asistencias y reportes | ✔ | ✔ | ✔ |
| Crear/editar empleados y dar de baja | ✔ | ✔ | ✖ |
| Importar Excel y registrar/corregir asistencia | ✔ | ✔ | ✖ |
| Ver datos sensibles (CURP, RFC, NSS, domicilio) | ✔ | ✔ | ✖ |
| Usuarios, configuración, días inhábiles y auditoría | ✔ | ✖ | ✖ |

`middleware.ts` protege `/admin/**` y `/api/admin/**` (excepto login). La sesión JWT se almacena en una cookie `httpOnly`, `sameSite=lax`, `secure` en producción, con vigencia de 8 horas; después de 5 intentos fallidos la cuenta se bloquea 15 minutos. Toda acción relevante de escritura queda en la bitácora `/admin/auditoria`.

## Reportes

R1 asistencias por rango, R2 resumen por empleado, R3 faltas, R4 retardos, R5 matriz de asistencia, R6 asistencia por cuadrante y R7 asistencia del día. Cada reporte se puede consultar como JSON y descargar en XLSX o CSV. R3 excluye fines de semana, días inhábiles y fechas anteriores a la contratación.

## Seguridad y accesibilidad

- Validación siempre en servidor (zod); la fecha/hora nunca se toma del cliente.
- Contraseñas con argon2, JWT firmado, cookie `httpOnly`, rotación de sesión al iniciar sesión.
- Límites de peticiones por IP para búsqueda y registro del kiosco (`429` al excederse).
- CSP, `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy` y `Permissions-Policy`. En desarrollo se habilita `'unsafe-eval'` únicamente para la hidratación de Next.js; en producción no se incluye.
- Interfaz en es-MX, foco visible, `aria-live` en resultados y errores, objetivos táctiles ≥ 48 px y estados que no dependen solo del color (WCAG 2.1 AA).
- Diseño responsivo: kiosco y login con anchos adaptables; panel con drawer accesible en móvil y sidebar fijo desde `lg`; grids de 1 a 5 columnas según breakpoint; tablas con scroll horizontal, aviso visual y foco de teclado.
- Tema claro/oscuro/sistema disponible en el kiosco, el login y el panel (selector junto al encabezado). La preferencia se guarda en `localStorage` (`tema-asistencia`) por dispositivo; `sistema` respeta `prefers-color-scheme` y reacciona a cambios del SO. Un script en `<head>` aplica el tema antes de la primera pintura para evitar destellos.

## Pruebas y verificación

```powershell
npm run typecheck
npm run lint
npm test
npm run test:e2e
npm run build
docker compose up --build
```

Las pruebas E2E usan el servidor de desarrollo de Playwright (`webServer`), los proyectos `chromium` (escritorio) y `mobile-chromium` (Pixel 5), `es-MX` y `America/Mexico_City`; limpian sus propios registros ficticios antes y después de ejecutarse. `responsive.spec.ts` verifica ausencia de desbordamiento horizontal, targets de 48 px, el drawer móvil y el scroll accesible de tablas; `tema.spec.ts` cubre los tres modos, la persistencia y el cambio real de tokens CSS. Los componentes cliente exponen `data-hidratado="true"` para que las pruebas esperen a la hidratación antes de interactuar (evita falsos fallos por clics previos a React).

`next dev` escribe en `.next-dev` y `next build`/`next start` en `.next`, de modo que ejecutar las E2E no corrompe el build de producción. Si se mezclaron artefactos de ambos modos, vuelve a ejecutar `npm run build` antes de `npm run start`.

### Criterios de aceptación verificados

| Criterio | Verificación |
|---|---|
| Captura, datos públicos sin sensibles, hora del servidor, duplicado y concurrencia | E2E `kiosco.spec.ts`, integración `asistencia-e-importacion.test.ts` |
| Número inexistente / empleado en BAJA / rate limit 429 | E2E `kiosco.spec.ts`, integración `asistencia-e-importacion.test.ts` |
| Encabezados, filas sin número/VACANTE omitidas, carácter invisible, existentes, doble importación y reporte de errores/advertencias | Integración `asistencia-e-importacion.test.ts`, unitarias `normalizadores.test.ts` e `importar-empleados.test.ts`, E2E `admin.spec.ts` |
| Columnas ignoradas de doping/credencial/importes/comentarios | `src/lib/excel/importar-empleados.ts` y fixture |
| Sesión `/admin`, roles, bitácora y reportes R1/R3 | E2E `admin.spec.ts`, endpoints `/api/admin/**`, `/admin/auditoria` |
| Diseño responsivo y accesibilidad táctil | E2E `responsive.spec.ts` en proyectos escritorio y móvil |
| Tema claro/oscuro/sistema en kiosco y panel, persistencia y seguimiento del SO | E2E `tema.spec.ts` en proyectos escritorio y móvil |
| `docker compose up`, pruebas en verde y documentación | Este README + scripts de verificación listados arriba |

## Solución de problemas

- **La página no responde a los botones en producción ni hay errores visibles:** casi siempre es un build mezclado: `next start` está sirviendo chunks de `next dev`, que usan `eval` y son bloqueados por la CSP (`script-src 'self' 'unsafe-inline'`). Ejecuta `npm run build` y reinicia; con `distDir` separado esto ya no debería ocurrir.
- **La página no responde a los botones en desarrollo:** revisa la CSP; Next.js dev necesita `'unsafe-eval'` en `script-src` (ya configurado condicionalmente en `next.config.ts`).
- **Error `P1000` al migrate/seed con Docker:** el puerto 5432 del host puede estar ocupado; usa `127.0.0.1:5433` en `DATABASE_URL` como en `.env` de desarrollo.
- **E2E con timeouts aleatorios:** asegúrate de que no haya otro servidor en `localhost:3000` o define `APP_URL` con el puerto correcto antes de `npm run test:e2e`.
