'use client';

import { Monitor, Moon, Sun, type LucideIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { cn } from '@/lib/utils';
import { useTema, type Tema } from './proveedor-tema';

const OPCIONES: { valor: Tema; texto: string; Icono: LucideIcon }[] = [
  { valor: 'claro', texto: 'Claro', Icono: Sun },
  { valor: 'oscuro', texto: 'Oscuro', Icono: Moon },
  { valor: 'sistema', texto: 'Sistema', Icono: Monitor },
];

interface Props {
  compacto?: boolean;
  alineacion?: 'left' | 'right';
  className?: string;
}

/** Selector accesible de tema. Disponible tanto en el kiosco como en el panel. */
export function SelectorTema({
  compacto = false,
  alineacion = 'right',
  className,
}: Props) {
  const { tema, establecerTema } = useTema();
  const [abierto, setAbierto] = useState(false);
  const contenedor = useRef<HTMLDivElement>(null);
  const boton = useRef<HTMLButtonElement>(null);
  const actual = OPCIONES.find((opcion) => opcion.valor === tema) ?? OPCIONES[2];
  const IconoActual = actual.Icono;

  useEffect(() => {
    if (!abierto) return;
    const cerrarAlClicFuera = (evento: MouseEvent) => {
      if (!contenedor.current?.contains(evento.target as Node)) setAbierto(false);
    };
    const cerrarConEscape = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return;
      setAbierto(false);
      boton.current?.focus();
    };
    document.addEventListener('mousedown', cerrarAlClicFuera);
    document.addEventListener('keydown', cerrarConEscape);
    return () => {
      document.removeEventListener('mousedown', cerrarAlClicFuera);
      document.removeEventListener('keydown', cerrarConEscape);
    };
  }, [abierto]);

  return (
    <div ref={contenedor} className={cn('relative', className)}>
      <button
        ref={boton}
        type="button"
        onClick={() => setAbierto((valor) => !valor)}
        aria-haspopup="menu"
        aria-expanded={abierto}
        aria-label={`Tema: ${actual.texto}. Cambiar tema`}
        className="flex min-h-12 min-w-12 items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 text-sm font-medium text-foreground hover:bg-muted"
      >
        <IconoActual aria-hidden="true" className="h-5 w-5 shrink-0" />
        {!compacto && <span className="hidden sm:inline">{actual.texto}</span>}
      </button>

      {abierto && (
        <div
          role="menu"
          aria-label="Tema del diseño"
          className={cn(
            'absolute z-50 mt-2 w-44 rounded-card border border-border bg-surface p-1 shadow-lg',
            alineacion === 'right' ? 'right-0' : 'left-0',
          )}
        >
          {OPCIONES.map(({ valor, texto, Icono }) => (
            <button
              key={valor}
              type="button"
              role="menuitemradio"
              aria-checked={tema === valor}
              onClick={() => {
                establecerTema(valor);
                setAbierto(false);
                boton.current?.focus();
              }}
              className={cn(
                'flex min-h-12 w-full items-center gap-2 rounded-lg px-3 text-left text-sm hover:bg-muted',
                tema === valor && 'bg-muted font-semibold',
              )}
            >
              <Icono aria-hidden="true" className="h-4 w-4 shrink-0" />
              {texto}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
