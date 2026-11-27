'use client';

import * as React from 'react';
import { Input } from '@/components/ui/input';
import { controlAFecha, fechaAControl, formatearEntradaFecha } from '@/lib/tiempo';
import { cn } from '@/lib/utils';

type Props = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange' | 'defaultValue'> & {
  /** Fecha en formato ISO aaaa-mm-dd (formato de la API y la BD). */
  value: string;
  /** Si se omite, el control administra su propio valor (útil en formularios GET). */
  onChange?: (iso: string) => void;
  /** Si se indica, el valor ISO viaja en un campo oculto con este nombre. */
  name?: string;
};

/**
 * Control de fecha visible en dd/mm/aaaa. Internamente conserva el valor ISO
 * que esperan la API y PostgreSQL.
 */
export const FechaInput = React.forwardRef<HTMLInputElement, Props>(
  ({ value, onChange, name, className, onBlur, 'aria-invalid': ariaInvalido, ...props }, ref) => {
    const [isoInterno, setIsoInterno] = React.useState(value);
    const iso = onChange ? value : isoInterno;
    const [texto, setTexto] = React.useState(() => fechaAControl(value));

    React.useEffect(() => {
      if (!onChange) setIsoInterno(value);
    }, [value, onChange]);

    React.useEffect(() => {
      setTexto(fechaAControl(iso));
    }, [iso]);

    const invalida = texto.length > 0 && !controlAFecha(texto);

    return (
      <>
        <Input
          ref={ref}
          type="text"
          inputMode="numeric"
          placeholder="dd/mm/aaaa"
          pattern="(0[1-9]|[12]\d|3[01])/(0[1-9]|1[0-2])/\d{4}"
          title="Captura la fecha en formato dd/mm/aaaa"
          maxLength={10}
          autoComplete="off"
          {...props}
          aria-invalid={ariaInvalido ?? (invalida || undefined)}
          value={texto}
          onChange={(evento) => {
            const siguiente = formatearEntradaFecha(evento.target.value);
            setTexto(siguiente);
            const fecha = controlAFecha(siguiente) ?? '';
            if (onChange) onChange(fecha);
            else setIsoInterno(fecha);
          }}
          onBlur={(evento) => {
            if (invalida) setTexto(fechaAControl(iso));
            onBlur?.(evento);
          }}
          className={cn('tabular-nums', className)}
        />
        {name && <input type="hidden" name={name} value={iso} />}
      </>
    );
  },
);
FechaInput.displayName = 'FechaInput';
