'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Props {
  id: number;
  hora: string;
  puedeEliminar: boolean;
}

export function AccionesAsistencia({ id, hora, puedeEliminar }: Props) {
  const router = useRouter();
  const [modo, setModo] = useState<'corregir' | 'eliminar' | null>(null);
  const [nuevaHora, setNuevaHora] = useState(hora.substring(0, 5));
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar() {
    setCargando(true);
    setError(null);
    try {
      const respuesta = await fetch(`/api/admin/asistencias/${id}`, {
        method: modo === 'corregir' ? 'PUT' : 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(modo === 'corregir' ? { hora: nuevaHora, motivo } : { motivo }),
      });
      const datos = (await respuesta.json()) as { mensaje?: string };
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo completar la acción.');
      setModo(null);
      router.refresh();
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo completar la acción.');
    } finally {
      setCargando(false);
    }
  }

  if (modo) {
    return (
      <div className="flex flex-wrap items-center gap-2">
        {modo === 'corregir' && (
          <Input type="time" value={nuevaHora} onChange={(e) => setNuevaHora(e.target.value)} className="h-9 w-28" aria-label="Nueva hora" />
        )}
        <Input value={motivo} onChange={(e) => setMotivo(e.target.value)} placeholder="Motivo" className="h-9 w-40" aria-label="Motivo" />
        <Button type="button" size="sm" onClick={enviar} disabled={cargando || motivo.length < 3}>
          Confirmar
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setModo(null)}>Cancelar</Button>
        {error && <span role="alert" className="text-xs text-danger">{error}</span>}
      </div>
    );
  }

  return (
    <div className="flex gap-2">
      <Button type="button" size="sm" variant="outline" onClick={() => setModo('corregir')}>Corregir</Button>
      {puedeEliminar && (
        <Button type="button" size="sm" variant="ghost" onClick={() => setModo('eliminar')}>Eliminar</Button>
      )}
    </div>
  );
}
