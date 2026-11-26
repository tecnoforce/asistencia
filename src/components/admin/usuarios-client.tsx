'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { ContenedorTabla } from './tabla-scroll';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { PasswordInput } from '@/components/ui/password-input';

interface Usuario {
  id: number;
  email: string;
  nombre: string;
  rol: 'ADMIN' | 'RH' | 'CONSULTA';
  activo: boolean;
}

interface DatosEdicion {
  email: string;
  nombre: string;
  rol: Usuario['rol'];
  activo: boolean;
  password: string;
}

export function UsuariosClient({ inicial }: { inicial: Usuario[] }) {
  const router = useRouter();
  const [usuarios, setUsuarios] = useState(inicial);
  const [email, setEmail] = useState('');
  const [nombre, setNombre] = useState('');
  const [password, setPassword] = useState('');
  const [rol, setRol] = useState<Usuario['rol']>('RH');
  const [error, setError] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const [editando, setEditando] = useState<Usuario | null>(null);
  const [edicion, setEdicion] = useState<DatosEdicion>({
    email: '',
    nombre: '',
    rol: 'RH',
    activo: true,
    password: '',
  });
  const [errorEdicion, setErrorEdicion] = useState<string | null>(null);
  const [guardandoEdicion, setGuardandoEdicion] = useState(false);
  const dialogoRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialogo = dialogoRef.current;
    if (!dialogo) return;
    if (editando && !dialogo.open) dialogo.showModal();
    if (!editando && dialogo.open) dialogo.close();
  }, [editando]);

  function abrirEdicion(usuario: Usuario) {
    setErrorEdicion(null);
    setEdicion({
      email: usuario.email,
      nombre: usuario.nombre,
      rol: usuario.rol,
      activo: usuario.activo,
      password: '',
    });
    setEditando(usuario);
  }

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
      setUsuarios((a) => [
        ...a,
        {
          id: datos.id!,
          email: datos.email!,
          nombre: datos.nombre!,
          rol: datos.rol!,
          activo: true,
        },
      ]);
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
    setErrorAccion(null);
    try {
      const respuesta = await fetch(`/api/admin/usuarios/${usuario.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cambios),
      });
      const datos = (await respuesta.json()) as { mensaje?: string };
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo actualizar el usuario.');
      setUsuarios((lista) => lista.map((u) => (u.id === usuario.id ? { ...u, ...cambios } : u)));
      router.refresh();
    } catch (fallo) {
      setErrorAccion(fallo instanceof Error ? fallo.message : 'No se pudo actualizar el usuario.');
    }
  }

  async function guardarEdicion(evento: React.FormEvent) {
    evento.preventDefault();
    if (!editando) return;

    setGuardandoEdicion(true);
    setErrorEdicion(null);
    try {
      const cambios: Partial<Usuario> & { password?: string } = {
        email: edicion.email,
        nombre: edicion.nombre,
        rol: edicion.rol,
        activo: edicion.activo,
      };
      if (edicion.password) cambios.password = edicion.password;

      const respuesta = await fetch(`/api/admin/usuarios/${editando.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cambios),
      });
      const datos = (await respuesta.json()) as { mensaje?: string } & Partial<Usuario>;
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo guardar el usuario.');

      setUsuarios((lista) =>
        lista.map((u) =>
          u.id === editando.id
            ? {
                ...u,
                email: datos.email ?? edicion.email,
                nombre: datos.nombre ?? edicion.nombre,
                rol: datos.rol ?? edicion.rol,
                activo: datos.activo ?? edicion.activo,
              }
            : u,
        ),
      );
      setEditando(null);
      router.refresh();
    } catch (fallo) {
      setErrorEdicion(fallo instanceof Error ? fallo.message : 'No se pudo guardar el usuario.');
    } finally {
      setGuardandoEdicion(false);
    }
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
            <PasswordInput
              id="usu-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="new-password"
              required
              minLength={10}
            />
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

      {errorAccion && <p role="alert" className="text-sm font-medium text-danger">{errorAccion}</p>}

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
                  <div className="flex flex-wrap gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => abrirEdicion(u)}
                      aria-label={`Editar ${u.email}`}
                    >
                      Editar
                    </Button>
                    <Button type="button" size="sm" variant="outline" onClick={() => cambiar(u, { activo: !u.activo })}>
                      {u.activo ? 'Desactivar' : 'Activar'}
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </ContenedorTabla>

      <dialog
        ref={dialogoRef}
        onClose={() => setEditando(null)}
        onClick={(evento) => {
          if (evento.target === evento.currentTarget) setEditando(null);
        }}
        aria-labelledby="titulo-editar-usuario"
        className="w-[min(32rem,92vw)] rounded-card border border-border bg-surface p-0 shadow-xl"
      >
        {editando && (
          <form onSubmit={guardarEdicion} className="space-y-4 p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 id="titulo-editar-usuario" className="text-lg font-semibold">Editar usuario</h2>
                <p className="mt-1 text-xs text-foreground/60">{editando.email}</p>
              </div>
              <Button type="button" size="sm" variant="ghost" onClick={() => setEditando(null)} aria-label="Cerrar editor">
                ✕
              </Button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <label htmlFor="editar-email" className="text-xs font-medium">Correo</label>
                <Input
                  id="editar-email"
                  type="email"
                  value={edicion.email}
                  onChange={(e) => setEdicion({ ...edicion, email: e.target.value })}
                  required
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="editar-nombre" className="text-xs font-medium">Nombre</label>
                <Input
                  id="editar-nombre"
                  value={edicion.nombre}
                  onChange={(e) => setEdicion({ ...edicion, nombre: e.target.value })}
                  required
                  minLength={2}
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="editar-rol" className="text-xs font-medium">Rol</label>
                <select
                  id="editar-rol"
                  value={edicion.rol}
                  onChange={(e) => setEdicion({ ...edicion, rol: e.target.value as Usuario['rol'] })}
                  className="h-12 w-full rounded-lg border border-border bg-surface px-3 text-sm"
                >
                  <option value="ADMIN">ADMIN</option>
                  <option value="RH">RH</option>
                  <option value="CONSULTA">CONSULTA</option>
                </select>
              </div>
              <label className="flex items-center gap-2 self-end pb-3 text-sm">
                <input
                  id="editar-activo"
                  type="checkbox"
                  checked={edicion.activo}
                  onChange={(e) => setEdicion({ ...edicion, activo: e.target.checked })}
                  className="h-5 w-5 accent-primary"
                />
                Usuario activo
              </label>
              <div className="space-y-1 sm:col-span-2">
                <label htmlFor="editar-password" className="text-xs font-medium">Nueva contraseña (opcional)</label>
                <PasswordInput
                  id="editar-password"
                  value={edicion.password}
                  onChange={(e) => setEdicion({ ...edicion, password: e.target.value })}
                  autoComplete="new-password"
                  minLength={10}
                  placeholder="Dejar vacío para conservar la actual"
                />
                <p className="text-xs text-foreground/60">Mínimo 10 caracteres. Déjala vacía para no cambiarla.</p>
              </div>
            </div>

            {errorEdicion && <p role="alert" className="text-sm font-medium text-danger">{errorEdicion}</p>}

            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setEditando(null)}>Cancelar</Button>
              <Button type="submit" disabled={guardandoEdicion}>
                {guardandoEdicion ? 'Guardando...' : 'Guardar cambios'}
              </Button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
}
