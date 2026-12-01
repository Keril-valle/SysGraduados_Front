import { expect, test } from '@playwright/test'

for (const width of [320, 360, 1440]) {
  test('Login a ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 850 })
    await page.route('**/api/auth/csrf', route => route.fulfill({ json: { token: 'prueba' } }))
    await page.route('**/api/auth/sesion', route => route.fulfill({ status: 401, json: {} }))
    await page.route('**/api/auth/login', route => route.fulfill({ status: 401, json: {} }))
    await page.goto('/login')

    await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible()
    await expect(page.locator('.foto-login')).toBeVisible()
    await expect(page.locator('.foto-login img')).toHaveAttribute('src', '/portada/graduacion-chorotega-ceremonia.jpg')
    await expect(page.getByLabel('Correo electrónico')).toBeVisible()
    const contrasena = page.locator('#contrasena-login')
    await expect(contrasena).toBeVisible()
    await expect(page.locator('.tarjeta-login')).toBeInViewport()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    expect(await page.evaluate(() => document.documentElement.scrollHeight)).toBe(850)
    await page.screenshot({ path: info.outputPath('login-' + width + '.png'), animations: 'disabled' })

    await expect(contrasena).toHaveAttribute('type', 'password')
    await page.getByRole('button', { name: 'Mostrar contraseña' }).click()
    await expect(contrasena).toHaveAttribute('type', 'text')
    await expect(page.getByRole('button', { name: 'Ocultar contraseña' })).toBeVisible()

    await page.getByLabel('Correo electrónico').fill('admin@una.ac.cr')
    await contrasena.fill('incorrecta')
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(page.getByRole('alert')).toHaveText('Revisá el correo y la contraseña.')
    await page.screenshot({ path: info.outputPath('login-error-' + width + '.png'), animations: 'disabled' })

    await page.unroute('**/api/auth/login')
    await page.route('**/api/auth/login', route => route.fulfill({ status: 200, json: {} }))
    await page.unroute('**/api/auth/sesion')
    await page.route('**/api/auth/sesion', route => route.fulfill({
      json: { idUsuario: 1, usuario: 'admin@una.ac.cr', rol: 'Admin' },
    }))
    await page.route('**/api/admin/catalogos/registro', route => route.fulfill({ json: { ofertas: [], paises: [] } }))
    await page.getByRole('button', { name: 'Ingresar' }).click()
    await expect(page).toHaveURL(/\/admin$/)
    await expect(page.getByRole('heading', { name: 'Registro de graduados' })).toBeVisible()
    await expect(page.getByRole('navigation', { name: 'Menú del panel administrativo' })
      .getByRole('link', { name: 'Catálogos' })).toBeVisible()
    await page.screenshot({ path: info.outputPath('login-sesion-' + width + '.png'), animations: 'disabled' })
  })
}

test('Login con movimiento reducido', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.goto('/login')
  await expect(page.locator('.fondo-login__foto')).toHaveCSS('animation-name', 'none')
  await expect(page.locator('.anillo-login').first()).toHaveCSS('animation-name', 'none')
  await expect(page.locator('.tarjeta-login')).toHaveCSS('animation-name', 'aparecer-login-reducido')
})
