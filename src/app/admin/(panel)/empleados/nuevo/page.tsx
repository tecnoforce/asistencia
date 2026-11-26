import { EmpleadoForm } from '@/components/admin/empleado-form';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { Card, CardContent } from '@/components/ui/card';

export default function NuevoEmpleadoPage() {
  return (
    <>
      <TituloPagina titulo="Nuevo empleado" descripcion="Captura los datos del empleado." />
      <Card>
        <CardContent className="p-5">
          <EmpleadoForm />
        </CardContent>
      </Card>
    </>
  );
}
