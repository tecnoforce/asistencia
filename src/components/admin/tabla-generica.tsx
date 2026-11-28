'use client';

import { useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { ContenedorTabla } from './tabla-scroll';
import { cn } from '@/lib/utils';
import { compararCeldas } from '@/lib/ordenamiento';
import type { EstadoReporte } from '@/lib/tipos-reporte';
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingFn,
  type SortingState,
} from '@tanstack/react-table';

interface Props {
  encabezados: string[];
  filas: (string | number)[][];
  estados?: EstadoReporte[];
  vacio?: string;
}

const CLASES_ESTATUS: Record<EstadoReporte, string> = {
  normal: '',
  retardo: 'text-warning',
  falta: 'text-danger',
};

const compararColumna: SortingFn<(string | number)[]> = (filaA, filaB, idColumna) =>
  compararCeldas(filaA.getValue(idColumna), filaB.getValue(idColumna));

export function TablaGenerica({
  encabezados,
  filas,
  estados,
  vacio = 'No hay registros.',
}: Props) {
  const [orden, setOrden] = useState<SortingState>([]);
  const indiceEstatus = encabezados.findIndex((encabezado) => encabezado === 'Estatus');
  const columnas: ColumnDef<(string | number)[]>[] = encabezados.map((encabezado, indice) => ({
    id: `col-${indice}`,
    header: encabezado,
    accessorFn: (fila) => {
      const valor = fila[indice] ?? undefined;
      return typeof valor === 'string' && valor.trim() === '' ? undefined : valor;
    },
    cell: (info) => String(info.getValue() ?? ''),
    sortingFn: compararColumna,
    sortUndefined: 'last',
  }));
  const tabla = useReactTable({
    data: filas,
    columns: columnas,
    state: { sorting: orden },
    onSortingChange: setOrden,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <ContenedorTabla>
      <table className="w-full min-w-[640px] text-left text-sm">
        <thead className="bg-muted/60">
          {tabla.getHeaderGroups().map((grupo) => (
            <tr key={grupo.id}>
              {grupo.headers.map((encabezado) => {
                const direccion = encabezado.column.getIsSorted();
                const etiqueta = String(encabezado.column.columnDef.header);
                const Icono = direccion === 'asc' ? ArrowUp : direccion === 'desc' ? ArrowDown : ArrowUpDown;
                return (
                  <th
                    key={encabezado.id}
                    scope="col"
                    data-orden={direccion || 'none'}
                    aria-sort={
                      direccion === 'asc' ? 'ascending' : direccion === 'desc' ? 'descending' : 'none'
                    }
                    className="whitespace-nowrap px-3 py-2 font-semibold"
                  >
                    <button
                      type="button"
                      onClick={encabezado.column.getToggleSortingHandler()}
                      aria-label={`Ordenar por ${etiqueta}${
                        direccion === 'asc' ? ' (ascendente)' : direccion === 'desc' ? ' (descendente)' : ''
                      }`}
                      className="inline-flex items-center gap-1.5 rounded text-left hover:text-foreground/80"
                    >
                      {flexRender(encabezado.column.columnDef.header, encabezado.getContext())}
                      <Icono aria-hidden="true" className="h-3.5 w-3.5 text-foreground/50" />
                    </button>
                  </th>
                );
              })}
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
                <tr key={fila.id} className="border-t border-border">
                  {fila.getVisibleCells().map((celda, indiceCelda) => {
                    const esEstatus = indiceCelda === indiceEstatus;
                    return (
                      <td
                        key={celda.id}
                        data-estado={esEstatus ? estado : undefined}
                        className={cn(
                          'whitespace-nowrap px-3 py-2',
                          esEstatus && CLASES_ESTATUS[estado],
                        )}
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
