'use client';

import { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { Input } from '@/components/ui/input';

interface Props {
  id: string;
  name: string;
  valorInicial: string;
  placeholder: string;
  esperaMs?: number;
}

/** Campo de búsqueda que aplica el filtro automáticamente mientras se escribe. */
export function AutoBuscar({ id, name, valorInicial, placeholder, esperaMs = 350 }: Props) {
  const router = useRouter();
  const pathname = usePathname();
  const [texto, setTexto] = useState(valorInicial);

  useEffect(() => setTexto(valorInicial), [valorInicial]);

  useEffect(() => {
    const temporizador = setTimeout(() => {
      const parametros = new URLSearchParams(window.location.search);
      const valor = texto.trim();
      if ((parametros.get(name) ?? '') === valor) return;
      if (valor) parametros.set(name, valor);
      else parametros.delete(name);
      parametros.delete('pagina');
      router.replace(`${pathname}?${parametros.toString()}`, { scroll: false });
    }, esperaMs);
    return () => clearTimeout(temporizador);
  }, [texto, name, pathname, router, esperaMs]);

  return (
    <Input
      id={id}
      name={name}
      placeholder={placeholder}
      value={texto}
      onChange={(evento) => setTexto(evento.target.value)}
    />
  );
}
