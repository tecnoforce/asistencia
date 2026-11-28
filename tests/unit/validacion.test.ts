import { describe, expect, it } from 'vitest';
import { incidenciaEdicionSchema, incidenciaSchema } from '@/lib/validacion';

const base = {
  tipo: 'PERMISO' as const,
  fechaInicio: '2026-06-10',
  fechaFin: '2026-06-12',
  nota: 'Permiso autorizado',
};

describe('validación de incidencias [P0-4]', () => {
  it('acepta un rango válido y agrega el empleado en el alta', () => {
    const resultado = incidenciaSchema.safeParse({ ...base, empleadoId: 1 });
    expect(resultado.success).toBe(true);
  });

  it('rechaza una fecha fin anterior a la fecha de inicio', () => {
    const resultado = incidenciaSchema.safeParse({
      ...base,
      empleadoId: 1,
      fechaFin: '2026-06-05',
    });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0].path).toContain('fechaFin');
    }
  });

  it('aplica la misma regla al editar una incidencia', () => {
    const resultado = incidenciaEdicionSchema.safeParse({ ...base, fechaFin: '2026-06-09' });
    expect(resultado.success).toBe(false);
    if (!resultado.success) {
      expect(resultado.error.issues[0].path).toContain('fechaFin');
    }
  });
});
