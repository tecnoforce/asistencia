import { MENSAJES_KIOSCO } from './errores';

export function mensajeKiosco(codigo: string, hora?: string): string {
  const plantilla = MENSAJES_KIOSCO[codigo] ?? MENSAJES_KIOSCO.ERROR_INTERNO!;
  return plantilla.replace('{hora}', hora ?? '');
}
