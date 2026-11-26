'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type {
  ChangeEvent as ReactChangeEvent,
  FocusEvent as ReactFocusEvent,
  KeyboardEvent as ReactKeyboardEvent,
} from 'react';
import { Input } from '@/components/ui/input';
import { filtrarEmpleados, type OpcionEmpleado } from '@/lib/busqueda-empleados';
import { cn } from '@/lib/utils';

interface Props {
  id?: string;
  empleados: readonly OpcionEmpleado[];
  value: number | null;
  onChange: (id: number | null) => void;
}

function etiquetaDe(empleado: OpcionEmpleado): string {
  return `${empleado.numeroEmpleado} · ${empleado.nombreCompleto}`;
}

export function BuscadorEmpleado({ id = 'empleado-busqueda', empleados, value, onChange }: Props) {
  const listaId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  const seleccionado = useMemo(
    () => empleados.find((empleado) => empleado.id === value) ?? null,
    [empleados, value],
  );
  const [consulta, setConsulta] = useState(seleccionado ? etiquetaDe(seleccionado) : '');
  const [abierto, setAbierto] = useState(false);
  const [indiceActivo, setIndiceActivo] = useState(0);

  const sugerencias = useMemo(() => filtrarEmpleados(empleados, consulta), [empleados, consulta]);
  const activo = abierto ? sugerencias[indiceActivo] : undefined;

  useEffect(() => {
    if (!abierto || sugerencias.length === 0) return;
    listaRef.current
      ?.querySelector<HTMLElement>(`[data-indice="${indiceActivo}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [abierto, indiceActivo, sugerencias]);

  function elegir(empleado: OpcionEmpleado) {
    onChange(empleado.id);
    setConsulta(etiquetaDe(empleado));
    setIndiceActivo(0);
    inputRef.current?.focus();
    setAbierto(false);
  }

  function alEscribir(evento: ReactChangeEvent<HTMLInputElement>) {
    setConsulta(evento.target.value);
    setAbierto(true);
    setIndiceActivo(0);
    if (value !== null) onChange(null);
  }

  function alPresionarTecla(evento: ReactKeyboardEvent<HTMLInputElement>) {
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      if (!abierto) {
        setAbierto(true);
        setIndiceActivo(0);
      } else {
        setIndiceActivo((indice) =>
          sugerencias.length ? Math.min(indice + 1, sugerencias.length - 1) : 0,
        );
      }
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      setIndiceActivo((indice) => (sugerencias.length ? Math.max(indice - 1, 0) : 0));
    } else if (evento.key === 'Enter' && abierto) {
      evento.preventDefault();
      if (activo) elegir(activo);
    } else if (evento.key === 'Escape' && abierto) {
      evento.preventDefault();
      setAbierto(false);
      if (seleccionado) setConsulta(etiquetaDe(seleccionado));
    } else if (evento.key === 'Tab' && abierto) {
      setAbierto(false);
    }
  }

  function alPerderFoco(evento: ReactFocusEvent<HTMLDivElement>) {
    if (!evento.currentTarget.contains(evento.relatedTarget as Node | null)) {
      setAbierto(false);
    }
  }

  function limpiar() {
    onChange(null);
    setConsulta('');
    setIndiceActivo(0);
    inputRef.current?.focus();
    setAbierto(false);
  }

  return (
    <div className="relative" onBlur={alPerderFoco}>
      <Input
        ref={inputRef}
        id={id}
        role="combobox"
        aria-expanded={abierto}
        aria-controls={listaId}
        aria-autocomplete="list"
        aria-activedescendant={activo ? `${listaId}-opcion-${activo.id}` : undefined}
        autoComplete="off"
        placeholder="Número o nombre del empleado"
        value={consulta}
        onChange={alEscribir}
        onFocus={() => {
          setAbierto(true);
          setIndiceActivo(0);
        }}
        onKeyDown={alPresionarTecla}
        className="pr-10"
      />
      {consulta && (
        <button
          type="button"
          aria-label="Limpiar empleado"
          onClick={limpiar}
          className="absolute right-1 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-md text-lg text-foreground/60 hover:bg-muted hover:text-foreground"
        >
          ×
        </button>
      )}
      {abierto && (
        <ul
          ref={listaRef}
          id={listaId}
          role="listbox"
          aria-label="Empleados"
          className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-border bg-surface p-1 shadow-lg"
        >
          {sugerencias.length === 0 ? (
            <li role="presentation" className="px-3 py-2 text-sm text-foreground/60">
              Sin resultados
            </li>
          ) : (
            sugerencias.map((empleado, indice) => (
              <li
                key={empleado.id}
                id={`${listaId}-opcion-${empleado.id}`}
                data-indice={indice}
                role="option"
                aria-selected={indice === indiceActivo}
                onMouseDown={(evento) => evento.preventDefault()}
                onClick={() => elegir(empleado)}
                className={cn(
                  'cursor-pointer rounded-md px-3 py-2 text-sm',
                  indice === indiceActivo ? 'bg-muted text-foreground' : 'hover:bg-muted/60',
                )}
              >
                <span className="font-medium tabular-nums">{empleado.numeroEmpleado}</span>
                <span className="text-foreground/60"> · {empleado.nombreCompleto}</span>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
