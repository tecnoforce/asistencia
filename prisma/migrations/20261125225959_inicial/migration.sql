-- CreateEnum
CREATE TYPE "EstatusEmpleado" AS ENUM ('ACTIVO', 'BAJA');

-- CreateEnum
CREATE TYPE "OrigenAsistencia" AS ENUM ('KIOSCO', 'MANUAL');

-- CreateEnum
CREATE TYPE "RolAdmin" AS ENUM ('ADMIN', 'RH', 'CONSULTA');

-- CreateEnum
CREATE TYPE "EstadoImportacion" AS ENUM ('SIMULADA', 'APLICADA', 'CANCELADA');

-- CreateEnum
CREATE TYPE "TipoIncidencia" AS ENUM ('PERMISO', 'INCAPACIDAD', 'VACACIONES', 'COMISION', 'OTRO');

-- CreateTable
CREATE TABLE "empleados" (
    "id" SERIAL NOT NULL,
    "numero_empleado" VARCHAR(20) NOT NULL,
    "nombre_completo" VARCHAR(200) NOT NULL,
    "puesto" VARCHAR(150),
    "direccion_area" VARCHAR(200),
    "estado" VARCHAR(80),
    "municipio" VARCHAR(100),
    "cuadrante" INTEGER,
    "fecha_contratacion" DATE,
    "telefono" VARCHAR(15),
    "telefono_emergencia" VARCHAR(15),
    "correo" VARCHAR(150),
    "rfc" VARCHAR(13),
    "curp" VARCHAR(18),
    "nss" VARCHAR(11),
    "domicilio" VARCHAR(300),
    "codigo_postal" VARCHAR(5),
    "escolaridad" VARCHAR(60),
    "estatus" "EstatusEmpleado" NOT NULL DEFAULT 'ACTIVO',
    "fecha_baja" DATE,
    "importacion_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "empleados_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "asistencias" (
    "id" SERIAL NOT NULL,
    "empleado_id" INTEGER NOT NULL,
    "fecha" DATE NOT NULL,
    "hora" TIME(0) NOT NULL,
    "origen" "OrigenAsistencia" NOT NULL DEFAULT 'KIOSCO',
    "observacion" VARCHAR(300),
    "ip_origen" VARCHAR(45),
    "user_agent" VARCHAR(300),
    "creado_por_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "asistencias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "usuarios_admin" (
    "id" SERIAL NOT NULL,
    "email" VARCHAR(150) NOT NULL,
    "nombre" VARCHAR(120) NOT NULL,
    "password_hash" TEXT NOT NULL,
    "rol" "RolAdmin" NOT NULL DEFAULT 'RH',
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "intentos_fallidos" INTEGER NOT NULL DEFAULT 0,
    "bloqueado_hasta" TIMESTAMPTZ(6),
    "ultimo_acceso" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "usuarios_admin_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "importaciones" (
    "id" SERIAL NOT NULL,
    "nombre_archivo" VARCHAR(200) NOT NULL,
    "hoja" VARCHAR(100) NOT NULL,
    "usuario_id" INTEGER NOT NULL,
    "estado" "EstadoImportacion" NOT NULL DEFAULT 'SIMULADA',
    "total_filas" INTEGER NOT NULL DEFAULT 0,
    "nuevos" INTEGER NOT NULL DEFAULT 0,
    "existentes" INTEGER NOT NULL DEFAULT 0,
    "duplicados_archivo" INTEGER NOT NULL DEFAULT 0,
    "vacantes" INTEGER NOT NULL DEFAULT 0,
    "invalidos" INTEGER NOT NULL DEFAULT 0,
    "conflictos" INTEGER NOT NULL DEFAULT 0,
    "insertados" INTEGER NOT NULL DEFAULT 0,
    "filas_json" JSONB,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "aplicada_en" TIMESTAMPTZ(6),

    CONSTRAINT "importaciones_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "configuracion" (
    "clave" VARCHAR(60) NOT NULL,
    "valor" VARCHAR(300) NOT NULL,

    CONSTRAINT "configuracion_pkey" PRIMARY KEY ("clave")
);

-- CreateTable
CREATE TABLE "dias_inhabiles" (
    "id" SERIAL NOT NULL,
    "fecha" DATE NOT NULL,
    "descripcion" VARCHAR(150) NOT NULL,

    CONSTRAINT "dias_inhabiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "incidencias" (
    "id" SERIAL NOT NULL,
    "empleado_id" INTEGER NOT NULL,
    "tipo" "TipoIncidencia" NOT NULL,
    "fecha_inicio" DATE NOT NULL,
    "fecha_fin" DATE NOT NULL,
    "nota" VARCHAR(300),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "incidencias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "audit_log" (
    "id" SERIAL NOT NULL,
    "usuario_id" INTEGER,
    "accion" VARCHAR(60) NOT NULL,
    "entidad" VARCHAR(60),
    "entidad_id" VARCHAR(40),
    "detalle" JSONB,
    "ip" VARCHAR(45),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "empleados_numero_empleado_key" ON "empleados"("numero_empleado");

-- CreateIndex
CREATE UNIQUE INDEX "empleados_curp_key" ON "empleados"("curp");

-- CreateIndex
CREATE INDEX "empleados_estatus_idx" ON "empleados"("estatus");

-- CreateIndex
CREATE INDEX "empleados_cuadrante_idx" ON "empleados"("cuadrante");

-- CreateIndex
CREATE INDEX "empleados_nombre_completo_idx" ON "empleados"("nombre_completo");

-- CreateIndex
CREATE INDEX "asistencias_fecha_idx" ON "asistencias"("fecha");

-- CreateIndex
CREATE UNIQUE INDEX "asistencias_empleado_id_fecha_key" ON "asistencias"("empleado_id", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_admin_email_key" ON "usuarios_admin"("email");

-- CreateIndex
CREATE INDEX "importaciones_created_at_idx" ON "importaciones"("created_at");

-- CreateIndex
CREATE UNIQUE INDEX "dias_inhabiles_fecha_key" ON "dias_inhabiles"("fecha");

-- CreateIndex
CREATE INDEX "incidencias_empleado_id_fecha_inicio_fecha_fin_idx" ON "incidencias"("empleado_id", "fecha_inicio", "fecha_fin");

-- CreateIndex
CREATE INDEX "audit_log_created_at_idx" ON "audit_log"("created_at");

-- AddForeignKey
ALTER TABLE "empleados" ADD CONSTRAINT "empleados_importacion_id_fkey" FOREIGN KEY ("importacion_id") REFERENCES "importaciones"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asistencias" ADD CONSTRAINT "asistencias_empleado_id_fkey" FOREIGN KEY ("empleado_id") REFERENCES "empleados"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "asistencias" ADD CONSTRAINT "asistencias_creado_por_id_fkey" FOREIGN KEY ("creado_por_id") REFERENCES "usuarios_admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "importaciones" ADD CONSTRAINT "importaciones_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios_admin"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "incidencias" ADD CONSTRAINT "incidencias_empleado_id_fkey" FOREIGN KEY ("empleado_id") REFERENCES "empleados"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_usuario_id_fkey" FOREIGN KEY ("usuario_id") REFERENCES "usuarios_admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;
