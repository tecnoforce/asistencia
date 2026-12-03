import { describe, expect, it } from 'vitest';
import {
  aMinutos,
  controlAFecha,
  dentroDeVentana,
  esDiaHabil,
  esRetardo,
  fechaAControl,
  fechaDeBD,
  formatearEntradaFecha,
  formatearFechaMX,
  formatearFechaVisible,
  formatearHoraMX,
  kioscoAbierto,
  minutosDeRetardo,
  motivoKioscoCerrado,
} from '@/lib/tiempo';

describe('utilería de tiempo', () => {
  it('convierte horas a minutos', () => {
    expect(aMinutos('09:30')).toBe(570);
    expect(aMinutos('00:00')).toBe(0);
  });

  it('respeta ventanas que cruzan la medianoche', () => {
    expect(dentroDeVentana('23:30', '22:00', '05:00')).toBe(true);
    expect(dentroDeVentana('03:00', '22:00', '05:00')).toBe(true);
    expect(dentroDeVentana('12:00', '22:00', '05:00')).toBe(false);
    expect(dentroDeVentana('09:00', '05:00', '23:59')).toBe(true);
  });

  it('evalúa disponibilidad del kiosco por estado y ventana horaria', () => {
    const base = { kioscoActivo: true, kioscoHoraInicio: '08:00', kioscoHoraFin: '17:00' };
    expect(kioscoAbierto(base, '08:00')).toBe(true);
    expect(kioscoAbierto(base, '17:00')).toBe(true);
    expect(kioscoAbierto(base, '17:01')).toBe(false);
    expect(kioscoAbierto({ ...base, kioscoActivo: false }, '10:00')).toBe(false);
    expect(motivoKioscoCerrado({ ...base, kioscoActivo: false }, '10:00')).toBe('KIOSCO_INACTIVO');
    expect(motivoKioscoCerrado(base, '17:01')).toBe('FUERA_DE_HORARIO');
    expect(motivoKioscoCerrado(base, '10:00')).toBeNull();
  });

  it('identifica días hábiles e inhábiles', () => {
    const config = { diasLaborales: [1, 2, 3, 4, 5] };
    expect(esDiaHabil(new Date('2024-01-01T00:00:00.000Z'), config)).toBe(true); // lunes
    expect(esDiaHabil(new Date('2024-01-06T00:00:00.000Z'), config)).toBe(false); // sábado
    expect(
      esDiaHabil(new Date('2024-01-01T00:00:00.000Z'), config, [new Date('2024-01-01T00:00:00.000Z')]),
    ).toBe(false);
  });

  it('calcula retardo con tolerancia', () => {
    const config = { horaEntrada: '09:00', toleranciaMinutos: 10 };
    expect(esRetardo('1970-01-01T09:05:00.000Z', config)).toBe(false);
    expect(esRetardo('1970-01-01T09:11:00.000Z', config)).toBe(true);
    expect(minutosDeRetardo('1970-01-01T09:25:00.000Z', config)).toBe(15);
  });

  it('formatea fechas y horas en estilo mexicano', () => {
    const fecha = new Date('2024-01-05T00:00:00.000Z');
    expect(formatearFechaMX(fecha)).toBe('05/01/2024');
    expect(fechaDeBD(fecha)).toBe('2024-01-05');
    expect(formatearHoraMX(new Date('1970-01-01T14:07:03.000Z'))).toBe('14:07:03');
  });

  it('convierte entre el control dd/mm/aaaa y el ISO de la API', () => {
    expect(fechaAControl('2024-01-05')).toBe('05/01/2024');
    expect(fechaAControl('')).toBe('');
    expect(controlAFecha('05/01/2024')).toBe('2024-01-05');
    expect(controlAFecha('31/02/2024')).toBeNull();
    expect(controlAFecha('2024-01-05')).toBeNull();
  });

  it('autoformatea la captura mientras se escribe', () => {
    expect(formatearEntradaFecha('05012024')).toBe('05/01/2024');
    expect(formatearEntradaFecha('05012')).toBe('05/01/2');
  });

  it('muestra timestamps en dd/mm/aaaa de zona México', () => {
    expect(formatearFechaVisible('2024-01-05T05:00:00.000Z')).toBe('04/01/2024');
    expect(formatearFechaVisible(new Date('2024-01-05T05:00:00.000Z'))).toBe('04/01/2024');
  });
});
