export type CodigoError =
  | 'NUMERO_INVALIDO'
  | 'NO_ENCONTRADO'
  | 'EMPLEADO_INACTIVO'
  | 'YA_REGISTRADA'
  | 'FUERA_DE_HORARIO'
  | 'KIOSCO_INACTIVO'
  | 'DEMASIADOS_INTENTOS'
  | 'ERROR_INTERNO'
  | 'ARCHIVO_INVALIDO'
  | 'COLUMNAS_FALTANTES'
  | 'SIMULACION_NO_ENCONTRADA'
  | 'IMPORTACION_NO_APLICABLE'
  | 'NO_AUTORIZADO'
  | 'SIN_PERMISO'
  | 'CONFLICTO'
  | 'VALIDACION';

const HTTP_POR_CODIGO: Record<CodigoError, number> = {
  NUMERO_INVALIDO: 400,
  NO_ENCONTRADO: 404,
  EMPLEADO_INACTIVO: 403,
  YA_REGISTRADA: 409,
  FUERA_DE_HORARIO: 403,
  KIOSCO_INACTIVO: 403,
  DEMASIADOS_INTENTOS: 429,
  ERROR_INTERNO: 500,
  ARCHIVO_INVALIDO: 400,
  COLUMNAS_FALTANTES: 400,
  SIMULACION_NO_ENCONTRADA: 404,
  IMPORTACION_NO_APLICABLE: 409,
  NO_AUTORIZADO: 401,
  SIN_PERMISO: 403,
  CONFLICTO: 409,
  VALIDACION: 400,
};

export class AppError extends Error {
  readonly codigo: CodigoError;
  readonly status: number;
  readonly datos: Record<string, unknown>;

  constructor(
    codigo: CodigoError,
    mensaje: string,
    datos: Record<string, unknown> = {},
    status?: number,
  ) {
    super(mensaje);
    this.name = 'AppError';
    this.codigo = codigo;
    this.status = status ?? HTTP_POR_CODIGO[codigo];
    this.datos = datos;
  }
}

export const MENSAJES_KIOSCO: Record<string, string> = {
  NUMERO_INVALIDO: 'Captura un número de empleado válido (solo números).',
  NO_ENCONTRADO: 'No encontramos ese número de empleado. Verifica e intenta de nuevo.',
  EMPLEADO_INACTIVO: 'Este empleado no está activo. Contacta a Recursos Humanos.',
  YA_REGISTRADA: 'Ya registraste tu asistencia hoy a las {hora}.',
  FUERA_DE_HORARIO: 'El registro de asistencia no está disponible en este horario.',
  KIOSCO_INACTIVO: 'El registro de asistencia no está disponible en este momento.',
  DEMASIADOS_INTENTOS: 'Demasiados intentos. Espera un minuto e intenta de nuevo.',
  ERROR_INTERNO: 'Ocurrió un error. Intenta de nuevo o avisa a Recursos Humanos.',
};
