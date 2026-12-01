import { expect, test, type Page } from '@playwright/test'

const ofertaNicoya = { codigoTitulo: '000001', titulo: 'Óptica Aplicada', sede: 'Nicoya', idGrado: 1, grado: 'Maestría' }
const ofertaOtroGrado = { codigoTitulo: '000002', titulo: 'Óptica General', sede: 'Nicoya', idGrado: 2, grado: 'Bachillerato' }
const ofertaLiberia = { codigoTitulo: '000003', titulo: 'Diseño', sede: 'Liberia', idGrado: 2, grado: 'Bachillerato' }

async function simularSesion(page: Page) {
  await page.route('**/api/auth/sesion', route => route.fulfill({
    json: { idUsuario: 1, usuario: 'admin@example.test', rol: 'Admin' },
  }))
  await page.route('**/api/auth/csrf', route => route.fulfill({ json: { token: 'prueba' } }))
  await page.route('**/api/admin/catalogos/registro', route => route.fulfill({
    json: { ofertas: [ofertaNicoya, ofertaOtroGrado, ofertaLiberia], paises: [] },
  }))
}

for (const ancho of [390, 1280]) test('El catálogo admite altas, búsqueda y paginación estable a ' + ancho, async ({ page }, info) => {
  await page.setViewportSize({ width: ancho, height: 850 })
  await simularSesion(page)
  const grado = { clave: '1', nombre: 'Maestría' }
  const carrera = { clave: '3', nombre: 'Óptica' }
  const sede = { clave: '1602', nombre: 'Nicoya' }
  const paginaPendiente = Promise.withResolvers<void>()
  const cat = {
    ofertas: Array.from({ length: 11 }, (_, i) => ({
      clave: String(i + 200), nombre: 'Oferta ' + (i + 1), carrera: 'Diseño', grado: 'Bachillerato', sede: 'Liberia',
    })),
    grados: [] as { clave: string; nombre: string }[],
    carreras: [] as { clave: string; nombre: string }[],
  }
  await page.route('**/api/admin/catalogos/opciones', route => route.fulfill({
    json: { carreras: cat.carreras, grados: cat.grados, sedes: [sede] },
  }))
  await page.route(/\/api\/admin\/catalogos\/(ofertas|carreras|grados)(\?|$)/, async route => {
    const url = new URL(route.request().url())
    const tipo = url.pathname.split('/').at(-1) as keyof typeof cat
    if (route.request().method() === 'POST') {
      if (tipo === 'ofertas') {
        expect(route.request().postDataJSON()).toEqual({
          codigoTitulo: '000001', titulo: 'Óptica Aplicada', idCarrera: 3, idGrado: 1, codigoUnidad: '1602',
        })
        cat.ofertas.unshift({ clave: '000001', nombre: 'Óptica Aplicada', carrera: carrera.nombre, grado: grado.nombre, sede: sede.nombre })
      } else if (tipo === 'carreras') {
        expect(route.request().postDataJSON()).toEqual({ nombre: carrera.nombre })
        cat.carreras.push(carrera)
      } else {
        expect(route.request().postDataJSON()).toEqual({ nombre: grado.nombre })
        cat.grados.push(grado)
      }
      await route.fulfill({ status: 201, json: {} })
      return
    }
    const consulta = url.searchParams.get('buscar') ?? ''
    const inicio = (Number(url.searchParams.get('pagina')) - 1) * 10
    if (tipo === 'ofertas' && inicio === 10) await paginaPendiente.promise
    const filas = cat[tipo].filter(fila => fila.clave.includes(consulta) || fila.nombre.includes(consulta))
    await route.fulfill({ json: { filas: filas.slice(inicio, inicio + 10), total: filas.length, tamanoPagina: 10 } })
  })

  await page.goto('/admin')
  const navegacion = page.getByRole('navigation', { name: 'Menú del panel administrativo' })
  await expect(navegacion.getByRole('link', { name: 'Registro' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible()
  await expect(page.getByLabel('Cédula', { exact: true })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(ancho)
  await page.screenshot({ path: info.outputPath('registro-' + ancho + '.png'), animations: 'disabled' })
  await navegacion.getByRole('link', { name: 'Catálogos' }).click()
  await expect(page).toHaveURL(/\/admin\/catalogos$/)
  await expect(page.getByRole('heading', { name: 'Catálogos académicos' })).toBeVisible()
  await expect(navegacion.getByRole('link', { name: 'Registro' })).toBeVisible()
  await expect(navegacion.getByRole('link', { name: 'Catálogos' })).toHaveAttribute('aria-current', 'page')
  await expect(page.getByRole('table', { name: 'Ofertas' }).getByRole('row')).toHaveCount(11)
  const siguiente = page.getByRole('button', { name: 'Siguiente' })
  await siguiente.evaluate(elemento => elemento.scrollIntoView({ block: 'center' }))
  const tabla = page.getByRole('table', { name: 'Ofertas' })
  const posicion = await page.evaluate(() => window.scrollY)
  const posicionPie = (await siguiente.boundingBox())!.y
  const solicitud = page.waitForRequest('**/api/admin/catalogos/ofertas?pagina=2&buscar=')
  await siguiente.click()
  await solicitud
  await expect(tabla.getByRole('row')).toHaveCount(11)
  expect(await page.evaluate(() => window.scrollY)).toBe(posicion)
  expect((await siguiente.boundingBox())!.y).toBeCloseTo(posicionPie, 0)
  paginaPendiente.resolve()
  await expect(page.getByRole('rowheader', { name: 'Oferta 11' })).toBeVisible()
  expect(await page.evaluate(() => window.scrollY)).toBe(posicion)
  expect((await siguiente.boundingBox())!.y).toBeCloseTo(posicionPie, 0)

  for (const [pestana, boton, nombre] of [
    ['Carreras', 'Agregar carrera', carrera.nombre], ['Grados', 'Agregar grado', grado.nombre],
  ]) {
    await page.getByRole('button', { name: pestana, exact: true }).click()
    await page.getByRole('button', { name: boton }).click()
    await expect(page.getByLabel('Nombre', { exact: true })).toBeFocused()
    await page.getByLabel('Nombre', { exact: true }).fill(nombre)
    await page.getByRole('button', { name: 'Guardar', exact: true }).click()
    await expect(page.getByRole('rowheader', { name: nombre })).toBeVisible()
  }

  await page.getByRole('button', { name: 'Ofertas', exact: true }).click()
  await page.getByRole('button', { name: 'Agregar oferta' }).click()
  await page.getByLabel('Nombre oficial del título').fill('Óptica Aplicada')
  await page.getByLabel('Código de oferta').fill('000001')
  for (const [etiqueta, nombre] of [['Carrera', carrera.nombre], ['Grado académico', grado.nombre], ['Sede', sede.nombre]]) {
    await page.getByRole('button', { name: etiqueta, exact: true }).click()
    await page.getByRole('group', { name: 'Opciones de ' + etiqueta }).getByRole('button', { name: nombre, exact: true }).click()
  }
  await page.getByRole('button', { name: 'Guardar', exact: true }).click()
  await expect(page.getByRole('rowheader', { name: /Óptica Aplicada/ })).toBeVisible()
  await expect(page.getByRole('searchbox', { name: 'Buscar en ofertas' })).toHaveValue('000001')

  await page.evaluate(() => window.scrollTo(0, 0))
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(ancho)
  await page.screenshot({ path: info.outputPath('catalogos-' + ancho + '.png'), animations: 'disabled' })
})

test('Una titulación filtra ofertas por sede y grado y reinicia la selección al cambiar de sede', async ({ page }) => {
  await simularSesion(page)
  await page.goto('/admin')
  await expect(page.getByRole('button', { name: 'Grado académico' })).toBeDisabled()
  await page.getByRole('radio', { name: 'Nicoya' }).check()
  await page.getByRole('button', { name: 'Grado académico' }).click()
  await page.getByRole('button', { name: 'Maestría', exact: true }).click()
  const oferta = page.getByRole('button', { name: 'Oferta académica' })
  await oferta.click()
  const opciones = page.getByRole('group', { name: 'Opciones de Oferta académica' })
  await expect(opciones.getByRole('button')).toHaveCount(1)
  await opciones.getByRole('button', { name: /Óptica Aplicada/ }).click()
  await expect(oferta).toHaveText(/000001/)
  await page.getByRole('radio', { name: 'Liberia' }).check()
  await expect(oferta).toBeDisabled()
  await page.getByRole('button', { name: 'Grado académico' }).click()
  await expect(page.getByRole('button', { name: 'Maestría', exact: true })).toHaveCount(0)
  await page.getByRole('button', { name: 'Bachillerato', exact: true }).click()
  await oferta.click()
  await expect(opciones.getByRole('button')).toHaveText(['Diseño · 000003'])
})
