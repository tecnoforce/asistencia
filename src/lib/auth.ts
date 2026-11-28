import { hash, verify } from '@node-rs/argon2';
import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import type { RolAdmin, UsuarioAdmin } from '@prisma/client';
import { prisma } from './db';
import { AppError } from './errores';

export const COOKIE_SESION = 'asistencia_sesion';
const DURACION_SEGUNDOS = 8 * 60 * 60;

export interface Sesion {
  sub: string;
  rol: RolAdmin;
  nombre: string;
  email: string;
  version: number;
}

function clave() {
  const secreto = process.env.AUTH_SECRET;
  if (!secreto || secreto.length < 32) {
    throw new AppError('ERROR_INTERNO', 'AUTH_SECRET debe tener al menos 32 caracteres.');
  }
  return new TextEncoder().encode(secreto);
}

export async function hashContrasena(contrasena: string): Promise<string> {
  return hash(contrasena);
}

export async function verificarContrasena(hashGuardado: string, contrasena: string): Promise<boolean> {
  try {
    return await verify(hashGuardado, contrasena);
  } catch {
    return false;
  }
}

export async function crearToken(sesion: Sesion): Promise<string> {
  return new SignJWT({
    rol: sesion.rol,
    nombre: sesion.nombre,
    email: sesion.email,
    version: sesion.version,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(sesion.sub)
    .setIssuedAt()
    .setExpirationTime(`${DURACION_SEGUNDOS}s`)
    .sign(clave());
}

export async function verificarToken(token: string): Promise<Sesion | null> {
  try {
    const { payload } = await jwtVerify(token, clave());
    if (!payload.sub || !payload.rol) return null;
    const version = Number(payload.version ?? 0);
    return {
      sub: payload.sub,
      rol: payload.rol as RolAdmin,
      nombre: String(payload.nombre ?? ''),
      email: String(payload.email ?? ''),
      version: Number.isFinite(version) ? version : 0,
    };
  } catch {
    return null;
  }
}

export async function establecerCookieSesion(token: string) {
  const tienda = await cookies();
  tienda.set(COOKIE_SESION, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DURACION_SEGUNDOS,
  });
}

export async function borrarCookieSesion() {
  const tienda = await cookies();
  tienda.delete(COOKIE_SESION);
}

export function validarSesionConUsuario(
  sesion: Sesion | null,
  usuario: Pick<UsuarioAdmin, 'activo' | 'rol' | 'nombre' | 'email' | 'tokenVersion'> | null,
): Sesion | null {
  if (!sesion || !usuario || !usuario.activo) return null;
  if (sesion.version !== usuario.tokenVersion) return null;
  return {
    ...sesion,
    rol: usuario.rol,
    nombre: usuario.nombre,
    email: usuario.email,
  };
}

export async function leerSesion(): Promise<Sesion | null> {
  const tienda = await cookies();
  const token = tienda.get(COOKIE_SESION)?.value;
  const sesion = token ? await verificarToken(token) : null;
  if (!sesion) return null;
  const id = Number(sesion.sub);
  if (!Number.isInteger(id)) return null;
  const usuario = await prisma.usuarioAdmin.findUnique({ where: { id } });
  return validarSesionConUsuario(sesion, usuario);
}

export async function requerirSesion(): Promise<Sesion> {
  const sesion = await leerSesion();
  if (!sesion) throw new AppError('NO_AUTORIZADO', 'Inicia sesión para continuar.');
  return sesion;
}

export async function requerirRol(...roles: RolAdmin[]): Promise<Sesion> {
  const sesion = await requerirSesion();
  if (!roles.includes(sesion.rol)) {
    throw new AppError('SIN_PERMISO', 'No tienes permiso para realizar esta acción.');
  }
  return sesion;
}
