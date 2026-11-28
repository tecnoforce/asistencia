'use client';

import { useEffect, useId, useMemo, useRef, useState } from 'react';
import type { ChangeEvent, KeyboardEvent } from 'react';
import { ChevronDown } from 'lucide-react';
import { normalizarBusqueda } from '@/lib/busqueda-empleados';
import { cn } from '@/lib/utils';

export interface OpcionCombobox {
  value: string;
  label: string;
}

interface Props {
  id?: string;
  name?: string;
  options: readonly OpcionCombobox[];
  value?: string;
  defaultValue?: string;
  onChange?: (valor: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  disabled?: boolean;
  className?: string;
}

/** Select con búsqueda: al escribir filtra las opciones y mantiene el valor real en un input oculto. */
export function Combobox({
  id,
  name,
  options,
  value,
  defaultValue,
  onChange,
  placeholder,
  ariaLabel,
  disabled = false,
  className,
}: Props) {
  const listaId = useId();
  const contenedorRef = useRef<HTMLDivElement>(null);
  const entradaRef = useRef<HTMLInputElement>(null);
  const listaRef = useRef<HTMLUListElement>(null);
  // Evita que el focus() realizado después de elegir una opción vuelva a abrir la lista.
  const enfocandoTrasElegir = useRef(false);
  const [interno, setInterno] = useState(defaultValue ?? options[0]?.value ?? '');
  const [abierto, setAbierto] = useState(false);
  const [consulta, setConsulta] = useState('');
  const [indiceActivo, setIndiceActivo] = useState(0);
  const [hidratado, setHidratado] = useState(false);
  const seleccion = value !== undefined ? value : interno;

  useEffect(() => setHidratado(true), []);
  useEffect(() => {
    if (value === undefined && defaultValue !== undefined) setInterno(defaultValue);
  }, [value, defaultValue]);

  const filtradas = useMemo(() => {
    const termino = normalizarBusqueda(consulta);
    return termino
      ? options.filter((opcion) => normalizarBusqueda(opcion.label).includes(termino))
      : options;
  }, [options, consulta]);

  const seleccionada = options.find((opcion) => opcion.value === seleccion);
  const activa = abierto ? filtradas[indiceActivo] : undefined;
  const texto = abierto ? consulta : (seleccionada?.label ?? placeholder ?? '');

  useEffect(() => {
    function alHacerClicFuera(evento: PointerEvent) {
      if (contenedorRef.current && !contenedorRef.current.contains(evento.target as Node | null)) {
        setAbierto(false);
        setConsulta('');
      }
    }
    document.addEventListener('pointerdown', alHacerClicFuera);
    return () => document.removeEventListener('pointerdown', alHacerClicFuera);
  }, []);

  useEffect(() => {
    if (!abierto || filtradas.length === 0) return;
    listaRef.current
      ?.querySelector<HTMLElement>(`[data-indice="${indiceActivo}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [abierto, indiceActivo, filtradas]);

  function abrir() {
    if (disabled || enfocandoTrasElegir.current) return;
    setConsulta('');
    const indice = options.findIndex((opcion) => opcion.value === seleccion);
    setIndiceActivo(indice >= 0 ? indice : 0);
    setAbierto(true);
  }

  function cerrar() {
    setAbierto(false);
    setConsulta('');
  }

  function elegir(opcion: OpcionCombobox) {
    if (value === undefined) setInterno(opcion.value);
    onChange?.(opcion.value);
    cerrar();
    enfocandoTrasElegir.current = true;
    entradaRef.current?.focus();
    enfocandoTrasElegir.current = false;
  }

  function alEscribir(evento: ChangeEvent<HTMLInputElement>) {
    setConsulta(evento.target.value);
    setIndiceActivo(0);
    setAbierto(true);
  }

  function alPresionarTecla(evento: KeyboardEvent<HTMLInputElement>) {
    if (evento.key === 'ArrowDown') {
      evento.preventDefault();
      if (!abierto) abrir();
      else setIndiceActivo((indice) => (filtradas.length ? Math.min(indice + 1, filtradas.length - 1) : 0));
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault();
      setIndiceActivo((indice) => (filtradas.length ? Math.max(indice - 1, 0) : 0));
    } else if (evento.key === 'Enter' && abierto) {
      evento.preventDefault();
      if (activa) elegir(activa);
    } else if (evento.key === 'Escape' && abierto) {
      evento.preventDefault();
      cerrar();
    } else if (evento.key === 'Tab' && abierto) {
      cerrar();
    }
  }

  return (
    <div
      ref={contenedorRef}
      className="relative"
      onBlur={(evento) => {
        if (!evento.currentTarget.contains(evento.relatedTarget as Node | null)) cerrar();
      }}
    >
      {name && <input type="hidden" name={name} value={seleccion} />}
      <input
        ref={entradaRef}
        id={id}
        data-hidratado={hidratado ? 'true' : 'false'}
        role="combobox"
        aria-label={ariaLabel}
        aria-expanded={abierto}
        aria-controls={listaId}
        aria-autocomplete="list"
        aria-activedescendant={activa ? `${listaId}-opcion-${indiceActivo}` : undefined}
        autoComplete="off"
        disabled={disabled}
        value={texto}
        placeholder={placeholder}
        onChange={alEscribir}
        onFocus={abrir}
        onClick={() => {
          if (!abierto) abrir();
        }}
        onKeyDown={alPresionarTecla}
        className={cn(
          'h-12 w-full rounded-lg border border-border bg-surface px-3 pr-9 text-sm placeholder:text-foreground/50 disabled:opacity-60',
          className,
        )}
      />
      <button
        type="button"
        tabIndex={-1}
        aria-hidden="true"
        disabled={disabled}
        onClick={() => {
          if (abierto) cerrar();
          else {
            entradaRef.current?.focus();
            abrir();
          }
        }}
        className="absolute right-2 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-md text-foreground/50 hover:bg-muted hover:text-foreground"
      >
        <ChevronDown className="h-4 w-4" aria-hidden="true" />
      </button>
      {abierto && (
        <ul
          ref={listaRef}
          id={listaId}
          role="listbox"
          aria-label={ariaLabel}
          className="absolute z-20 mt-1 max-h-60 w-full overflow-y-auto rounded-lg border border-border bg-surface p-1 shadow-lg"
        >
          {filtradas.length === 0 ? (
            <li role="presentation" className="px-3 py-2 text-sm text-foreground/60">Sin resultados</li>
          ) : (
            filtradas.map((opcion, indice) => (
              <li
                key={opcion.value}
                id={`${listaId}-opcion-${indice}`}
                data-indice={indice}
                data-value={opcion.value}
                role="option"
                aria-selected={indice === indiceActivo}
                onMouseDown={(evento) => evento.preventDefault()}
                onClick={() => elegir(opcion)}
                className={cn(
                  'cursor-pointer rounded-md px-3 py-2 text-sm',
                  indice === indiceActivo ? 'bg-muted text-foreground' : 'hover:bg-muted/60',
                )}
              >
                {opcion.label}
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  );
}
