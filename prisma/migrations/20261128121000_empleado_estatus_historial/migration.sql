-- CreateTable
CREATE TABLE "empleado_estatus_historial" (
    "id" SERIAL NOT NULL,
    "empleado_id" INTEGER NOT NULL,
    "estatus" "EstatusEmpleado" NOT NULL,
    "fecha_desde" DATE NOT NULL,
    "fecha_hasta" DATE,
    "motivo" VARCHAR(300),
    "usuario_id" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "empleado_estatus_historial_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "empleado_estatus_historial_empleado_id_fecha_desde_fecha_hasta_idx"
    ON "empleado_estatus_historial"("empleado_id", "fecha_desde", "fecha_hasta");

-- AddForeignKey
ALTER TABLE "empleado_estatus_historial" ADD CONSTRAINT "empleado_estatus_historial_empleado_id_fkey"
    FOREIGN KEY ("empleado_id") REFERENCES "empleados"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "empleado_estatus_historial" ADD CONSTRAINT "empleado_estatus_historial_usuario_id_fkey"
    FOREIGN KEY ("usuario_id") REFERENCES "usuarios_admin"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill: periodo ACTIVO desde contratación (o creación) para todos los empleados.
INSERT INTO "empleado_estatus_historial"
    ("empleado_id", "estatus", "fecha_desde", "fecha_hasta", "motivo", "created_at")
SELECT
    e."id",
    'ACTIVO',
    COALESCE(e."fecha_contratacion", e."created_at"::date),
    NULL,
    'Backfill inicial',
    NOW()
FROM "empleados" e;

-- Backfill: cierra el periodo ACTIVO en la fecha de baja y abre el periodo BAJA.
UPDATE "empleado_estatus_historial" h
SET "fecha_hasta" = GREATEST(h."fecha_desde", COALESCE(e."fecha_baja", e."created_at"::date))
FROM "empleados" e
WHERE h."empleado_id" = e."id"
  AND h."estatus" = 'ACTIVO'
  AND h."fecha_hasta" IS NULL
  AND e."estatus" = 'BAJA';

INSERT INTO "empleado_estatus_historial"
    ("empleado_id", "estatus", "fecha_desde", "fecha_hasta", "motivo", "created_at")
SELECT
    e."id",
    'BAJA',
    GREATEST(
        COALESCE(e."fecha_contratacion", e."created_at"::date),
        COALESCE(e."fecha_baja", e."created_at"::date)
    ),
    NULL,
    'Backfill inicial',
    NOW()
FROM "empleados" e
WHERE e."estatus" = 'BAJA';
