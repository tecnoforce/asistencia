import { DateTime } from 'luxon';
import type { ConfiguracionSistema } from './config';

export const ZONA = 'America/Mexico_City';

export function ahoraMX() {
  const ahora = DateTime.now().setZone(ZONA);
  return {
    fecha: new Date(`${ahora.toISODate()}T00:00:00.000Z`),
    hora: new Date(`1970-01-01T${ahora.toFormat('HH:mm:ss')}.000Z`),
    fechaTexto: ahora.toFormat('yyyy-MM-dd'),
    horaTexto: ahora.toFormat('HH:mm:ss'),
    iso: ahora.toISO(),
  };
}

export const horaDeBD = (d: Date): string => d.toISOString().substring(11, 19);
export const fechaDeBD = (d: Date): string => d.toISOString().substring(0, 10);

export function aMinutos(hora: string): number {
  const [h, m] = hora.split(':').map(Number);
  return (h ?? 0) * 60 + (m ?? 0);
}

export function dentroDeVentana(
  horaTexto: string,
  inicio: string,
  fin: string,
): boolean {
  const actual = aMinutos(horaTexto);
  const ini = aMinutos(inicio);
  const finMin = aMinutos(fin);
  return finMin >= ini ? actual >= ini && actual <= finMin : actual >= ini || actual <= finMin;
}

type ConfigKiosco = Pick<ConfiguracionSistema, 'kioscoActivo' | 'kioscoHoraInicio' | 'kioscoHoraFin'>;

export function kioscoAbierto(config: ConfigKiosco, horaTexto = ahoraMX().horaTexto): boolean {
  return config.kioscoActivo && dentroDeVentana(horaTexto, config.kioscoHoraInicio, config.kioscoHoraFin);
}

export function motivoKioscoCerrado(
  config: ConfigKiosco,
  horaTexto = ahoraMX().horaTexto,
): 'KIOSCO_INACTIVO' | 'FUERA_DE_HORARIO' | null {
  if (!config.kioscoActivo) return 'KIOSCO_INACTIVO';
  if (!dentroDeVentana(horaTexto, config.kioscoHoraInicio, config.kioscoHoraFin)) return 'FUERA_DE_HORARIO';
  return null;
}

export function esDiaHabil(
  fecha: Date,
  config: Pick<ConfiguracionSistema, 'diasLaborales'>,
  diasInhabiles: Date[] = [],
): boolean {
  const iso = fechaDeBD(fecha);
  if (diasInhabiles.some((d) => fechaDeBD(d) === iso)) return false;
  const diaISO = DateTime.fromISO(iso, { zone: 'utc' }).weekday;
  return config.diasLaborales.includes(diaISO);
}

export function formatearFechaMX(fecha: Date | string): string {
  const iso = typeof fecha === 'string' ? fecha : fechaDeBD(fecha);
  return DateTime.fromISO(iso, { zone: 'utc' }).toFormat('dd/MM/yyyy');
}

/** Fecha ISO (aaaa-mm-dd) → texto visible en los controles (dd/mm/aaaa). */
export function fechaAControl(iso: string | null | undefined): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return '';
  const [anio, mes, dia] = iso.split('-');
  return `${dia}/${mes}/${anio}`;
}

/** Texto dd/mm/aaaa → fecha ISO (aaaa-mm-dd). Devuelve null si no es una fecha válida. */
export function controlAFecha(texto: string): string | null {
  const coincide = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(texto.trim());
  if (!coincide) return null;
  const iso = `${coincide[3]}-${coincide[2]}-${coincide[1]}`;
  const fecha = DateTime.fromISO(iso, { zone: 'utc' });
  return fecha.isValid && fecha.toISODate() === iso ? iso : null;
}

/** Autoformatea la captura mientras el usuario escribe (sin validar el día). */
export function formatearEntradaFecha(texto: string): string {
  const digitos = texto.replace(/\D/g, '').slice(0, 8);
  if (digitos.length <= 2) return digitos;
  if (digitos.length <= 4) return `${digitos.slice(0, 2)}/${digitos.slice(2)}`;
  return `${digitos.slice(0, 2)}/${digitos.slice(2, 4)}/${digitos.slice(4)}`;
}

/** Timestamp (con hora) → dd/MM/yyyy en zona de México para despliegue en la UI. */
export function formatearFechaVisible(fecha: Date | string): string {
  const dt = typeof fecha === 'string' ? DateTime.fromISO(fecha, { zone: ZONA }) : DateTime.fromJSDate(fecha, { zone: ZONA });
  return dt.isValid ? dt.toFormat('dd/MM/yyyy') : '';
}

export function formatearHoraMX(hora: Date | string): string {
  const texto =
    typeof hora === 'string'
      ? hora.includes('T')
        ? hora.substring(11, 19)
        : hora
      : horaDeBD(hora);
  return texto.substring(0, 8);
}

export function esRetardo(
  hora: Date | string,
  config: Pick<ConfiguracionSistema, 'horaEntrada' | 'toleranciaMinutos'>,
): boolean {
  return aMinutos(formatearHoraMX(hora)) > aMinutos(config.horaEntrada) + config.toleranciaMinutos;
}

export function minutosDeRetardo(
  hora: Date | string,
  config: Pick<ConfiguracionSistema, 'horaEntrada' | 'toleranciaMinutos'>,
): number {
  return Math.max(
    0,
    aMinutos(formatearHoraMX(hora)) - (aMinutos(config.horaEntrada) + config.toleranciaMinutos),
  );
}
