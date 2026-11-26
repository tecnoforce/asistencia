import { ReportesClient } from '@/components/admin/reportes-client';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function ReportesPage() {
  const empleados = await prisma.empleado.findMany({
    select: { id: true, numeroEmpleado: true, nombreCompleto: true },
    orderBy: { nombreCompleto: 'asc' },
  });
  return (
    <>
      <TituloPagina
        titulo="Reportes"
        descripcion="Genera y descarga los reportes R1 a R7 con filtros de fecha y empleado."
      />
      <ReportesClient empleados={empleados} />
    </>
  );
}
