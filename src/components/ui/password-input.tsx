'use client';

import * as React from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Input } from './input';

type Propiedades = Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> & {
  id: string;
  textoMostrar?: string;
  textoOcultar?: string;
};

/** Campo de contraseña con botón accesible para alternar su visibilidad. */
export const PasswordInput = React.forwardRef<HTMLInputElement, Propiedades>(
  (
    { id, className, textoMostrar = 'Mostrar contraseña', textoOcultar = 'Ocultar contraseña', ...props },
    ref,
  ) => {
    const [visible, setVisible] = React.useState(false);

    return (
      <div className="relative">
        <Input
          ref={ref}
          id={id}
          type={visible ? 'text' : 'password'}
          className={cn('pr-12', className)}
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((valor) => !valor)}
          aria-label={visible ? textoOcultar : textoMostrar}
          aria-pressed={visible}
          aria-controls={id}
          className="absolute inset-y-0 right-0 flex w-12 items-center justify-center rounded-r-lg text-foreground/60 hover:text-foreground"
        >
          {visible ? <EyeOff aria-hidden="true" className="h-5 w-5" /> : <Eye aria-hidden="true" className="h-5 w-5" />}
        </button>
      </div>
    );
  },
);
PasswordInput.displayName = 'PasswordInput';
