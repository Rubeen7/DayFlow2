import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { freedom, makeInitialData, type Task } from '../src/core/model'
import { occurrenceId, tasksOn } from '../src/core/recurrence'
import { STORAGE_KEY } from '../src/core/storage'

const today = '2029-01-01'
const completedAt = today + 'T09:00:00Z'
const task = (title: string, extra: Partial<Task> = {}): Task => ({
  id: title,
  title,
  required: true,
  priority: false,
  date: today,
  ...extra,
})
const bar = (page: Page) => page.getByRole('progressbar', { name: 'Obligaciones completadas' })
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function openDay(page: Page, tasks: Task[]) {
  await page.clock.setFixedTime(new Date(completedAt))
  await page.addInitScript(
    ({ key, data }) => {
      if (!localStorage.getItem(key)) localStorage.setItem(key, JSON.stringify(data))
    },
    { key: STORAGE_KEY, data: { ...makeInitialData(false), tasks } },
  )
  await page.goto('/')
  await expect(bar(page)).toBeVisible()
}

test('ponderación por duración, unidades sin estimar y límites al redondear', () => {
  const long = task('Leer', { minutes: 60, completedAt, actualMinutes: 1 })
  const short = task('Carta', { minutes: 20, actualMinutes: 200 })
  const plain = task('Llamar')
  const done = task('Cita', { completedAt })
  expect(freedom([long, short], today)).toMatchObject({ percent: 75, remaining: 20, missing: 0 })
  expect(freedom([plain, done], today)).toMatchObject({ percent: 50, remaining: 0, missing: 1 })
  expect(freedom([long, short, plain], today)).toMatchObject({
    percent: 50,
    remaining: 20,
    missing: 1,
  })
  expect(freedom([long, short, plain, done], today)).toMatchObject({
    percent: 63,
    done: 2,
    total: 4,
  })
  expect(
    freedom([task('A', { minutes: 720, completedAt }), task('B', { minutes: 1 })], today).percent,
  ).toBe(99)
  expect(
    freedom([task('A', { minutes: 720 }), task('B', { minutes: 1, completedAt })], today).percent,
  ).toBe(1)
})

test('omisiones de serie, avances parciales y registros fuera de hoy no suman progreso', () => {
  const data = makeInitialData(false)
  const id = '45cc1111-1234-4490-b151-0f9257310001'
  const date = '2028-12-27'
  data.series = [
    {
      id,
      version: 1,
      status: 'active',
      schedule: { frequency: 'daily', start: date },
      template: { title: 'Serie', required: true, priority: false, minutes: 60 },
    },
  ]
  data.tasks = [
    task('Ayer', { seriesId: id, id: occurrenceId(id, date), date }),
    task('Opcional', { required: false, completedAt, minutes: 90 }),
    task('Sin día', { date: undefined, dueDate: today }),
    task('En curso', {
      subtasks: [
        { id: 'a', title: 'Uno', done: true },
        { id: 'b', title: 'Dos', done: false },
      ],
    }),
  ]
  data.omitted = [occurrenceId(id, today)]
  const visible = tasksOn(data, today, today)
  expect(freedom(visible, today)).toMatchObject({ percent: 0, total: 1, missing: 1, remaining: 0 })
  expect(freedom(data.tasks, today)).toEqual(freedom(visible, today))
})

test('día libre, gestión directa de las obligaciones sin fecha y cierre tranquilo', async ({
  page,
}) => {
  await openDay(page, [
    task('Cita', { date: undefined }),
    task('Extra', { date: undefined, required: false }),
    task('Lista', { date: undefined, completedAt }),
    task('Otro día', { date: '2028-12-28' }),
    task('Extra anterior', { date: '2028-12-29', required: false }),
  ])
  const card = page.locator('.freedom-card')
  await expect(card).toContainText('Hoy no tienes obligaciones planificadas.')
  await expect(card).not.toContainText('100%')
  await expect(button(page, 'Por reprogramar 1')).toBeVisible()
  await button(page, 'Sin fecha 1').click()
  await expect(button(page, 'Sin fecha 1')).toHaveAttribute('aria-pressed', 'true')
  await expect(button(page, 'Obligaciones')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('.task-name')).toHaveText(['Cita'])
  await button(page, 'Editar: Cita').click()
  await page.getByLabel('Planificada para').fill(today)
  await button(page, 'Guardar cambios').click()
  await page
    .getByRole('navigation', { name: /Navegación/ })
    .filter({ visible: true })
    .getByRole('button', { name: 'Mi día', exact: true })
    .click()
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '0')
  await expect(card).toContainText('1 sin estimación')
  await expect(card).not.toContainText('0 min')
  await page.getByRole('checkbox', { name: 'Completar: Cita' }).click()
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '100')
  await expect(card).toContainText('Disfruta de tu tiempo.')
  await expect(page.getByLabel('Título de tarea rápida')).not.toBeVisible()
  await expect(button(page, 'Elegir una prioridad')).not.toBeVisible()
  await expect(button(page, 'Por reprogramar 1')).toBeVisible()
})

test('editar duración, cambiar de fecha y borrar recalculan la barra sin recargar', async ({
  page,
}) => {
  await openDay(page, [
    task('Hecha', { minutes: 30, completedAt }),
    task('Leer', { minutes: 30 }),
    task('Paseo', { required: false }),
  ])
  const card = page.locator('.freedom-card')
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '50')
  await button(page, 'Editar: Leer').click()
  await page.getByLabel('Duración estimada (min)').fill('90')
  await button(page, 'Guardar cambios').click()
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '25')
  await expect(card).toContainText('1 h 30 min')
  await button(page, 'Editar: Leer').click()
  await page.getByLabel('Planificada para').fill('2029-01-02')
  await button(page, 'Guardar cambios').click()
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '100')
  await button(page, 'Editar: Hecha').click()
  await button(page, 'Eliminar').click()
  await button(page, 'Confirmar eliminación').click()
  await expect(card).toContainText('Día libre.')
  await expect(card).not.toContainText('Disfruta de tu tiempo.')
})

test('desglose de carga mixta y accesibilidad en ambas paletas', async ({ page, isMobile }) => {
  if (isMobile) await page.setViewportSize({ width: 320, height: 640 })
  await openDay(page, [
    task('Una', { minutes: 60, completedAt }),
    task('Dos', { minutes: 20 }),
    task('Tres'),
    task('Cuatro', { date: undefined }),
    task('Cinco', { date: '2028-12-31' }),
  ])
  await expect(bar(page)).toHaveAttribute('aria-valuenow', '50')
  await expect(page.locator('.freedom-load')).toContainText('1 de 3 completadas')
  await button(page, 'Cómo se calcula tu libertad').click()
  await expect(page.getByRole('dialog')).toContainText('Con estimación · 2 de 3')
  await expect(page.getByRole('dialog')).toContainText('Sin estimación · 1 de 3')
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' })
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const audit = await new AxeBuilder({ page })
      .include('.freedom-card')
      .include('.outside-today')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(audit.violations.map((v) => [v.id, v.nodes.map((n) => n.failureSummary)])).toEqual([])
  }
})
