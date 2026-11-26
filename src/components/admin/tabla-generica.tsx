'use client';

import { ContenedorTabla } from './tabla-scroll';
import {
  flexRender,
  getCoreRowModel,
  useReactTable,
  type ColumnDef,
} from '@tanstack/react-table';

interface Props {
  encabezados: string[];
  filas: (string | number)[][];
  vacio?: string;
}

export function TablaGenerica({ encabezados, filas, vacio = 'No hay registros.' }: Props) {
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
            tabla.getRowModel().rows.map((fila) => (
              <tr key={fila.id} className="border-t border-border">
                {fila.getVisibleCells().map((celda) => (
                  <td key={celda.id} className="whitespace-nowrap px-3 py-2">
                    {flexRender(celda.column.columnDef.cell, celda.getContext())}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </ContenedorTabla>
  );
}
