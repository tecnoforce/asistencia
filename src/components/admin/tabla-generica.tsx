'use client';

import { ContenedorTabla } from './tabla-scroll';
import { cn } from '@/lib/utils';
import type { EstadoCeldaReporte, EstadoReporte } from '@/lib/tipos-reporte';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';

interface Props {
  encabezados: string[];
  filas: (string | number)[][];
  estados?: EstadoReporte[];
  celdas?: EstadoCeldaReporte[][];
  vacio?: string;
}

const CLASES_FILA: Record<EstadoReporte, string> = {
  normal: '',
  retardo: 'bg-warning/15 text-warning',
  falta: 'bg-danger/10 text-danger',
};

const CLASES_CELDA: Record<EstadoCeldaReporte, string> = {
  normal: '',
  retardo: 'bg-warning/15 text-warning',
  falta: 'bg-danger/10 text-danger',
};

export function TablaGenerica({
  encabezados,
  filas,
  estados,
  celdas,
  vacio = 'No hay registros.',
}: Props) {
  const columnas: ColumnDef<(string | number)[]>[] = encabezados.map((encabezado, indice) => ({
    id: `col-${indice}`,
    header: encabezado,
    accessorFn: (fila) => fila[indice] ?? '',
  }));
  const tabla = useReactTable({
    data: filas,
    columns: columnas,
    getCoreRowModel: getCoreRowModel(),
  });

  return (
    <ContenedorTabla>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-muted/60">
          {tabla.getHeaderGroups().map((grupo) => (
            <tr key={grupo.id}>
              {grupo.headers.map((encabezado) => (
                <th key={encabezado.id} scope="col" className="whitespace-nowrap px-3 py-2 font-semibold">
                  {flexRender(encabezado.column.columnDef.header, encabezado.getContext())}
                </th>
              ))}
            </tr>
          ))}
        </thead>
        <tbody>
          {tabla.getRowModel().rows.length === 0 ? (
            <tr>
              <td colSpan={encabezados.length} className="px-3 py-8 text-center text-foreground/60">
                {vacio}
              </td>
            </tr>
          ) : (
            tabla.getRowModel().rows.map((fila) => {
              const estado = estados?.[fila.index] ?? 'normal';
              return (
                <tr
                  key={fila.id}
                  data-estado={estado}
                  className={cn('border-t border-border', CLASES_FILA[estado])}
                >
                  {fila.getVisibleCells().map((celda, indiceCelda) => {
                    const estadoCelda = celdas?.[fila.index]?.[indiceCelda] ?? 'normal';
                    return (
                      <td
                        key={celda.id}
                        data-estado={estadoCelda}
                        className={cn('whitespace-nowrap px-3 py-2', CLASES_CELDA[estadoCelda])}
                      >
                        {flexRender(celda.column.columnDef.cell, celda.getContext())}
                      </td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </ContenedorTabla>
  );
}
