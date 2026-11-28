import { z } from 'zod';

export const numeroEmpleadoSchema = z
  .string()
  .trim()
  .regex(/^\d{1,10}$/, 'Captura un número de empleado válido (solo números).');

export const buscarSchema = z.object({ numeroEmpleado: numeroEmpleadoSchema });
export const registrarSchema = z.object({ numeroEmpleado: numeroEmpleadoSchema });

const fechaISO = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Fecha con formato aaaa-mm-dd.');
const horaISO = z
  .string()
  .regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/, 'Hora con formato HH:mm.');

export const empleadoSchema = z
  .object({
    numeroEmpleado: numeroEmpleadoSchema,
    nombreCompleto: z.string().trim().min(3, 'El nombre es obligatorio.').max(200),
    puesto: z.string().trim().max(150).optional().nullable(),
    direccionArea: z.string().trim().max(200).optional().nullable(),
    estado: z.string().trim().max(80).optional().nullable(),
    municipio: z.string().trim().max(100).optional().nullable(),
    cuadrante: z.coerce.number().int().positive().max(99).optional().nullable(),
    fechaContratacion: fechaISO.optional().nullable(),
    telefono: z.string().trim().regex(/^\d{10}$/, 'El teléfono debe tener 10 dígitos.').optional().nullable().or(z.literal('')),
    telefonoEmergencia: z.string().trim().regex(/^\d{10}$/, 'El teléfono debe tener 10 dígitos.').optional().nullable().or(z.literal('')),
    correo: z.union([z.string().trim().email('Correo inválido.'), z.literal('')]).optional().nullable(),
    rfc: z.string().trim().toUpperCase().regex(/^[A-ZÑ0-9]{12,13}$/, 'RFC inválido.').optional().nullable().or(z.literal('')),
    curp: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{18}$/, 'CURP inválida.').optional().nullable().or(z.literal('')),
    nss: z.string().trim().regex(/^\d{11}$/, 'NSS debe tener 11 dígitos.').optional().nullable().or(z.literal('')),
    domicilio: z.string().trim().max(300).optional().nullable(),
    codigoPostal: z.string().trim().regex(/^\d{5}$/, 'C.P. debe tener 5 dígitos.').optional().nullable().or(z.literal('')),
    escolaridad: z.string().trim().max(60).optional().nullable(),
  })
  .transform((v) => {
    const limpio: Record<string, unknown> = { ...v };
    for (const [k, valor] of Object.entries(v)) {
      if (valor === '') limpio[k] = null;
    }
    return limpio;
  });

export const asistenciaManualSchema = z.object({
  empleadoId: z.coerce.number().int().positive(),
  fecha: fechaISO,
  hora: horaISO,
  motivo: z.string().trim().min(3, 'El motivo es obligatorio.').max(300),
});

export const correccionAsistenciaSchema = z.object({
  hora: horaISO,
  motivo: z.string().trim().min(3, 'El motivo es obligatorio.').max(300),
});

export const eliminacionSchema = z.object({
  motivo: z.string().trim().min(3, 'El motivo es obligatorio.').max(300),
});

const TIPOS_INCIDENCIA = ['PERMISO', 'INCAPACIDAD', 'VACACIONES', 'COMISION', 'OTRO'] as const;

function rangoIncidenciaValido<T extends { fechaInicio: string; fechaFin: string }>(valor: T) {
  return valor.fechaFin >= valor.fechaInicio;
}

const mensajeRangoIncidencia: { message: string; path: (string | number)[] } = {
  message: 'La fecha fin no puede ser anterior a la fecha de inicio.',
  path: ['fechaFin'],
};

export const incidenciaSchema = z
  .object({
    empleadoId: z.coerce.number().int().positive(),
    tipo: z.enum(TIPOS_INCIDENCIA),
    fechaInicio: fechaISO,
    fechaFin: fechaISO,
    nota: z.string().trim().max(300).optional().nullable(),
  })
  .refine(rangoIncidenciaValido, mensajeRangoIncidencia);

export const incidenciaEdicionSchema = z
  .object({
    tipo: z.enum(TIPOS_INCIDENCIA),
    fechaInicio: fechaISO,
    fechaFin: fechaISO,
    nota: z.string().trim().max(300).optional().nullable(),
  })
  .refine(rangoIncidenciaValido, mensajeRangoIncidencia);

export const usuarioSchema = z.object({
  email: z.string().trim().email().max(150),
  nombre: z.string().trim().min(2).max(120),
  password: z.string().min(10, 'Mínimo 10 caracteres.').optional(),
  rol: z.enum(['ADMIN', 'RH', 'CONSULTA']),
  activo: z.boolean().optional(),
});

export const diaInhabilSchema = z.object({
  fecha: fechaISO,
  descripcion: z.string().trim().min(2).max(150),
});

export const configuracionSchema = z.object({
  horaEntrada: horaISO.optional(),
  toleranciaMinutos: z.coerce.number().int().min(0).max(240).optional(),
  diasLaborales: z.string().regex(/^[1-7](,[1-7])*$/).optional(),
  kioscoActivo: z.boolean().optional(),
  kioscoHoraInicio: horaISO.optional(),
  kioscoHoraFin: horaISO.optional(),
  nombreInstitucion: z.string().trim().min(2).max(200).optional(),
});

export const tipoReporteSchema = z.enum(['r1', 'r2', 'r3', 'r4', 'r5', 'r6', 'r7']);
