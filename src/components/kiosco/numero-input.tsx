'use client';

import { Input } from '@/components/ui/input';

interface Props {
  valor: string;
  onChange: (valor: string) => void;
  error?: string | null;
  deshabilitado?: boolean;
}

export function NumeroEmpleadoInput({ valor, onChange, error, deshabilitado }: Props) {
  return (
    <div className="space-y-2">
      <label htmlFor="numero-empleado" className="block text-lg font-medium">
        Número de empleado
      </label>
      <Input
        id="numero-empleado"
        name="numeroEmpleado"
        autoFocus
        autoComplete="off"
        inputMode="numeric"
        pattern="[0-9]*"
        maxLength={10}
        placeholder="Ej. 17788"
        className="h-14 text-center text-2xl tracking-widest tabular-nums"
        value={valor}
        onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 10))}
        disabled={deshabilitado}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? 'error-numero' : undefined}
      />
      {error && (
        <p id="error-numero" role="alert" className="text-sm font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
