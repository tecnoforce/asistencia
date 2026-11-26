import { ConfiguracionClient } from '@/components/admin/configuracion-client';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { obtenerConfiguracion } from '@/lib/config';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function ConfiguracionPage() {
  const [config, dias] = await Promise.all([
    obtenerConfiguracion(),
    prisma.diaInhabil.findMany({ orderBy: { fecha: 'asc' } }),
  ]);
  return (
    <>
      <TituloPagina
        titulo="Configuración"
        descripcion="Horario de entrada, tolerancia, ventana del kiosco y días inhábiles."
      />
      <ConfiguracionClient
        inicial={config}
        diasInhabiles={dias.map((d) => ({
          id: d.id,
          fecha: d.fecha.toISOString().substring(0, 10),
          descripcion: d.descripcion,
        }))}
      />
    </>
  );
}
