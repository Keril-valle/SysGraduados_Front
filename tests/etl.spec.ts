import { expect, test, type Page } from '@playwright/test'

const resumen = {
  id_lote: 42,
  estado: 'procesado',
  leidas: 120,
  nuevas: 80,
  vinculadas: 30,
  pendientes: 2,
  rechazadas: 8,
  sin_procesar: 0,
}

const conciliacion = [
  { anio: 2022, grado: 'Bachillerato', filasExcel: 50, rechazadas: 3, titulacionesVigentes: 47, referenciaOds: 49, diferenciaOdsExcel: -2 },
  { anio: 2022, grado: 'Licenciatura', filasExcel: 20, rechazadas: 1, titulacionesVigentes: 19, referenciaOds: null, diferenciaOdsExcel: null },
  { anio: 2023, grado: 'Bachillerato', filasExcel: 50, rechazadas: 4, titulacionesVigentes: 46, referenciaOds: 44, diferenciaOdsExcel: 2 },
]

async function simular(page: Page, opciones: { estado?: number; mensaje?: string } = {}) {
  await page.route('**/api/auth/sesion', route => route.fulfill({
    json: { idUsuario: 1, usuario: 'admin@example.test', rol: 'Admin' },
  }))
  await page.route('**/api/auth/csrf', route => route.fulfill({ json: { token: 'prueba' } }))
  let importaciones = 0
  await page.route('**/api/importaciones/**', async route => {
    const url = new URL(route.request().url())
    if (url.pathname.endsWith('/conciliacion')) return route.fulfill({ json: conciliacion })
    if (url.pathname.endsWith('/incidencias.xlsx')) return route.fulfill({
      status: 200,
      contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      headers: { 'content-disposition': 'attachment; filename="incidencias-lote-42.xlsx"' },
      body: Buffer.from('xlsx'),
    })
    if (opciones.estado) return route.fulfill({
      status: opciones.estado,
      json: { error: opciones.mensaje ?? 'No se pudo procesar el archivo.' },
    })
    importaciones += 1
    expect(route.request().method()).toBe('POST')
    expect(route.request().headers()['content-type']).toContain('multipart/form-data')
    expect(route.request().postDataBuffer()?.toString('latin1')).toContain('titulaciones.xlsx')
    return route.fulfill({ status: 201, json: resumen })
  })
  return { contarImportaciones: () => importaciones }
}

async function elegirExcel(page: Page, nombre = 'titulaciones.xlsx') {
  await page.locator('input[type=file]').setInputFiles({
    name: nombre,
    mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    buffer: Buffer.from('contenido'),
  })
}

for (const ancho of [390, 1280]) test('La importación del Excel muestra el lote y su conciliación a ' + ancho, async ({ page }, info) => {
  await page.setViewportSize({ width: ancho, height: 900 })
  const { contarImportaciones } = await simular(page)
  await page.goto('/admin/etl')

  await expect(page.getByRole('heading', { name: 'Importación de graduados' })).toBeVisible()
  const navegacion = page.getByRole('navigation', { name: 'Menú del panel administrativo' })
  await expect(navegacion.getByRole('link', { name: 'Importar Excel' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('heading', { name: 'Seleccioná el archivo' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Procesar archivo' })).toBeDisabled()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(ancho)
  await page.screenshot({ path: info.outputPath('etl-inicial-' + ancho + '.png'), animations: 'disabled' })

  await elegirExcel(page)
  await expect(page.locator('.archivo-etl-nombre')).toHaveText('titulaciones.xlsx')
  await expect(page.getByText('Listo para procesar')).toBeVisible()
  await page.getByRole('button', { name: 'Procesar archivo' }).click()

  await expect(page.getByRole('heading', { name: 'Resultado de la importación' })).toBeFocused()
  await expect(page.getByText('Procesado con pendientes')).toBeVisible()
  await expect(page.locator('.aviso-diploma[data-tipo="aviso"]')).toContainText('Lote importado')
  await expect(page.locator('.aviso-diploma[data-tipo="aviso"]')).toContainText('2 pendientes, 8 rechazadas')
  await expect(page.locator('.etl-cifras')).toContainText('120')
  await expect(page.locator('.etl-cifras')).toContainText('8')
  await expect(page.locator('.etl-cifras')).toContainText('2')
  await expect(page.getByText('2 coincidencias quedaron pendientes de revisión')).toBeVisible()

  const tabla = page.getByRole('table', { name: /Conciliación de filas/ })
  await expect(tabla).toBeVisible()
  await expect(tabla.getByRole('rowheader', { name: '2022' })).toHaveCount(1)
  await expect(tabla.getByRole('rowheader', { name: 'Bachillerato' })).toHaveCount(2)
  await expect(tabla.getByRole('rowheader', { name: 'Bachillerato' }).first()).toBeVisible()
  await expect(tabla.getByRole('cell', { name: '+2' })).toBeVisible()
  await expect(tabla.getByRole('cell', { name: '-2' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(ancho)

  const descarga = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Descargar incidencias' }).click()
  expect((await descarga).suggestedFilename()).toBe('incidencias-lote-42.xlsx')
  expect(contarImportaciones()).toBe(1)

  const aviso = page.locator('.aviso-diploma')
  await aviso.getByRole('button', { name: 'Cerrar aviso' }).click()
  await expect(aviso).toHaveCount(0)
  await page.screenshot({ path: info.outputPath('etl-resultado-' + ancho + '.png'), fullPage: true, animations: 'disabled' })
})

test('La importación rechaza archivos que no son XLSX antes de enviarlos', async ({ page }) => {
  const { contarImportaciones } = await simular(page)
  await page.goto('/admin/etl')
  await elegirExcel(page, 'graduados.csv')

  await expect(page.getByRole('alert')).toContainText('extensión .xlsx')
  await expect(page.locator('.aviso-diploma[data-tipo="aviso"]')).toContainText('Formato no admitido')
  await expect(page.getByRole('button', { name: 'Procesar archivo' })).toBeDisabled()
  expect(contarImportaciones()).toBe(0)
})

test('La importación muestra el motivo del backend y conserva el archivo', async ({ page }) => {
  await simular(page, { estado: 400, mensaje: 'Falta la hoja Exportar Hoja de Trabajo.' })
  await page.goto('/admin/etl')
  await elegirExcel(page)
  await page.getByRole('button', { name: 'Procesar archivo' }).click()

  await expect(page.getByRole('alert')).toContainText('Falta la hoja Exportar Hoja de Trabajo.')
  await expect(page.locator('.aviso-diploma[data-tipo="error"]')).toContainText('No se importó el archivo')
  await expect(page.locator('.archivo-etl-nombre')).toHaveText('titulaciones.xlsx')
  await expect(page.getByRole('button', { name: 'Procesar archivo' })).toBeEnabled()
})

test('La importación cierra el panel cuando la sesión vence', async ({ page }) => {
  await simular(page, { estado: 401 })
  await page.goto('/admin/etl')
  await elegirExcel(page)
  await page.getByRole('button', { name: 'Procesar archivo' }).click()

  await expect(page.getByRole('status')).toContainText('Iniciá sesión con una cuenta Admin')
  await expect(page.getByRole('link', { name: 'Iniciar sesión' })).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Importación de graduados' })).toBeVisible()
})
