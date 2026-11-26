import ExcelJS from 'exceljs';
import {
  extraerCodigoPostal,
  limpiarTexto,
  normalizarCorreo,
  normalizarCURP,
  normalizarCuadrante,
  normalizarEncabezado,
  normalizarFecha,
  normalizarMunicipio,
  normalizarNSS,
  normalizarNombre,
  normalizarNumeroEmpleado,
  normalizarRFC,
  normalizarTelefono,
  normalizarTexto,
  type Normalizado,
} from './normalizadores';

export type CampoImportado =
  | 'numeroEmpleado'
  | 'nombreCompleto'
  | 'puesto'
  | 'direccionArea'
  | 'estado'
  | 'municipio'
  | 'cuadrante'
  | 'fechaContratacion'
  | 'telefono'
  | 'telefonoEmergencia'
  | 'rfc'
  | 'curp'
  | 'nss'
  | 'domicilio'
  | 'codigoPostal'
  | 'correo'
  | 'escolaridad';

export type Clasificacion =
  | 'INVALIDO'
  | 'DUPLICADO_EN_ARCHIVO'
  | 'EXISTENTE'
  | 'CONFLICTO'
  | 'NUEVO';

export interface DatosEmpleadoImportado {
  numeroEmpleado: string | null;
  nombreCompleto: string | null;
  puesto: string | null;
  direccionArea: string | null;
  estado: string | null;
  municipio: string | null;
  cuadrante: number | null;
  fechaContratacion: string | null;
  telefono: string | null;
  telefonoEmergencia: string | null;
  rfc: string | null;
  curp: string | null;
  nss: string | null;
  domicilio: string | null;
  codigoPostal: string | null;
  correo: string | null;
  escolaridad: string | null;
}

export interface FilaNormalizada {
  fila: number;
  datos: DatosEmpleadoImportado;
  advertencias: string[];
}

export interface FilaProcesada extends FilaNormalizada {
  clasificacion: Clasificacion;
  motivo?: string;
}

const ALIASES: Record<CampoImportado, { exactos: string[]; prefijos?: string[] }> = {
  numeroEmpleado: {
    exactos: ['NO. DE EMP.', 'NO DE EMP', 'NUMERO DE EMPLEADO', 'NUM EMPLEADO'],
  },
  nombreCompleto: { exactos: ['NOMBRE', 'NOMBRE COMPLETO'] },
  puesto: { exactos: ['PUESTO'], prefijos: ['PUESTO'] },
  direccionArea: { exactos: ['DIRECCION NACIONAL', 'DIRECCION', 'AREA'] },
  estado: { exactos: ['ESTADO MUNICIPIO ALCALDIA', 'ESTADO'] },
  municipio: { exactos: ['ALCALDIA O MUNICIPIO', 'MUNICIPIO'] },
  cuadrante: { exactos: ['CUADRANTE'] },
  fechaContratacion: { exactos: ['FECHA DE CONTRATACION'] },
  telefono: { exactos: ['TELEFONO'] },
  telefonoEmergencia: { exactos: ['TELEFONO DE EMERGENCIA'] },
  rfc: { exactos: ['RFC'] },
  curp: { exactos: ['CURP'] },
  nss: { exactos: ['NSS'], prefijos: ['NSS'] },
  domicilio: { exactos: ['DOMICILIO'] },
  codigoPostal: { exactos: ['C.P.', 'CP'] },
  correo: { exactos: ['CORREO ELECTRONICO', 'CORREO'] },
  escolaridad: { exactos: [], prefijos: ['ULTIMO GRADO DE ESTUDIOS'] },
};

const ALIASES_NORMALIZADOS = Object.fromEntries(
  Object.entries(ALIASES).map(([campo, alias]) => [
    campo,
    {
      exactos: alias.exactos.map(normalizarEncabezado),
      prefijos: (alias.prefijos ?? []).map(normalizarEncabezado),
    },
  ]),
) as Record<CampoImportado, { exactos: string[]; prefijos: string[] }>;

function valorCelda(fila: ExcelJS.Row, columna: number): unknown {
  const valor = fila.getCell(columna).value as unknown;
  if (valor && typeof valor === 'object') {
    const objeto = valor as { text?: string; result?: unknown; richText?: { text: string }[] };
    if (objeto.text) return objeto.text;
    if (typeof objeto.result !== 'undefined') return objeto.result;
    if (objeto.richText) return objeto.richText.map((t) => t.text).join('');
  }
  return valor;
}

export async function abrirLibro(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const libro = new ExcelJS.Workbook();
  await libro.xlsx.load(buffer as unknown as Parameters<typeof libro.xlsx.load>[0]);
  return libro;
}

export function nombresDeHojas(libro: ExcelJS.Workbook): string[] {
  return libro.worksheets.map((hoja) => hoja.name);
}

export function elegirHoja(libro: ExcelJS.Workbook, solicitada?: string): ExcelJS.Worksheet {
  const nombre = solicitada ?? (libro.worksheets.find((h) => h.name === 'SLP CON VACANTES')?.name ?? libro.worksheets[0]?.name);
  const hoja = nombre ? libro.getWorksheet(nombre) : undefined;
  if (!hoja) throw new Error('No se encontró la hoja solicitada.');
  return hoja;
}

export function detectarEncabezados(hoja: ExcelJS.Worksheet): { fila: number; columnas: Partial<Record<CampoImportado, number>> } {
  let filaEncontrada = -1;
  for (let i = 1; i <= Math.min(10, hoja.rowCount); i += 1) {
    const fila = hoja.getRow(i);
    let encontrado = false;
    fila.eachCell({ includeEmpty: false }, (celda) => {
      if (normalizarEncabezado(celda.value).includes('NO. DE EMP')) encontrado = true;
    });
    if (encontrado) {
      filaEncontrada = i;
      break;
    }
  }
  if (filaEncontrada === -1) {
    throw new Error('No se encontró la columna obligatoria "NO. DE EMP." en las primeras 10 filas.');
  }

  const fila = hoja.getRow(filaEncontrada);
  const encabezados: string[] = [];
  fila.eachCell({ includeEmpty: true }, (celda, numero) => {
    encabezados[numero - 1] = normalizarEncabezado(celda.value);
  });

  const columnas: Partial<Record<CampoImportado, number>> = {};
  for (const [campo, alias] of Object.entries(ALIASES_NORMALIZADOS) as [CampoImportado, { exactos: string[]; prefijos: string[] }][]) {
    const indice = encabezados.findIndex((encabezado) => {
      if (!encabezado) return false;
      if (alias.exactos.includes(encabezado)) return true;
      return alias.prefijos.some((prefijo) => encabezado.startsWith(prefijo));
    });
    if (indice !== -1) columnas[campo] = indice + 1;
  }
  if (!columnas.numeroEmpleado || !columnas.nombreCompleto) {
    throw new Error('Faltan columnas obligatorias: NO. DE EMP. y NOMBRE.');
  }
  return { fila: filaEncontrada, columnas };
}

function agregarAdvertencia(lista: string[], normalizado: Normalizado<unknown>) {
  if (normalizado.advertencia) lista.push(normalizado.advertencia);
}

export function parsearFilas(
  hoja: ExcelJS.Worksheet,
  filaEncabezado: number,
  columnas: Partial<Record<CampoImportado, number>>,
): FilaNormalizada[] {
  const filas: FilaNormalizada[] = [];
  const tomar = (campo: CampoImportado, numeroFila: number) => {
    const columna = columnas[campo];
    return columna ? valorCelda(hoja.getRow(numeroFila), columna) : null;
  };

  for (let i = filaEncabezado + 1; i <= hoja.rowCount; i += 1) {
    const numeroCrudo = tomar('numeroEmpleado', i);
    const textoNumero = limpiarTexto(numeroCrudo).toUpperCase();
    const nombre = normalizarNombre(tomar('nombreCompleto', i));

    // Una fila sin número de empleado asignado, o marcada como VACANTE,
    // se omite por completo: no se importa ni aparece en el reporte.
    if (!textoNumero || textoNumero === 'VACANTE' || nombre.valor === 'VACANTE') continue;

    const numero = normalizarNumeroEmpleado(numeroCrudo);
    const domicilio = normalizarTexto(tomar('domicilio', i));

    const vacio = !numero.valor && !nombre.valor && !domicilio;
    if (vacio) continue;

    const advertencias: string[] = [];
    const cuadrante = normalizarCuadrante(tomar('cuadrante', i));
    const fecha = normalizarFecha(tomar('fechaContratacion', i));
    const telefono = normalizarTelefono(tomar('telefono', i));
    const telefonoEmergencia = normalizarTelefono(tomar('telefonoEmergencia', i));
    const rfc = normalizarRFC(tomar('rfc', i));
    const curp = normalizarCURP(tomar('curp', i));
    const nss = normalizarNSS(tomar('nss', i));
    const correo = normalizarCorreo(tomar('correo', i));
    const municipio = normalizarMunicipio(tomar('municipio', i));
    const codigoPostal = extraerCodigoPostal(domicilio, tomar('codigoPostal', i));

    for (const n of [cuadrante, fecha, telefono, telefonoEmergencia, rfc, curp, nss, correo, municipio, codigoPostal]) {
      agregarAdvertencia(advertencias, n as Normalizado<unknown>);
    }

    filas.push({
      fila: i,
      datos: {
        numeroEmpleado: numero.valor,
        nombreCompleto: nombre.valor,
        puesto: normalizarTexto(tomar('puesto', i)),
        direccionArea: normalizarTexto(tomar('direccionArea', i)),
        estado: normalizarTexto(tomar('estado', i)),
        municipio: municipio.valor,
        cuadrante: cuadrante.valor,
        fechaContratacion: fecha.valor,
        telefono: telefono.valor,
        telefonoEmergencia: telefonoEmergencia.valor,
        rfc: rfc.valor,
        curp: curp.valor,
        nss: nss.valor,
        domicilio,
        codigoPostal: codigoPostal.valor,
        correo: correo.valor,
        escolaridad: normalizarTexto(tomar('escolaridad', i)),
      },
      advertencias: [...new Set(advertencias)],
    });
  }
  return filas;
}

export function clasificarFilas(
  filas: FilaNormalizada[],
  numerosExistentes: Set<string>,
  curpsExistentes: Set<string>,
): FilaProcesada[] {
  const vistos = new Set<string>();
  const curpsVistas = new Set<string>();

  return filas.map((fila) => {
    const { numeroEmpleado, nombreCompleto, curp } = fila.datos;
    let clasificacion: Clasificacion;
    let motivo: string | undefined;

    if (!numeroEmpleado || !nombreCompleto) {
      clasificacion = 'INVALIDO';
      motivo = 'Falta número de empleado o nombre.';
    } else if (vistos.has(numeroEmpleado)) {
      clasificacion = 'DUPLICADO_EN_ARCHIVO';
      motivo = 'El número ya aparece en una fila anterior del archivo.';
    } else if (numerosExistentes.has(numeroEmpleado)) {
      clasificacion = 'EXISTENTE';
    } else if (curp && (curpsExistentes.has(curp) || curpsVistas.has(curp))) {
      clasificacion = 'CONFLICTO';
      motivo = 'La CURP ya pertenece a otro empleado.';
    } else {
      clasificacion = 'NUEVO';
    }

    if (numeroEmpleado) vistos.add(numeroEmpleado);
    if (curp) curpsVistas.add(curp);

    return { ...fila, clasificacion, motivo };
  });
}

export function resumenClasificaciones(filas: FilaProcesada[]) {
  const resumen = {
    totalFilas: filas.length,
    nuevos: 0,
    existentes: 0,
    duplicadosArchivo: 0,
    invalidos: 0,
    conflictos: 0,
  };
  for (const fila of filas) {
    if (fila.clasificacion === 'NUEVO') resumen.nuevos += 1;
    else if (fila.clasificacion === 'EXISTENTE') resumen.existentes += 1;
    else if (fila.clasificacion === 'DUPLICADO_EN_ARCHIVO') resumen.duplicadosArchivo += 1;
    else if (fila.clasificacion === 'INVALIDO') resumen.invalidos += 1;
    else if (fila.clasificacion === 'CONFLICTO') resumen.conflictos += 1;
  }
  return resumen;
}
