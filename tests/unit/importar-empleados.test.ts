import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import {
  clasificarFilas,
  detectarEncabezados,
  parsearFilas,
  resumenClasificaciones,
  type FilaNormalizada,
} from '@/lib/excel/importar-empleados';

function fila(
  filaNumero: number,
  numero: string | null,
  nombre: string | null,
  curp: string | null = null,
): FilaNormalizada {
  return {
    fila: filaNumero,
    datos: {
      numeroEmpleado: numero,
      nombreCompleto: nombre,
      puesto: null,
      direccionArea: null,
      estado: null,
      municipio: null,
      cuadrante: null,
      fechaContratacion: null,
      telefono: null,
      telefonoEmergencia: null,
      rfc: null,
      curp,
      nss: null,
      domicilio: null,
      codigoPostal: null,
      correo: null,
      escolaridad: null,
    },
    advertencias: [],
  };
}

describe('clasificación de importación', () => {
  const existentes = new Set(['100001']);
  const curpsExistentes = new Set(['CURPEXISTENTE000000']);

  it('clasifica nuevo, existente, duplicado, inválido y conflicto', () => {
    const filas = [
      fila(2, '100002', 'NUEVO FICTICIO', 'CURPNUEVO00000000'),
      fila(3, '100001', 'EXISTENTE FICTICIO'),
      fila(4, '100002', 'DUPLICADO FICTICIO'),
      fila(5, null, 'SIN NUMERO'),
      fila(6, '100003', 'CONFLICTO FICTICIO', 'CURPEXISTENTE000000'),
    ];
    const clasificadas = clasificarFilas(filas, existentes, curpsExistentes);
    expect(clasificadas.map((f) => f.clasificacion)).toEqual([
      'NUEVO',
      'EXISTENTE',
      'DUPLICADO_EN_ARCHIVO',
      'INVALIDO',
      'CONFLICTO',
    ]);
  });

  it('resume correctamente las clasificaciones', () => {
    const filas = clasificarFilas(
      [
        fila(2, '100002', 'NUEVO UNO'),
        fila(3, '100003', 'NUEVO DOS'),
        fila(4, '100001', 'EXISTENTE'),
      ],
      existentes,
      curpsExistentes,
    );
    expect(resumenClasificaciones(filas)).toEqual({
      totalFilas: 3,
      nuevos: 2,
      existentes: 1,
      duplicadosArchivo: 0,
      invalidos: 0,
      conflictos: 0,
    });
  });
});

describe('parseo de filas de Excel', () => {
  it('ignora filas sin número de empleado asignado y filas marcadas como VACANTE', () => {
    const libro = new ExcelJS.Workbook();
    const hoja = libro.addWorksheet('SLP CON VACANTES');
    hoja.addRow(['NO. DE EMP.', 'NOMBRE', 'PUESTO']);
    hoja.addRow([null, 'EMPLEADO SIN NUMERO FICTICIO', 'PRUEBA']);
    hoja.addRow(['VACANTE', 'VACANTE', null]);
    hoja.addRow(['900004', 'EMPLEADO CON NUMERO FICTICIO', 'PRUEBA']);
    hoja.addRow([undefined, 'OTRO EMPLEADO SIN NUMERO', null]);

    const { fila, columnas } = detectarEncabezados(hoja);
    const filas = parsearFilas(hoja, fila, columnas);

    expect(filas).toHaveLength(1);
    expect(filas[0]?.datos.nombreCompleto).toBe('EMPLEADO CON NUMERO FICTICIO');
    expect(filas.some((f) => f.datos.nombreCompleto?.includes('SIN NUMERO'))).toBe(false);
    expect(filas.some((f) => f.datos.nombreCompleto === 'VACANTE')).toBe(false);
  });
});
