'use client';

import { createContext, useCallback, useContext, useEffect, useState } from 'react';

export type Tema = 'claro' | 'oscuro' | 'sistema';

export const CLAVE_TEMA = 'tema-asistencia';

interface ContextoTema {
  tema: Tema;
  establecerTema: (tema: Tema) => void;
}

const Contexto = createContext<ContextoTema | null>(null);

function esTema(valor: string | null): valor is Tema {
  return valor === 'claro' || valor === 'oscuro' || valor === 'sistema';
}

function aplicarTema(tema: Tema): void {
  const oscuro =
    tema === 'oscuro' ||
    (tema === 'sistema' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('dark', oscuro);
  document.documentElement.style.colorScheme = oscuro ? 'dark' : 'light';
}

/** Proveedor de tema claro/oscuro/sistema, persistido en localStorage del dispositivo. */
export function ProveedorTema({ children }: { children: React.ReactNode }) {
  const [tema, setTema] = useState<Tema>('sistema');
  const [listo, setListo] = useState(false);

  useEffect(() => {
    try {
      const guardado = localStorage.getItem(CLAVE_TEMA);
      if (esTema(guardado)) setTema(guardado);
    } catch {
      // Almacenamiento no disponible: se conserva el tema del sistema.
    }
    setListo(true);
  }, []);

  useEffect(() => {
    if (!listo) return;
    aplicarTema(tema);
    try {
      localStorage.setItem(CLAVE_TEMA, tema);
    } catch {
      // Almacenamiento no disponible: el tema sigue aplicado en esta sesión.
    }
  }, [tema, listo]);

  useEffect(() => {
    if (tema !== 'sistema') return;
    const consulta = window.matchMedia('(prefers-color-scheme: dark)');
    const sincronizar = () => aplicarTema('sistema');
    consulta.addEventListener('change', sincronizar);
    return () => consulta.removeEventListener('change', sincronizar);
  }, [tema]);

  useEffect(() => {
    const sincronizar = (evento: StorageEvent) => {
      if (evento.key === CLAVE_TEMA && esTema(evento.newValue)) setTema(evento.newValue);
    };
    window.addEventListener('storage', sincronizar);
    return () => window.removeEventListener('storage', sincronizar);
  }, []);

  const establecerTema = useCallback((nuevo: Tema) => setTema(nuevo), []);

  return <Contexto.Provider value={{ tema, establecerTema }}>{children}</Contexto.Provider>;
}

export function useTema(): ContextoTema {
  const contexto = useContext(Contexto);
  if (!contexto) throw new Error('useTema debe usarse dentro de ProveedorTema');
  return contexto;
}
