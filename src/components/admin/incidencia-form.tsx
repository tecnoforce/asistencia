'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FechaInput } from '@/components/ui/fecha-input';
import { Input } from '@/components/ui/input';

interface Props {
  empleados: { id: number; numeroEmpleado: string; nombreCompleto: string }[];
  id?: number;
  inicial?: { empleadoId: number; tipo: string; fechaInicio: string; fechaFin: string; nota: string | null };
}

export function IncidenciaForm({ empleados, id, inicial }: Props) {
  const router = useRouter();
  const [empleadoId, setEmpleadoId] = useState(String(inicial?.empleadoId ?? empleados[0]?.id ?? ''));
  const [tipo, setTipo] = useState(inicial?.tipo ?? 'PERMISO');
  const [fechaInicio, setFechaInicio] = useState(inicial?.fechaInicio ?? '');
  const [fechaFin, setFechaFin] = useState(inicial?.fechaFin ?? '');
  const [nota, setNota] = useState(inicial?.nota ?? '');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    if (!fechaInicio || !fechaFin) {
      setError('Captura las fechas en formato dd/mm/aaaa.');
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const cuerpo = id ? { tipo, fechaInicio, fechaFin, nota } : { empleadoId: Number(empleadoId), tipo, fechaInicio, fechaFin, nota };
      const respuesta = await fetch(id ? `/api/admin/incidencias/${id}` : '/api/admin/incidencias', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      });
      const datos = (await respuesta.json()) as { mensaje?: string };
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo guardar la incidencia.');
      if (!id) {
        setFechaInicio('');
        setFechaFin('');
        setNota('');
      }
      router.refresh();
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo guardar la incidencia.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      {!id && (
        <div className="space-y-1">
          <label htmlFor="inc-empleado" className="text-xs font-medium">Empleado</label>
          <select id="inc-empleado" value={empleadoId} onChange={(e) => setEmpleadoId(e.target.value)} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
            {empleados.map((e) => (
              <option key={e.id} value={e.id}>{e.numeroEmpleado} · {e.nombreCompleto}</option>
            ))}
          </select>
        </div>
      )}
      <div className="space-y-1">
        <label htmlFor="inc-tipo" className="text-xs font-medium">Tipo</label>
        <select id="inc-tipo" value={tipo} onChange={(e) => setTipo(e.target.value)} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
          {['PERMISO', 'INCAPACIDAD', 'VACACIONES', 'COMISION', 'OTRO'].map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="inc-inicio" className="text-xs font-medium">Inicio</label>
        <FechaInput id="inc-inicio" value={fechaInicio} onChange={setFechaInicio} required />
      </div>
      <div className="space-y-1">
        <label htmlFor="inc-fin" className="text-xs font-medium">Fin</label>
        <FechaInput id="inc-fin" value={fechaFin} onChange={setFechaFin} required />
      </div>
      <div className="space-y-1">
        <label htmlFor="inc-nota" className="text-xs font-medium">Nota</label>
        <Input id="inc-nota" value={nota} onChange={(e) => setNota(e.target.value)} maxLength={300} />
      </div>
      <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-end xl:col-span-5">
        <Button type="submit" size="md" disabled={cargando} className="w-full sm:w-auto">{cargando ? 'Guardando...' : id ? 'Guardar cambios' : 'Agregar incidencia'}</Button>
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
      </div>
    </form>
  );
}
