'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import type { RolAdmin } from '@prisma/client';
import { cn } from '@/lib/utils';

interface Enlace {
  href: string;
  texto: string;
  roles: RolAdmin[];
}

interface Props {
  rol: RolAdmin;
  institucion: string;
  abierto: boolean;
  onCerrar: () => void;
}

const ENLACES: Enlace[] = [
  { href: '/admin', texto: 'Dashboard', roles: ['ADMIN', 'RH', 'CONSULTA'] },
  { href: '/admin/empleados', texto: 'Empleados', roles: ['ADMIN', 'RH', 'CONSULTA'] },
  { href: '/admin/asistencias', texto: 'Asistencias', roles: ['ADMIN', 'RH', 'CONSULTA'] },
  { href: '/admin/importar', texto: 'Importar Excel', roles: ['ADMIN', 'RH'] },
  { href: '/admin/reportes', texto: 'Reportes', roles: ['ADMIN', 'RH', 'CONSULTA'] },
  { href: '/admin/incidencias', texto: 'Incidencias', roles: ['ADMIN', 'RH'] },
  { href: '/admin/configuracion', texto: 'Configuración', roles: ['ADMIN'] },
  { href: '/admin/usuarios', texto: 'Usuarios', roles: ['ADMIN'] },
  { href: '/admin/auditoria', texto: 'Auditoría', roles: ['ADMIN'] },
];

export function Sidebar({ rol, institucion, abierto, onCerrar }: Props) {
  const ruta = usePathname();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const visibles = ENLACES.filter((enlace) => enlace.roles.includes(rol));

  useEffect(() => {
    const dialogo = dialogRef.current;
    if (!dialogo) return;
    if (abierto && !dialogo.open) dialogo.showModal();
    if (!abierto && dialogo.open) dialogo.close();
  }, [abierto]);

  useEffect(() => {
    const escritorio = window.matchMedia('(min-width: 1024px)');
    const cerrarSiEscritorio = () => {
      if (escritorio.matches) onCerrar();
    };
    cerrarSiEscritorio();
    escritorio.addEventListener('change', cerrarSiEscritorio);
    return () => escritorio.removeEventListener('change', cerrarSiEscritorio);
  }, [onCerrar]);

  const lista = (movil = false) => (
    <ul className={cn('space-y-1', movil && 'py-2')}>
      {visibles.map((enlace) => {
        const activo =
          ruta === enlace.href ||
          (enlace.href !== '/admin' && ruta.startsWith(enlace.href));
        return (
          <li key={enlace.href}>
            <Link
              href={enlace.href}
              aria-current={activo ? 'page' : undefined}
              onClick={movil ? onCerrar : undefined}
              className={cn(
                'flex min-h-12 items-center rounded-lg px-3 py-2 text-sm transition-colors',
                activo
                  ? 'bg-primary text-primary-fg'
                  : 'text-foreground/80 hover:bg-muted',
              )}
            >
              {enlace.texto}
            </Link>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      <aside className="hidden w-60 shrink-0 border-r border-border bg-surface lg:block">
        <div className="sticky top-0 flex h-screen flex-col p-4">
          <p className="mb-6 px-2 text-sm font-bold uppercase tracking-wide text-primary">
            {institucion}
          </p>
          <nav aria-label="Navegación principal">{lista()}</nav>
        </div>
      </aside>

      <dialog
        id="menu-movil"
        ref={dialogRef}
        onClose={onCerrar}
        onClick={(evento) => {
          if (evento.target === evento.currentTarget) onCerrar();
        }}
        aria-label="Navegación principal"
        className="fixed inset-y-0 left-0 m-0 h-screen w-[min(20rem,85vw)] max-w-none border-r border-border bg-surface p-0 shadow-xl lg:hidden"
      >
        <div className="flex h-full flex-col p-4">
          <div className="mb-6 flex items-center justify-between gap-3">
            <p className="min-w-0 truncate text-sm font-bold uppercase tracking-wide text-primary">
              {institucion}
            </p>
            <button
              type="button"
              onClick={onCerrar}
              aria-label="Cerrar menú"
              className="flex min-h-12 min-w-12 items-center justify-center rounded-lg text-xl"
            >
              <span aria-hidden="true">×</span>
            </button>
          </div>
          <nav aria-label="Navegación móvil" className="overflow-y-auto">
            {lista(true)}
          </nav>
        </div>
      </dialog>
    </>
  );
}
