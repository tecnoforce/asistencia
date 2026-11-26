'use client';

import { useEffect, useState } from 'react';

const formateadorFecha = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  year: 'numeric',
});
const formateadorHora = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

export function RelojEnVivo() {
  const [texto, setTexto] = useState<{ fecha: string; hora: string } | null>(null);

  useEffect(() => {
    const actualizar = () => {
      const ahora = new Date();
      setTexto({ fecha: formateadorFecha.format(ahora), hora: formateadorHora.format(ahora) });
    };
    actualizar();
    const id = window.setInterval(actualizar, 1000);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="text-center text-xs text-foreground/70 sm:text-sm" aria-live="off">
      <p className="hidden capitalize sm:block">{texto?.fecha ?? 'Cargando fecha...'}</p>
      <p className="text-lg font-semibold tabular-nums text-foreground sm:text-2xl" suppressHydrationWarning>
        {texto?.hora ?? '--:--:--'}
      </p>
    </div>
  );
}
