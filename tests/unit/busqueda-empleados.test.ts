import { describe, expect, it } from 'vitest';
import {
  filtrarEmpleados,
  normalizarBusqueda,
  type OpcionEmpleado,
} from '@/lib/busqueda-empleados';

const empleados: OpcionEmpleado[] = [
  { id: 1, numeroEmpleado: '900001', nombreCompleto: 'ANA FICTICIA PRUEBA' },
  { id: 2, numeroEmpleado: '900002', nombreCompleto: 'JOSÉ FICTICIO PRUEBA' },
  { id: 3, numeroEmpleado: '123', nombreCompleto: 'MARÍA LÓPEZ' },
];

describe('búsqueda de empleados para el registro manual', () => {
  it('normaliza acentos, mayúsculas y espacios', () => {
    expect(normalizarBusqueda('  José  ')).toBe('jose');
  });

  it('encuentra por número completo o parcial', () => {
    expect(filtrarEmpleados(empleados, '900002').map((e) => e.id)).toEqual([2]);
    expect(filtrarEmpleados(empleados, '001').map((e) => e.id)).toEqual([1]);
  });

  it('encuentra por nombre sin acentos y con varias palabras', () => {
    expect(filtrarEmpleados(empleados, 'jose ficticio').map((e) => e.id)).toEqual([2]);
    expect(filtrarEmpleados(empleados, 'MARIA LOPEZ').map((e) => e.id)).toEqual([3]);
  });

  it('devuelve una lista vacía sin búsqueda o sin coincidencias', () => {
    expect(filtrarEmpleados(empleados, '   ')).toEqual([]);
    expect(filtrarEmpleados(empleados, 'no existe')).toEqual([]);
  });

  it('limita el número de sugerencias', () => {
    expect(filtrarEmpleados(empleados, 'FICTICIO', 1)).toHaveLength(1);
  });
});
