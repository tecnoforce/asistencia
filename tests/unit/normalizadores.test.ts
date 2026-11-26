import { describe, expect, it } from 'vitest';
import {
  extraerCodigoPostal,
  limpiarTexto,
  normalizarCURP,
  normalizarCuadrante,
  normalizarEncabezado,
  normalizarFecha,
  normalizarMunicipio,
  normalizarNSS,
  normalizarNumeroEmpleado,
  normalizarTelefono,
} from '@/lib/excel/normalizadores';

describe('normalizadores de Excel', () => {
  it('elimina caracteres invisibles en el número de empleado', () => {
    expect(normalizarNumeroEmpleado('\u200B900002')).toEqual({ valor: '900002' });
    expect(normalizarNumeroEmpleado('900003\u200C')).toEqual({ valor: '900003' });
  });

  it('convierte números con decimales .0 y valores numéricos', () => {
    expect(normalizarNumeroEmpleado('12345.0')).toEqual({ valor: '12345' });
    expect(normalizarNumeroEmpleado(12345)).toEqual({ valor: '12345' });
  });

  it('rechaza números de empleado inválidos', () => {
    expect(normalizarNumeroEmpleado('ABC').valor).toBeNull();
    expect(normalizarNumeroEmpleado('').valor).toBeNull();
  });

  it('normaliza encabezados con acentos, saltos y espacios', () => {
    expect(normalizarEncabezado('  Número  de\nempleado ')).toBe('NUMERO DE EMPLEADO');
  });

  it('devuelve null para cuadrante N/A', () => {
    expect(normalizarCuadrante('N/A')).toEqual({ valor: null });
    expect(normalizarCuadrante(' 3 ')).toEqual({ valor: 3 });
    expect(normalizarCuadrante('-2')).toEqual({ valor: null });
  });

  it('agrega cero a un NSS de 10 dígitos y avisa', () => {
    expect(normalizarNSS('1234567890')).toEqual({
      valor: '01234567890',
      advertencia: 'NSS con 10 dígitos; se agregó un cero a la izquierda.',
    });
    expect(normalizarNSS('12345678901')).toEqual({ valor: '12345678901' });
  });

  it('valida teléfono y CURP', () => {
    expect(normalizarTelefono('444 111 22 33').valor).toBe('4441112233');
    expect(normalizarTelefono('123').advertencia).toContain('Teléfono inválido');
    expect(normalizarCURP('fipr830101mdfprs01').valor).toBe('FIPR830101MDFPRS01');
    expect(normalizarCURP('CORT').valor).toBeNull();
  });

  it('aplica alias de municipio RIOVERDE', () => {
    expect(normalizarMunicipio('rioverde')).toEqual({ valor: 'RIO VERDE' });
    expect(normalizarMunicipio('San Luis Potosí')).toEqual({ valor: 'SAN LUIS POTOSÍ' });
  });

  it('extrae código postal del domicilio cuando la columna está vacía', () => {
    expect(extraerCodigoPostal('CALLE FICTICIA 12 C. P. 78230', '').valor).toBe('78230');
    expect(extraerCodigoPostal('CALLE SIN CP', '78231').valor).toBe('78231');
    expect(extraerCodigoPostal('CALLE SIN CP', '').valor).toBeNull();
  });

  it('interpreta fechas dd/mm/aaaa, ISO y numéricas de Excel', () => {
    expect(normalizarFecha('01/02/2023')).toEqual({ valor: '2023-02-01' });
    expect(normalizarFecha('2023-04-10')).toEqual({ valor: '2023-04-10' });
    expect(normalizarFecha(44927)).toEqual({ valor: '2023-01-01' });
    expect(normalizarFecha('no fecha').valor).toBeNull();
  });

  it('limpia saltos de línea y caracteres invisibles en texto', () => {
    expect(limpiarTexto('  JUANA\u200B\nPÉREZ  ')).toBe('JUANA PÉREZ');
  });
});
