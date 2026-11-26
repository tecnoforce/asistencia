import { jwtVerify } from 'jose/jwt/verify';
import { NextResponse, type NextRequest } from 'next/server';

const COOKIE = 'asistencia_sesion';
const PUBLICAS = new Set(['/admin/login', '/api/admin/auth/login']);

export const config = {
  matcher: ['/admin/:path*', '/api/admin/:path*'],
};

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLICAS.has(pathname)) return NextResponse.next();

  const secreto = process.env.AUTH_SECRET;
  const token = request.cookies.get(COOKIE)?.value;
  let autorizado = false;

  if (secreto && token) {
    try {
      await jwtVerify(token, new TextEncoder().encode(secreto));
      autorizado = true;
    } catch {
      autorizado = false;
    }
  }

  if (autorizado) return NextResponse.next();

  if (pathname.startsWith('/api/')) {
    return NextResponse.json(
      { ok: false, codigo: 'NO_AUTORIZADO', mensaje: 'Inicia sesión para continuar.' },
      { status: 401 },
    );
  }

  const url = request.nextUrl.clone();
  url.pathname = '/admin/login';
  url.searchParams.set('returnTo', pathname);
  return NextResponse.redirect(url);
}
