import { describe, expect, it } from 'vitest';
import { validarSesionConUsuario, type Sesion } from '@/lib/auth';

const sesion: Sesion = {
  sub: '7',
  rol: 'ADMIN',
  nombre: 'Sesión antigua',
  email: 'viejo@example.com',
  version: 1,
};

const usuario = {
  activo: true,
  rol: 'RH' as const,
  nombre: 'Usuario actual',
  email: 'actual@example.com',
  tokenVersion: 1,
};

describe('revocación de sesiones [P0-7]', () => {
  it('devuelve los datos vigentes del usuario desde la base', () => {
    const resultado = validarSesionConUsuario(sesion, usuario);
    expect(resultado).toMatchObject({
      sub: '7',
      rol: 'RH',
      nombre: 'Usuario actual',
      email: 'actual@example.com',
    });
  });

  it('rechaza tokens con una versión desactualizada', () => {
    expect(validarSesionConUsuario(sesion, { ...usuario, tokenVersion: 2 })).toBeNull();
  });

  it('rechaza usuarios desactivados', () => {
    expect(validarSesionConUsuario(sesion, { ...usuario, activo: false })).toBeNull();
  });

  it('rechaza sesiones inexistentes o usuarios inexistentes', () => {
    expect(validarSesionConUsuario(null, usuario)).toBeNull();
    expect(validarSesionConUsuario(sesion, null)).toBeNull();
  });
});
