'use client';

import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { z } from 'zod';
import { Button } from '@/components/ui/button';
import { FechaInput } from '@/components/ui/fecha-input';
import { Input } from '@/components/ui/input';
import { fechaDeBD } from '@/lib/tiempo';

const esquema = z.object({
  numeroEmpleado: z.string().regex(/^\d{1,10}$/, 'Solo números, máximo 10 dígitos.'),
  nombreCompleto: z.string().trim().min(3, 'Nombre obligatorio.'),
  puesto: z.string().optional(),
  direccionArea: z.string().optional(),
  estado: z.string().optional(),
  municipio: z.string().optional(),
  cuadrante: z.string().optional(),
  fechaContratacion: z
    .string()
    .optional()
    .refine((valor) => !valor || /^\d{4}-\d{2}-\d{2}$/.test(valor), 'Fecha inválida. Usa dd/mm/aaaa.'),
  telefono: z.string().optional(),
  telefonoEmergencia: z.string().optional(),
  correo: z.string().optional(),
  rfc: z.string().optional(),
  curp: z.string().optional(),
  nss: z.string().optional(),
  domicilio: z.string().optional(),
  codigoPostal: z.string().optional(),
  escolaridad: z.string().optional(),
});

type Valores = z.infer<typeof esquema>;

const CAMPOS: [keyof Valores, string][] = [
  ['numeroEmpleado', 'Número de empleado'],
  ['nombreCompleto', 'Nombre completo'],
  ['puesto', 'Puesto'],
  ['direccionArea', 'Dirección / Área'],
  ['estado', 'Estado'],
  ['municipio', 'Municipio'],
  ['cuadrante', 'Cuadrante'],
  ['fechaContratacion', 'Fecha de contratación'],
  ['telefono', 'Teléfono'],
  ['telefonoEmergencia', 'Teléfono de emergencia'],
  ['correo', 'Correo electrónico'],
  ['rfc', 'RFC'],
  ['curp', 'CURP'],
  ['nss', 'NSS'],
  ['domicilio', 'Domicilio'],
  ['codigoPostal', 'Código postal'],
  ['escolaridad', 'Escolaridad'],
];

interface Props {
  empleado?: Partial<Record<keyof Valores, string | number | null>>;
  id?: number;
}

export function EmpleadoForm({ empleado, id }: Props) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const valoresIniciales = Object.fromEntries(
    CAMPOS.map(([campo]) => {
      const bruto = empleado?.[campo];
      if (bruto === null || bruto === undefined) return [campo, ''];
      if (campo === 'fechaContratacion') {
        const valorFecha: unknown = bruto;
        return [campo, valorFecha instanceof Date ? fechaDeBD(valorFecha) : String(bruto).substring(0, 10)];
      }
      return [campo, String(bruto).substring(0, 10)];
    }),
  ) as Valores;

  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<Valores>({ resolver: zodResolver(esquema), defaultValues: valoresIniciales });

  async function guardar(valores: Valores) {
    setGuardando(true);
    setError(null);
    const cuerpo: Record<string, string | number | null> = {};
    for (const [campo, valor] of Object.entries(valores)) {
      if (campo === 'cuadrante') cuerpo[campo] = valor ? Number(valor) : null;
      else cuerpo[campo] = valor === '' ? null : valor;
    }
    try {
      const respuesta = await fetch(id ? `/api/admin/empleados/${id}` : '/api/admin/empleados', {
        method: id ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(cuerpo),
      });
      const datos = (await respuesta.json()) as { mensaje?: string };
      if (!respuesta.ok) throw new Error(datos.mensaje ?? 'No se pudo guardar el empleado.');
      router.push('/admin/empleados');
      router.refresh();
    } catch (fallo) {
      setError(fallo instanceof Error ? fallo.message : 'No se pudo guardar el empleado.');
    } finally {
      setGuardando(false);
    }
  }

  return (
    <form onSubmit={handleSubmit(guardar)} className="space-y-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {CAMPOS.map(([campo, etiqueta]) => (
          <div key={campo} className="space-y-1">
            <label htmlFor={campo} className="block text-sm font-medium">
              {etiqueta}
            </label>
            {campo === 'fechaContratacion' ? (
              <Controller
                control={control}
                name={campo}
                render={({ field }) => (
                  <FechaInput
                    id={campo}
                    value={String(field.value ?? '')}
                    onChange={field.onChange}
                    ref={field.ref}
                    aria-invalid={Boolean(errors[campo])}
                  />
                )}
              />
            ) : (
              <Input
                id={campo}
                type="text"
                {...register(campo)}
                aria-invalid={Boolean(errors[campo])}
              />
            )}
            {errors[campo] && (
              <p role="alert" className="text-xs font-medium text-danger">
                {errors[campo]?.message}
              </p>
            )}
          </div>
        ))}
      </div>
      {error && (
        <p role="alert" className="rounded-lg bg-danger/10 p-3 text-sm font-medium text-danger">
          {error}
        </p>
      )}
      <div className="flex flex-col gap-3 sm:flex-row">
        <Button type="submit" size="lg" disabled={guardando} className="w-full sm:w-auto">
          {guardando ? 'Guardando...' : 'Guardar'}
        </Button>
        <Button type="button" variant="outline" size="lg" onClick={() => router.back()} className="w-full sm:w-auto">
          Cancelar
        </Button>
      </div>
    </form>
  );
}
