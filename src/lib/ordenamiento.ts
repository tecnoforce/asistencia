const FECHA_VISIBLE = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/;
const NUMERICO = /^[+-]?\d+(?:\.\d+)?$/;

function esVacio(valor: unknown): boolean {
  if (valor === null || valor === undefined) return true;
  if (typeof valor !== 'string') return false;
  const texto = valor.trim();
  return texto === '' || texto === '—';
}

function claveFecha(texto: string): number | null {
  const coincidencia = FECHA_VISIBLE.exec(texto);
  if (!coincidencia) return null;
  const [, dia, mes, anio] = coincidencia;
  return Number(anio) * 10000 + Number(mes) * 100 + Number(dia);
}

function claveNumero(texto: string): number | null {
  const limpio = texto.replace(/%/, '').replace(/,/g, '');
  return NUMERICO.test(limpio) ? Number(limpio) : null;
}

/**
 * Comparador ascendente para celdas visibles de las tablas.
 * Maneja fechas `dd/mm/aaaa`, números/porcentajes y texto en español.
 * Devuelve -1, 0 o 1; la dirección la aplica TanStack Table.
 */
export function compararCeldas(a: unknown, b: unknown): number {
  if (esVacio(a) && esVacio(b)) return 0;
  if (esVacio(a)) return 1;
  if (esVacio(b)) return -1;

  const textoA = String(a).trim();
  const textoB = String(b).trim();

  const fechaA = claveFecha(textoA);
  const fechaB = claveFecha(textoB);
  if (fechaA !== null && fechaB !== null) return Math.sign(fechaA - fechaB);

  const numeroA = claveNumero(textoA);
  const numeroB = claveNumero(textoB);
  if (numeroA !== null && numeroB !== null) return Math.sign(numeroA - numeroB);

  return textoA.localeCompare(textoB, 'es', { sensitivity: 'base', numeric: true });
}
