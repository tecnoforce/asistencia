'use client';

import { useRouter } from 'next/navigation';
import type { RolAdmin } from '@prisma/client';
import { SelectorTema } from '@/components/tema/selector-tema';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

interface Props {
  nombre: string;
  rol: RolAdmin;
  institucion: string;
  menuAbierto: boolean;
  onAbrirMenu: () => void;
}

export function Header({ nombre, rol, institucion, menuAbierto, onAbrirMenu }: Props) {
  const router = useRouter();

  async function salir() {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    router.push('/admin/login');
    router.refresh();
  }

  return (
    <header className="flex flex-wrap items-center gap-3 border-b border-border bg-surface px-3 py-3 sm:px-6">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={onAbrirMenu}
        aria-label="Abrir menú"
        aria-expanded={menuAbierto}
        aria-controls="menu-movil"
        className="min-w-12 lg:hidden"
      >
        <span aria-hidden="true" className="text-lg leading-none">☰</span>
      </Button>
      <div className="min-w-0 flex-1">
        <p className="truncate text-xs font-semibold uppercase tracking-wide text-primary lg:hidden">
          {institucion}
        </p>
        <p className="truncate text-sm font-semibold">{nombre}</p>
        <Badge variant="info" className="mt-1">{rol}</Badge>
      </div>
      <SelectorTema />
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={salir}
        className="w-full sm:w-auto"
      >
        Cerrar sesión
      </Button>
    </header>
  );
}
