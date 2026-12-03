import { KioscoForm } from '@/components/kiosco/kiosco-form';
import { RelojEnVivo } from '@/components/kiosco/reloj';
import { SelectorTema } from '@/components/tema/selector-tema';
import { obtenerConfiguracion } from '@/lib/config';

export const dynamic = 'force-dynamic';

export default async function PaginaAsistencia() {
  const config = await obtenerConfiguracion();
  return (
    <>
      <div className="fixed left-3 top-3 z-30 sm:left-4 sm:top-4">
        <SelectorTema compacto alineacion="left" />
      </div>
      <div className="fixed right-3 top-3 z-30 sm:right-4 sm:top-4">
        <RelojEnVivo />
      </div>
      <KioscoForm
        nombreInstitucion={config.nombreInstitucion}
        kioscoActivo={config.kioscoActivo}
        kioscoHoraInicio={config.kioscoHoraInicio}
        kioscoHoraFin={config.kioscoHoraFin}
      />
    </>
  );
}
