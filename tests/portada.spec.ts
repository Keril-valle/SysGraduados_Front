import { expect, test } from '@playwright/test'
for (const width of [360, 1440]) {
  test('Portada a ' + width, async ({ page }, info) => {
    await page.setViewportSize({ width, height: 850 })
    await page.clock.install()
    await page.goto('/')
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Estadísticas')
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width)
    for (let i = 0; i < 5; i++) {
      await expect(page.locator('.activa')).toHaveClass(new RegExp('foto-' + i))
      await page.clock.runFor(500)
      await page.locator('.activa').evaluate(img => (img as HTMLImageElement).decode())
      await page.screenshot({ animations: 'disabled', path: info.outputPath('foto-' + i + '.png') })
      await page.clock.runFor(5500)
    }
    await expect(page.locator('.activa')).toHaveClass(/foto-0/)
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.reload()
    await page.clock.runFor(6100)
    await expect(page.locator('.activa')).toHaveClass(/foto-0/)
    await expect(page.locator('.hero').getByRole('button')).toHaveCount(0)
  })
}
