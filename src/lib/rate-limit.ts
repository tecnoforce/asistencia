import { RateLimiterMemory } from 'rate-limiter-flexible';
import { AppError } from './errores';

const porMinuto = (nombre: string, defecto: number) =>
  new RateLimiterMemory({
    keyPrefix: nombre,
    points: Number(process.env[nombre] ?? defecto),
    duration: 60,
  });

const buscador = porMinuto('RATE_LIMIT_BUSCAR_POR_MIN', 20);
const registrador = porMinuto('RATE_LIMIT_REGISTRAR_POR_MIN', 10);

export async function consumirLimite(tipo: 'buscar' | 'registrar', identificador: string) {
  const limiter = tipo === 'buscar' ? buscador : registrador;
  try {
    await limiter.consume(identificador);
  } catch {
    throw new AppError('DEMASIADOS_INTENTOS', 'Demasiados intentos.');
  }
}
