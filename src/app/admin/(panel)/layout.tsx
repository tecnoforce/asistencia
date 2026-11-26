import { redirect } from 'next/navigation';
import { PanelShell } from '@/components/admin/panel-shell';
import { leerSesion } from '@/lib/auth';
import { obtenerConfiguracion } from '@/lib/config';

export default async function PanelLayout({ children }: { children: React.ReactNode }) {
  const sesion = await leerSesion();
  if (!sesion) redirect('/admin/login');
  const config = await obtenerConfiguracion();

  return (
    <PanelShell
      rol={sesion.rol}
      institucion={config.nombreInstitucion}
      nombre={sesion.nombre || sesion.email}
    >
      {children}
    </PanelShell>
  );
}
