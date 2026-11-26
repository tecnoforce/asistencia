'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Empleado {
  id: number;
  numeroEmpleado: string;
  nombreCompleto: string;
}

export function RegistroManualForm({ empleados, fechaHoy }: { empleados: Empleado[]; fechaHoy: string }) {
  const router = useRouter();
  const [empleadoId, setEmpleadoId] = useState(empleados[0] ? String(empleados[0].id) : '');
  const [fecha, setFecha] = useState(fechaHoy);
  const [hora, setHora] = useState('09:00');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ Mensaje, setMensaje] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    setCargando(true);
    setError(null);
    setMensaje(null);
    try {
      const respuesta = await fetch('/api/admin/asistencias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ empleadoId: Number(empleadoId), fecha, hora, motivo }),
      });
      const datos = (await respuesta.json()) as { mensaje?: string };
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo registrar la asistencia.');
      setMensaje('Asistencia registrada correctamente.');
      setMotivo('');
      router.refresh();
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo registrar la asistencia.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <form onSubmit={enviar} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
      <div className="space-y-1">
        <label htmlFor="empleado-id" className="text-xs font-medium">Empleado</label>
        <select
          id="empleado-id"
          value={empleadoId}
          onChange={(e) => setEmpleadoId(e.target.value)}
          className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm"
        >
          {empleados.map((e) => (
            <option key={e.id} value={e.id}>{e.numeroEmpleado} · {e.nombreCompleto}</option>
          ))}
        </select>
      </div>
      <div className="space-y-1">
        <label htmlFor="fecha-manual" className="text-xs font-medium">Fecha</label>
        <Input id="fecha-manual" type="date" value={fecha} onChange={(e) => setFecha(e.target.value)} required />
      </div>
      <div className="space-y-1">
        <label htmlFor="hora-manual" className="text-xs font-medium">Hora</label>
        <Input id="hora-manual" type="time" value={hora} onChange={(e) => setHora(e.target.value)} required />
      </div>
      <div className="space-y-1 sm:col-span-2">
        <label htmlFor="motivo-manual" className="text-xs font-medium">Motivo (obligatorio)</label>
        <Input id="motivo-manual" value={motivo} onChange={(e) => setMotivo(e.target.value)} required minLength={3} />
      </div>
      <div className="flex flex-col gap-3 sm:col-span-2 sm:flex-row sm:items-end xl:col-span-5">
        <Button type="submit" size="md" disabled={cargando || !empleadoId} className="w-full sm:w-auto">
          {cargando ? 'Registrando...' : 'Registrar asistencia'}
        </Button>
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        {Mensaje && <p role="status" className="text-sm font-medium text-success">{Mensaje}</p>}
      </div>
    </form>
  );
}
