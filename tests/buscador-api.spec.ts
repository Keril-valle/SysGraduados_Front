import { expect, test, type Response } from '@playwright/test'

type Resultados = { hayMas: boolean; personas: { id: number }[] }

test('El buscador muestra cuatro personas por página con la API local', async ({ page }) => {
  test.skip(process.env.GRADUADOS_INTEGRACION !== '1', 'Requiere la API local con datos del ETL.')

  function esperarPagina(pagina: number) {
    return page.waitForResponse(respuesta =>
      new URL(respuesta.url()).pathname === '/api/graduados/buscar' &&
      respuesta.request().method() === 'POST' &&
      respuesta.request().postDataJSON().pagina === pagina)
  }

  async function verificarPagina(respuesta: Response, pagina: number) {
    expect(respuesta.ok(), 'Estado HTTP de la búsqueda').toBe(true)
    const datos = await respuesta.json() as Resultados
    expect(datos.personas.length, 'Personas devueltas por la API en página ' + pagina).toBe(4)
    await expect(page.locator('.resultado-buscador article')).toHaveCount(4)
    await expect(page.getByRole('navigation', { name: 'Páginas de resultados' })
      .getByRole('status')).toHaveText('Página ' + pagina)
    return datos.personas.map(persona => persona.id)
  }

  await page.goto('/buscar-graduado')
  await page.getByRole('radio', { name: 'Nombre' }).check()
  await page.getByLabel('Nombre o apellidos').fill('Vargas')
  const primera = esperarPagina(1)
  await page.getByRole('button', { name: 'Buscar', exact: true }).click()
  const idsPrimera = await verificarPagina(await primera, 1)
  const anterior = page.getByRole('button', { name: 'Página anterior' })
  const siguiente = page.getByRole('button', { name: 'Página siguiente' })
  await expect(anterior).toBeDisabled()
  await expect(siguiente).toBeEnabled()

  const segunda = esperarPagina(2)
  await siguiente.click()
  const idsSegunda = await verificarPagina(await segunda, 2)
  expect(new Set([...idsPrimera, ...idsSegunda]).size).toBe(8)

  const regreso = esperarPagina(1)
  await anterior.click()
  expect(await verificarPagina(await regreso, 1)).toEqual(idsPrimera)
})
