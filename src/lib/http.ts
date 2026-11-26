import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AppError } from './errores';

export function ipDeRequest(request: Request): string | null {
  const reenviado = request.headers.get('x-forwarded-for');
  if (reenviado) return reenviado.split(',')[0]!.trim().slice(0, 45);
  return request.headers.get('x-real-ip')?.trim().slice(0, 45) ?? null;
}

export function userAgentDeRequest(request: Request): string | null {
  return request.headers.get('user-agent')?.slice(0, 300) ?? null;
}

export function validarOrigin(request: Request): void {
  if (process.env.NODE_ENV === 'test') return;
  const origin = request.headers.get('origin');
  if (!origin) return;
  const esperado = (process.env.APP_URL ?? 'http://localhost:3000').replace(/\/$/, '');
  const originNormalizado = origin.replace(/\/$/, '');
  if (originNormalizado !== esperado) {
    throw new AppError('SIN_PERMISO', 'Origen de la petición no permitido.');
  }
}

export async function cuerpo<T>(request: Request, schema: { parse: (v: unknown) => T }): Promise<T> {
  let crudo: unknown;
  try {
    crudo = await request.json();
  } catch {
    throw new AppError('VALIDACION', 'El cuerpo de la petición no es JSON válido.');
  }
  try {
    return schema.parse(crudo);
  } catch (error) {
    if (error instanceof ZodError) {
      const primero = error.issues[0];
      throw new AppError(
        'VALIDACION',
        primero?.message ?? 'Datos inválidos.',
        { errores: error.issues.map((i) => ({ campo: i.path.join('.'), mensaje: i.message })) },
      );
    }
    throw error;
  }
}

export function respuestaError(error: unknown): NextResponse {
  if (error instanceof AppError) {
    return NextResponse.json(
      { ok: false, codigo: error.codigo, mensaje: error.message, ...error.datos },
      { status: error.status },
    );
  }
  if (error instanceof ZodError) {
    return NextResponse.json(
      {
        ok: false,
        codigo: 'VALIDACION',
        mensaje: error.issues[0]?.message ?? 'Datos inválidos.',
        errores: error.issues,
      },
      { status: 400 },
    );
  }
  console.error('[API] Error no controlado:', error);
  return NextResponse.json(
    { ok: false, codigo: 'ERROR_INTERNO', mensaje: 'Ocurrió un error inesperado.' },
    { status: 500 },
  );
}

export function paginacion(searchParams: URLSearchParams) {
  const pagina = Math.max(1, Number(searchParams.get('pagina') ?? '1') || 1);
  const tamano = Math.min(100, Math.max(1, Number(searchParams.get('tamano') ?? '25') || 25));
  return { pagina, tamano, skip: (pagina - 1) * tamano };
}

export function fechaDeParametro(valor: string | null, nombre: string): string {
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) {
    throw new AppError('VALIDACION', `${nombre} debe tener formato aaaa-mm-dd.`);
  }
  return valor;
}
