'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { DateTime } from 'luxon';
import { Button } from '@/components/ui/button';
import { FechaInput } from '@/components/ui/fecha-input';
import { ZONA } from '@/lib/tiempo';

export function BajarEmpleado({ id, estatus }: { id: number; estatus: string }) {
  const router = useRouter();
  const [fecha, setFecha] = useState(() => DateTime.now().setZone(ZONA).toISODate() ?? '');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cambiar() {
    if (estatus === 'ACTIVO' && !fecha) {
      setError('Captura la fecha en formato dd/mm/aaaa.');
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const respuesta = await fetch(`/api/admin/empleados/${id}/baja`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          estatus: estatus === 'ACTIVO' ? 'BAJA' : 'ACTIVO',
          fechaBaja: estatus === 'ACTIVO' ? fecha : null,
        }),
      });
      const datos = (await respuesta.json()) as { mensaje?: string };
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo cambiar el estatus.');
      router.refresh();
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo cambiar el estatus.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="flex flex-wrap items-end gap-3">
      {estatus === 'ACTIVO' && (
        <div className="space-y-1">
          <label htmlFor="fecha-baja" className="block text-sm font-medium">
            Fecha de baja
          </label>
          <FechaInput id="fecha-baja" value={fecha} onChange={setFecha} />
        </div>
      )}
      <Button type="button" variant={estatus === 'ACTIVO' ? 'danger' : 'primary'} onClick={cambiar} disabled={cargando}>
        {estatus === 'ACTIVO' ? 'Dar de baja' : 'Reactivar'}
      </Button>
      {error && <p role="alert" className="text-sm text-danger">{error}</p>}
    </div>
  );
}
