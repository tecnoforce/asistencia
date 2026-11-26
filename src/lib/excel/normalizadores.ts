import { DateTime } from 'luxon';

export interface Normalizado<T> {
  valor: T | null;
  advertencia?: string;
}

const INVISIBLES = /[\u200B\u200C\u200D\uFEFF]/g;

export function limpiarTexto(valor: unknown): string {
  if (valor === null || valor === undefined) return '';
  return String(valor)
    .replace(INVISIBLES, '')
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function normalizarEncabezado(valor: unknown): string {
  return limpiarTexto(valor)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

export function normalizarNumeroEmpleado(valor: unknown): Normalizado<string> {
  if (typeof valor === 'number' && Number.isFinite(valor)) {
    const entero = Math.trunc(valor);
    return /^\d{1,10}$/.test(String(entero))
      ? { valor: String(entero) }
      : { valor: null, advertencia: 'Número de empleado inválido.' };
  }
  const texto = limpiarTexto(valor).replace(/\s/g, '').replace(/^(\d+)\.0+$/, '$1');
  if (!/^\d{1,10}$/.test(texto)) {
    return { valor: null, advertencia: 'Número de empleado inválido.' };
  }
  return { valor: texto };
}

export function normalizarNombre(valor: unknown): Normalizado<string> {
  const texto = limpiarTexto(valor).toUpperCase();
  return { valor: texto || null };
}

export function normalizarCuadrante(valor: unknown): Normalizado<number> {
  const texto = limpiarTexto(valor);
  if (!texto || /^N\/?A$/i.test(texto)) return { valor: null };
  const numero = Number(texto);
  if (!Number.isInteger(numero) || numero < 1) return { valor: null };
  return { valor: numero };
}

export function normalizarFecha(valor: unknown): Normalizado<string> {
  if (valor instanceof Date && !Number.isNaN(valor.getTime())) {
    return { valor: DateTime.fromJSDate(valor, { zone: 'utc' }).toISODate() ?? null };
  }
  if (typeof valor === 'number' && Number.isFinite(valor)) {
    const fecha = DateTime.fromMillis((valor - 25569) * 86400 * 1000, { zone: 'utc' });
    return fecha.isValid ? { valor: fecha.toISODate() } : { valor: null, advertencia: 'Fecha inválida.' };
  }
  const texto = limpiarTexto(valor);
  if (!texto) return { valor: null };
  const diaMesAnio = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(texto);
  if (diaMesAnio) {
    const fecha = DateTime.fromObject(
      {
        day: Number(diaMesAnio[1]),
        month: Number(diaMesAnio[2]),
        year: Number(diaMesAnio[3]),
      },
      { zone: 'utc' },
    );
    return fecha.isValid
      ? { valor: fecha.toISODate() }
      : { valor: null, advertencia: 'Fecha inválida.' };
  }
  const iso = DateTime.fromISO(texto, { zone: 'utc' });
  return iso.isValid ? { valor: iso.toISODate() } : { valor: null, advertencia: 'Fecha inválida.' };
}

function soloDigitos(valor: unknown): string {
  return limpiarTexto(valor).replace(/\D/g, '');
}

export function normalizarTelefono(valor: unknown): Normalizado<string> {
  const digitos = soloDigitos(valor);
  if (!digitos) return { valor: null };
  if (digitos.length !== 10) {
    return { valor: null, advertencia: 'Teléfono inválido (se esperaban 10 dígitos).' };
  }
  return { valor: digitos };
}

export function normalizarRFC(valor: unknown): Normalizado<string> {
  const texto = limpiarTexto(valor).toUpperCase().replace(/\s/g, '');
  if (!texto) return { valor: null };
  if (!/^[A-ZÑ0-9]{12,13}$/.test(texto)) return { valor: null, advertencia: 'RFC inválido.' };
  return { valor: texto };
}

export function normalizarCURP(valor: unknown): Normalizado<string> {
  const texto = limpiarTexto(valor).toUpperCase().replace(/\s/g, '');
  if (!texto) return { valor: null };
  if (!/^[A-Z0-9]{18}$/.test(texto)) return { valor: null, advertencia: 'CURP inválida.' };
  return { valor: texto };
}

export function normalizarNSS(valor: unknown): Normalizado<string> {
  const digitos = soloDigitos(valor);
  if (!digitos) return { valor: null };
  if (digitos.length === 10) {
    return {
      valor: `0${digitos}`,
      advertencia: 'NSS con 10 dígitos; se agregó un cero a la izquierda.',
    };
  }
  if (digitos.length !== 11) return { valor: null, advertencia: 'NSS inválido.' };
  return { valor: digitos };
}

export function normalizarCorreo(valor: unknown): Normalizado<string> {
  const texto = limpiarTexto(valor).toLowerCase();
  if (!texto) return { valor: null };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(texto)) {
    return { valor: null, advertencia: 'Correo electrónico inválido.' };
  }
  return { valor: texto };
}

const ALIAS_MUNICIPIOS: Record<string, string> = {
  RIOVERDE: 'RIO VERDE',
  SLP: 'SAN LUIS POTOSI',
  SANLUISPOTOSI: 'SAN LUIS POTOSI',
};

export function normalizarMunicipio(valor: unknown): Normalizado<string> {
  const texto = limpiarTexto(valor).toUpperCase();
  if (!texto) return { valor: null };
  const sinEspacios = texto.replace(/\s/g, '');
  return { valor: ALIAS_MUNICIPIOS[sinEspacios] ?? texto };
}

export function extraerCodigoPostal(domicilio: unknown, columnaCP: unknown): Normalizado<string> {
  const directo = limpiarTexto(columnaCP);
  if (/^\d{5}$/.test(directo)) return { valor: directo };
  const coincidencia = /C\.?\s?P\.?\s*(\d{5})/i.exec(limpiarTexto(domicilio));
  if (coincidencia) return { valor: coincidencia[1]! };
  return {
    valor: null,
    advertencia: directo ? 'C.P. inválido.' : undefined,
  };
}

export function normalizarTexto(valor: unknown): string | null {
  return limpiarTexto(valor).toUpperCase() || null;
}
