'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { LogoSep } from '@/components/branding/logo-sep';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { mensajeKiosco } from '@/lib/mensajes';
import type { EmpleadoPublico } from '@/lib/servicios/asistencia';
import { dentroDeVentana, fechaAControl } from '@/lib/tiempo';
import { EstadoResultado } from './estado-resultado';
import { NumeroEmpleadoInput } from './numero-input';
import { TarjetaConfirmacion } from './tarjeta-confirmacion';

interface RespuestaError {
  ok: false;
  codigo: string;
  mensaje?: string;
  hora?: string;
}

interface RespuestaBusqueda {
  empleado: EmpleadoPublico;
  yaRegistrada: boolean;
  horaRegistro: string | null;
}

interface RespuestaRegistro {
  ok: true;
  nombreCompleto: string;
  fecha: string;
  hora: string;
}

interface Props {
  nombreInstitucion: string;
  kioscoActivo: boolean;
  kioscoHoraInicio: string;
  kioscoHoraFin: string;
}

async function leer<T>(respuesta: Response): Promise<T> {
  const datos = (await respuesta.json()) as T & Partial<RespuestaError>;
  if (!respuesta.ok) throw datos as RespuestaError;
  return datos as T;
}

function horaMxActual(): string {
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'America/Mexico_City',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  }).format(new Date());
}

export function KioscoForm({
  nombreInstitucion,
  kioscoActivo,
  kioscoHoraInicio,
  kioscoHoraFin,
}: Props) {
  const [paso, setPaso] = useState<1 | 2 | 3>(1);
  const [numero, setNumero] = useState('');
  const [empleado, setEmpleado] = useState<EmpleadoPublico | null>(null);
  const [yaRegistrada, setYaRegistrada] = useState(false);
  const [horaRegistro, setHoraRegistro] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [resultado, setResultado] = useState<RespuestaRegistro | null>(null);
  const [hidratado, setHidratado] = useState(false);
  const [horaActual, setHoraActual] = useState(() => horaMxActual());

  useEffect(() => setHidratado(true), []);

  useEffect(() => {
    const actualizar = () => setHoraActual(horaMxActual());
    actualizar();
    const id = window.setInterval(actualizar, 30_000);
    return () => window.clearInterval(id);
  }, []);

  const abierto = useMemo(
    () => kioscoActivo && dentroDeVentana(horaActual, kioscoHoraInicio, kioscoHoraFin),
    [horaActual, kioscoActivo, kioscoHoraFin, kioscoHoraInicio],
  );
  const motivoCierre = !kioscoActivo ? 'KIOSCO_INACTIVO' : !abierto ? 'FUERA_DE_HORARIO' : null;

  const reiniciar = useCallback(() => {
    setPaso(1);
    setNumero('');
    setEmpleado(null);
    setYaRegistrada(false);
    setHoraRegistro(null);
    setError(null);
    setResultado(null);
  }, []);

  async function buscar(evento: React.FormEvent) {
    evento.preventDefault();
    if (motivoCierre) {
      setError(mensajeKiosco(motivoCierre));
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const datos = await leer<RespuestaBusqueda>(
        await fetch('/api/asistencia/buscar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ numeroEmpleado: numero }),
        }),
      );
      setEmpleado(datos.empleado);
      setYaRegistrada(datos.yaRegistrada);
      setHoraRegistro(datos.horaRegistro);
      setPaso(2);
    } catch (fallo) {
      const e = fallo as RespuestaError;
      setError(mensajeKiosco(e.codigo ?? 'ERROR_INTERNO', e.hora));
    } finally {
      setCargando(false);
    }
  }

  async function registrar() {
    if (motivoCierre) {
      setError(mensajeKiosco(motivoCierre));
      return;
    }
    setCargando(true);
    setError(null);
    try {
      const datos = await leer<RespuestaRegistro>(
        await fetch('/api/asistencia/registrar', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ numeroEmpleado: numero }),
        }),
      );
      setResultado(datos);
      setPaso(3);
    } catch (fallo) {
      const e = fallo as RespuestaError;
      setError(mensajeKiosco(e.codigo ?? 'ERROR_INTERNO', e.hora));
      if (e.codigo === 'YA_REGISTRADA') {
        setYaRegistrada(true);
        setHoraRegistro(e.hora ?? null);
      }
    } finally {
      setCargando(false);
    }
  }

  const detalleCierre = !kioscoActivo
    ? undefined
    : `Horario de registro: ${kioscoHoraInicio} a ${kioscoHoraFin} (hora de México).`;

  return (
    <main data-hidratado={hidratado ? 'true' : 'false'} className="mx-auto flex min-h-screen w-full max-w-xl flex-col gap-6 px-3 py-8 sm:max-w-2xl sm:px-6 sm:py-12 lg:max-w-3xl">
      <header className="space-y-2 px-14 text-center sm:px-0">
        <LogoSep />
        <p className="text-sm font-semibold uppercase tracking-wide text-primary">
          {nombreInstitucion}
        </p>
        <h1 className="text-2xl font-bold sm:text-4xl">Registro de asistencia</h1>
      </header>

      {motivoCierre && paso !== 3 && (
        <Card className="border-warning/40 bg-warning/5">
          <CardContent className="space-y-2 py-8 text-center" role="status">
            <h2 className="text-xl font-semibold">Kiosco no disponible</h2>
            <p className="text-foreground/80">{mensajeKiosco(motivoCierre)}</p>
            {detalleCierre && <p className="text-sm text-foreground/60">{detalleCierre}</p>}
          </CardContent>
        </Card>
      )}

      {!motivoCierre && paso === 1 && (
        <Card>
          <CardHeader>
            <h2 className="text-xl font-semibold">Captura tu número de empleado</h2>
          </CardHeader>
          <CardContent>
            <form onSubmit={buscar} className="space-y-5" noValidate>
              <NumeroEmpleadoInput
                valor={numero}
                onChange={setNumero}
                error={error}
                deshabilitado={cargando}
              />
              <Button type="submit" size="lg" className="w-full" disabled={cargando || !numero}>
                {cargando ? 'Buscando...' : 'Siguiente'}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {paso === 2 && empleado && (
        <div className="space-y-4">
          {motivoCierre ? (
            <Card className="border-warning/40 bg-warning/5">
              <CardContent className="space-y-3 py-8 text-center" role="status">
                <p className="text-lg font-semibold">{mensajeKiosco(motivoCierre)}</p>
                {detalleCierre && <p className="text-sm text-foreground/60">{detalleCierre}</p>}
                <Button type="button" size="lg" onClick={reiniciar}>
                  Regresar
                </Button>
              </CardContent>
            </Card>
          ) : (
            <TarjetaConfirmacion
              empleado={empleado}
              yaRegistrada={yaRegistrada}
              horaRegistro={horaRegistro}
              cargando={cargando}
              onConfirmar={registrar}
              onRegresar={reiniciar}
            />
          )}
          {error && (
            <p role="alert" className="text-center font-medium text-danger">
              {error}
            </p>
          )}
        </div>
      )}

      {paso === 3 && resultado && (
        <EstadoResultado
          exito
          titulo="Asistencia registrada"
          detalle={`${resultado.nombreCompleto} · ${fechaAControl(resultado.fecha)} · ${resultado.hora}`}
          onNuevo={reiniciar}
        />
      )}

      <footer className="mt-auto text-center text-xs text-foreground/50">
        <p>
          Tus datos se usan únicamente para registrar la asistencia. Consulta el aviso de
          privacidad con Recursos Humanos.
        </p>
      </footer>
    </main>
  );
}
