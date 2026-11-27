'use client';

import { useEffect, useState } from 'react';
import { DateTime } from 'luxon';
import { Button } from '@/components/ui/button';
import { FechaInput } from '@/components/ui/fecha-input';
import { Input } from '@/components/ui/input';
import { ZONA } from '@/lib/tiempo';
import type { EstadoCeldaReporte, EstadoReporte } from '@/lib/tipos-reporte';
import { TablaGenerica } from './tabla-generica';

const REPORTES = [
  ['r1', 'R1 · Asistencias por rango'],
  ['r2', 'R2 · Resumen por empleado'],
  ['r3', 'R3 · Faltas por rango'],
  ['r4', 'R4 · Retardos por rango'],
  ['r5', 'R5 · Matriz de asistencia'],
  ['r6', 'R6 · Asistencia por cuadrante'],
  ['r7', 'R7 · Asistencia del día'],
] as const;

interface Reporte {
  nombre: string;
  encabezados: string[];
  filas: (string | number)[][];
  estados?: EstadoReporte[];
  celdas?: EstadoCeldaReporte[][];
}

export function ReportesClient({ empleados }: { empleados: { id: number; numeroEmpleado: string; nombreCompleto: string }[] }) {
  const hoy = DateTime.now().setZone(ZONA).toISODate() ?? '';
  const [tipo, setTipo] = useState<string>('r1');
  const [fechaInicio, setFechaInicio] = useState(hoy);
  const [fechaFin, setFechaFin] = useState(hoy);
  const [empleadoId, setEmpleadoId] = useState('');
  const [cuadrante, setCuadrante] = useState('');
  const [puesto, setPuesto] = useState('');
  const [municipio, setMunicipio] = useState('');
  const [reporte, setReporte] = useState<Reporte | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [hidratado, setHidratado] = useState(false);

  useEffect(() => setHidratado(true), []);

  function query(formato?: 'xlsx' | 'csv') {
    const p = new URLSearchParams({ fechaInicio, fechaFin });
    if (empleadoId) p.set('empleadoId', empleadoId);
    if (cuadrante) p.set('cuadrante', cuadrante);
    if (puesto) p.set('puesto', puesto);
    if (municipio) p.set('municipio', municipio);
    if (formato) p.set('formato', formato);
    return `/api/admin/reportes/${tipo}${formato ? '/exportar' : ''}?${p.toString()}`;
  }

  async function consultar() {
    if (!fechaInicio || !fechaFin) {
      setError('Captura ambas fechas en formato dd/mm/aaaa.');
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const respuesta = await fetch(query());
      const datos = (await respuesta.json()) as Reporte & { mensaje?: string };
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo generar el reporte.');
      setReporte(datos);
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo generar el reporte.');
    } finally {
      setCargando(false);
    }
  }

  return (
    <div data-hidratado={hidratado ? 'true' : 'false'} className="space-y-6">
      <div className="rounded-card border border-border bg-surface p-4">
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <div className="space-y-1">
            <label htmlFor="tipo-reporte" className="text-xs font-medium">Reporte</label>
            <select id="tipo-reporte" value={tipo} onChange={(e) => setTipo(e.target.value)} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
              {REPORTES.map(([valor, etiqueta]) => <option key={valor} value={valor}>{etiqueta}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="fecha-inicio" className="text-xs font-medium">Desde</label>
            <FechaInput id="fecha-inicio" value={fechaInicio} onChange={setFechaInicio} />
          </div>
          <div className="space-y-1">
            <label htmlFor="fecha-fin" className="text-xs font-medium">Hasta</label>
            <FechaInput id="fecha-fin" value={fechaFin} onChange={setFechaFin} />
          </div>
          <div className="space-y-1">
            <label htmlFor="empleado-reporte" className="text-xs font-medium">Empleado</label>
            <select id="empleado-reporte" value={empleadoId} onChange={(e) => setEmpleadoId(e.target.value)} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
              <option value="">Todos</option>
              {empleados.map((e) => (
                <option key={e.id} value={e.id}>{e.numeroEmpleado} · {e.nombreCompleto}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="cuadrante-reporte" className="text-xs font-medium">Cuadrante</label>
            <Input id="cuadrante-reporte" value={cuadrante} onChange={(e) => setCuadrante(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="puesto-reporte" className="text-xs font-medium">Puesto</label>
            <Input id="puesto-reporte" value={puesto} onChange={(e) => setPuesto(e.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="municipio-reporte" className="text-xs font-medium">Municipio</label>
            <Input id="municipio-reporte" value={municipio} onChange={(e) => setMunicipio(e.target.value)} />
          </div>
          <div className="flex items-end gap-2">
            <Button type="button" onClick={consultar} disabled={cargando}>
              {cargando ? 'Generando...' : 'Generar'}
            </Button>
          </div>
        </div>
        {error && <p role="alert" className="mt-3 text-sm font-medium text-danger">{error}</p>}
      </div>

      {reporte && (
        <section aria-live="polite" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">{reporte.nombre}</h2>
            <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row">
              <a href={query('xlsx')} download className="w-full sm:w-auto"><Button type="button" variant="outline" size="sm" className="w-full sm:w-auto">Descargar Excel</Button></a>
              <a href={query('csv')} download className="w-full sm:w-auto"><Button type="button" variant="outline" size="sm" className="w-full sm:w-auto">Descargar CSV</Button></a>
            </div>
          </div>
          <p className="text-sm text-foreground/60">{reporte.filas.length} filas</p>
          <TablaGenerica
            encabezados={reporte.encabezados}
            filas={reporte.filas}
            estados={reporte.estados}
            celdas={reporte.celdas}
          />
        </section>
      )}
    </div>
  );
}
