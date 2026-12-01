import { expect, test } from '@playwright/test'

for (const ancho of [390, 1280]) test('Los avisos de Catálogos muestran el resultado de guardar a ' + ancho, async ({ page }, info) => {
  await page.setViewportSize({ width: ancho, height: 850 })
  await page.emulateMedia({ reducedMotion: ancho === 390 ? 'reduce' : 'no-preference' })
  await page.clock.install()
  await page.route('**/api/auth/sesion', route => route.fulfill({
    json: { idUsuario: 1, usuario: 'admin@example.test', rol: 'Admin' },
  }))
  await page.route('**/api/auth/csrf', route => route.fulfill({ json: { token: 'prueba' } }))
  let carreraGuardada = ''
  await page.route(/\/api\/admin\/catalogos\/(ofertas|carreras)(\?|$)/, route => {
    if (route.request().method() === 'GET') {
      const filas = carreraGuardada ? [{ clave: '1', nombre: carreraGuardada }] : []
      return route.fulfill({ json: { filas, total: filas.length, tamanoPagina: 10 } })
    }
    const nombre = route.request().postDataJSON().nombre
    switch (nombre) {
      case 'Duplicada': return route.fulfill({ status: 409, json: { title: 'Ya existe un registro con ese nombre.' } })
      case 'Fallo temporal': return route.fulfill({ status: 503, json: {} })
      default:
        carreraGuardada = nombre
        return route.fulfill({ status: 201, json: {} })
    }
  })

  await page.goto('/admin/catalogos')
  await page.getByRole('button', { name: 'Carreras', exact: true }).click()
  await page.getByRole('button', { name: 'Agregar carrera' }).click()
  const aviso = page.locator('.aviso-diploma')
  const guardar = page.getByRole('button', { name: 'Guardar', exact: true })
  const nombre = page.getByLabel('Nombre', { exact: true })

  await guardar.click()
  await expect(aviso).toHaveAttribute('data-tipo', 'aviso')
  await expect(aviso).toContainText('Faltan datos')
  await expect(nombre).toBeFocused()

  await nombre.fill('Duplicada')
  await guardar.click()
  await expect(aviso).toHaveAttribute('data-tipo', 'rechazo')
  await expect(aviso).toContainText('Registro duplicado')
  await expect(aviso).toHaveCount(1)
  await aviso.screenshot({ path: info.outputPath('diploma-rechazo-' + ancho + '.png'), animations: 'disabled' })
  await aviso.getByRole('button', { name: 'Cerrar aviso' }).click()
  await expect(aviso).toHaveCount(0)

  await nombre.fill('Fallo temporal')
  await guardar.click()
  await expect(aviso).toHaveAttribute('data-tipo', 'error')
  await expect(aviso).toContainText('No se guardó el registro')
  await nombre.focus()
  await page.keyboard.press('Escape')
  await expect(aviso).toHaveCount(0)
  await expect(nombre).toBeFocused()
  await nombre.fill('Carrera de prueba')
  await guardar.click()
  await expect(aviso).toHaveAttribute('data-tipo', 'exito')
  await expect(aviso).toContainText('Carrera guardada')
  await expect(aviso).toBeInViewport()
  await expect(page.getByRole('rowheader', { name: 'Carrera de prueba' })).toBeVisible()
  const titulo = aviso.locator('.aviso-diploma-titulo')
  await expect(titulo).toHaveCSS('text-align', 'center')
  const { limites, limitesTitulo, limitesBorla } = await aviso.evaluate(elemento => ({
    limites: elemento.getBoundingClientRect().toJSON(),
    limitesTitulo: elemento.querySelector('.aviso-diploma-titulo')!.getBoundingClientRect().toJSON(),
    limitesBorla: elemento.querySelector('.aviso-diploma-borla')!.getBoundingClientRect().toJSON(),
  }))
  expect(Math.abs((limitesTitulo.x + limitesTitulo.width / 2) - (limites.x + limites.width / 2))).toBeLessThan(1)
  expect(limitesBorla.x).toBeGreaterThan(limitesTitulo.x + limitesTitulo.width)
  expect(limitesBorla.y).toBeLessThan(limitesTitulo.y)
  await expect(aviso.locator('.aviso-diploma-hebras')).toHaveCSS('animation-name', ancho === 390 ? 'none' : 'balancear-borla')
  const header = (await page.getByRole('banner').boundingBox())!
  expect(limites.y).toBeGreaterThanOrEqual(header.y + header.height)
  await expect(aviso.locator('.aviso-diploma-sello path')).toHaveCSS('animation-name', ancho === 390 ? 'none' : 'dibujar-sello')
  await page.screenshot({ path: info.outputPath('diploma-' + ancho + '.png'), animations: 'disabled' })

  await page.mouse.move(2, 700)
  await page.clock.fastForward(6500)
  await expect(aviso).toHaveCount(0)
})
