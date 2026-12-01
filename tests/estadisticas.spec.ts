import { expect, test, type Locator } from '@playwright/test'

async function elegir(seccion: Locator, campo: string, opcion: string) {
  await seccion.getByRole('button', { name: campo, exact: true }).click()
  await seccion.getByRole('group', { name: 'Opciones de ' + campo }).getByRole('button', { name: opcion, exact: true }).click()
}

function grupo(clave: string, etiqueta: string, personasGraduadas: number, titulaciones: number) {
  return { clave, etiqueta, personasGraduadas, titulaciones }
}

test.beforeEach(async ({ page }) => {
  const datos: Record<string, unknown> = {
    resumen: { personasGraduadas: 2110, titulaciones: 2630 },
    anio: [grupo('2022','2022',900,1020), grupo('2026','2026',1210,1610)],
    carrera: [grupo('17','Pedagogía',100,130)],
    campus: [grupo('1601','Liberia',1266,1800), grupo('1602','Nicoya',844,830)],
    sexo: [grupo('F','F',1266,1800), grupo('M','M',844,830)],
    grado: [grupo('1','Bachillerato',1200,1300), grupo('2','Licenciatura',900,1010)],
    titulo: [grupo('21','Ingeniería Hidrológica',30,34)],
    pais: [grupo('CR','Costa Rica',1210,1610)],
    'anio-grado': [{ claveFila: '2026', etiquetaFila: '2026', claveColumna: '1', etiquetaColumna: 'Bachillerato', titulaciones: 34 }],
    'campus-sexo': [{ claveFila: '1602', etiquetaFila: 'Nicoya', claveColumna: 'F', etiquetaColumna: 'F', titulaciones: 12 }],
    'carrera-campus': [{ claveFila: '17', etiquetaFila: 'Pedagogía', claveColumna: '1602', etiquetaColumna: 'Nicoya', titulaciones: 8 }],
    'personas-por-titulaciones': [{ titulacionesPorPersona: 2, personasGraduadas: 34 }],
    'comparacion-anual': {
      inicioActual: '2026-04-01', inicioAnterior: '2025-04-01',
      corteActual: '2026-06-29', corteAnterior: '2025-06-29',
      actual: { personasGraduadas: 20, titulaciones: 24 }, anterior: { personasGraduadas: 0, titulaciones: 0 },
      cambioPersonas: { diferencia: 20, porcentaje: null }, cambioTitulaciones: { diferencia: 24, porcentaje: null },
    },
  }
  await page.route('**/api/estadisticas/**', route => {
    const ruta = new URL(route.request().url()).pathname.split('/').pop()!
    return route.fulfill({ json: datos[ruta] })
  })
})

test('El resumen cuenta al entrar y respeta movimiento reducido', async ({ page }) => {
  let solicitudesResumen = 0
  page.on('request', request => {
    if (new URL(request.url()).pathname === '/api/estadisticas/resumen') solicitudesResumen++
  })
  await page.goto('/')
  const resumen = page.getByRole('article', { name: 'Resumen histórico' })
  const cifras = resumen.locator('dd [aria-hidden]')
  await expect(cifras).toHaveText(['0', '0'])
  await expect(resumen).toHaveCSS('opacity', '0')
  await expect(resumen).toHaveCSS('transform', 'matrix(1, 0, 0, 1, 0, 34)')
  await resumen.scrollIntoViewIfNeeded()
  await expect.poll(async () => {
    const n = Number((await cifras.first().innerText()).replace(/\D/g, ''))
    return n > 0 && n < 2110
  }).toBe(true)
  const finales = await resumen.locator('.total-accesible').allTextContents()
  await expect(cifras).toHaveText(finales)
  expect(solicitudesResumen).toBe(1)
  await expect(resumen).toHaveCSS('opacity', '1')
  await expect(resumen).toHaveCSS('transform', 'none')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(resumen).toHaveCSS('transform', 'none')
  await expect(cifras).toHaveText(finales)
})

for (const width of [360, 1440]) {
  test('Estadísticas al desplazarse a ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 850 })
    await page.goto('/')
    const graficos = page.locator('.lamina').filter({ has: page.getByRole('heading', {
      name: /^(Títulos por año|Graduación por sede|Distribución por género|Evolución de personas y títulos|Títulos por grado)$/,
    }) })
    await expect(graficos).toHaveCount(5)
    const vertical = graficos.nth(0).locator('.valor').last()
    const horizontal = graficos.nth(4).locator('.ranking strong').last()
    await expect(vertical).toHaveCSS('opacity', '0')
    await expect(horizontal).toHaveCSS('opacity', '1')
    let reveladas = 0
    for (const grafico of await graficos.all()) {
      await grafico.scrollIntoViewIfNeeded()
      await expect(grafico).toHaveAttribute('data-visible', 'true')
      await expect(grafico).toHaveCSS('opacity', '1')
      reveladas++
      if (reveladas === 1) {
        await expect(vertical).toHaveCSS('opacity', '0')
        await grafico.locator('.columna').last().hover()
        await expect(vertical).toHaveCSS('opacity', '1')
        await expect(grafico.locator('.valor').first()).toHaveCSS('opacity', '0')
        await page.mouse.move(0, 0)
        await expect(vertical).toHaveCSS('opacity', '0')
      }
      if (reveladas === 5) await expect(horizontal).toHaveCSS('opacity', '1')
      await expect(graficos.and(page.locator('[data-visible="true"]'))).toHaveCount(reveladas)
    }
    const detalle = graficos.nth(3).locator('.detalle-anual')
    await expect(detalle).toHaveCSS('opacity', '0')
    const bandas = graficos.nth(3).locator('.banda-anual')
    await bandas.first().hover()
    await expect(detalle).toHaveCSS('opacity', '1')
    await expect(detalle).toContainText('Cohorte 2022')
    await bandas.last().hover()
    await expect(detalle).toContainText('Cohorte 2026')
    await page.mouse.move(0, 0)
    await expect(detalle).toHaveCSS('opacity', '0')
    await expect(graficos.nth(3).locator('.areas-anuales polygon')).toHaveCount(2)
    await graficos.first().scrollIntoViewIfNeeded()
    await expect(graficos.first()).toHaveAttribute('data-visible', 'true')
    await expect(graficos.last()).toHaveAttribute('data-visible', 'true')
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.reload()
    await expect(graficos.last()).toHaveCSS('opacity', '1')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.locator('.anuario').screenshot({ path: info.outputPath('estadisticas.png') })
  })
}

test('El reparto dibuja sus sectores al entrar', async ({ page }, info) => {
  await page.setViewportSize({ width: 1440, height: 850 })
  await page.goto('/')
  const reparto = page.locator('.reparto')
  await reparto.scrollIntoViewIfNeeded()
  await expect(reparto.locator('.sector')).toHaveCount(2)
  await expect(reparto.locator('.centro')).toHaveCSS('opacity', '1')
  await expect.poll(async () => {
    const valor = await reparto.locator('.sector').first().evaluate(el => getComputedStyle(el).strokeDashoffset)
    return parseFloat(valor)
  }).toBe(0)
  await reparto.screenshot({ path: info.outputPath('reparto.png') })
  const anillo = reparto.locator('svg')
  const caja = await anillo.boundingBox()
  if (!caja) throw new Error('El anillo debe estar visible')
  for (const [fraccion, nombre] of [[0.875, 'Femenino'], [0.125, 'Masculino']] as const) {
    await anillo.hover({ position: { x: caja.width * fraccion, y: caja.height / 2 } })
    await expect(reparto.locator('.centro')).toContainText(nombre)
    await expect(reparto.locator('li[data-activo="true"]')).toContainText(nombre)
  }
  await reparto.locator('li').first().hover()
  await expect(reparto.locator('.centro')).toContainText('60 %')
  await expect(reparto.locator('.sector').last()).toHaveCSS('opacity', '0.48')
  await page.mouse.move(0, 0)
  await expect(reparto.locator('.centro')).toContainText('Total')
  const masculino = reparto.getByRole('button', { name: /Masculino/ })
  await masculino.click()
  await page.mouse.move(0, 0)
  await expect(masculino).toHaveAttribute('aria-pressed', 'true')
  await expect(reparto.locator('li[data-activo="true"]')).toContainText('Masculino')
  await expect(reparto.locator('.centro')).toContainText('Masculino')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.reload()
  await expect(reparto.locator('.sector').first()).toHaveCSS('stroke-dashoffset', '0px')
  await expect(reparto.locator('.centro')).toHaveCSS('opacity', '1')
})

for (const ancho of [390, 1280]) test('La sede aplica filtros sin saltos y recupera una consulta fallida a ' + ancho, async ({ page }) => {
  await page.setViewportSize({ width: ancho, height: 850 })
  await page.goto('/')
  const sede = page.getByRole('article', {name: 'Graduación por sede'})
  const resumen = page.getByRole('article', {name: 'Resumen histórico'})
  const filtroAnio = sede.getByRole('button', { name: 'Año', exact: true })
  await expect(filtroAnio).toBeEnabled()
  await filtroAnio.focus()
  await page.keyboard.press('ArrowDown')
  await expect(filtroAnio).toHaveAttribute('aria-expanded', 'true')
  await page.keyboard.press('Escape')
  await expect(filtroAnio).toBeFocused()
  await expect(filtroAnio).toHaveAttribute('aria-expanded', 'false')
  await elegir(sede, 'Año', '2026')
  await elegir(sede, 'Carrera', 'Pedagogía')
  const url = '**/distribucion/campus?anioDesde=2026&anioHasta=2026&idCarrera=17&sexo=F'
  let liberar!: () => void
  const espera = new Promise<void>(resolver => { liberar = resolver })
  await page.route(url, async route => {
    await espera
    await route.fulfill({json: [grupo('1602','Nicoya',8,9)]})
  })
  const ranking = sede.locator('.ranking')
  await expect(ranking.locator('li')).toHaveCount(2)
  await expect(sede.locator('.lamina')).toHaveCSS('opacity', '1')
  await sede.getByRole('button', { name: 'Género registrado', exact: true }).scrollIntoViewIfNeeded()
  const posicionGrafico = (await ranking.boundingBox())!.y
  const posicion = await page.evaluate(() => window.scrollY)
  await elegir(sede, 'Género registrado', 'Femenino')
  await expect(sede.getByText('Actualizando estadísticas…')).toBeVisible()
  await expect(ranking.locator('li')).toHaveCount(2)
  expect(await page.evaluate(() => window.scrollY)).toBe(posicion)
  expect((await ranking.boundingBox())!.y).toBeCloseTo(posicionGrafico, 0)
  liberar()
  await expect(sede.locator('.ranking li')).toHaveCount(1)
  await expect(page.locator('.aviso-diploma')).toContainText('Filtros aplicados')
  expect(await page.evaluate(() => window.scrollY)).toBe(posicion)
  expect((await ranking.boundingBox())!.y).toBeCloseTo(posicionGrafico, 0)
  await expect(sede.locator('.ranking')).toContainText('Nicoya')
  await expect(sede.locator('strong.personas')).toContainText('8')
  await expect(sede.locator('strong.titulos')).toContainText('9')
  await expect(resumen.locator('.total-accesible').first()).toHaveText(/2\s?110/)
  await page.route('**/distribucion/campus?anioDesde=2026&anioHasta=2026&idCarrera=17', route => route.fulfill({status: 503}))
  await elegir(sede, 'Género registrado', 'Todos los géneros')
  await expect(sede.getByText('No se pudieron cargar las estadísticas.')).toBeVisible()
  await expect(page.locator('.aviso-diploma')).toContainText('Estadística sin actualizar')
  await page.route('**/distribucion/campus?anioDesde=2026&anioHasta=2026&idCarrera=17', route => route.fulfill({json: []}))
  await sede.getByRole('button', {name: 'Reintentar'}).click()
  await expect(sede.getByText('No hay registros para esta selección.')).toBeVisible()
  await sede.getByRole('button', {name: 'Limpiar filtros'}).click()
  await expect(sede.locator('.ranking li')).toHaveCount(2)
})

test('Género alterna personas y títulos, incluso con un único grupo', async ({ page }) => {
  await page.route('**/distribucion/sexo?anioDesde=2026&anioHasta=2026', route => route.fulfill({json: [grupo('F','F',8,12)]}))
  await page.goto('/')
  const seccion = page.getByRole('article', {name: 'Distribución por género'})
  await elegir(seccion, 'Año', '2026')
  await expect(seccion.locator('.reparto li')).toHaveCount(1)
  await expect(seccion.locator('.reparto li')).toHaveText(/Femenino100 %8 personas/)
  await seccion.getByRole('radio', {name: 'Títulos otorgados'}).check()
  await expect(seccion.locator('.reparto li')).toHaveText(/Femenino100 %12 títulos/)
})


test('Las vistas complementarias muestran las distribuciones y cruces de la API', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/')
  const ranking = page.getByRole('article', { name: 'Graduados y títulos por carrera, título o país' })
  await expect(ranking.locator('.ranking')).toContainText('Pedagogía')
  await ranking.getByRole('radio', { name: 'Título', exact: true }).check()
  await expect(ranking.locator('.ranking')).toContainText('Ingeniería Hidrológica')
  await ranking.getByRole('radio', { name: 'País registrado' }).check()
  await expect(ranking.locator('.ranking')).toContainText('Costa Rica')
  const cruces = page.getByRole('article', { name: 'Cruces de titulaciones' })
  await expect(cruces.getByRole('table')).toContainText('Bachillerato')
  await cruces.getByRole('radio', { name: 'Sede y género' }).check()
  await expect(cruces.getByRole('table')).toContainText('Femenino')
  await cruces.getByRole('radio', { name: 'Carrera y sede' }).check()
  await expect(cruces.getByRole('table')).toContainText('Pedagogía')
  const comparacion = page.getByRole('article', { name: 'Comparación interanual' })
  await expect(comparacion.getByRole('table')).toContainText('Sin base porcentual')
  await comparacion.getByLabel('Fecha final').fill('2025-06-29')
  const periodo = page.waitForRequest('**/comparacion-anual?fechaInicio=2025-04-01&fechaCorte=2025-06-29')
  await comparacion.getByLabel('Fecha de inicio').fill('2025-04-01')
  await periodo
  await expect(page.getByRole('article', { name: 'Titulaciones por persona' }).locator('.ranking')).toContainText('34 personas')
})
