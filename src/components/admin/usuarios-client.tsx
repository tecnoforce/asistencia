'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ContenedorTabla } from './tabla-scroll';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface Usuario {
  id: number;
  email: string;
  nombre: string;
  rol: 'ADMIN' | 'RH' | 'CONSULTA';
  activo: boolean;
}

export function UsuariosClient({ inicial }: { inicial: Usuario[] }) {
  const router = useRouter();
  const [usuarios, setUsuarios] = useState(inicial);
  const [email, setEmail] = useState('');
  const [nombre, setNombre] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState<Usuario['rol']>('RH');
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function crear(evento: React.FormEvent) {
    evento.preventDefault();
    setCargando(true);
    setError(null);
    try {
      const respuesta = await fetch('/api/admin/usuarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, nombre, password, rol, activo: true }),
      });
      const datos = (await respuesta.json()) as { mensaje?: string } & Partial<Usuario>;
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo crear el usuario.');
      setUsuarios((a) => [...a, { id: datos.id!, email: datos.email!, nombre: datos.nombre!, rol: datos.rol!, activo: true }]);
      setEmail('');
      setNombre('');
      setPassword('');
      router.refresh();
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo crear el usuario.');
    } finally {
      setCargando(false);
    }
  }

  async function cambiar(usuario: Usuario, cambios: Partial<Usuario>) {
    const respuesta = await fetch(`/api/admin/usuarios/${usuario.id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cambios),
    });
    if (!respuesta.ok) return;
    setUsuarios((lista) => lista.map((u) => (u.id === usuario.id ? { ...u, ...cambios } : u)));
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <form onSubmit={crear} className="rounded-card border border-border bg-surface p-5">
        <h2 className="mb-4 text-lg font-semibold">Nuevo usuario del panel</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
          <div className="space-y-1">
            <label htmlFor="usu-email" className="text-xs font-medium">Correo</label>
            <Input id="usu-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="space-y-1">
            <label htmlFor="usu-nombre" className="text-xs font-medium">Nombre</label>
            <Input id="usu-nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} required minLength={2} />
          </div>
          <div className="space-y-1">
            <label htmlFor="usu-password" className="text-xs font-medium">Contraseña (mín. 10)</label>
            <Input id="usu-password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required minLength={10} />
          </div>
          <div className="space-y-1">
            <label htmlFor="usu-rol" className="text-xs font-medium">Rol</label>
            <select id="usu-rol" value={rol} onChange={(e) => setRol(e.target.value as Usuario['rol'])} className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm">
              <option value="ADMIN">ADMIN</option>
              <option value="RH">RH</option>
              <option value="CONSULTA">CONSULTA</option>
            </select>
          </div>
          <div className="flex items-end">
            <Button type="submit" disabled={cargando} className="w-full xl:w-auto">
              {cargando ? 'Creando...' : 'Crear usuario'}
            </Button>
          </div>
        </div>
        {error && <p role="alert" className="mt-3 text-sm font-medium text-danger">{error}</p>}
      </form>

      <ContenedorTabla ariaLabel="Usuarios del panel">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="bg-muted/60">
            <tr>
              {['Correo', 'Nombre', 'Rol', 'Estatus', 'Acciones'].map((h) => (
                <th key={h} scope="col" className="px-3 py-2 font-semibold">{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id} className="border-t border-border">
                <td className="px-3 py-2">{u.email}</td>
                <td className="px-3 py-2">{u.nombre}</td>
                <td className="px-3 py-2">
                  <select
                    value={u.rol}
                    onChange={(e) => cambiar(u, { rol: e.target.value as Usuario['rol'] })}
                    className="h-12 rounded-lg border border-border bg-surface px-2 text-sm"
                    aria-label={`Rol de ${u.email}`}
                  >
                    <option value="ADMIN">ADMIN</option>
                    <option value="RH">RH</option>
                    <option value="CONSULTA">CONSULTA</option>
                  </select>
                </td>
                <td className="px-3 py-2">
                  <Badge variant={u.activo ? 'success' : 'danger'}>{u.activo ? 'Activo' : 'Inactivo'}</Badge>
                </td>
                <td className="px-3 py-2">
                  <Button type="button" size="sm" variant="outline" onClick={() => cambiar(u, { activo: !u.activo })}>
                    {u.activo ? 'Desactivar' : 'Activar'}
                  </Button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ContenedorTabla>
    </div>
  );
}
