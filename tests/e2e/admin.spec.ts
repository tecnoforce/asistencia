import 'dotenv/config';
import { join } from 'node:path';
import { PrismaClient } from '@prisma/client';
import { DateTime } from 'luxon';
import { expect, test } from '@playwright/test';
import { elegirCombobox, esperarHidratacion } from './ayudas';

const prisma = new PrismaClient();

async function limpiarImportacion() {
  await prisma.asistencia.deleteMany({
    where: { empleado: { numeroEmpleado: { in: ['900001', '900002'] } } },
  });
  await prisma.empleado.deleteMany({
    where: { numeroEmpleado: { in: ['900001', '900002'] } },
  });
  await prisma.importacion.deleteMany({ where: { nombreArchivo: 'empleados_prueba.xlsx' } });
}

test.beforeEach(async () => {
  await limpiarImportacion();
});

test.afterAll(async () => {
  await limpiarImportacion();
  await prisma.$disconnect();
});

test('acceso a /admin sin sesión redirige al login', async ({ page }) => {
  await page.goto('/admin');
  await expect(page).toHaveURL(/\/admin\/login/);
  await esperarHidratacion(page);
  await expect(page.getByRole('heading', { name: 'Acceso a Recursos Humanos' })).toBeVisible();
});

test('login, importación de Excel y empleados visibles', async ({ page }) => {
  await page.goto('/admin/login');
  await esperarHidratacion(page);
  await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
  await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/importar');
  await esperarHidratacion(page);
  await page.locator('#archivo').setInputFiles(
    join(process.cwd(), 'tests', 'fixtures', 'empleados_prueba.xlsx'),
  );
  await page.getByRole('button', { name: 'Simular importación' }).click();

  await expect(page.getByRole('heading', { name: 'Resultado de la simulación' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Importar \d+ empleados nuevos/ })).toBeVisible();
  await page.getByRole('button', { name: /Importar \d+ empleados nuevos/ }).click();
  await expect(page.getByText(/Se insertaron \d+ empleados nuevos/)).toBeVisible();

  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar reporte' }).click();
  expect((await descarga).suggestedFilename()).toBe('resultado_importacion.xlsx');

  await page.goto('/admin/empleados?q=900001');
  await expect(page.getByText('ANA FICTICIA PRUEBA')).toBeVisible();
});

test('reporte R1 por rango y descarga de Excel', async ({ page }) => {
  await page.goto('/admin/login');
  await esperarHidratacion(page);
  await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
  await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  await page.goto('/admin/reportes');
  await esperarHidratacion(page);
  const hoy = DateTime.now().setZone('America/Mexico_City').toFormat('dd/MM/yyyy');
  await page.locator('#fecha-inicio').fill(hoy);
  await page.locator('#fecha-fin').fill(hoy);
  await expect(page.locator('#fecha-inicio')).toHaveValue(hoy);
  await expect(page.locator('#fecha-fin')).toHaveValue(hoy);
  await page.getByRole('button', { name: 'Generar' }).click();
  await expect(page.getByRole('heading', { name: 'asistencias_por_rango' })).toBeVisible();

  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Descargar Excel' }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toBe('asistencias_por_rango.xlsx');
});

test('registro manual busca empleado por número y por nombre', async ({ page }) => {
  const numero = '910123';
  const nombre = 'JOSÉ FICTICIO MANUAL';
  const motivo = 'Prueba de búsqueda manual';
  await prisma.empleado.deleteMany({ where: { numeroEmpleado: numero } });
  await prisma.empleado.create({ data: { numeroEmpleado: numero, nombreCompleto: nombre } });

  try {
    const respuestaLogin = await page.request.post('/api/admin/auth/login', {
      data: {
        email: process.env.ADMIN_EMAIL ?? 'admin@example.com',
        password: process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123',
      },
    });
    expect(respuestaLogin.ok()).toBeTruthy();

    await page.goto('/admin/asistencias');
    await expect(page).toHaveURL(/\/admin\/asistencias/);
    await esperarHidratacion(page);

    const buscador = page.locator('#empleado-busqueda');
    const lista = page.getByRole('listbox', { name: 'Empleados' });
    const opcion = lista.getByRole('option', { name: `${numero} · ${nombre}` });
    await expect(page.getByRole('button', { name: 'Registrar asistencia' })).toBeDisabled();

    await buscador.fill(numero);
    await expect(opcion).toBeVisible();
    await opcion.click();
    await expect(buscador).toHaveValue(`${numero} · ${nombre}`);

    await page.getByLabel('Motivo (obligatorio)').fill(motivo);
    await page.getByRole('button', { name: 'Registrar asistencia' }).click();
    await expect(page.getByRole('status')).toHaveText('Asistencia registrada correctamente.');

    const registro = await prisma.asistencia.findFirst({
      where: { empleado: { numeroEmpleado: numero }, observacion: motivo },
    });
    expect(registro).not.toBeNull();

    await buscador.fill('ficticio manual');
    await expect(opcion).toBeVisible();
  } finally {
    await prisma.asistencia.deleteMany({ where: { empleado: { numeroEmpleado: numero } } });
    await prisma.empleado.deleteMany({ where: { numeroEmpleado: numero } });
  }
});

test('reportes resaltan solo la columna Estatus con retardos y faltas', async ({ page }) => {
  const zona = 'America/Mexico_City';
  const hoyISO = DateTime.now().setZone(zona).toISODate()!;
  let laborable = DateTime.now().setZone(zona).minus({ days: 1 });
  while (laborable.weekday > 5) laborable = laborable.minus({ days: 1 });
  const laborableISO = laborable.toISODate()!;

  const prefijo = test.info().project.name === 'mobile-chromium' ? '921' : '920';
  const numeroRetardo = `${prefijo}001`;
  const numeroFalta = `${prefijo}002`;
  const numeros = [numeroRetardo, numeroFalta];

  await prisma.asistencia.deleteMany({ where: { empleado: { numeroEmpleado: { in: numeros } } } });
  await prisma.empleado.deleteMany({ where: { numeroEmpleado: { in: numeros } } });
  const empleadoRetardo = await prisma.empleado.create({
    data: { numeroEmpleado: numeroRetardo, nombreCompleto: 'RETARDO COLOR PRUEBA' },
  });
  await prisma.empleado.create({
    data: { numeroEmpleado: numeroFalta, nombreCompleto: 'FALTA COLOR PRUEBA' },
  });
  const horaRetardo = new Date('1970-01-01T23:59:00.000Z');
  await prisma.asistencia.create({
    data: { empleadoId: empleadoRetardo.id, fecha: new Date(`${hoyISO}T00:00:00.000Z`), hora: horaRetardo },
  });
  await prisma.asistencia.create({
    data: { empleadoId: empleadoRetardo.id, fecha: new Date(`${laborableISO}T00:00:00.000Z`), hora: horaRetardo },
  });

  try {
    await page.goto('/admin/login');
    await esperarHidratacion(page);
    await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
    await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.goto('/admin/reportes');
    await esperarHidratacion(page);

    const visible = (iso: string) => DateTime.fromISO(iso, { zone: zona }).toFormat('dd/MM/yyyy');

    // R7: solo la celda de Estatus se resalta.
    await page.locator('#fecha-inicio').fill(visible(hoyISO));
    await page.locator('#fecha-fin').fill(visible(hoyISO));
    await elegirCombobox(page, 'tipo-reporte', 'r7');
    await page.getByRole('button', { name: 'Generar' }).click();
    await expect(page.getByRole('heading', { name: 'asistencia_del_dia' })).toBeVisible();
    const filaRetardo = page.locator('tbody tr').filter({ hasText: numeroRetardo });
    await expect(filaRetardo.locator('td[data-estado="retardo"]')).toHaveText('Retardo');
    await expect(filaRetardo.locator('td[data-estado="retardo"]')).toHaveClass(/text-warning/);
    await expect(filaRetardo.locator('td[data-estado="retardo"]')).not.toHaveClass(/bg-/);
    await expect(filaRetardo.locator('td[data-estado]')).toHaveCount(1);
    await expect(filaRetardo.locator('td:not([data-estado])')).toHaveCount(4);
    const filaFalta = page.locator('tbody tr').filter({ hasText: numeroFalta });
    await expect(filaFalta.locator('td[data-estado="falta"]')).toHaveText('Falta');
    await expect(filaFalta.locator('td[data-estado="falta"]')).toHaveClass(/text-danger/);
    await expect(filaFalta.locator('td[data-estado="falta"]')).not.toHaveClass(/bg-/);
    await expect(filaFalta.locator('td[data-estado]')).toHaveCount(1);

    // R1: idem, únicamente la columna Estatus.
    await page.locator('#fecha-inicio').fill(visible(laborableISO));
    await page.locator('#fecha-fin').fill(visible(laborableISO));
    await elegirCombobox(page, 'tipo-reporte', 'r1');
    await page.getByRole('button', { name: 'Generar' }).click();
    await expect(page.getByRole('heading', { name: 'asistencias_por_rango' })).toBeVisible();
    const filaR1 = page.locator('tbody tr').filter({ hasText: numeroRetardo });
    await expect(filaR1.locator('td[data-estado="retardo"]')).toHaveText('Retardo');
    await expect(filaR1.locator('td[data-estado]')).toHaveCount(1);
    await expect(filaR1.locator('td:not([data-estado])')).toHaveCount(7);

    // R3, R4 y R5 no tienen columna Estatus: no debe haber ningún resaltado.
    for (const [tipo, nombre] of [
      ['r4', 'retardos_por_rango'],
      ['r3', 'faltas_por_rango'],
      ['r5', 'matriz_asistencia'],
    ] as const) {
      await elegirCombobox(page, 'tipo-reporte', tipo);
      await page.getByRole('button', { name: 'Generar' }).click();
      await expect(page.getByRole('heading', { name: nombre })).toBeVisible();
      await expect(page.locator('tbody td[data-estado]')).toHaveCount(0);
    }
  } finally {
    await prisma.asistencia.deleteMany({ where: { empleado: { numeroEmpleado: { in: numeros } } } });
    await prisma.empleado.deleteMany({ where: { numeroEmpleado: { in: numeros } } });
  }
});

test('las columnas ordenan ascendente, descendente y restauran el orden original', async ({ page }) => {
  const zona = 'America/Mexico_City';
  const hoyISO = DateTime.now().setZone(zona).toISODate()!;
  let laborable = DateTime.now().setZone(zona).minus({ days: 1 });
  while (laborable.weekday > 5) laborable = laborable.minus({ days: 1 });
  const laborableISO = laborable.toISODate()!;
  const visible = (iso: string) => DateTime.fromISO(iso, { zone: zona }).toFormat('dd/MM/yyyy');

  const prefijo = test.info().project.name === 'mobile-chromium' ? '942' : '941';
  const numeroRetardo = `${prefijo}001`;
  const numeroPuntual = `${prefijo}002`;
  const numeroFalta = `${prefijo}003`;
  const numeros = [numeroRetardo, numeroPuntual, numeroFalta];

  await prisma.asistencia.deleteMany({ where: { empleado: { numeroEmpleado: { in: numeros } } } });
  await prisma.empleado.deleteMany({ where: { numeroEmpleado: { in: numeros } } });
  const [empleadoRetardo, empleadoPuntual] = await Promise.all([
    prisma.empleado.create({
      data: { numeroEmpleado: numeroRetardo, nombreCompleto: 'ZZZ ORDEN PRUEBA' },
    }),
    prisma.empleado.create({
      data: { numeroEmpleado: numeroPuntual, nombreCompleto: 'AAA ORDEN PRUEBA' },
    }),
  ]);
  await prisma.empleado.create({
    data: { numeroEmpleado: numeroFalta, nombreCompleto: 'MMM ORDEN PRUEBA' },
  });
  await prisma.asistencia.create({
    data: {
      empleadoId: empleadoRetardo.id,
      fecha: new Date(`${hoyISO}T00:00:00.000Z`),
      hora: new Date('1970-01-01T23:59:00.000Z'),
    },
  });
  await prisma.asistencia.create({
    data: {
      empleadoId: empleadoPuntual.id,
      fecha: new Date(`${hoyISO}T00:00:00.000Z`),
      hora: new Date('1970-01-01T09:00:00.000Z'),
    },
  });
  await prisma.asistencia.create({
    data: {
      empleadoId: empleadoPuntual.id,
      fecha: new Date(`${laborableISO}T00:00:00.000Z`),
      hora: new Date('1970-01-01T10:00:00.000Z'),
    },
  });

  try {
    await page.goto('/admin/login');
    await esperarHidratacion(page);
    await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
    await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.goto('/admin/reportes');
    await esperarHidratacion(page);
    await page.locator('#fecha-inicio').fill(visible(hoyISO));
    await page.locator('#fecha-fin').fill(visible(hoyISO));
    await elegirCombobox(page, 'tipo-reporte', 'r7');
    await page.getByRole('button', { name: 'Generar' }).click();
    await expect(page.getByRole('heading', { name: 'asistencia_del_dia' })).toBeVisible();

    const posiciones = async () => {
      const textos = await page.locator('tbody tr').allInnerTexts();
      const indices = numeros.map((numero) => textos.findIndex((texto) => texto.includes(numero)));
      const ordenados = [...indices].sort((a, b) => a - b);
      return indices.map((indice) => ordenados.indexOf(indice));
    };
    const thNumero = page.locator('th[data-orden]').first();
    const botonNumero = page.getByRole('button', { name: /Ordenar por Número/ });

    // Orden original del reporte (por nombre): ZZZ, AAA, MMM.
    expect(await posiciones()).toEqual([2, 0, 1]);

    await botonNumero.click();
    await expect(thNumero).toHaveAttribute('data-orden', 'asc');
    await expect(thNumero).toHaveAttribute('aria-sort', 'ascending');
    await expect.poll(posiciones).toEqual([0, 1, 2]);

    await botonNumero.click();
    await expect(thNumero).toHaveAttribute('data-orden', 'desc');
    await expect(thNumero).toHaveAttribute('aria-sort', 'descending');
    await expect.poll(posiciones).toEqual([2, 1, 0]);

    // El color del Estatus sigue a su fila aunque el orden cambie.
    await expect(
      page.locator('tbody tr').filter({ hasText: numeroFalta }).locator('td[data-estado="falta"]'),
    ).toHaveText('Falta');
    await expect(
      page.locator('tbody tr').filter({ hasText: numeroRetardo }).locator('td[data-estado="retardo"]'),
    ).toHaveText('Retardo');

    await botonNumero.click();
    await expect(thNumero).toHaveAttribute('data-orden', 'none');
    expect(await posiciones()).toEqual([2, 0, 1]);

    // R1: el orden de Fecha es cronológico aunque el texto dd/mm/aaaa no lo sería.
    await elegirCombobox(page, 'empleado-reporte', String(empleadoPuntual.id));
    await page.locator('#fecha-inicio').fill(visible(laborableISO));
    await page.locator('#fecha-fin').fill(visible(hoyISO));
    await elegirCombobox(page, 'tipo-reporte', 'r1');
    await page.getByRole('button', { name: 'Generar' }).click();
    await expect(page.getByRole('heading', { name: 'asistencias_por_rango' })).toBeVisible();

    const thFecha = page.locator('th[data-orden]').first();
    await expect(thFecha).toHaveAttribute('data-orden', 'none');
    await thFecha.getByRole('button').click();
    await expect(thFecha).toHaveAttribute('aria-sort', 'ascending');
    expect(await page.locator('tbody tr td:first-child').allInnerTexts()).toEqual([
      visible(laborableISO),
      visible(hoyISO),
    ]);

    await thFecha.getByRole('button').click();
    await expect(thFecha).toHaveAttribute('aria-sort', 'descending');
    expect(await page.locator('tbody tr td:first-child').allInnerTexts()).toEqual([
      visible(hoyISO),
      visible(laborableISO),
    ]);

    // El orden también está habilitado fuera de reportes.
    await page.goto('/admin/empleados');
    await expect(page.getByRole('button', { name: /Ordenar por Número/ }).first()).toBeVisible();
  } finally {
    await prisma.asistencia.deleteMany({ where: { empleado: { numeroEmpleado: { in: numeros } } } });
    await prisma.empleado.deleteMany({ where: { numeroEmpleado: { in: numeros } } });
  }
});

test('la barra filtra por puesto, área y cuadrante desde desplegables', async ({ page }) => {
  const sufijo = test.info().project.name === 'mobile-chromium' ? '944' : '943';
  const numeroObjetivo = `94${sufijo.slice(-1)}001`;
  const numeroOtro = `94${sufijo.slice(-1)}002`;
  const numeros = [numeroObjetivo, numeroOtro];
  const puesto = `PUESTO FILTRO ${sufijo}`;
  const area = `AREA FILTRO ${sufijo}`;
  const cuadrante = test.info().project.name === 'mobile-chromium' ? 44 : 43;
  const otroPuesto = `OTRO PUESTO ${sufijo}`;
  const otraArea = `OTRA AREA ${sufijo}`;

  await prisma.empleado.deleteMany({ where: { numeroEmpleado: { in: numeros } } });
  await prisma.empleado.create({
    data: {
      numeroEmpleado: numeroObjetivo,
      nombreCompleto: `OBJETIVO FILTRO ${sufijo}`,
      puesto,
      direccionArea: area,
      cuadrante,
    },
  });
  await prisma.empleado.create({
    data: {
      numeroEmpleado: numeroOtro,
      nombreCompleto: `OTRO FILTRO ${sufijo}`,
      puesto: otroPuesto,
      direccionArea: otraArea,
      cuadrante: cuadrante + 1,
    },
  });

  try {
    await page.goto('/admin/login');
    await esperarHidratacion(page);
    await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
    await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/admin$/);

    const filtros = page.locator('form').first();
    const tabla = page.locator('table').first();
    const verificarFiltro = async (id: string, valor: string, parametro: string) => {
      await elegirCombobox(page, 'puesto', id === 'puesto' ? valor : '');
      await elegirCombobox(page, 'direccionArea', id === 'direccionArea' ? valor : '');
      await elegirCombobox(page, 'cuadrante', id === 'cuadrante' ? valor : '');
      await filtros.getByRole('button', { name: 'Filtrar' }).click();
      await expect(page).toHaveURL(new RegExp(`${parametro}=`));
      await expect(tabla.locator('tbody tr')).toHaveCount(1);
      await expect(tabla.locator('tbody')).toContainText(numeroObjetivo);
      await expect(tabla.locator('tbody')).not.toContainText(numeroOtro);
    };

    await page.goto('/admin/empleados');
    await filtros.waitFor();
    await verificarFiltro('puesto', puesto, 'puesto');
    await verificarFiltro('direccionArea', area, 'direccionArea');
    await verificarFiltro('cuadrante', String(cuadrante), 'cuadrante');
  } finally {
    await prisma.empleado.deleteMany({ where: { numeroEmpleado: { in: numeros } } });
  }
});

test('los combobox filtran al escribir y Buscar aplica sin dar clic en Filtrar', async ({ page }) => {
  const prefijo = test.info().project.name === 'mobile-chromium' ? '946' : '945';
  const numero = `${prefijo}001`;
  const puesto = `PUESTO AUTO ${prefijo}`;
  await prisma.empleado.deleteMany({ where: { numeroEmpleado: numero } });
  await prisma.empleado.create({
    data: { numeroEmpleado: numero, nombreCompleto: `AUTO BUSCAR ${prefijo}`, puesto },
  });

  try {
    await page.goto('/admin/login');
    await esperarHidratacion(page);
    await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
    await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
    await page.getByRole('button', { name: 'Iniciar sesión' }).click();
    await expect(page).toHaveURL(/\/admin$/);

    await page.goto('/admin/empleados');
    const controlPuesto = page.locator('#puesto').first();
    await controlPuesto.waitFor();

    await controlPuesto.click();
    await controlPuesto.fill(`puesto auto ${prefijo}`);
    await expect(page.locator('[role="option"]')).toHaveCount(1);
    await expect(page.locator('[role="option"]')).toHaveText(puesto);
    await controlPuesto.press('Enter');
    await expect(page.locator('input[name="puesto"]').first()).toHaveValue(puesto);
    await expect(controlPuesto).toHaveValue(puesto);

    await controlPuesto.click();
    await controlPuesto.fill('zzzzz');
    await expect(page.getByText('Sin resultados')).toBeVisible();
    await controlPuesto.press('Escape');
    await expect(page.locator('[role="listbox"]')).toHaveCount(0);

    await page.locator('#q').first().fill(numero);
    await expect(page).toHaveURL(new RegExp(`q=${numero}`));
    await expect(page.locator('table tbody tr')).toHaveCount(1);
    await expect(page.locator('table tbody tr')).toContainText(numero);
  } finally {
    await prisma.empleado.deleteMany({ where: { numeroEmpleado: numero } });
  }
});

test('todos los combobox del panel filtran opciones al escribir', async ({ page }) => {
  await page.goto('/admin/login');
  await esperarHidratacion(page);
  await page.getByLabel('Correo electrónico').fill(process.env.ADMIN_EMAIL ?? 'admin@example.com');
  await page.locator('#password').fill(process.env.ADMIN_PASSWORD ?? 'CambiaEstaContrasena123');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page).toHaveURL(/\/admin$/);

  const revisar = async (url: string, id: string, texto: string, esperado: string) => {
    await page.goto(url);
    const control = page.locator(`#${id}`).first();
    await control.waitFor();
    await control.click();
    await control.fill(texto);
    await expect(page.locator('[role="option"]')).toHaveCount(1);
    await expect(page.locator('[role="option"]')).toHaveText(esperado);
    await control.press('Escape');
  };

  await revisar('/admin/usuarios', 'usu-rol', 'cons', 'CONSULTA');
  await revisar('/admin/incidencias', 'inc-tipo', 'vaca', 'VACACIONES');
  await revisar('/admin/importar', 'hoja', 'detect', 'Detectar automáticamente');
  await revisar('/admin/asistencias', 'origen', 'kios', 'Kiosco');
  await revisar('/admin/empleados', 'estatus', 'baj', 'Baja');
});
