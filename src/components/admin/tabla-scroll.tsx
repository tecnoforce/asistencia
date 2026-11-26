import type { ReactNode } from 'react';

/** Contenedor accesible para tablas anchas: scroll horizontal + pista visual en móvil. */
export function ContenedorTabla({
  children,
  ariaLabel = 'Tabla de datos',
}: {
  children: ReactNode;
  ariaLabel?: string;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-foreground/60 lg:hidden">Desliza para ver más columnas →</p>
      <div
        role="region"
        aria-label={ariaLabel}
        tabIndex={0}
        className="overflow-x-auto rounded-card border border-border bg-surface"
      >
        {children}
      </div>
    </div>
  );
}
