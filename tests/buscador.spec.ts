import { expect, test } from '@playwright/test'

for (const width of [390, 1440]) {
  test('Busca una persona desde el encabezado a ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 844 })
    await page.route('**/api/estadisticas/**', route => route.abort())
    await page.route('**/api/graduados/buscar', route => {
      const consulta = route.request().postDataJSON()
      expect(consulta).toEqual({ tipo: 'nombre', consulta: 'Persona Ejemplo' })
      expect(route.request().headers().authorization).toBeUndefined()
      return route.fulfill({ json: { hayMas: false, personas: [{
        id: 1, nombre: 'Persona Ejemplo', titulaciones: [{
          id: 2, titulo: 'Bachillerato en Ingeniería Hidrológica', sede: 'Campus Nicoya', fechaJuramentacion: '2024-06-17',
        }],
      }] } })
    })
    await page.goto('/')
    await page.getByRole('link', { name: 'Buscar graduado' }).click()
    await expect(page).toHaveURL(/\/buscar-graduado$/)
    await expect(page.getByRole('heading', { name: 'Buscar titulaciones', level: 1 })).toBeVisible()
    await expect(page.getByLabel('Número de cédula')).toBeVisible()
    await page.getByRole('radio', { name: 'Nombre' }).check()
    await page.getByLabel('Nombre o apellidos').fill('Persona Ejemplo')
    await page.getByRole('button', { name: 'Buscar', exact: true }).click()
    await expect(page.getByText('Campus Nicoya')).toBeVisible()
    await expect(page.getByText('Bachillerato en Ingeniería Hidrológica')).toBeVisible()
    const ver = page.getByRole('button', { name: /Ver diploma de Bachillerato/ })
    await ver.click()
    const diploma = page.getByRole('dialog', { name: 'Diploma' })
    await expect(diploma.getByText('Detalle de titulación')).toHaveCount(0)
    await expect(diploma.getByRole('heading', { name: 'Persona Ejemplo' })).toBeVisible()
    await expect(diploma.getByText('Campus Nicoya')).toBeVisible()
    await expect(diploma.locator('time')).toHaveAttribute('datetime', '2024-06-17')
    expect(await diploma.evaluate(el => el.scrollWidth)).toBeLessThanOrEqual(await diploma.evaluate(el => el.clientWidth))
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    await page.screenshot({ path: info.outputPath('diploma.png'), animations: 'disabled' })
    await diploma.getByRole('button', { name: 'Cerrar diploma' }).click()
    await expect(diploma.locator('.cubierta-diploma')).toBeVisible()
    await expect(diploma).toBeHidden()
    await expect(ver).toBeFocused()
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await ver.click()
    await page.keyboard.press('Escape')
    await expect(diploma).toBeHidden()
    await expect(ver).toBeFocused()
    await page.getByRole('link', { name: 'Universidad Nacional de Costa Rica, inicio' }).click()
    await expect(page).toHaveURL('/')
    await expect(page.getByRole('heading', { name: /Estadísticas de graduación/ })).toBeVisible()
  })
}
