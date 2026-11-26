'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

interface Props {
  exito: boolean;
  titulo: string;
  detalle?: string;
  autoResetMs?: number;
  onNuevo: () => void;
}

export function EstadoResultado({ exito, titulo, detalle, autoResetMs = 8000, onNuevo }: Props) {
  const [segundos, setSegundos] = useState(Math.ceil(autoResetMs / 1000));

  useEffect(() => {
    if (!exito) return;
    const id = window.setInterval(() => setSegundos((s) => Math.max(0, s - 1)), 1000);
    const reinicio = window.setTimeout(onNuevo, autoResetMs);
    return () => {
      window.clearInterval(id);
      window.clearTimeout(reinicio);
    };
  }, [exito, autoResetMs, onNuevo]);

  return (
    <Card
      className={`text-center ${exito ? 'border-success/40 bg-success/5' : 'border-danger/40 bg-danger/5'}`}
    >
      <CardContent className="space-y-4 py-10" role={exito ? 'status' : 'alert'}>
        <div
          className={`mx-auto flex h-16 w-16 items-center justify-center rounded-full text-3xl ${
            exito ? 'bg-success text-success-fg' : 'bg-danger text-danger-fg'
          }`}
          aria-hidden="true"
        >
          {exito ? '✓' : '!'}
        </div>
        <h2 className="text-2xl font-semibold">{titulo}</h2>
        {detalle && <p className="text-lg text-foreground/80">{detalle}</p>}
        {exito && (
          <p className="text-sm text-foreground/60">
            Reiniciando en {segundos} segundos...
          </p>
        )}
        <Button type="button" size="lg" onClick={onNuevo}>
          Nuevo registro
        </Button>
      </CardContent>
    </Card>
  );
}
