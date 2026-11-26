# PLAN DE DESARROLLO: SISTEMA DE CAPTURA DE ASISTENCIA PARA RECURSOS HUMANOS

> Documento pensado para entregarse a una IA de programación (Claude Code, Cursor, etc.) para que genere la aplicación completa.
> Idioma de la interfaz, mensajes, comentarios y nombres de campos visibles: **español (México)**.
> Zona horaria del sistema: **America/Mexico_City**.

---

## 0. INSTRUCCIONES PARA LA IA QUE GENERARÁ LA APLICACIÓN

1. Lee TODO este documento antes de escribir código.
2. Genera el proyecto completo y funcional, siguiendo el orden de las fases de la sección 15.
3. No inventes tecnologías distintas a las indicadas en la sección 3. Si algo es ambiguo, toma la opción más simple y segura y documenta la decisión en el README.
4. Entrega código completo (no fragmentos ni "...resto del código"), con migraciones de Prisma, seed, Dockerfile, `.env.example` y README.
5. Toda validación debe hacerse en el servidor. La validación del cliente es solo para experiencia de usuario.
6. La fecha y la hora de la asistencia SIEMPRE las calcula el servidor. Nunca se aceptan del cliente.
7. No uses datos reales de personas en seeds, pruebas ni ejemplos. Usa datos ficticios.
8. Al terminar cada fase, verifica los criterios de aceptación de esa fase (sección 16).

---

## 1. OBJETIVO Y ALCANCE

Aplicación web para registrar la asistencia diaria de empleados y administrarla desde Recursos Humanos.

Se compone de dos partes dentro de una misma aplicación:

| Parte | Ruta | Usuario | Función |
|---|---|---|---|
| Captura de asistencia (front end público) | `/asistencia` | Empleado (sin login) | Captura su número de empleado, confirma sus datos y registra su asistencia del día |
| Administración (back end) | `/admin` | Personal de RH (con login) | Importar empleados desde Excel, consultar/corregir asistencias, reportes, configuración, usuarios |

Fuera de alcance de la versión 1: registro de salida, biometría, geolocalización, nómina, app móvil nativa. (Ver sección 17, mejoras futuras.)

---

## 2. ANÁLISIS DEL ARCHIVO EXCEL DE REFERENCIA

Archivo analizado: `F01E_SAN_LUIS_POTOSI_VACANTES_UBICACION_DE_PERSONAL_CULTURA_28102026.xlsx`
Hoja usada: **`SLP CON VACANTES`** (existe una segunda hoja, `CULTURA D Y S`, que no se usa).

### 2.1 Estructura detectada

- **Fila 1**: bandas de agrupación ("INICIO DE ACTIVIDADES PERSONAL ACTIVO", "DATOS PARA ACTUALIZACIÓN DE PLANTILLA", "TRÁMITE ANTIDOPING Y CREDENCIAL"). No son encabezados.
- **Fila 2**: encabezados reales de las 29 columnas.
- **Filas 3 a 45**: 43 registros, de los cuales **24 son empleados con datos** y **19 son "VACANTE"** (sin número de empleado, sin datos).

### 2.2 Hallazgos de calidad de datos que el importador DEBE manejar

| # | Hallazgo | Tratamiento obligatorio |
|---|---|---|
| 1 | Las vacantes tienen `NOMBRE = "VACANTE"` y `No. DE EMP.` vacío | Omitirlas y contarlas como "vacantes omitidas" |
| 2 | El número de empleado viene con tipos mezclados (entero, decimal, texto) y algunos contienen caracteres invisibles (zero-width space `\u200B`) | Convertir a texto, quitar `\u200B \u200C \u200D \uFEFF`, `trim`, validar que sean solo dígitos |
| 3 | Dos encabezados se llaman igual (`COMENTARIO` aparece 2 veces) | Mapear por nombre solo la primera ocurrencia útil; las columnas de trámite no se importan |
| 4 | Los encabezados tienen saltos de línea, paréntesis y textos largos (ej. `PUESTO (SUGERIDO)`, `ULTIMO GRADO DE ESTUDIOS (PRIMARIA, ...)`) | Normalizar encabezados (mayúsculas, sin acentos, sin saltos de línea) y buscar por alias/prefijo |
| 5 | La columna `C.P.` está vacía, pero el código postal viene dentro de `DOMICILIO` ("... CP. 78230") | Extraer con regex `C\.?\s?P\.?\s*(\d{5})` |
| 6 | `CUADRANTE` trae `N/A` o vacío para algunos y 1 a 4 para otros | `N/A` o vacío → `NULL`; 1–4 → entero |
| 7 | `NSS` viene mezclado como número y texto; en número se pierden ceros a la izquierda | Guardar como texto; si tiene 10 dígitos, rellenar con `0` a la izquierda hasta 11 y registrar advertencia |
| 8 | Teléfonos vienen como número entero | Guardar como texto, solo dígitos; si no tiene 10 dígitos, guardar `NULL` y registrar advertencia |
| 9 | Municipios con variantes de escritura (`RIO VERDE` / `RIOVERDE`) | Diccionario de alias de normalización (`RIOVERDE` → `RIO VERDE`) |
| 10 | Correos con espacios al inicio/fin | `trim` y minúsculas; si no cumple formato, guardar `NULL` con advertencia |
| 11 | Nombres con espacios dobles o finales | `trim`, colapsar espacios múltiples, mayúsculas |
| 12 | `FECHA DE CONTRATACION` es fecha de Excel; en otras columnas de trámite hay texto libre ("05/09/2025 Y 08/09/2025") | Solo se importa la fecha de contratación; aceptar fecha de Excel o texto `dd/mm/aaaa` |
| 13 | Todos los registros pertenecen a un mismo estado y una misma dirección | Aun así guardar `estado` y `direccion_area` por empleado (el sistema podrá crecer a otras áreas) |

### 2.3 Decisión: qué columnas se importan y qué datos tendrá el empleado

**Principio de minimización de datos**: la aplicación es de asistencia, no un expediente completo. Se guardan solo los datos necesarios para identificar al empleado, ubicarlo organizacionalmente, contactarlo y generar reportes. Los datos de trámites (antidoping, credencial, pagos) NO pertenecen a este sistema.

| # | Columna del Excel | ¿Se importa? | Campo en BD | Obligatorio | Notas |
|---|---|---|---|---|---|
| 1 | NO. | No | — | — | Consecutivo de la hoja |
| 2 | ESTADO MUNICIPIO ALCALDIA | Sí | `estado` | No | Valor constante hoy ("SAN LUIS POTOSI") |
| 3 | DOPING | No | — | — | Trámite ajeno a asistencia |
| 4 | CREDENCIAL | No | — | — | Trámite ajeno a asistencia |
| 5 | CUADRANTE | Sí | `cuadrante` | No | Entero 1–4 o `NULL` |
| 6 | No. DE EMP. | Sí | `numero_empleado` | **Sí (clave única)** | Llave para buscar y para evitar duplicados al importar |
| 7 | DIRECCION NACIONAL | Sí | `direccion_area` | No | Área / dirección a la que pertenece |
| 8 | NOMBRE | Sí | `nombre_completo` | **Sí** | Nombre completo en una sola columna |
| 9 | PUESTO (SUGERIDO) | Sí | `puesto` | No | |
| 10 | FECHA DE CONTRATACION | Sí | `fecha_contratacion` | No | Se usa en reportes para no marcar falta antes de la contratación |
| 11 | TELEFONO | Sí | `telefono` | No | |
| 12 | RFC | Sí | `rfc` | No | Dato sensible: solo visible en `/admin` |
| 13 | CURP | Sí | `curp` | No | Dato sensible: solo visible en `/admin`; único si existe |
| 14 | PERSONA QUE LE REFIERE AL PROYECTO | No | — | — | |
| 15 | TELEFONO DE EMERGENCIA | Sí | `telefono_emergencia` | No | Solo visible en `/admin` |
| 16 | DOMICILIO | Sí | `domicilio` | No | Solo visible en `/admin` |
| 17 | C.P. | Sí (derivado) | `codigo_postal` | No | Columna vacía en el archivo; se extrae de `DOMICILIO` |
| 18 | ALCALDIA O MUNICIPIO | Sí | `municipio` | No | Normalizado |
| 19 | CORREO ELECTRONICO | Sí | `correo` | No | |
| 20 | ULTIMO GRADO DE ESTUDIOS | Sí | `escolaridad` | No | |
| 21 | TRABAJA EN ALGUNA DEPENDENCIA DE GOBIERNO | No | — | — | |
| 22 | ¿CUAL? | No | — | — | Vacía en el archivo |
| 23 | NSS (IMSS) | Sí | `nss` | No | Dato sensible: solo visible en `/admin` |
| 24 | ISSSTE | No | — | — | Vacía en el archivo |
| 25–29 | COMENTARIO, IMPORTE, FECHA, COMENTARIO, OBSERV | No | — | — | Datos de trámite/pago |

**Campos propios del sistema (no vienen del Excel)**: `id`, `estatus` (ACTIVO/BAJA), `fecha_baja`, `importacion_id`, `created_at`, `updated_at`.

### 2.4 Qué datos se muestran en `/asistencia` (pantalla pública)

Como cualquier persona que conozca un número puede consultar la pantalla, SOLO se muestran datos no sensibles:

- Número de empleado
- Nombre completo
- Puesto
- Dirección / área
- Cuadrante (si tiene)
- Municipio

**Nunca** mostrar en `/asistencia`: CURP, RFC, NSS, domicilio, teléfonos, correo, escolaridad.

---

## 3. STACK TECNOLÓGICO (DECISIÓN)

Una sola aplicación **Next.js** (full-stack) con las dos rutas, para tener un único despliegue, un único repositorio y tipado compartido.

| Capa | Tecnología | Motivo |
|---|---|---|
| Framework | **Next.js 15 (App Router) + TypeScript** | `/asistencia` y `/admin` en el mismo proyecto; Route Handlers y Server Actions para el backend |
| Base de datos | **PostgreSQL 16** | Requisito del proyecto |
| ORM / migraciones | **Prisma** | Esquema tipado, migraciones versionadas |
| UI | **Tailwind CSS + shadcn/ui** | Componentes accesibles y rápidos de construir |
| Formularios y validación | **react-hook-form + zod** | El mismo esquema zod valida cliente y servidor |
| Tablas | **TanStack Table** | Paginación, filtros, orden |
| Gráficas | **Recharts** | Dashboard |
| Excel (leer y exportar) | **exceljs** | Lectura de `.xlsx` y generación de reportes `.xlsx` |
| Fechas y zona horaria | **Luxon** | Manejo explícito de `America/Mexico_City` |
| Autenticación admin | **jose (JWT en cookie httpOnly) + argon2** | Simple, seguro, sin dependencias pesadas |
| Límite de peticiones | **rate-limiter-flexible** (memoria; Postgres si hay varias instancias) | Proteger `/asistencia` contra enumeración |
| Pruebas | **Vitest** (unitarias) + **Playwright** (E2E) | |
| Contenedores | **Docker** (multi-stage, `output: 'standalone'`) | Despliegue en EasyPanel o cualquier servidor con Docker |

---

## 4. ARQUITECTURA Y ESTRUCTURA DEL PROYECTO

```
asistencia-rh/
├─ prisma/
│  ├─ schema.prisma
│  ├─ migrations/
│  └─ seed.ts                      # admin inicial, configuración por defecto, empleados ficticios
├─ src/
│  ├─ middleware.ts                # protege /admin/** y /api/admin/** (excepto login)
│  ├─ app/
│  │  ├─ page.tsx                  # redirige a /asistencia
│  │  ├─ asistencia/
│  │  │  └─ page.tsx               # formulario en 2 pasos (público)
│  │  ├─ admin/
│  │  │  ├─ login/page.tsx
│  │  │  └─ (panel)/
│  │  │     ├─ layout.tsx          # sidebar + header + control de sesión
│  │  │     ├─ page.tsx            # dashboard
│  │  │     ├─ empleados/          # listado, alta, edición, detalle
│  │  │     ├─ importar/           # importación de Excel (simulación + confirmación)
│  │  │     ├─ asistencias/        # consulta, registro manual, corrección
│  │  │     ├─ reportes/           # reportes y exportaciones
│  │  │     ├─ incidencias/        # permisos, incapacidades, vacaciones (fase 2)
│  │  │     ├─ usuarios/           # usuarios del panel (solo ADMIN)
│  │  │     ├─ configuracion/      # horario, tolerancia, días laborales, días inhábiles
│  │  │     └─ auditoria/          # bitácora de acciones
│  │  └─ api/
│  │     ├─ health/route.ts
│  │     ├─ asistencia/buscar/route.ts
│  │     ├─ asistencia/registrar/route.ts
│  │     └─ admin/...              # ver sección 9
│  ├─ lib/
│  │  ├─ db.ts                     # PrismaClient singleton
│  │  ├─ auth.ts                   # sesión JWT, hash, verificación de rol
│  │  ├─ tiempo.ts                 # fecha/hora de México (ver sección 6.3)
│  │  ├─ rate-limit.ts
│  │  ├─ auditoria.ts              # helper para escribir en bitácora
│  │  ├─ excel/
│  │  │  ├─ importar-empleados.ts  # parseo, normalización, clasificación
│  │  │  ├─ normalizadores.ts      # funciones puras (testeables)
│  │  │  └─ exportar.ts            # generación de .xlsx de reportes
│  │  ├─ reportes/                 # consultas SQL de reportes
│  │  └─ validators/               # esquemas zod
│  └─ components/                  # ui/ (shadcn) y componentes propios
├─ tests/                          # unit/ y e2e/
├─ Dockerfile
├─ docker-compose.yml              # app + postgres para desarrollo local
├─ .env.example
└─ README.md
```

Reglas de arquitectura:
- La lógica de negocio vive en `src/lib` (funciones puras o servicios), no dentro de los componentes ni dentro de los route handlers.
- Los route handlers solo validan entrada (zod), llaman al servicio y devuelven JSON.
- Todo acceso a datos pasa por Prisma (o `$queryRaw` parametrizado para reportes). Prohibido concatenar SQL con entrada de usuario.

---

## 5. MODELO DE DATOS (PostgreSQL vía Prisma)

```prisma
generator client {
  provider = "prisma-client-js"
}

datasource db {
  provider = "postgresql"
  url      = env("DATABASE_URL")
}

enum EstatusEmpleado {
  ACTIVO
  BAJA
}

enum OrigenAsistencia {
  KIOSCO   // capturada por el empleado en /asistencia
  MANUAL   // capturada o corregida por RH desde /admin
}

enum RolAdmin {
  ADMIN    // todo, incluye usuarios y configuración
  RH       // empleados, asistencias, reportes, importación
  CONSULTA // solo lectura y reportes
}

enum EstadoImportacion {
  SIMULADA
  APLICADA
  CANCELADA
}

enum TipoIncidencia {
  PERMISO
  INCAPACIDAD
  VACACIONES
  COMISION
  OTRO
}

model Empleado {
  id                 Int             @id @default(autoincrement())
  numeroEmpleado     String          @unique @map("numero_empleado") @db.VarChar(20)
  nombreCompleto     String          @map("nombre_completo") @db.VarChar(200)
  puesto             String?         @db.VarChar(150)
  direccionArea      String?         @map("direccion_area") @db.VarChar(200)
  estado             String?         @db.VarChar(80)
  municipio          String?         @db.VarChar(100)
  cuadrante          Int?
  fechaContratacion  DateTime?       @map("fecha_contratacion") @db.Date
  telefono           String?         @db.VarChar(15)
  telefonoEmergencia String?         @map("telefono_emergencia") @db.VarChar(15)
  correo             String?         @db.VarChar(150)
  rfc                String?         @db.VarChar(13)
  curp               String?         @unique @db.VarChar(18)
  nss                String?         @db.VarChar(11)
  domicilio          String?         @db.VarChar(300)
  codigoPostal       String?         @map("codigo_postal") @db.VarChar(5)
  escolaridad        String?         @db.VarChar(60)
  estatus            EstatusEmpleado @default(ACTIVO)
  fechaBaja          DateTime?       @map("fecha_baja") @db.Date
  importacionId      Int?            @map("importacion_id")
  createdAt          DateTime        @default(now()) @map("created_at") @db.Timestamptz(6)
  updatedAt          DateTime        @updatedAt @map("updated_at") @db.Timestamptz(6)

  asistencias  Asistencia[]
  incidencias  Incidencia[]
  importacion  Importacion? @relation(fields: [importacionId], references: [id])

  @@index([estatus])
  @@index([cuadrante])
  @@index([nombreCompleto])
  @@map("empleados")
}

model Asistencia {
  id           Int              @id @default(autoincrement())
  empleadoId   Int              @map("empleado_id")
  fecha        DateTime         @db.Date               // campo 1 solicitado: fecha
  hora         DateTime         @db.Time(0)            // campo 2 solicitado: hora (HH:mm:ss)
  origen       OrigenAsistencia @default(KIOSCO)
  observacion  String?          @db.VarChar(300)
  ipOrigen     String?          @map("ip_origen") @db.VarChar(45)
  userAgent    String?          @map("user_agent") @db.VarChar(300)
  creadoPorId  Int?             @map("creado_por_id")   // usuario admin si origen = MANUAL
  createdAt    DateTime         @default(now()) @map("created_at") @db.Timestamptz(6)

  empleado   Empleado      @relation(fields: [empleadoId], references: [id])
  creadoPor  UsuarioAdmin? @relation(fields: [creadoPorId], references: [id])

  // REGLA CLAVE: una sola asistencia por empleado por día (a nivel base de datos)
  @@unique([empleadoId, fecha], name: "uq_asistencia_empleado_fecha")
  @@index([fecha])
  @@map("asistencias")
}

model UsuarioAdmin {
  id                Int       @id @default(autoincrement())
  email             String    @unique @db.VarChar(150)
  nombre            String    @db.VarChar(120)
  passwordHash      String    @map("password_hash")
  rol               RolAdmin  @default(RH)
  activo            Boolean   @default(true)
  intentosFallidos  Int       @default(0) @map("intentos_fallidos")
  bloqueadoHasta    DateTime? @map("bloqueado_hasta") @db.Timestamptz(6)
  ultimoAcceso      DateTime? @map("ultimo_acceso") @db.Timestamptz(6)
  createdAt         DateTime  @default(now()) @map("created_at") @db.Timestamptz(6)

  asistencias  Asistencia[]
  importaciones Importacion[]
  auditoria    AuditLog[]

  @@map("usuarios_admin")
}

model Importacion {
  id                 Int               @id @default(autoincrement())
  nombreArchivo      String            @map("nombre_archivo") @db.VarChar(200)
  hoja               String            @db.VarChar(100)
  usuarioId          Int               @map("usuario_id")
  estado             EstadoImportacion @default(SIMULADA)
  totalFilas         Int               @default(0) @map("total_filas")
  nuevos             Int               @default(0)
  existentes         Int               @default(0)
  duplicadosArchivo  Int               @default(0) @map("duplicados_archivo")
  vacantes           Int               @default(0)
  invalidos          Int               @default(0)
  conflictos         Int               @default(0)
  insertados         Int               @default(0)
  filasJson          Json?             @map("filas_json")  // filas normalizadas de la simulación; se limpia al aplicar/cancelar
  createdAt          DateTime          @default(now()) @map("created_at") @db.Timestamptz(6)
  aplicadaEn         DateTime?         @map("aplicada_en") @db.Timestamptz(6)

  usuario    UsuarioAdmin @relation(fields: [usuarioId], references: [id])
  empleados  Empleado[]

  @@map("importaciones")
}

model Configuracion {
  clave  String @id @db.VarChar(60)
  valor  String @db.VarChar(300)

  @@map("configuracion")
}
// Claves por defecto (seed):
//   hora_entrada          = "09:00"
//   tolerancia_minutos    = "10"
//   dias_laborales        = "1,2,3,4,5"   (ISO: 1=lunes ... 7=domingo)
//   zona_horaria          = "America/Mexico_City"
//   kiosco_activo         = "true"
//   kiosco_hora_inicio    = "05:00"       (opcional: ventana en la que se permite registrar)
//   kiosco_hora_fin       = "23:59"

model DiaInhabil {
  id           Int      @id @default(autoincrement())
  fecha        DateTime @unique @db.Date
  descripcion  String   @db.VarChar(150)

  @@map("dias_inhabiles")
}

model Incidencia {  // Fase 2
  id           Int            @id @default(autoincrement())
  empleadoId   Int            @map("empleado_id")
  tipo         TipoIncidencia
  fechaInicio  DateTime       @map("fecha_inicio") @db.Date
  fechaFin     DateTime       @map("fecha_fin") @db.Date
  nota         String?        @db.VarChar(300)
  createdAt    DateTime       @default(now()) @map("created_at") @db.Timestamptz(6)

  empleado Empleado @relation(fields: [empleadoId], references: [id])

  @@index([empleadoId, fechaInicio, fechaFin])
  @@map("incidencias")
}

model AuditLog {
  id         Int           @id @default(autoincrement())
  usuarioId  Int?          @map("usuario_id")
  accion     String        @db.VarChar(60)    // ej. IMPORTAR_EMPLEADOS, ASISTENCIA_MANUAL, BAJA_EMPLEADO, LOGIN
  entidad    String?       @db.VarChar(60)
  entidadId  String?       @map("entidad_id") @db.VarChar(40)
  detalle    Json?
  ip         String?       @db.VarChar(45)
  createdAt  DateTime      @default(now()) @map("created_at") @db.Timestamptz(6)

  usuario UsuarioAdmin? @relation(fields: [usuarioId], references: [id])

  @@index([createdAt])
  @@map("audit_log")
}
```

Notas del modelo:
- `fecha` (tipo `DATE`) y `hora` (tipo `TIME`) son los dos campos que pidió el negocio para el registro de asistencia.
- El índice único `(empleado_id, fecha)` garantiza a nivel de base de datos que no existan duplicados, incluso con dos peticiones simultáneas.
- Las asistencias NO se borran físicamente desde la interfaz. Una corrección se hace con auditoría (ver 8.4).
- Los empleados NO se borran: se dan de baja (`estatus = BAJA`) para conservar historial.

---

## 6. REGLAS DE NEGOCIO

### 6.1 Registro de asistencia
1. Un empleado puede registrar **una sola asistencia por día natural** (zona America/Mexico_City).
2. Solo pueden registrar los empleados con `estatus = ACTIVO`.
3. La fecha y la hora se toman del reloj del **servidor**, convertidas a `America/Mexico_City`.
4. Si ya existe asistencia ese día, NO se crea otra; se responde con el código `YA_REGISTRADA` incluyendo la hora del registro existente.
5. La verificación se hace con consulta previa (para mensaje amigable) **y** con la restricción única de BD (para concurrencia). Si la inserción falla con el error `P2002` de Prisma, se trata igual que `YA_REGISTRADA`.
6. Opcional (configurable): ventana horaria en la que el kiosco permite registrar (`kiosco_hora_inicio` / `kiosco_hora_fin`).

### 6.2 Retardo, falta y días hábiles (para reportes)
- **Retardo**: `hora > hora_entrada + tolerancia_minutos` (configurables).
- **Día hábil**: el día de la semana está en `dias_laborales` y la fecha NO está en `dias_inhabiles`.
- **Falta**: para un empleado ACTIVO, en un día hábil, con `fecha >= fecha_contratacion` (si existe), sin asistencia y sin incidencia cubriendo ese día.
- **Porcentaje de asistencia** = días con asistencia / días hábiles aplicables × 100.

### 6.3 Utilería de tiempo (implementar en `src/lib/tiempo.ts`)

```ts
import { DateTime } from 'luxon';

const ZONA = 'America/Mexico_City';

export function ahoraMX() {
  const now = DateTime.now().setZone(ZONA);
  return {
    // Prisma serializa @db.Date y @db.Time usando UTC, por eso se construyen "en Z"
    fecha: new Date(`${now.toISODate()}T00:00:00.000Z`),
    hora: new Date(`1970-01-01T${now.toFormat('HH:mm:ss')}.000Z`),
    fechaTexto: now.toFormat('yyyy-MM-dd'),
    horaTexto: now.toFormat('HH:mm:ss'),
    iso: now.toISO(),
  };
}

// Para mostrar valores leídos de la BD:
export const horaDeBD = (d: Date) => d.toISOString().substring(11, 19);   // "HH:mm:ss"
export const fechaDeBD = (d: Date) => d.toISOString().substring(0, 10);   // "yyyy-MM-dd"
```

Probar con pruebas unitarias casos cercanos a medianoche (23:59:59 y 00:00:01) para asegurar que la fecha no se desfase.

---

## 7. FRONT END PÚBLICO: `/asistencia`

### 7.1 Experiencia de usuario
- Diseño **mobile-first**, de una sola columna, centrado, con tipografía grande (se usará en celulares, tabletas o PC de recepción).
- Encabezado con nombre de la institución (configurable) y reloj en vivo (fecha y hora de México).
- Contraste alto, botones grandes (mínimo 48 px de alto), accesible por teclado y lector de pantalla.

### 7.2 Paso 1: captura del número de empleado
- Campo: **"Número de empleado"** (`inputMode="numeric"`, `autoFocus`, solo dígitos, máximo 10).
- Botón: **"Siguiente"** (también se activa con la tecla Enter).
- Al presionar: `POST /api/asistencia/buscar`.
- Estados: cargando (botón deshabilitado con indicador), error (mensaje en rojo bajo el campo).

### 7.3 Paso 2: confirmación de datos
Se muestra una tarjeta con los datos generales (solo los de la sección 2.4):

```
Número de empleado:  17788
Nombre:              [NOMBRE COMPLETO]
Puesto:              [PUESTO]
Dirección / Área:    [ÁREA]
Cuadrante:           [N o "—"]
Municipio:           [MUNICIPIO]

¿Son correctos tus datos?
[ No soy yo / Regresar ]      [ Crear asistencia ]
```

- **"Crear asistencia"** → `POST /api/asistencia/registrar`. Deshabilitar el botón mientras se envía (evita doble clic).
- **"No soy yo / Regresar"** → vuelve al paso 1 y limpia el campo.
- Si la búsqueda indica que ya registró hoy, NO se muestra el botón "Crear asistencia"; se muestra un aviso: *"Ya registraste tu asistencia hoy a las HH:mm:ss"* y un botón "Finalizar".

### 7.4 Paso 3: resultado
- Éxito: pantalla verde con ✔, *"Asistencia registrada"*, nombre, fecha y hora registradas. Reinicio automático al paso 1 a los **8 segundos** (con botón "Nuevo registro").
- Cada error tiene mensaje claro (tabla 7.5).

### 7.5 Mensajes de error (códigos de la API)

| Código | HTTP | Mensaje al usuario |
|---|---|---|
| `NUMERO_INVALIDO` | 400 | "Captura un número de empleado válido (solo números)." |
| `NO_ENCONTRADO` | 404 | "No encontramos ese número de empleado. Verifica e intenta de nuevo." |
| `EMPLEADO_INACTIVO` | 403 | "Este empleado no está activo. Contacta a Recursos Humanos." |
| `YA_REGISTRADA` | 409 | "Ya registraste tu asistencia hoy a las {hora}." |
| `FUERA_DE_HORARIO` | 403 | "El registro de asistencia no está disponible en este horario." |
| `DEMASIADOS_INTENTOS` | 429 | "Demasiados intentos. Espera un minuto e intenta de nuevo." |
| `ERROR_INTERNO` | 500 | "Ocurrió un error. Intenta de nuevo o avisa a Recursos Humanos." |

### 7.6 Contratos de API públicos

**`POST /api/asistencia/buscar`**
```json
// Request
{ "numeroEmpleado": "17788" }

// Response 200
{
  "empleado": {
    "numeroEmpleado": "17788",
    "nombreCompleto": "NOMBRE APELLIDO",
    "puesto": "ADMINISTRATIVO DE OFICINA",
    "direccionArea": "DIRECCION DE AREA ...",
    "cuadrante": 2,
    "municipio": "SAN LUIS POTOSI"
  },
  "yaRegistrada": false,
  "horaRegistro": null          // "HH:mm:ss" si yaRegistrada = true
}
```

**`POST /api/asistencia/registrar`**
```json
// Request
{ "numeroEmpleado": "17788" }

// Response 201
{ "ok": true, "nombreCompleto": "NOMBRE APELLIDO", "fecha": "2026-11-25", "hora": "08:47:12" }

// Response 409 (duplicado)
{ "ok": false, "codigo": "YA_REGISTRADA", "hora": "08:47:12" }
```

### 7.7 Seguridad del front público
- **Rate limit**: máximo 20 peticiones por minuto por IP en `/buscar` y 10 por minuto en `/registrar` (valores configurables).
- Las respuestas de error no deben revelar más información de la necesaria.
- Guardar `ip_origen` y `user_agent` en cada registro para auditoría.
- Cabeceras de seguridad (CSP, `X-Frame-Options: DENY`, `Referrer-Policy`) en `next.config`.
- **Limitación conocida**: con solo el número de empleado, una persona podría registrar a otra (suplantación). Medidas opcionales para fase 2: restringir por IP/red de la oficina (lista blanca configurable), código de acceso del dispositivo, PIN personal del empleado, o captura de foto.

---

## 8. BACK END: `/admin`

### 8.1 Autenticación y roles
- Login en `/admin/login` con correo y contraseña. Contraseñas con **argon2**. Mínimo 10 caracteres.
- Sesión: JWT firmado (`jose`) en cookie `httpOnly`, `secure`, `sameSite=lax`, expiración de 8 horas.
- Bloqueo temporal tras 5 intentos fallidos (15 minutos). Registrar en bitácora.
- `middleware.ts` protege `/admin/**` y `/api/admin/**` (excepto `/admin/login` y `/api/admin/auth/login`).
- Primer usuario ADMIN creado por el seed con `ADMIN_EMAIL` y `ADMIN_PASSWORD` del entorno.

| Permiso | ADMIN | RH | CONSULTA |
|---|---|---|---|
| Ver dashboard, empleados, asistencias, reportes | ✔ | ✔ | ✔ |
| Crear/editar empleados, dar de baja | ✔ | ✔ | ✖ |
| Importar Excel | ✔ | ✔ | ✖ |
| Registrar/corregir asistencia manual | ✔ | ✔ | ✖ |
| Ver datos sensibles (CURP, RFC, NSS, domicilio) | ✔ | ✔ | ✖ |
| Usuarios, configuración, días inhábiles, auditoría | ✔ | ✖ | ✖ |

### 8.2 Dashboard (`/admin`)
Tarjetas del día y gráficas:
- Empleados activos.
- Asistencias de hoy / porcentaje de asistencia de hoy.
- Retardos de hoy.
- Faltantes de hoy (activos sin asistencia) con lista y botón de exportar.
- Gráfica de asistencias de los últimos 14 días.
- Asistencia por cuadrante (hoy).
- Última importación realizada.

### 8.3 Módulo Empleados
- Listado con búsqueda (número, nombre), filtros (estatus, cuadrante, puesto, municipio), orden y paginación en servidor (25 por página).
- Alta y edición con formulario validado (zod). Validaciones: número único; CURP 18 caracteres con formato válido; RFC 12–13 caracteres; NSS 11 dígitos; teléfono 10 dígitos; correo válido.
- Detalle del empleado: datos, historial de asistencias del mes (calendario) y resumen.
- **Baja / reactivación**: cambia `estatus`, registra `fecha_baja`, y se audita. Un empleado BAJA no puede registrar asistencia.
- Exportar listado a Excel.

### 8.4 Módulo Asistencias
- Consulta con filtros: rango de fechas, empleado, cuadrante, puesto, origen, solo retardos.
- **Registro manual**: RH elige empleado, fecha, hora y escribe motivo obligatorio. Se respeta la unicidad (empleado + fecha). `origen = MANUAL`, `creado_por_id` = usuario.
- **Corrección de hora** y **eliminación lógica** requieren motivo y generan entrada en `audit_log` con valores anterior y nuevo. (Para la eliminación se permite borrar el registro físico solo a rol ADMIN, siempre con bitácora que conserve el detalle.)

### 8.5 Módulo Importación de empleados desde Excel (requisito principal)

**Objetivo**: cargar empleados desde un `.xlsx`, **validar si ya existen y solo importar los que no existan**.

#### Flujo en dos pasos (simulación + confirmación)
1. RH sube el archivo en `/admin/importar` (arrastrar y soltar). Límite 5 MB, solo `.xlsx` (validar extensión, MIME y firma ZIP del archivo).
2. `POST /api/admin/importaciones/simular` → el servidor lee, normaliza y clasifica cada fila **sin escribir empleados**. Devuelve resumen y detalle. Se crea un registro `Importacion` con estado `SIMULADA` y las filas normalizadas en `filas_json`.
3. La pantalla muestra el resumen y una tabla con el detalle filtrable por clasificación.
4. RH presiona **"Importar N empleados nuevos"** → `POST /api/admin/importaciones/{id}/aplicar`. Se insertan solo los `NUEVO`.
5. Se muestra el resultado final y se ofrece descargar un Excel con el reporte (filas omitidas, errores, advertencias).

#### Detección de hoja y encabezados
- Hoja por defecto: la llamada `SLP CON VACANTES` si existe; si no, la primera hoja. Permitir elegir hoja en la interfaz (el servidor devuelve la lista de hojas).
- **Detectar la fila de encabezados automáticamente**: buscar en las primeras 10 filas la que contenga la columna normalizada `NO. DE EMP.`. (En el archivo de referencia es la fila 2; la fila 1 son bandas de agrupación.)
- Normalizar encabezados: mayúsculas, quitar acentos, reemplazar saltos de línea y espacios múltiples por un espacio, `trim`.
- Mapeo por alias (coincidencia exacta o por prefijo):

| Campo | Encabezados aceptados (normalizados) |
|---|---|
| `numeroEmpleado` | `NO. DE EMP.`, `NO DE EMP`, `NUMERO DE EMPLEADO`, `NUM EMPLEADO` |
| `nombreCompleto` | `NOMBRE`, `NOMBRE COMPLETO` |
| `puesto` | `PUESTO`, `PUESTO (SUGERIDO)` (prefijo `PUESTO`) |
| `direccionArea` | `DIRECCION NACIONAL`, `DIRECCION`, `AREA` |
| `estado` | `ESTADO MUNICIPIO ALCALDIA`, `ESTADO` |
| `municipio` | `ALCALDIA O MUNICIPIO`, `MUNICIPIO` |
| `cuadrante` | `CUADRANTE` |
| `fechaContratacion` | `FECHA DE CONTRATACION` |
| `telefono` | `TELEFONO` (solo coincidencia exacta; NO confundir con `TELEFONO DE EMERGENCIA`) |
| `telefonoEmergencia` | `TELEFONO DE EMERGENCIA` |
| `rfc` | `RFC` |
| `curp` | `CURP` |
| `nss` | `NSS (IMSS)`, `NSS` (prefijo `NSS`) |
| `domicilio` | `DOMICILIO` |
| `codigoPostal` | `C.P.`, `CP` |
| `correo` | `CORREO ELECTRONICO`, `CORREO` |
| `escolaridad` | prefijo `ULTIMO GRADO DE ESTUDIOS` |

- Si falta la columna `numeroEmpleado` o `nombreCompleto`, la simulación se rechaza con un mensaje claro indicando qué columnas obligatorias no se encontraron.
- Las columnas no mapeadas (DOPING, CREDENCIAL, IMPORTE, COMENTARIO, etc.) se ignoran. Si un encabezado se repite, solo cuenta la primera ocurrencia que coincida con un alias.

#### Normalización por campo (funciones puras en `normalizadores.ts`, con pruebas)
- `numeroEmpleado`: a texto → quitar `\u200B \u200C \u200D \uFEFF` y espacios → si es numérico con decimales terminando en `.0` quitar el `.0` → debe cumplir `^\d{1,10}$`.
- `nombreCompleto`: `trim`, colapsar espacios múltiples, mayúsculas. Obligatorio. Si es `VACANTE` (cualquier combinación de mayúsculas/minúsculas) → clasificar como vacante.
- `cuadrante`: entero 1–4 (o cualquier entero positivo); `N/A`, vacío u otro texto → `NULL`.
- `fechaContratacion`: aceptar objeto fecha de Excel o texto `dd/mm/aaaa`; si no se puede interpretar → `NULL` con advertencia.
- `telefono` / `telefonoEmergencia`: solo dígitos; si no son 10 dígitos → `NULL` con advertencia.
- `rfc`: mayúsculas, sin espacios; patrón de 12–13 caracteres alfanuméricos; si no cumple → advertencia (se guarda `NULL`).
- `curp`: mayúsculas, sin espacios; 18 caracteres; si no cumple → advertencia (se guarda `NULL`).
- `nss`: solo dígitos; si tiene 10 dígitos rellenar con `0` a la izquierda; si no queda en 11 → advertencia (`NULL`).
- `correo`: `trim`, minúsculas, validar formato; si no es válido → advertencia (`NULL`).
- `municipio`: mayúsculas, `trim`, aplicar diccionario de alias (`RIOVERDE` → `RIO VERDE`).
- `codigoPostal`: si la columna viene vacía, extraer de `domicilio` con regex `C\.?\s?P\.?\s*(\d{5})`.
- Los demás textos: `trim` y colapsar espacios.

#### Clasificación de cada fila
| Clasificación | Condición | ¿Se importa? |
|---|---|---|
| `VACANTE` | Nombre = "VACANTE" o fila sin número ni nombre | No (se cuenta) |
| `INVALIDO` | Falta número o nombre, o el número no cumple formato | No (con motivo) |
| `DUPLICADO_EN_ARCHIVO` | El mismo número aparece antes en el mismo archivo | No (solo se toma la primera ocurrencia) |
| `EXISTENTE` | Ya existe un empleado con ese `numero_empleado` en la BD | **No** |
| `CONFLICTO` | No existe el número, pero el CURP ya pertenece a otro empleado | No (RH debe revisar) |
| `NUEVO` | Pasa todas las validaciones y no existe | **Sí** |

Las advertencias (teléfono inválido, correo inválido, etc.) NO bloquean la importación; se registran por fila.

#### Aplicación (confirmación)
- Dentro de **una transacción**: volver a verificar existencia de cada `NUEVO` (otro usuario pudo haberlo creado entre la simulación y la confirmación) e insertar con `createMany({ skipDuplicates: true })`.
- Estatus inicial `ACTIVO`, `importacion_id` = id de la importación.
- Actualizar contadores en `importaciones` (`insertados`), cambiar estado a `APLICADA`, limpiar `filas_json`, escribir en `audit_log`.
- **No se actualizan empleados existentes** (requisito). Opción para fase 2: casilla "Actualizar datos de existentes" desactivada por defecto.
- Una importación `SIMULADA` puede cancelarse; las simulaciones no aplicadas expiran a las 24 horas.

#### Pantallas de importación
- Zona de carga + botón "Descargar plantilla Excel" (`GET /api/admin/importaciones/plantilla`) con los encabezados esperados y una fila de ejemplo ficticia.
- Tarjetas de resumen: Total de filas · Nuevos · Ya existentes · Duplicados en archivo · Vacantes omitidas · Inválidos · Conflictos.
- Tabla de detalle con filtro por clasificación y columna de advertencias/motivo.
- Historial de importaciones (fecha, usuario, archivo, nuevos insertados).

### 8.6 Módulo Reportes (`/admin/reportes`)
Todos con filtros de rango de fechas (obligatorio), y opcionales: empleado, cuadrante, puesto, municipio. Todos exportables a **Excel (.xlsx)** y **CSV**.

| # | Reporte | Contenido |
|---|---|---|
| R1 | **Asistencias por rango de fechas** (detalle) | Fecha, hora, número, nombre, puesto, cuadrante, origen, estatus (A tiempo / Retardo) |
| R2 | **Resumen por empleado** | Días hábiles, asistencias, retardos, faltas, % de asistencia, por empleado |
| R3 | **Faltas por rango** | Empleado + fecha de cada falta (excluye días inhábiles, fechas anteriores a la contratación e incidencias justificadas) |
| R4 | **Retardos por rango** | Empleado, fecha, hora, minutos de retraso |
| R5 | **Matriz de asistencia** (empleado × día) | Cuadrícula tipo calendario: ✔ asistió, R retardo, F falta, J justificado, — no hábil |
| R6 | **Asistencia por cuadrante / área** | Totales y porcentaje por cuadrante y por puesto |
| R7 | **Asistencia del día** | Quién ha llegado y quién falta hoy (también en el dashboard) |

Consulta de referencia para faltas (PostgreSQL), parametrizada:

```sql
SELECT e.id, e.numero_empleado, e.nombre_completo, d::date AS fecha
FROM empleados e
CROSS JOIN generate_series($1::date, $2::date, interval '1 day') AS d
LEFT JOIN asistencias a
       ON a.empleado_id = e.id AND a.fecha = d::date
WHERE e.estatus = 'ACTIVO'
  AND a.id IS NULL
  AND EXTRACT(ISODOW FROM d)::int = ANY($3::int[])               -- días laborales configurados
  AND d::date >= COALESCE(e.fecha_contratacion, DATE '1900-01-01')
  AND d::date NOT IN (SELECT fecha FROM dias_inhabiles)
  AND NOT EXISTS (
        SELECT 1 FROM incidencias i
        WHERE i.empleado_id = e.id AND d::date BETWEEN i.fecha_inicio AND i.fecha_fin
  )
ORDER BY e.nombre_completo, fecha;
```

### 8.7 Otros módulos útiles
- **Días inhábiles** (en Configuración): alta/baja de festivos y suspensiones.
- **Incidencias** (fase 2): permisos, incapacidades, vacaciones y comisiones por rango de fechas; evitan que se cuenten como falta.
- **Usuarios** (solo ADMIN): alta, cambio de rol, desactivar, restablecer contraseña.
- **Configuración**: hora de entrada, tolerancia, días laborales, ventana del kiosco, nombre de la institución.
- **Auditoría**: tabla filtrable de la bitácora (quién, qué, cuándo, desde qué IP).
- **Respaldo manual**: botón "Exportar empleados y asistencias completas" (Excel) para ADMIN.

---

## 9. ENDPOINTS DEL BACK END (`/api/admin/*`, todos requieren sesión)

| Método | Ruta | Descripción | Roles |
|---|---|---|---|
| POST | `/api/admin/auth/login` | Iniciar sesión | público |
| POST | `/api/admin/auth/logout` | Cerrar sesión | todos |
| GET | `/api/admin/dashboard` | KPIs del día y gráficas | todos |
| GET | `/api/admin/empleados` | Listado paginado con filtros | todos |
| POST | `/api/admin/empleados` | Crear empleado | ADMIN, RH |
| GET | `/api/admin/empleados/{id}` | Detalle | todos |
| PUT | `/api/admin/empleados/{id}` | Editar | ADMIN, RH |
| POST | `/api/admin/empleados/{id}/baja` | Dar de baja / reactivar | ADMIN, RH |
| GET | `/api/admin/empleados/exportar` | Excel del listado | todos |
| GET | `/api/admin/importaciones` | Historial | ADMIN, RH |
| GET | `/api/admin/importaciones/plantilla` | Descargar plantilla | ADMIN, RH |
| POST | `/api/admin/importaciones/simular` | Subir y simular (multipart) | ADMIN, RH |
| GET | `/api/admin/importaciones/{id}` | Resumen y detalle paginado | ADMIN, RH |
| POST | `/api/admin/importaciones/{id}/aplicar` | Confirmar e insertar nuevos | ADMIN, RH |
| POST | `/api/admin/importaciones/{id}/cancelar` | Cancelar simulación | ADMIN, RH |
| GET | `/api/admin/importaciones/{id}/reporte` | Excel con omitidos/errores | ADMIN, RH |
| GET | `/api/admin/asistencias` | Consulta con filtros y paginación | todos |
| POST | `/api/admin/asistencias` | Registro manual (con motivo) | ADMIN, RH |
| PUT | `/api/admin/asistencias/{id}` | Corregir hora (con motivo) | ADMIN, RH |
| DELETE | `/api/admin/asistencias/{id}` | Eliminar (con motivo, solo ADMIN) | ADMIN |
| GET | `/api/admin/reportes/{tipo}` | `tipo` = r1…r7, parámetros por query | todos |
| GET | `/api/admin/reportes/{tipo}/exportar?formato=xlsx\|csv` | Exportación | todos |
| GET/POST/DELETE | `/api/admin/dias-inhabiles` | Gestión de festivos | ADMIN |
| GET/POST/PUT | `/api/admin/incidencias` | Incidencias (fase 2) | ADMIN, RH |
| GET/POST/PUT | `/api/admin/usuarios` | Usuarios del panel | ADMIN |
| GET/PUT | `/api/admin/configuracion` | Parámetros del sistema | ADMIN |
| GET | `/api/admin/auditoria` | Bitácora | ADMIN |

Convenciones:
- Respuestas de error con forma `{ "ok": false, "codigo": "...", "mensaje": "..." }`.
- Listados paginados: `?pagina=1&tamano=25` → `{ datos: [], total, pagina, tamano }`.
- Fechas en parámetros: `aaaa-mm-dd`. Rango máximo para reportes: 366 días.

---

## 10. SEGURIDAD Y PRIVACIDAD

- **Datos personales** (CURP, RFC, NSS, domicilio, teléfonos): se tratan conforme a la **Ley Federal de Protección de Datos Personales en Posesión de los Particulares** o la ley aplicable a la institución (si es entidad pública, la ley de protección de datos del sector público). Incluir un aviso de privacidad configurable en el pie de `/asistencia` y de `/admin`.
- Mínimo privilegio: el front público solo recibe los campos de la sección 2.4. Los datos sensibles solo viajan a usuarios con rol ADMIN/RH.
- Enmascarar en listados: CURP/RFC/NSS se muestran parcialmente (ej. `AIGT93••••••••••••07`) y se revelan completos solo en el detalle del empleado para ADMIN/RH.
- Contraseñas con argon2; JWT con secreto de al menos 32 caracteres; cookies `httpOnly`/`secure`.
- Protección CSRF: validar cabecera `Origin` en peticiones mutantes del admin.
- Subida de archivos: límite 5 MB, validar tipo real; el archivo se procesa en memoria y NO se guarda en disco.
- Todas las consultas parametrizadas (Prisma / `$queryRaw` con parámetros).
- Bitácora de: login/logout, importaciones, altas/bajas/ediciones de empleados, asistencias manuales, correcciones, cambios de configuración y de usuarios.
- Cumplir HTTPS en producción (lo termina el proxy de EasyPanel/Traefik).
- Respaldo diario de PostgreSQL (`pg_dump`) con retención de al menos 30 días, documentado en el README.

---

## 11. DISEÑO DE INTERFAZ (RESUMEN)

- **/asistencia**: pantalla limpia, tarjeta centrada, colores sobrios, logotipo configurable, reloj en vivo.
- **/admin**: layout con barra lateral (Dashboard, Empleados, Asistencias, Importar, Reportes, Incidencias, Configuración, Usuarios, Auditoría), encabezado con usuario y cerrar sesión, tablas con paginación, filtros colapsables, notificaciones tipo toast, modo claro (modo oscuro opcional).
- Todos los textos en español. Fechas en formato `dd/mm/aaaa` y hora en 24 h `HH:mm:ss` en la interfaz.
- Estados vacíos, de carga (skeletons) y de error en cada pantalla.

---

## 12. DESPLIEGUE (DOCKER / EASYPANEL)

**Variables de entorno (`.env.example`)**
```
DATABASE_URL=postgresql://usuario:password@host:5432/asistencia?schema=public
AUTH_SECRET=cambia-esto-por-un-secreto-de-al-menos-32-caracteres
APP_URL=https://tu-dominio.com
TZ=America/Mexico_City
ADMIN_EMAIL=admin@tu-dominio.com
ADMIN_PASSWORD=cambia-esta-contrasena
NOMBRE_INSTITUCION=Nombre de la institución
RATE_LIMIT_BUSCAR_POR_MIN=20
RATE_LIMIT_REGISTRAR_POR_MIN=10
```

**Dockerfile**: multi-stage (deps → build → runner), `output: 'standalone'`, usuario no root, `HEALTHCHECK` contra `/api/health`. Al iniciar: `prisma migrate deploy` y después arrancar la app. El seed (admin inicial y configuración por defecto) debe ser idempotente.

**docker-compose.yml** (desarrollo local): servicios `app` y `db` (postgres:16) con volumen persistente.

**EasyPanel**: crear servicio PostgreSQL y un servicio App desde el repositorio/Dockerfile; configurar las variables de entorno, dominio con HTTPS y programar el respaldo del volumen de PostgreSQL. Documentar los pasos en el README.

---

## 13. PRUEBAS

**Unitarias (Vitest)**
- `normalizadores.ts`: número de empleado con `\u200B`, con `.0`, texto/entero; cuadrante `N/A`; NSS de 10 dígitos; teléfono inválido; alias de municipio; extracción de C.P. del domicilio.
- `tiempo.ts`: fecha/hora de México, incluidos casos cercanos a medianoche.
- Clasificación de importación: nuevo, existente, duplicado en archivo, vacante, inválido, conflicto por CURP.
- Cálculo de retardo, días hábiles y faltas.

**Integración**
- `POST /registrar` dos veces seguidas → segunda responde 409 `YA_REGISTRADA`.
- Dos `POST /registrar` simultáneos (`Promise.all`) → exactamente una inserción.
- Importar el mismo archivo dos veces → segunda importación inserta 0 empleados.
- Empleado BAJA no puede registrar.

**E2E (Playwright)**
- Flujo completo `/asistencia`: número → Siguiente → datos → Crear asistencia → éxito → reinicio automático.
- Número inexistente muestra error.
- Login admin → importar Excel de prueba → simulación → aplicar → empleados visibles.
- Reporte por rango de fechas y descarga de Excel.
- Acceso a `/admin` sin sesión redirige al login.

**Archivo de prueba**: generar `tests/fixtures/empleados_prueba.xlsx` con la misma estructura del archivo de referencia (fila 1 de bandas, fila 2 de encabezados, 2 filas de vacante, un número con `\u200B`, un número repetido, un empleado con CURP duplicada, municipio `RIOVERDE`) y **datos 100 % ficticios**.

---

## 14. RENDIMIENTO Y CALIDAD

- Índices ya definidos: `(empleado_id, fecha)` único, `fecha`, `estatus`, `cuadrante`, `nombre_completo`.
- Paginación y filtros siempre en servidor.
- La importación debe soportar al menos 5,000 filas en menos de 30 segundos (lectura en memoria, inserción por lotes de 500).
- ESLint + Prettier + `tsc --noEmit` sin errores. Sin `any` injustificados.
- README con: requisitos, instalación local, variables, migraciones, seed, scripts (`dev`, `build`, `test`), despliegue en EasyPanel y respaldo.

---

## 15. FASES DE IMPLEMENTACIÓN (ORDEN OBLIGATORIO)

**Fase 0: Base del proyecto**
Next.js + TypeScript + Tailwind + shadcn/ui, ESLint/Prettier, estructura de carpetas, `docker-compose` con PostgreSQL, `.env.example`.

**Fase 1: Base de datos**
`schema.prisma` completo, migración inicial, `seed.ts` (admin inicial, configuración por defecto, ~10 empleados ficticios), `lib/db.ts`.

**Fase 2: Captura de asistencia `/asistencia` (MVP público)**
`lib/tiempo.ts`, endpoints `buscar` y `registrar`, formulario de 3 pasos, rate limit, mensajes de error, pruebas de duplicado y concurrencia.

**Fase 3: Autenticación y layout de `/admin`**
Login, sesión JWT, middleware, roles, layout con sidebar, bitácora base (`lib/auditoria.ts`).

**Fase 4: Empleados**
Listado, filtros, alta/edición, baja/reactivación, detalle, exportación, enmascarado de datos sensibles.

**Fase 5: Importación desde Excel**
`normalizadores.ts`, `importar-empleados.ts`, simulación, aplicación en transacción, historial, plantilla, reporte de omitidos, pruebas con archivo ficticio.

**Fase 6: Asistencias y reportes**
Consulta con filtros, registro manual y corrección con auditoría, reportes R1–R7, exportación XLSX/CSV, configuración de horario y días inhábiles.

**Fase 7: Dashboard, usuarios y auditoría**
KPIs y gráficas, gestión de usuarios, pantalla de bitácora.

**Fase 8: Cierre**
Incidencias (si se aprueba), E2E completos, Dockerfile de producción, README, revisión de seguridad.

---

## 16. CRITERIOS DE ACEPTACIÓN

**Captura (`/asistencia`)**
- [ ] Capturar un número válido y presionar "Siguiente" muestra los datos generales del empleado.
- [ ] No se muestran CURP, RFC, NSS, domicilio ni teléfonos en la pantalla pública.
- [ ] "Crear asistencia" guarda un registro con `fecha` y `hora` tomadas del servidor en horario de México.
- [ ] Un segundo intento el mismo día NO crea registro y muestra la hora del primero.
- [ ] Dos peticiones simultáneas del mismo empleado generan un solo registro.
- [ ] Un número inexistente o un empleado en BAJA muestra el mensaje correspondiente.
- [ ] El rate limit responde 429 al excederse.

**Importación**
- [ ] Al subir el archivo de referencia (hoja `SLP CON VACANTES`) se detecta la fila de encabezados correcta y se ignoran las 19 vacantes.
- [ ] Un número con carácter invisible (`\u200B`) se importa correctamente como número limpio.
- [ ] Empleados que ya existen NO se duplican ni se modifican.
- [ ] Importar dos veces el mismo archivo inserta 0 en la segunda vez.
- [ ] Se genera un reporte descargable con omitidos, errores y advertencias.
- [ ] No se importan columnas de doping, credencial, importes ni comentarios.

**Administración**
- [ ] `/admin` exige sesión; los roles restringen las acciones según la tabla 8.1.
- [ ] Reporte R1 por rango de fechas devuelve los registros correctos y se exporta a Excel.
- [ ] Reporte R3 excluye fines de semana, días inhábiles y fechas previas a la contratación.
- [ ] Toda acción de escritura relevante aparece en la bitácora.

**General**
- [ ] `docker compose up` levanta aplicación y base de datos funcionales.
- [ ] Pruebas unitarias, de integración y E2E en verde.
- [ ] README completo.

---

## 17. MEJORAS FUTURAS (FUERA DE LA VERSIÓN 1)

- Registro de **salida** y cálculo de horas trabajadas.
- Turnos y horarios por empleado o por cuadrante.
- Suplantación: PIN personal, código QR, foto, restricción por IP/red o geolocalización.
- Notificaciones por correo (resumen diario de faltas a RH).
- Actualización masiva de empleados existentes desde Excel.
- Reportes en PDF con membrete institucional.
- Integración con nómina o con relojes biométricos.
- Catálogos administrables de puestos, áreas y cuadrantes.
