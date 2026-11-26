import { NextResponse } from 'next/server';
import { requerirRol } from '@/lib/auth';
import { AppError } from '@/lib/errores';
import { respuestaError, validarOrigin } from '@/lib/http';
import { simularImportacion } from '@/lib/servicios/importaciones';

const MAXIMO = 5 * 1024 * 1024;

export async function POST(request: Request) {
  try {
    validarOrigin(request);
    const sesion = await requerirRol('ADMIN', 'RH');
    const forma = await request.formData();
    const archivo = forma.get('archivo');
    const hoja = typeof forma.get('hoja') === 'string' ? (forma.get('hoja') as string) : undefined;

    if (!(archivo instanceof File) || archivo.size === 0) {
      throw new AppError('ARCHIVO_INVALIDO', 'Selecciona un archivo .xlsx.');
    }
    if (!archivo.name.toLowerCase().endsWith('.xlsx')) {
      throw new AppError('ARCHIVO_INVALIDO', 'Solo se aceptan archivos .xlsx.');
    }
    if (archivo.size > MAXIMO) {
      throw new AppError('ARCHIVO_INVALIDO', 'El archivo no debe superar 5 MB.');
    }
    const buffer = Buffer.from(await archivo.arrayBuffer());
    if (buffer.subarray(0, 2).toString() !== 'PK') {
      throw new AppError('ARCHIVO_INVALIDO', 'El archivo no es un .xlsx válido.');
    }
    const resultado = await simularImportacion(
      buffer,
      archivo.name,
      hoja,
      Number(sesion.sub),
    );
    return NextResponse.json(resultado, { status: 201 });
  } catch (error) {
    return respuestaError(error);
  }
}
