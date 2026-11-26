'use client';

import { usePathname } from 'next/navigation';
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import type { RolAdmin } from '@prisma/client';
import { Header } from './header';
import { Sidebar } from './sidebar';

interface Props {
  rol: RolAdmin;
  institucion: string;
  nombre: string;
  children: ReactNode;
}

/** Shell del panel: comparte el estado del menú móvil entre header y sidebar. */
export function PanelShell({ rol, institucion, nombre, children }: Props) {
  const ruta = usePathname();
  const [menuAbierto, setMenuAbierto] = useState(false);

  const abrirMenu = useCallback(() => setMenuAbierto(true), []);
  const cerrarMenu = useCallback(() => setMenuAbierto(false), []);

  useEffect(() => {
    cerrarMenu();
  }, [ruta, cerrarMenu]);

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <Sidebar rol={rol} institucion={institucion} abierto={menuAbierto} onCerrar={cerrarMenu} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Header
          nombre={nombre}
          rol={rol}
          institucion={institucion}
          menuAbierto={menuAbierto}
          onAbrirMenu={abrirMenu}
        />
        <main className="flex-1 p-3 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
