import ExcelJS from 'exceljs';

export type Celda = string | number | boolean | null | undefined;

export async function exportarXLSX(
  nombreHoja: string,
  encabezados: string[],
  filas: Celda[][],
): Promise<Buffer> {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet(nombreHoja.substring(0, 31) || 'Reporte');
  hoja.addRow(encabezados);
  for (const fila of filas) hoja.addRow(fila);
  hoja.getRow(1).font = { bold: true };
  hoja.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFE8EEF7' },
  };
  hoja.autoFilter = { from: { row: 1, column: 1 }, to: { row: 1, column: encabezados.length } };
  hoja.columns = encabezados.map((encabezado, indice) => ({
    header: encabezado,
    width: Math.min(42, Math.max(12, encabezado.length + 4, ...filas.slice(0, 50).map((f) => String(f[indice] ?? '').length + 2))),
  }));
  const buffer = await libro.xlsx.writeBuffer();
  return Buffer.from(buffer);
}

export function exportarCSV(encabezados: string[], filas: Celda[][]): Buffer {
  const escapar = (valor: Celda) => {
    if (valor === null || valor === undefined) return '';
    const texto = String(valor);
    return /[",\n]/.test(texto) ? `"${texto.replace(/"/g, '""')}"` : texto;
  };
  const lineas = [encabezados, ...filas].map((fila) => fila.map(escapar).join(','));
  return Buffer.from(`\uFEFF${lineas.join('\r\n')}`, 'utf8');
}

export function cabecerasDescarga(nombre: string, extension: 'xlsx' | 'csv') {
  const tipos: Record<string, string> = {
    xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    csv: 'text/csv; charset=utf-8',
  };
  return {
    'Content-Type': tipos[extension],
    'Content-Disposition': `attachment; filename="${nombre}.${extension}"`,
  };
}
