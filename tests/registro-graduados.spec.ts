import { expect, test } from '@playwright/test'

test('Cambiar de modo conserva la consulta de cédula del borrador', async ({ page }) => {
  const cedula = '000000001'
  const datosCedula = { nombre: 'Registro de prueba', primerApellido: 'Ejemplo', segundoApellido: 'Prueba' }
  const respuestaPendiente = Promise.withResolvers<void>()
  let consultas = 0

  await page.route('**/api/auth/sesion', route => route.fulfill({
    json: { idUsuario: 1, usuario: 'admin@example.test', rol: 'Admin' },
  }))
  await page.route('**/api/admin/catalogos/registro', route => route.fulfill({
    json: { ofertas: [{ codigoTitulo: '1', titulo: 'Oferta de prueba', sede: 'Nicoya', idGrado: 1, grado: 'Bachillerato' }], paises: [] },
  }))
  await page.route('**/api/auth/csrf', route => route.fulfill({ json: { token: 'prueba' } }))
  await page.route('**/api/admin/personas/buscar', route => route.fulfill({
    json: [{ idPersona: 2, nombre: 'Expediente de prueba', tipoIdentificacion: 'Cédula' }],
  }))
  await page.route('**/api/admin/personas/consultar-cedula', async route => {
    consultas++
    await respuestaPendiente.promise
    await route.fulfill({ json: datosCedula })
  })

  await page.goto('/admin')
  await page.getByLabel('Cédula', { exact: true }).fill(cedula)
  await expect.poll(() => consultas).toBe(1)
  await expect(page.getByText('Consultando cédula…')).toBeVisible()

  await page.getByRole('button', { name: 'Persona existente' }).click()
  await page.getByLabel('Cédula de la persona').fill('000000002')
  await page.getByRole('button', { name: 'Buscar expediente' }).click()
  await page.getByRole('radio', { name: /Expediente de prueba/ }).check()
  await expect(page.getByRole('button', { name: 'Guardar registro' })).toBeEnabled()

  await page.getByRole('button', { name: 'Persona nueva' }).click()
  await expect(page.getByText('Consultando cédula…')).toBeVisible()
  respuestaPendiente.resolve()
  await expect(page.getByLabel('Nombre', { exact: true })).toHaveValue(datosCedula.nombre)

  await page.getByRole('button', { name: 'Persona existente' }).click()
  await page.getByRole('button', { name: 'Persona nueva' }).click()
  await expect(page.getByLabel('Cédula', { exact: true })).toHaveValue(cedula)
  await expect(page.getByLabel('Primer apellido', { exact: true })).toHaveValue(datosCedula.primerApellido)
  await expect(page.getByText('Consultando cédula…')).not.toBeVisible()
  // Esperar más que el debounce permite detectar una consulta duplicada programada al volver.
  await page.waitForTimeout(500)
  expect(consultas).toBe(1)
})
