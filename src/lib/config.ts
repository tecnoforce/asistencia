import { prisma } from './db';

export interface ConfiguracionSistema {
  horaEntrada: string;
  toleranciaMinutos: number;
  diasLaborales: number[];
  zonaHoraria: string;
  kioscoActivo: boolean;
  kioscoHoraInicio: string;
  kioscoHoraFin: string;
  nombreInstitucion: string;
}

const VALORES: ConfiguracionSistema = {
  horaEntrada: '09:00',
  toleranciaMinutos: 10,
  diasLaborales: [1, 2, 3, 4, 5],
  zonaHoraria: 'America/Mexico_City',
  kioscoActivo: true,
  kioscoHoraInicio: '05:00',
  kioscoHoraFin: '23:59',
  nombreInstitucion: process.env.NOMBRE_INSTITUCION ?? 'Recursos Humanos',
};

const CLAVES: Record<keyof ConfiguracionSistema, string> = {
  horaEntrada: 'hora_entrada',
  toleranciaMinutos: 'tolerancia_minutos',
  diasLaborales: 'dias_laborales',
  zonaHoraria: 'zona_horaria',
  kioscoActivo: 'kiosco_activo',
  kioscoHoraInicio: 'kiosco_hora_inicio',
  kioscoHoraFin: 'kiosco_hora_fin',
  nombreInstitucion: 'nombre_institucion',
 };

export async function obtenerConfiguracion(): Promise<ConfiguracionSistema> {
  const filas = await prisma.configuracion.findMany();
  const mapa = new Map(filas.map((f) => [f.clave, f.valor]));
  const config: ConfiguracionSistema = { ...VALORES };

  for (const [prop, clave] of Object.entries(CLAVES) as [keyof ConfiguracionSistema, string][]) {
    const valor = mapa.get(clave);
    if (valor === undefined) continue;
    if (prop === 'toleranciaMinutos') config.toleranciaMinutos = Number(valor) || 0;
    else if (prop === 'diasLaborales')
      config.diasLaborales = valor.split(',').map(Number).filter((n) => n >= 1 && n <= 7);
    else if (prop === 'kioscoActivo') config.kioscoActivo = valor === 'true';
    else (config as unknown as Record<string, string>)[prop] = valor;
  }
  return config;
}

export async function guardarConfiguracion(valores: Partial<ConfiguracionSistema>) {
  for (const [prop, clave] of Object.entries(CLAVES) as [keyof ConfiguracionSistema, string][]) {
    const valor = valores[prop];
    if (valor === undefined) continue;
    const texto = Array.isArray(valor) ? valor.join(',') : String(valor);
    await prisma.configuracion.upsert({
      where: { clave },
      create: { clave, valor: texto },
      update: { valor: texto },
    });
  }
}

export { CLAVES as CLAVES_CONFIGURACION, VALORES as CONFIGURACION_POR_DEFECTO };
