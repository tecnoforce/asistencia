import { NextResponse } from 'next/server';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, servicio: 'asistencia-rh' });
  } catch {
    return NextResponse.json({ ok: false, servicio: 'asistencia-rh' }, { status: 503 });
  }
}
