'use client';

import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import type { EmpleadoPublico } from '@/lib/servicios/asistencia';

interface Props {
  empleado: EmpleadoPublico;
  yaRegistrada: boolean;
  horaRegistro: string | null;
  cargando: boolean;
  onConfirmar: () => void;
  onRegresar: () => void;
}

const campos: [string, keyof EmpleadoPublico][] = [
  ['Número de empleado', 'numeroEmpleado'],
  ['Nombre', 'nombreCompleto'],
  ['Puesto', 'puesto'],
  ['Dirección / Área', 'direccionArea'],
  ['Cuadrante', 'cuadrante'],
  ['Municipio', 'municipio'],
];

export function TarjetaConfirmacion({
  empleado,
  yaRegistrada,
  horaRegistro,
  cargando,
  onConfirmar,
  onRegresar,
}: Props) {
  return (
    <Card>
      <CardHeader>
        <h2 className="text-xl font-semibold">Verifica tus datos</h2>
      </CardHeader>
      <CardContent className="space-y-5">
        <dl className="grid grid-cols-1 gap-3 text-base sm:grid-cols-2">
          {campos.map(([etiqueta, clave]) => (
            <div key={clave} className="flex flex-col border-b border-border pb-2 last:border-0">
              <dt className="text-sm text-foreground/60">{etiqueta}</dt>
              <dd className="font-medium">{String(empleado[clave] ?? '—')}</dd>
            </div>
          ))}
        </dl>

        {yaRegistrada ? (
          <div className="rounded-lg bg-warning/10 p-4 text-center">
            <p className="font-semibold text-warning">Ya registraste tu asistencia hoy</p>
            <p className="mt-1 text-sm">Hora de registro: {horaRegistro ?? '—'}</p>
          </div>
        ) : (
          <p className="text-center text-lg">¿Son correctos tus datos?</p>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <Button
            type="button"
            variant="outline"
            size="lg"
            className="flex-1"
            onClick={onRegresar}
            disabled={cargando}
          >
            No soy yo / Regresar
          </Button>
          {!yaRegistrada && (
            <Button
              type="button"
              size="lg"
              className="flex-1"
              onClick={onConfirmar}
              disabled={cargando}
            >
              {cargando ? 'Registrando...' : 'Crear asistencia'}
            </Button>
          )}
          {yaRegistrada && (
            <Button type="button" size="lg" className="flex-1" onClick={onRegresar}>
              Finalizar
            </Button>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
