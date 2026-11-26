import { NextResponse } from 'next/server';
import { requerirRol } from '@/lib/auth';
import { prisma } from '@/lib/db';
import { paginacion, respuestaError } from '@/lib/http';

export async function GET(request: Request) {
  try {
    await requerirRol('ADMIN');
    const p = new URL(request.url).searchParams;
    const { pagina, tamano } = paginacion(p);
    const accion = p.get('accion') ?? undefined;
    const donde = accion ? { accion: { contains: accion, mode: 'insensitive' as const } } : {};
    const [datos, total] = await Promise.all([
      prisma.auditLog.findMany({
        where: donde,
        include: { usuario: { select: { nombre: true, email: true } } },
        orderBy: { createdAt: 'desc' },
        skip: (pagina - 1) * tamano,
        take: tamano,
      }),
      prisma.auditLog.count({ where: donde }),
    ]);
    return NextResponse.json({ datos, total, pagina, tamano });
  } catch (error) {
    return respuestaError(error);
  }
}
