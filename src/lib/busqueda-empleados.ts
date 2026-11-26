export interface OpcionEmpleado {
  id: number;
  numeroEmpleado: string;
  nombreCompleto: string;
}

const LIMITE_SUGERENCIAS = 8;

/** Normaliza acentos, mayúsculas y espacios para comparar número o nombre. */
export function normalizarBusqueda(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function prioridad(empleado: OpcionEmpleado, termino: string): number {
  const numero = normalizarBusqueda(empleado.numeroEmpleado);
  const nombre = normalizarBusqueda(empleado.nombreCompleto);
  if (numero === termino) return 0;
  if (numero.startsWith(termino)) return 1;
  if (nombre.startsWith(termino)) return 2;
  return 3;
}

/** Filtra empleados por número y/o nombre, priorizando coincidencias exactas y prefijos. */
export function filtrarEmpleados(
  empleados: readonly OpcionEmpleado[],
  busqueda: string,
  limite: number = LIMITE_SUGERENCIAS,
): OpcionEmpleado[] {
  const terminos = normalizarBusqueda(busqueda).split(/\s+/).filter(Boolean);
  if (terminos.length === 0) return [];

  return empleados
    .filter((empleado) => {
      const texto = `${normalizarBusqueda(empleado.numeroEmpleado)} ${normalizarBusqueda(empleado.nombreCompleto)}`;
      return terminos.every((termino) => texto.includes(termino));
    })
    .sort((a, b) => prioridad(a, terminos[0]) - prioridad(b, terminos[0]))
    .slice(0, limite);
}
