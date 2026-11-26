import { ImportarClient } from '@/components/admin/importar-client';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { listarImportaciones } from '@/lib/servicios/importaciones';

export const dynamic = 'force-dynamic';

export default async function ImportarPage() {
  const historial = await listarImportaciones(1, 25);
  return (
    <>
      <TituloPagina
        titulo="Importar empleados desde Excel"
        descripcion="El archivo se procesa en memoria: primero se simula y después se confirman los altas."
      />
      <ImportarClient
        historial={{
          datos: historial.datos.map((i) => ({
            ...i,
            createdAt: i.createdAt.toISOString(),
            usuario: undefined,
          })),
          total: historial.total,
        }}
      />
    </>
  );
}
