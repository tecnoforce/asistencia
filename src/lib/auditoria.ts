import type { Prisma } from '@prisma/client';
import { prisma } from './db';

interface DatosAuditoria {
  usuarioId?: number | null;
  accion: string;
  entidad?: string;
  entidadId?: string;
  detalle?: Prisma.InputJsonValue;
  ip?: string | null;
}

export async function registrarAuditoria(datos: DatosAuditoria) {
  await prisma.auditLog.create({
    data: {
      usuarioId: datos.usuarioId ?? null,
      accion: datos.accion,
      entidad: datos.entidad ?? null,
      entidadId: datos.entidadId ?? null,
      detalle: datos.detalle,
      ip: datos.ip ?? null,
    },
  });
}
