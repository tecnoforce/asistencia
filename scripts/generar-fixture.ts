import ExcelJS from 'exceljs';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const ENCABEZADOS = [
  'NO. DE EMP.',
  'NOMBRE',
  'PUESTO (SUGERIDO)',
  'DIRECCION NACIONAL',
  'ESTADO MUNICIPIO ALCALDIA',
  'ALCALDIA O MUNICIPIO',
  'CUADRANTE',
  'FECHA DE CONTRATACION',
  'TELEFONO',
  'TELEFONO DE EMERGENCIA',
  'RFC',
  'CURP',
  'NSS (IMSS)',
  'DOMICILIO',
  'C.P.',
  'CORREO ELECTRONICO',
  'ULTIMO GRADO DE ESTUDIOS',
  'DATOS DE DOPING',
  'CREDENCIAL',
  'IMPORTES',
  'COMENTARIOS',
];

async function main() {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('SLP CON VACANTES');

  const bandas = hoja.addRow([
    'DATOS PERSONALES', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '', '',
    'NO IMPORTAR', 'NO IMPORTAR', 'NO IMPORTAR', 'NO IMPORTAR',
  ]);
  bandas.font = { bold: true };
  hoja.addRow(ENCABEZADOS);

  const filas: (string | number | null)[][] = [
    ['VACANTE', 'VACANTE', null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
    ['', 'EMPLEADO SIN NUMERO FICTICIO', null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null, null],
    ['900001', 'ANA FICTICIA PRUEBA', 'ADMINISTRATIVO', 'DIRECCION DE SALUD', 'SAN LUIS POTOSI', 'RIOVERDE', 1, '01/02/2023', '4441112233', '4449988776', 'FIPR830101AB1', 'FIPR830101MDFPRS01', '12345678901', 'CALLE INVENTADA 12 C.P. 78230', null, 'ana.ficticia@example.com', 'LICENCIATURA', 'S/D', 'S/D', '0', 'Fila de prueba'],
    ['\u200B900002', 'BRUNO FICTICIO PRUEBA', 'ENFERMERO', 'HOSPITAL GENERAL', 'SAN LUIS POTOSI', 'SAN LUIS POTOSI', 2, '15/03/2023', '4442223344', '4448877665', 'BFPR840202AB2', 'BFPR840202HDFRRS02', '12345678902', 'AVENIDA IMAGINARIA 45', '78231', 'bruno.ficticio@example.com', 'LICENCIATURA', 'S/D', 'S/D', '0', 'Fila de prueba'],
    ['900002', 'BRUNO DUPLICADO PRUEBA', 'ENFERMERO', 'HOSPITAL GENERAL', 'SAN LUIS POTOSI', 'SAN LUIS POTOSI', 2, '15/03/2023', '4442223344', '4448877665', 'BFPR840202AB2', 'BFPR840202HDFRRS02', '12345678902', 'AVENIDA IMAGINARIA 45', '78231', 'bruno.ficticio@example.com', 'LICENCIATURA', 'S/D', 'S/D', '0', 'Número repetido'],
    [900003, 'CARLA FICTICIA PRUEBA', 'MEDICA', 'CENTRO DE SALUD', 'SAN LUIS POTOSI', 'RIO VERDE', 3, '2023-04-10', '4443334455', '4447766554', 'CFPR850303AB3', 'BFPR840202HDFRRS02', '01234567890', 'CALLE FANTASIA 78', '78232', 'carla.ficticia@example.com', 'LICENCIATURA', 'S/D', 'S/D', '0', 'CURP duplicada'],
    ['ABC', 'NOMBRE INVALPIDO', null, null, null, 'SLP', null, null, '123', null, null, null, null, null, null, 'correo-mal', null, null, null, null, 'Fila inválida'],
  ];
  for (const fila of filas) hoja.addRow(fila);

  hoja.columns = ENCABEZADOS.map((encabezado) => ({ width: Math.min(30, encabezado.length + 3) }));
  const destino = join(process.cwd(), 'tests', 'fixtures', 'empleados_prueba.xlsx');
  await mkdir(dirname(destino), { recursive: true });
  await libro.xlsx.writeFile(destino);
  console.log(`Fixture ficticio generado: ${destino}`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
