'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { FechaInput } from '@/components/ui/fecha-input';
import { Input } from '@/components/ui/input';
import { fechaAControl } from '@/lib/tiempo';

interface Config {
  horaEntrada: string;
  toleranciaMinutos: number;
  diasLaborales: number[];
  zonaHoraria: string;
  kioscoActivo: boolean;
  kioscoHoraInicio: string;
  kioscoHoraFin: string;
  nombreInstitucion: string;
}

interface DiaInhabil {
  id: number;
  fecha: string;
  descripcion: string;
}

export function ConfiguracionClient({
  inicial,
  diasInhabiles,
}: {
  inicial: Config;
  diasInhabiles: DiaInhabil[];
}) {
  const router = useRouter();
  const [config, setConfig] = useState<Config>(inicial);
  const [dias, setDias] = useState(diasInhabiles);
  const [fecha, setFecha] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  function actualizar(clave: keyof Config, valor: string | number | boolean) {
    setConfig((anterior) => ({ ...anterior, [clave]: valor }));
  }

  async function guardar(evento: React.FormEvent) {
    evento.preventDefault();
    setCargando(true);
    setMensaje(null);
    setError(null);
    try {
      const respuesta = await fetch('/api/admin/configuracion', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...config,
          diasLaborales: config.diasLaborales.join(','),
        }),
      });
      const datos = (await respuesta.json()) as { mensaje?: string };
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo guardar la configuración.');
      setMensaje('Configuración guardada.');
      router.refresh();
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo guardar la configuración.');
    } finally {
      setCargando(false);
    }
  }

  async function agregarDia(evento: React.FormEvent) {
    evento.preventDefault();
    setError(null);
    if (!fecha) {
      setError('Captura la fecha en formato dd/mm/aaaa.');
      return;
    }
    const respuesta = await fetch('/api/admin/dias-inhabiles', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fecha, descripcion }),
    });
    const datos = (await respuesta.json()) as DiaInhabil & { mensaje?: string };
    if (!respuesta.ok) {
      setError(datos.mensaje ?? 'No se pudo agregar el día inhábil.');
      return;
    }
    setDias((anterior) => [...anterior, { ...datos, fecha: datos.fecha.substring(0, 10) }].sort((a, b) => a.fecha.localeCompare(b.fecha)));
    setFecha('');
    setDescripcion('');
  }

  async function eliminarDia(id: number) {
    await fetch(`/api/admin/dias-inhabiles?id=${id}`, { method: 'DELETE' });
    setDias((anterior) => anterior.filter((d) => d.id !== id));
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={guardar} className="rounded-card border border-border bg-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">Parámetros del sistema</h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1">
            <label htmlFor="nombre-institucion" className="text-sm font-medium">Nombre de la institución</label>
            <Input id="nombre-institucion" value={config.nombreInstitucion} onChange={(e) => actualizar('nombreInstitucion', e.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="hora-entrada" className="text-sm font-medium">Hora de entrada</label>
            <Input id="hora-entrada" type="time" value={config.horaEntrada} onChange={(e) => actualizar('horaEntrada', e.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="tolerancia" className="text-sm font-medium">Tolerancia (minutos)</label>
            <Input id="tolerancia" type="number" min={0} max={240} value={config.toleranciaMinutos} onChange={(e) => actualizar('toleranciaMinutos', Number(e.target.value))} />
          </div>
          <div className="space-y-1">
            <label htmlFor="dias-laborales" className="text-sm font-medium">Días laborales (1=Lun…7=Dom)</label>
            <Input id="dias-laborales" value={config.diasLaborales.join(',')} onChange={(e) => setConfig((a) => ({ ...a, diasLaborales: e.target.value.split(',').map(Number).filter((n) => n >= 1 && n <= 7) }))} />
          </div>
          <div className="space-y-1">
            <label htmlFor="kiosco-inicio" className="text-sm font-medium">Kiosco abre</label>
            <Input id="kiosco-inicio" type="time" value={config.kioscoHoraInicio} onChange={(e) => actualizar('kioscoHoraInicio', e.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="kiosco-fin" className="text-sm font-medium">Kiosco cierra</label>
            <Input id="kiosco-fin" type="time" value={config.kioscoHoraFin} onChange={(e) => actualizar('kioscoHoraFin', e.target.value)} />
            <p className="text-xs text-foreground/60">Después de esta hora no se podrán registrar asistencias.</p>
          </div>
        </div>
        <label className="mt-4 flex items-center gap-2 text-sm">
          <input type="checkbox" checked={config.kioscoActivo} onChange={(e) => actualizar('kioscoActivo', e.target.checked)} />
          Kiosco de asistencia activo
        </label>
        <p className="mt-2 text-xs text-foreground/60">Zona horaria: {config.zonaHoraria}</p>
        <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
          <Button type="submit" disabled={cargando} className="w-full sm:w-auto">{cargando ? 'Guardando...' : 'Guardar configuración'}</Button>
          {mensaje && <p role="status" className="text-sm text-success">{mensaje}</p>}
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
        </div>
      </form>

      <div className="rounded-card border border-border bg-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">Días inhábiles</h2>
        <form onSubmit={agregarDia} className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <label htmlFor="dia-fecha" className="text-xs font-medium">Fecha</label>
            <FechaInput id="dia-fecha" value={fecha} onChange={setFecha} required />
          </div>
          <div className="space-y-1">
            <label htmlFor="dia-descripcion" className="text-xs font-medium">Descripción</label>
            <Input id="dia-descripcion" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} required minLength={2} />
          </div>
          <Button type="submit">Agregar</Button>
        </form>
        <ul className="mt-4 space-y-2">
          {dias.length === 0 ? (
            <li className="text-sm text-foreground/60">No hay días inhábiles configurados.</li>
          ) : (
            dias.map((d) => (
              <li key={d.id} className="flex items-center justify-between border-b border-border py-2 text-sm last:border-0">
                <span><strong className="tabular-nums">{fechaAControl(d.fecha)}</strong> · {d.descripcion}</span>
                <Button type="button" size="sm" variant="ghost" onClick={() => eliminarDia(d.id)}>Eliminar</Button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
