'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Combobox, type OpcionCombobox } from '@/components/ui/combobox';
import { Input } from '@/components/ui/input';
import { formatearFechaVisible } from '@/lib/tiempo';
import { TablaGenerica } from './tabla-generica';

interface Resumen {
  totalFilas: number;
  nuevos: number;
  existentes: number;
  duplicadosArchivo: number;
  invalidos: number;
  conflictos: number;
}

interface Importacion {
  id: number;
  nombreArchivo: string;
  hoja: string;
  estado: string;
  totalFilas: number;
  nuevos: number;
  insertados: number;
  createdAt: string;
}

interface Simulacion {
  hojas: string[];
  importacion: Importacion;
  resumen: Resumen;
}

interface Fila {
  fila: number;
  clasificacion: string;
  datos: { numeroEmpleado: string | null; nombreCompleto: string | null };
  motivo?: string;
  advertencias: string[];
}

interface Detalle {
  filas: { datos: Fila[]; total: number; pagina: number; tamano: number };
}

interface Historial {
  datos: Importacion[];
  total: number;
}

const CLASIFICACIONES = ['TODAS', 'NUEVO', 'EXISTENTE', 'DUPLICADO_EN_ARCHIVO', 'INVALIDO', 'CONFLICTO'] as const;

export function ImportarClient({ historial }: { historial: Historial }) {
  const router = useRouter();
  const [historialLocal, setHistorialLocal] = useState(historial);
  const [archivo, setArchivo] = useState<File | null>(null);
  const [hojas, setHojas] = useState<string[]>([]);
  const [hoja, setHoja] = useState('');
  const [simulacion, setSimulacion] = useState<Simulacion | null>(null);
  const [detalle, setDetalle] = useState<Detalle | null>(null);
  const [filtro, setFiltro] = useState<(typeof CLASIFICACIONES)[number]>('TODAS');
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [hidratado, setHidratado] = useState(false);
  const opcionesHoja: OpcionCombobox[] = [
    { value: '', label: 'Detectar automáticamente' },
    ...hojas.map((nombre) => ({ value: nombre, label: nombre })),
  ];
  const opcionesClasificacion: OpcionCombobox[] = CLASIFICACIONES.map((valor) => ({
    value: valor,
    label: valor,
  }));

  useEffect(() => setHidratado(true), []);
  useEffect(() => setHistorialLocal(historial), [historial]);

  async function simular() {
    if (!archivo) return;
    setCargando(true);
    setMensaje(null);
    setError(null);
    try {
      const forma = new FormData();
      forma.append('archivo', archivo);
      if (hoja) forma.append('hoja', hoja);
      const respuesta = await fetch('/api/admin/importaciones/simular', { method: 'POST', body: forma });
      const datos = (await respuesta.json()) as Simulacion & { mensaje?: string };
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo simular la importación.');
      setSimulacion(datos);
      setHojas(datos.hojas);
      if (!hoja) setHoja(datos.importacion.hoja);
      await cargarDetalle(datos.importacion.id, 1);
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo simular la importación.');
    } finally {
      setCargando(false);
    }
  }

  async function cargarDetalle(id: number, pagina: number) {
    const respuesta = await fetch(`/api/admin/importaciones/${id}?pagina=${pagina}&tamano=100`);
    const datos = (await respuesta.json()) as Detalle;
    if (respuesta.ok) setDetalle(datos);
  }

  async function aplicar() {
    if (!simulacion) return;
    setCargando(true);
    setMensaje(null);
    setError(null);
    try {
      const respuesta = await fetch(`/api/admin/importaciones/${simulacion.importacion.id}/aplicar`, { method: 'POST' });
      const datos = (await respuesta.json()) as { insertados?: number; mensaje?: string };
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo aplicar la importación.');
      setMensaje(`Se insertaron ${datos.insertados ?? 0} empleados nuevos.`);
      const idAplicada = simulacion.importacion.id;
      setSimulacion((actual) =>
        actual ? { ...actual, importacion: { ...actual.importacion, estado: 'APLICADA' } } : null,
      );
      setHistorialLocal((actual) => ({
        ...actual,
        datos: actual.datos.map((i) =>
          i.id === idAplicada
            ? { ...i, estado: 'APLICADA', insertados: datos.insertados ?? 0 }
            : i,
        ),
      }));
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo aplicar la importación.');
    } finally {
      setCargando(false);
    }
  }

  async function cancelar() {
    if (!simulacion) return;
    setCargando(true);
    try {
      await fetch(`/api/admin/importaciones/${simulacion.importacion.id}/cancelar`, { method: 'POST' });
      setSimulacion(null);
      setDetalle(null);
      router.refresh();
    } finally {
      setCargando(false);
    }
  }

  const filas = (detalle?.filas.datos ?? []).filter(
    (f) => filtro === 'TODAS' || f.clasificacion === filtro,
  );

  return (
    <div data-hidratado={hidratado ? 'true' : 'false'} className="space-y-6">
      <Card>
        <CardContent className="space-y-4 p-5">
          <h2 className="text-lg font-semibold">Subir archivo .xlsx</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="archivo" className="text-sm font-medium">Archivo (máx. 5 MB)</label>
              <Input
                id="archivo"
                type="file"
                accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="hoja" className="text-sm font-medium">Hoja</label>
              <Combobox id="hoja" options={opcionesHoja} value={hoja} onChange={setHoja} placeholder="Detectar automáticamente" />
            </div>
          </div>
          <div className="flex flex-wrap gap-3">
            <Button type="button" onClick={simular} disabled={!archivo || cargando} className="w-full sm:w-auto">
              {cargando ? 'Procesando...' : 'Simular importación'}
            </Button>
            <a href="/api/admin/importaciones/plantilla" download className="w-full sm:w-auto">
              <Button type="button" variant="outline" className="w-full sm:w-auto">Descargar plantilla</Button>
            </a>
          </div>
          {error && <p role="alert" className="text-sm font-medium text-danger">{error}</p>}
          {mensaje && <p role="status" className="text-sm font-medium text-success">{mensaje}</p>}
        </CardContent>
      </Card>

      {simulacion && (
        <Card>
          <CardContent className="space-y-5 p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">Resultado de la simulación</h2>
                <p className="text-sm text-foreground/60">
                  {simulacion.importacion.nombreArchivo} · Hoja {simulacion.importacion.hoja}
                </p>
              </div>
              <Badge variant="info">{simulacion.importacion.estado}</Badge>
            </div>
            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
              {([
                ['Total filas', simulacion.resumen.totalFilas],
                ['Nuevos', simulacion.resumen.nuevos],
                ['Existentes', simulacion.resumen.existentes],
                ['Duplicados', simulacion.resumen.duplicadosArchivo],
                ['Inválidos / conflictos', simulacion.resumen.invalidos + simulacion.resumen.conflictos],
              ] as [string, number][]).map(([etiqueta, valor]) => (
                <div key={etiqueta} className="rounded-lg bg-muted p-3">
                  <dt className="text-xs text-foreground/60">{etiqueta}</dt>
                  <dd className="text-xl font-semibold tabular-nums">{valor}</dd>
                </div>
              ))}
            </dl>
            <div className="flex flex-wrap items-center gap-3">
              <label htmlFor="filtro-clasificacion" className="text-sm font-medium">Filtrar detalle</label>
              <Combobox
                id="filtro-clasificacion"
                options={opcionesClasificacion}
                value={filtro}
                onChange={(valor) => setFiltro(valor as (typeof CLASIFICACIONES)[number])}
                className="w-56"
              />
              <a href={`/api/admin/importaciones/${simulacion.importacion.id}/reporte`} download>
                <Button type="button" variant="outline" size="sm">Descargar reporte</Button>
              </a>
            </div>
            <TablaGenerica
              encabezados={['Fila', 'Clasificación', 'Número', 'Nombre', 'Motivo', 'Advertencias']}
              filas={filas.map((f) => [
                f.fila,
                f.clasificacion,
                f.datos.numeroEmpleado ?? '—',
                f.datos.nombreCompleto ?? '—',
                f.motivo ?? '',
                f.advertencias.join('; '),
              ])}
              vacio="No hay filas con esa clasificación."
            />
            {(detalle?.filas.total ?? 0) > 100 && (
              <p className="text-sm text-foreground/60">
                Mostrando {filas.length} de {detalle?.filas.total} filas. El reporte descargable contiene todas.
              </p>
            )}
            <div className="flex flex-wrap gap-3 border-t border-border pt-4">
              <Button type="button" onClick={aplicar} disabled={cargando || simulacion.resumen.nuevos === 0 || simulacion.importacion.estado !== 'SIMULADA'} className="w-full sm:w-auto">
                Importar {simulacion.resumen.nuevos} empleados nuevos
              </Button>
              <Button type="button" variant="outline" onClick={cancelar} disabled={cargando || simulacion.importacion.estado !== 'SIMULADA'} className="w-full sm:w-auto">
                Cancelar simulación
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      <section>
        <h2 className="mb-3 text-lg font-semibold">Historial de importaciones</h2>
        {historialLocal.datos.length === 0 ? (
          <p className="text-sm text-foreground/60">Todavía no hay importaciones.</p>
        ) : (
          <TablaGenerica
            encabezados={['Fecha', 'Archivo', 'Hoja', 'Estado', 'Filas', 'Nuevos', 'Insertados']}
            filas={historialLocal.datos.map((i) => [
              formatearFechaVisible(i.createdAt),
              i.nombreArchivo,
              i.hoja,
              i.estado,
              i.totalFilas,
              i.nuevos,
              i.insertados,
            ])}
          />
        )}
      </section>
    </div>
  );
}
