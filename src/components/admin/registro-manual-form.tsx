'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { BuscadorEmpleado } from '@/components/admin/buscador-empleado';
import { Button } from '@/components/ui/button';
import { FechaInput } from '@/components/ui/fecha-input';
import { Input } from '@/components/ui/input';
import type { OpcionEmpleado } from '@/lib/busqueda-empleados';

export function RegistroManualForm({
  empleados,
  fechaHoy,
}: {
  empleados: readonly OpcionEmpleado[];
  fechaHoy: string;
}) {
  const router = useRouter();
  const [empleadoId, setEmpleadoId] = useState<number | null>(null);
  const [fecha, setFecha] = useState(fechaHoy);
  const [hora, setHora] = useState('09:00');
  const [motivo, setMotivo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [ Mensaje, setMensaje] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [hidratado, setHidratado] = useState(false);

  useEffect(() => setHidratado(true), []);

  async function enviar(evento: React.FormEvent) {
    evento.preventDefault();
    if (empleadoId === null) return;
    if (!fecha) {
      setError('Captura la fecha en formato dd/mm/aaaa.');
      return;
    }
    setCargando(true);
    setError(null);
    setMensaje(null);
    try {
      const respuesta = await fetch('/api/admin/asistencias', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ empleadoId, fecha, hora, motivo }),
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
    <form
      data-hidratado={hidratado ? 'true' : 'false'}
      onSubmit={enviar}
      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5"
    >
      <div className="space-y-1">
        <label htmlFor="empleado-busqueda" className="text-xs font-medium">Empleado</label>
        <BuscadorEmpleado
          id="empleado-busqueda"
          empleados={empleados}
          value={empleadoId}
          onChange={setEmpleadoId}
        />
      </div>
      <div className="space-y-1">
        <label htmlFor="fecha-manual" className="text-xs font-medium">Fecha</label>
        <FechaInput id="fecha-manual" value={fecha} onChange={setFecha} required />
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
        <Button type="submit" size="md" disabled={cargando || empleadoId === null} className="w-full sm:w-auto">
          {cargando ? 'Registrando...' : 'Registrar asistencia'}
        </Button>
        {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
        {Mensaje && <p role="status" className="text-sm font-medium text-success">{Mensaje}</p>}
      </div>
    </form>
  );
}
