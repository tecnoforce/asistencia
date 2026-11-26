import { UsuariosClient } from '@/components/admin/usuarios-client';
import { TituloPagina } from '@/components/admin/titulo-pagina';
import { prisma } from '@/lib/db';

export const dynamic = 'force-dynamic';

export default async function UsuariosPage() {
  const usuarios = await prisma.usuarioAdmin.findMany({
    orderBy: { email: 'asc' },
    select: { id: true, email: true, nombre: true, rol: true, activo: true },
  });
  return (
    <>
      <TituloPagina titulo="Usuarios" descripcion="Administra quién puede acceder al panel y con qué permisos." />
      <UsuariosClient inicial={usuarios} />
    </>
  );
}
