import { describe, expect, it } from 'vitest';
import { compararCeldas } from '@/lib/ordenamiento';

describe('comparador de celdas para ordenar tablas', () => {
  it('ordena fechas dd/mm/aaaa de forma cronológica', () => {
    const fechas = ['10/01/2024', '02/01/2023', '31/12/2023', '01/02/2024'];
    expect([...fechas].sort(compararCeldas)).toEqual([
      '02/01/2023',
      '31/12/2023',
      '10/01/2024',
      '01/02/2024',
    ]);
  });

  it('ordena números y porcentajes numéricamente, no alfabéticamente', () => {
    const valores: (string | number)[] = [10, '9', '100%', 2];
    expect([...valores].sort(compararCeldas)).toEqual([2, '9', 10, '100%']);
  });

  it('ordena texto sin distinguir acentos ni mayúsculas', () => {
    const nombres = ['Álvarez', 'águilar', 'Benítez'];
    expect([...nombres].sort(compararCeldas)).toEqual(['águilar', 'Álvarez', 'Benítez']);
  });

  it('deja los valores vacíos al final', () => {
    expect(compararCeldas('', 'Zapata')).toBeGreaterThan(0);
    expect(compararCeldas('Zapata', '—')).toBeLessThan(0);
    expect(compararCeldas('', '—')).toBe(0);
  });

  it('empata los valores equivalentes', () => {
    expect(compararCeldas('9', 9)).toBe(0);
    expect(compararCeldas('01/02/2024', '1/2/2024')).toBe(0);
  });
});
