import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { addDays, earnedXp, makeInitialData, type AppData, type Task } from '../src/core/model'
import { dayLoad, eventsOn, reorderDay } from '../src/core/planning'
import { persistTask, priorityLimitReached, tasksOn } from '../src/core/recurrence'
import { validateImport } from '../src/core/sync/backup'
import { STORAGE_KEY } from '../src/core/storage'

const today = '2028-12-31'
const tomorrow = addDays(today, 1)
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const saved = (page: Page) =>
  page.evaluate<AppData, string>((key) => JSON.parse(localStorage.getItem(key)!), STORAGE_KEY)
const task = (title: string, props: Partial<Task> = {}): Task => ({
  title,
  id: title,
  required: true,
  priority: false,
  date: today,
  ...props,
})
async function agenda(page: Page, tasks: Task[] = [], data = makeInitialData(false)) {
  await page.clock.setFixedTime(new Date(today + 'T12:00:00Z'))
  await page.addInitScript(
    ({ data, key }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(data))
    },
    {
      data: { ...data, tasks },
      key: STORAGE_KEY,
    },
  )
  await page.goto('/')
  await button(page, 'Mi semana').click()
  await expect(page.locator('.week-plan button')).toHaveCount(7)
}

test('semana de lunes a domingo, cambio de año, volver a hoy y alta en el día seleccionado', async ({
  page,
}) => {
  await agenda(page)
  const days = page.locator('.week-plan button')
  await expect(days.first()).toHaveAttribute('data-date', '2028-12-25')
  await expect(days.last()).toHaveAttribute('aria-current', 'date')
  await button(page, 'Periodo siguiente').click()
  await expect(days.first()).toHaveAttribute('data-date', tomorrow)
  await days.nth(1).click()
  await expect(page.getByLabel('Ir a fecha')).toHaveValue('2029-01-02')
  await button(page, 'Nueva tarea').click()
  await expect(page.getByLabel('Planificada para')).toHaveValue('2029-01-02')
  await page.keyboard.press('Escape')
  await button(page, 'Tarea').click()
  await expect(page.getByLabel('Planificada para')).toHaveValue('2029-01-02')
  await page.getByLabel('¿Qué quieres hacer?').fill('Visita')
  await button(page, 'Crear tarea').click()
  await expect(page.locator('.plan-row .task-name')).toHaveText('Visita')
  await expect(page.locator('.plan-counts')).toContainText('1 sin estimación')
  await expect(page.locator('.plan-summary dd').first()).toHaveText('Sin estimar')
  await button(page, 'Periodo anterior').click()
  await expect(page.getByLabel('Ir a fecha')).toHaveValue('2028-12-26')
  await button(page, 'Hoy').click()
  await expect(page.getByLabel('Ir a fecha')).toHaveValue(today)
  expect((await saved(page)).tasks[0].date).toBe('2029-01-02')
})

test('intervalos solapados y medianoche, estimaciones reales y tareas terminadas', () => {
  const events = [
    { date: today, time: '23:30', duration: 75, id: 'a', title: 'A' },
    { date: today, time: '23:20', duration: 30, id: 'b', title: 'B' },
    { date: tomorrow, time: '00:05', duration: 15, id: 'c', title: 'C' },
  ]
  const tasks = [
    task('A', { minutes: 60 }),
    task('B', { minutes: 30, required: false }),
    task('C'),
    task('D', { minutes: 20, completedAt: '2028-12-31T12:00:00Z', actualMinutes: 100 }),
  ]
  const load = dayLoad(tasks, eventsOn(events, today))
  expect(load).toMatchObject({
    total: 150,
    required: 80,
    optional: 30,
    pendingRequired: 60,
    doneMinutes: 20,
    pendingOptional: 30,
    missing: 1,
    pending: 3,
    completed: 1,
    occupied: 40,
  })
  expect(dayLoad([], eventsOn(events, tomorrow)).occupied).toBe(45)
  expect(dayLoad([], eventsOn(events, addDays(tomorrow, 1))).total).toBe(0)
  expect(events).toHaveLength(3)
})

test('asignar sin fecha y reprogramar dos veces conserva fecha inicial, límite y cupo', async ({
  page,
}) => {
  const yesterday = addDays(today, -1)
  const tasks = [
    task('Sin plan', { date: undefined, required: false }),
    task('Informe', { priority: true, date: yesterday, dueDate: tomorrow }),
    ...['Uno', 'Dos', 'Tres'].map((title) => task(title, { priority: true })),
  ]
  await agenda(page, tasks)
  for (const [section, title] of [
    ['Sin fecha', 'Sin plan'],
    ['Pendientes de reprogramar', 'Informe'],
  ]) {
    await page.locator('.plan-shelf summary').filter({ hasText: section }).click()
    await page.getByRole('button', { name: new RegExp('Asignar ' + title) }).click()
  }
  const report = page.locator('.plan-row').filter({ hasText: 'Informe' })
  await expect(report).toContainText('Límite:')
  await button(page, 'Organizar: Informe').click()
  await button(page, 'Prioridad').click()
  await expect(page.getByRole('status')).toContainText('tres prioridades')
  await expect(button(page, 'Prioridad')).toHaveAttribute('aria-pressed', 'false')
  await button(page, 'Organizar: Uno').click()
  await button(page, 'Prioridad').click()
  await button(page, 'Organizar: Informe').click()
  await button(page, 'Prioridad').click()
  await expect(button(page, 'Prioridad')).toHaveAttribute('aria-pressed', 'true')
  await button(page, 'Mover').click()
  await button(page, 'Mover tarea').click()
  await page.reload()
  const result = await saved(page)
  expect(result.tasks.find((t) => t.id === 'Sin plan')?.date).toBe(today)
  expect(result.tasks.find((t) => t.id === 'Informe')).toMatchObject({
    date: tomorrow,
    originalDate: yesterday,
    dueDate: tomorrow,
    priority: true,
  })
  validateImport(result)
})

test('orden táctil y teclado, edición, cierre y copias conservan la posición', async ({ page }) => {
  await agenda(page, [task('Uno'), task('Dos'), task('Tres')])
  const names = page.locator('.plan-row .task-name')
  await button(page, 'Organizar: Tres').press('Enter')
  await button(page, 'Subir: Tres').click()
  await button(page, 'Subir: Tres').click()
  await expect(names).toHaveText(['Tres', 'Uno', 'Dos'])
  await button(page, 'Editar: Tres').click()
  await page.getByLabel('¿Qué quieres hacer?').fill('Cita')
  await button(page, 'Guardar cambios').click()
  await page.getByRole('checkbox', { name: 'Completar: Cita' }).click()
  await page.reload()
  await expect(names).toHaveText(['Cita', 'Uno', 'Dos'])
  await expect(page.locator('.plan-counts')).toContainText('1 completada')
  const data = await saved(page)
  expect(earnedXp(data)).toBe(20)
  const restored = await page.evaluate(async (data) => {
    const path = '/src/core/sync/backup.ts'
    const { exportBackup, prepareImport, mergeLocal } = await import(path)
    const { data: copy } = await prepareImport(await exportBackup(data))
    return mergeLocal({ ...data, tasks: [] }, copy)
  }, data)
  expect(tasksOn(restored, today, today).map((t) => t.title)).toEqual(['Cita', 'Uno', 'Dos'])
  expect(() =>
    validateImport({
      ...data,
      tasks: [task('Inválida', { planOrder: { version: 1, rank: 0.4 } })],
    }),
  ).toThrow()
  const sequence = tasksOn(data, today, today)
  const changed = reorderDay(sequence, 'Tres', 1)
  expect(changed).toHaveLength(1)
  const next = changed.reduce(persistTask, data)
  expect(tasksOn(next, today, today).map((t) => t.title)).toEqual(['Uno', 'Cita', 'Dos'])
})

test('arrastre en escritorio y alternativa táctil en móvil con temas y sin desbordamientos', async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 375, height: 667 })
  await agenda(page, [task('Primera'), task('Segunda'), task('Pendiente', { date: undefined })])
  const rows = page.locator('.plan-row')
  if (!isMobile) {
    await button(page, 'Organizar: Primera').dragTo(rows.last())
    await expect(page.locator('.task-name')).toHaveText(['Segunda', 'Primera'])
    await button(page, 'Organizar: Segunda').dragTo(page.locator('.week-plan button').first())
    await expect(rows).toHaveCount(1)
    expect((await saved(page)).tasks.find((t) => t.title === 'Segunda')?.date).toBe('2028-12-25')
  }
  await button(page, 'Organizar: Primera').click()
  await page.locator('.plan-shelf summary').first().click()
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await expect(page.locator('html')).toHaveAttribute('data-theme', colorScheme)
    // Auditar la paleta final, no un fotograma intermedio del cambio de tema.
    await page.evaluate(async () => {
      await Promise.allSettled(document.getAnimations().map((animation) => animation.finished))
    })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const audit = await new AxeBuilder({ page })
      .include('.daily-plan')
      .include('.calendar-card')
      .include('.plan-summary')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
      .analyze()
    expect(
      audit.violations.map((v) => [v.id, v.nodes.map((n) => [n.target, n.failureSummary])]),
    ).toEqual([])
  }
})

test('previsión recurrente: ordenar y priorizar solo esa aparición, sin atrasos ni duplicados', async ({
  page,
}) => {
  const data = makeInitialData(false)
  data.series = [
    {
      id: '4b631111-1234-4490-b151-0f9257310001',
      version: 1,
      status: 'active',
      schedule: { frequency: 'daily', start: today },
      template: { title: 'Paseo', minutes: 20, priority: false, required: true },
    },
  ]
  await agenda(page, [task('Compra', { date: tomorrow })], data)
  await page.getByLabel('Ir a fecha').fill(tomorrow)
  await button(page, 'Organizar: Paseo').click()
  await button(page, 'Subir: Paseo').click()
  await button(page, 'Prioridad').click()
  await expect(button(page, 'Mover')).toHaveCount(0)
  await button(page, 'Editar aparición').click()
  await expect(button(page, 'Futuras de la serie')).toBeVisible()
  await page.keyboard.press('Escape')
  await page.getByLabel('Ir a fecha').fill(addDays(tomorrow, 1))
  await expect(page.locator('.plan-row')).toHaveCount(1)
  await expect(page.locator('.plan-row')).not.toContainText('Prioridad')
  await page.reload()
  await page.getByLabel('Ir a fecha').fill(tomorrow)
  await expect(page.locator('.plan-row .task-name')).toHaveText(['Paseo', 'Compra'])
  const savedData = await saved(page)
  expect(savedData.tasks.filter((t) => t.seriesId && t.date === tomorrow)).toHaveLength(1)
  expect(savedData.tasks.filter((t) => t.seriesId && t.date === tomorrow)[0].priority).toBe(true)
  expect(savedData.series).toEqual(data.series)
  expect(savedData.tasks).toHaveLength(3)
})

test('el cupo combina excepciones pausadas, prioridades visibles y previsiones sin duplicar', () => {
  const data = makeInitialData(false)
  const date = '2099-01-02'
  const series = {
    version: 1 as const,
    schedule: { frequency: 'daily' as const, start: date },
    template: { title: 'Paseo', priority: true, required: true },
  }
  data.series = [
    { ...series, status: 'paused', id: 'a' },
    { ...series, status: 'active', id: 'b' },
  ]
  data.tasks = [
    task('Uno', { date, priority: true }),
    task('Paseo', { date, priority: true, id: 'repeat:a:' + date, seriesId: 'a' }),
  ]
  expect(tasksOn(data, date)).toHaveLength(2)
  expect(priorityLimitReached(data, date)).toBe(true)
  expect(priorityLimitReached(data, date, 'Uno')).toBe(false)
  expect(priorityLimitReached(data, date, 'repeat:b:' + date)).toBe(false)
})
