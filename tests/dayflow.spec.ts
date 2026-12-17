import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { freedom, makeInitialData, addDays, dayKey } from '../src/core/model'
import { isAppData } from '../src/core/storage'
const nav = (page: Page) =>
  page.getByRole('navigation', { name: /Navegación/ }).filter({ visible: true })
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  // Wait for React's initial persistence effect before injecting a storage fixture.
  await page.waitForFunction(() => localStorage.getItem('dayflow.local.v1') !== null)
})
test('completar y deshacer una obligación actualiza libertad y persiste', async ({ page }) => {
  const progress = page.getByRole('progressbar', { name: 'Obligaciones completadas' })
  await expect(progress).toHaveAttribute('aria-valuenow', '29')
  const task = page.getByRole('checkbox', { name: 'Completar: Avanzar con el proyecto personal' })
  await task.click()
  await expect(progress).toHaveAttribute('aria-valuenow', '71')
  await page.reload()
  await expect(task).toHaveAttribute('aria-checked', 'true')
  await task.click()
  await expect(progress).toHaveAttribute('aria-valuenow', '29')
  await page.getByRole('checkbox', { name: 'Completar: Leer un capítulo, sin prisa' }).click()
  await expect(progress).toHaveAttribute('aria-valuenow', '29')
})
test('crear, editar, buscar y eliminar una tarea real sin perderla al quitar ejemplos', async ({
  page,
}) => {
  await page.getByRole('button', { name: 'Nueva tarea', exact: true }).click()
  await page.getByLabel('¿Qué quieres hacer?').fill('Preparar mi próxima entrega')
  await page.getByLabel('Duración estimada').fill('40')
  await expect(page.getByRole('checkbox', { name: /Una de mis tres/ })).toBeDisabled()
  await page.getByRole('button', { name: 'Crear tarea', exact: true }).click()
  await page.getByRole('button', { name: /Empezar sin ejemplos/ }).click()
  await nav(page).getByRole('button', { name: 'Tareas', exact: true }).click()
  await page.getByLabel('Buscar una tarea').fill('próxima')
  await page.getByRole('button', { name: 'Editar: Preparar mi próxima entrega' }).click()
  await page.getByLabel('¿Qué quieres hacer?').fill('Entrega revisada')
  await page.getByRole('checkbox', { name: /Una de mis tres/ }).check()
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await page.getByLabel('Buscar una tarea').fill('')
  await page.reload()
  await expect(page.getByText('Entrega revisada', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Editar: Entrega revisada' }).click()
  await page.getByRole('button', { name: 'Eliminar', exact: true }).click()
  await page.getByRole('button', { name: 'Confirmar eliminación' }).click()
  await expect(page.getByText('Entrega revisada', { exact: true })).toHaveCount(0)
})
test('agenda con navegación mensual y eventos persistentes', async ({ page }) => {
  await nav(page).getByRole('button', { name: 'Agenda' }).click()
  await page.getByRole('button', { name: 'Mes', exact: true }).click()
  await expect(page.locator('.month-grid button')).toHaveCount(42)
  await page.getByRole('button', { name: 'Periodo siguiente' }).click()
  await page.getByRole('button', { name: 'Evento', exact: true }).click()
  await page.getByLabel('Nombre del evento').fill('Paseo con amigos')
  await page.getByLabel('Hora', { exact: true }).fill('18:30')
  await page.getByRole('button', { name: 'Añadir evento' }).click()
  await expect(page.getByText('Paseo con amigos', { exact: true })).toBeVisible()
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem('dayflow.local.v1')!).events,
  )
  expect(saved.some((e: { title: string }) => e.title === 'Paseo con amigos')).toBeTruthy()
})
test('preferencias, nombre y tema automático persisten', async ({ page }) => {
  await nav(page).getByRole('button', { name: 'Más', exact: true }).click()
  await page.getByLabel('Tu nombre').fill('Alex')
  await page.getByRole('button', { name: 'Oscuro', exact: true }).click()
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await expect(page.getByLabel('Tu nombre')).toHaveValue('Alex')
  await page.getByRole('button', { name: 'Auto', exact: true }).click()
  await page.emulateMedia({ colorScheme: 'light' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light')
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await nav(page).getByRole('button', { name: 'Mi día', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Alex')
})
test('foco pausa, sobrevive recarga y registra una sola sesión', async ({ page }) => {
  await page.clock.install()
  await page.getByRole('button', { name: /Entrar en foco/ }).click()
  await page.getByRole('button', { name: '5 min', exact: true }).click()
  await page.getByRole('button', { name: 'Empezar', exact: true }).click()
  await page.clock.fastForward(60000)
  await page.getByRole('button', { name: 'Pausar' }).click()
  await expect(page.getByRole('timer')).toContainText('04:00')
  await page.reload()
  await page.getByRole('button', { name: /Volver a mi sesión/ }).click()
  await expect(page.getByRole('timer')).toContainText('04:00')
  await page.getByRole('button', { name: 'Continuar', exact: true }).click()
  await page.clock.fastForward(241000)
  await page.getByRole('button', { name: 'Guardar sesión completada' }).click()
  await expect(page.getByText('1 sesiones · 5 min', { exact: true })).toBeVisible()
  const sessions = await page.evaluate(
    () => JSON.parse(localStorage.getItem('dayflow.local.v1')!).sessions,
  )
  expect(sessions).toHaveLength(1)
})
test('entrenamiento registra sin duplicados y descanso sin obligación', async ({ page }) => {
  await nav(page).getByRole('button', { name: 'Gimnasio' }).click()
  await page.locator('.week-strip button').first().click()
  await page.getByRole('button', { name: 'Marcar entrenamiento completado' }).click()
  await expect(page.locator('.big-stat')).toContainText('1')
  await page.getByRole('button', { name: 'Registrado · Deshacer' }).click()
  await expect(page.locator('.big-stat')).toContainText('0')
  await page.locator('.week-strip button').nth(2).click()
  await expect(page.getByRole('heading', { name: 'Día de recuperación' })).toBeVisible()
  await expect(page.getByText('Los días de descanso no interrumpen tu constancia.')).toBeVisible()
})
test('datos corruptos no se sobrescriben', async ({ page }) => {
  await page.evaluate(() => localStorage.setItem('dayflow.local.v1', '{broken'))
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('No se pudieron leer')
  expect(await page.evaluate(() => localStorage.getItem('dayflow.local.v1'))).toBe('{broken')
})
test('sin desbordamiento, errores JS ni barreras axe críticas en cinco pantallas y temas', async ({
  page,
}) => {
  test.setTimeout(60000)
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  for (const theme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme: theme as 'light' | 'dark' })
    for (const label of ['Mi día', 'Tareas', 'Agenda', 'Gimnasio', 'Más']) {
      await nav(page).getByRole('button', { name: label, exact: true }).click()
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
      ).toBeTruthy()
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
        .analyze()
      expect(
        results.violations.map((v) => ({
          id: v.id,
          nodes: v.nodes.map((n) => ({ target: n.target, reason: n.failureSummary })),
        })),
      ).toEqual([])
    }
  }
  expect(errors).toEqual([])
})
test('reglas de dominio: días, libertad sin tareas y validación', () => {
  const data = makeInitialData()
  expect(isAppData(data)).toBe(true)
  expect(freedom([], dayKey()).percent).toBe(100)
  expect(freedom(data.tasks, dayKey()).percent).toBe(29)
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01')
  expect(isAppData({ ...data, tasks: [{ id: 'invalid' }] })).toBe(false)
})
