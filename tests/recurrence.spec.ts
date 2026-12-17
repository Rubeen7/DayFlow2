import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import {
  earnedXp,
  freedom,
  makeInitialData,
  planningDay,
  reschedulableTasks,
  type AppData,
  type Series,
} from '../src/core/model'
import {
  isPending,
  materializeToday,
  nextDate,
  occurrenceId,
  persistTask,
  putSeries,
  scheduled,
  tasksOn,
} from '../src/core/recurrence'
import { mergeLocal, validateImport } from '../src/core/sync/backup'
import { entries, project } from '../src/core/sync/codec'
import { blankAccount } from '../src/core/sync/types'
import type { CloudRow, Operation, Transport } from '../src/core/sync/types'
import type { AccountRepository } from '../src/core/sync/repository'

const start = '2028-02-28'
const series: Series = {
  id: '697c5ea4-64a8-4483-9330-ed704dce38ec',
  version: 1,
  status: 'active',
  schedule: { frequency: 'daily', start },
  template: {
    title: 'Leer',
    category: 'Personal',
    required: true,
    priority: true,
    minutes: 25,
    notes: 'Capítulo',
    subtasks: [{ id: 'uno', title: 'Abrir libro', done: false }],
  },
}
test('calendario civil: Madrid, cambios de hora, semanas, meses cortos y fin inclusivo', () => {
  expect(planningDay(new Date('2028-03-26T22:15:00Z'))).toBe('2028-03-27')
  expect(planningDay(new Date('2028-10-29T22:15:00Z'))).toBe('2028-10-29')
  const weekly = { frequency: 'weekly' as const, start, weekdays: [0, 6], end: '2028-03-26' }
  expect(scheduled(weekly, start)).toBe(true)
  expect(nextDate(weekly, '2028-02-29')).toBe('2028-03-05')
  expect(scheduled(weekly, '2028-03-26')).toBe(true)
  expect(nextDate(weekly, '2028-03-27')).toBeUndefined()
  const monthly = { frequency: 'monthly' as const, start, monthDay: 31 }
  for (const day of [
    '2028-02-29',
    '2028-03-31',
    '2028-04-30',
    '2029-02-28',
    '2029-12-31',
    '2030-01-31',
  ])
    expect(nextDate(monthly, day.slice(0, 8) + '01')).toBe(day)
  expect(nextDate(monthly, '2028-03-01')).toBe('2028-03-31')
})

test('dos dispositivos, tres prioridades, historial, carga, avances y XP derivados', () => {
  const initial = makeInitialData(false)
  initial.tasks = Array.from({ length: 3 }, (_, i) => ({
    id: String(i),
    title: 'Normal',
    required: false,
    date: start,
    priority: true,
  }))
  const a = putSeries(initial, series, undefined, start)
  const b = materializeToday({ ...initial, series: [series] }, start)
  const task = a.tasks[3]
  expect(task).toEqual(b.tasks[3])
  expect(task.priority).toBe(false)
  expect(freedom(a.tasks, start)).toEqual({
    done: 0,
    total: 1,
    percent: 0,
    remaining: 25,
    missing: 0,
    minutes: 25,
    unestimated: 0,
  })
  const completed = persistTask(a, {
    ...task,
    actualMinutes: 15,
    subtasks: [{ ...task.subtasks![0], done: true }],
    completedAt: '2028-02-28T15:00:00Z',
  })
  const later = '2028-03-04'
  const next = materializeToday(completed, later)
  expect(materializeToday(next, later)).toBe(next)
  expect(next.tasks).toHaveLength(5)
  expect(next.tasks[3]).toEqual(completed.tasks[3])
  expect(next.tasks[4].subtasks?.[0].done).toBe(false)
  expect(next.tasks[4].actualMinutes).toBeUndefined()
  expect(next.tasks[4].completedAt).toBeUndefined()
  expect(next.tasks[4].priority).toBe(true)
  expect(earnedXp(next)).toBe(20)
  expect(reschedulableTasks(next.tasks, later)).toEqual(initial.tasks)
  const changed = putSeries(
    next,
    { ...series, template: { ...series.template, title: 'Otra' } },
    undefined,
    later,
  )
  expect(changed.tasks[3]).toEqual(completed.tasks[3])
  expect(tasksOn(changed, '2028-03-05', later)[0].title).toBe('Otra')
  const exception = persistTask(changed, {
    ...tasksOn(changed, '2028-03-05', later)[0],
    title: 'Individual',
  })
  const cancelled = putSeries(exception, { ...series, status: 'cancelled' }, undefined, later)
  expect(tasksOn(cancelled, '2028-03-05', '2028-03-05')).toHaveLength(0)
  expect(cancelled.tasks.at(-1)?.title).toBe('Individual')
  expect(isPending(cancelled, cancelled.tasks.at(-1)!, '2028-03-05')).toBe(false)
})

test('copias anteriores, conversión con avances, omisiones, serialización y validación', () => {
  const base = makeInitialData(false)
  const normal = {
    title: 'Leer',
    id: 'legacy',
    required: true,
    priority: false,
    actualMinutes: 5,
    date: start,
  }
  base.tasks = [normal]
  validateImport(base)
  const data = putSeries(base, series, normal, start)
  expect(data.tasks).toHaveLength(1)
  expect(data.tasks[0].actualMinutes).toBe(5)
  data.omitted = [occurrenceId(series.id, '2028-02-29')]
  validateImport(data)
  const merged = mergeLocal(makeInitialData(false), data)
  expect(mergeLocal(merged, data)).toEqual(merged)
  expect(tasksOn(merged, '2028-02-29', start)).toHaveLength(0)
  const state = blankAccount('test')
  for (const [key, item] of entries(merged))
    state.rows[key] = {
      id: item.id,
      body: item.body,
      deleted: !!item.deleted,
      owner_id: 'test',
      version: 1,
      created_at: '',
      updated_at: '',
    }
  expect(project(state)).toEqual(merged)
  expect(() => validateImport({ ...data, omitted: [data.tasks[0].id] })).toThrow()
  expect(() => validateImport({ ...data, series: [] })).toThrow()
  expect(() =>
    validateImport({
      ...data,
      series: [{ ...series, schedule: { frequency: 'weekly', weekdays: [1, 1], start } }],
    }),
  ).toThrow()
})

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const navigate = (p: Page, name: string) =>
  p
    .getByRole('navigation', { name: /Navegación/ })
    .filter({ visible: true })
    .getByRole('button', { name, exact: true })
    .click()
const saved = (page: Page) =>
  page.evaluate<AppData>(() => JSON.parse(localStorage.getItem('dayflow.local.v1')!))
async function setup(p: Page) {
  await p.clock.setFixedTime(new Date(start + 'T12:00:00Z'))
  await p.goto('/')
  await p.getByRole('button', { name: /Empezar sin ejemplos/ }).click()
  await button(p, 'Nueva tarea').click()
  await expect(p.getByLabel('Frecuencia')).toHaveCount(0)
  await p.getByLabel('¿Qué quieres hacer?').fill('Paseo diario')
  await button(p, 'Repetir tarea').click()
}

test('sin atrasos tras cinco días, edición individual y de serie, pausa y reanudación', async ({
  page,
}) => {
  await setup(page)
  await page.getByLabel('Nueva subtarea').fill('Botella')
  await button(page, 'Crear serie').click()
  await button(page, 'Ver subtareas (0/1)').click()
  await page.getByRole('checkbox', { name: 'Botella' }).click()
  await button(page, 'Editar: Paseo diario').click()
  await page.getByLabel('¿Qué quieres hacer?').fill('Solo hoy')
  await button(page, 'Guardar cambios').click()
  await button(page, 'Editar: Solo hoy').click()
  await button(page, 'Futuras de la serie').click()
  await page.getByLabel('¿Qué quieres hacer?').fill('Pasear')
  await button(page, 'Guardar serie').click()
  await expect(button(page, 'Editar: Solo hoy')).toBeVisible()
  await page.clock.setFixedTime(new Date('2028-03-04T12:00:00Z'))
  await page.reload()
  await navigate(page, 'Tareas')
  await expect(button(page, 'Editar: Pasear')).toBeVisible()
  await expect(button(page, 'Editar: Solo hoy')).toHaveCount(0)
  const data = await saved(page)
  expect(data.tasks.map((t) => [t.date, t.subtasks?.[0].done])).toEqual([
    [start, true],
    ['2028-03-04', false],
  ])
  expect(earnedXp(data)).toBe(0)
  await page.locator('.series-manager summary').click()
  await button(page, 'Pausar').click()
  await page.clock.setFixedTime(new Date('2028-03-06T12:00:00Z'))
  await page.reload()
  await expect(button(page, 'Editar: Pasear')).toHaveCount(0)
  await page.locator('.series-manager summary').click()
  await button(page, 'Reanudar').click()
  await expect(button(page, 'Editar: Pasear')).toBeVisible()
  expect((await saved(page)).tasks).toHaveLength(3)
  await button(page, 'Cancelar serie: Pasear').click()
  await button(page, 'Cancelar serie').click()
  await page.clock.setFixedTime(new Date('2028-03-07T12:00:00Z'))
  await page.reload()
  expect((await saved(page)).series?.[0].status).toBe('cancelled')
  await expect(button(page, 'Editar: Pasear')).toHaveCount(0)
})

test('IndexedDB: generación concurrente, tombstone y conflicto de avances offline', async ({
  page,
}) => {
  await page.goto('/')
  const result = await page.evaluate(
    async ({ series, start }) => {
      const modulePath = '/src/core/sync/repository.ts'
      const recurrencePath = '/src/core/recurrence.ts'
      const { AccountRepository: Repo } = await import(modulePath)
      const { materializeToday, persistTask } = await import(recurrencePath)
      const results = []
      for (const mode of ['duplicate', 'deleted', 'edit', 'conflict']) {
        const owner = crypto.randomUUID()
        const { id, ...body } = series
        const parent: CloudRow = {
          owner_id: owner,
          id,
          body,
          deleted: false,
          version: 1,
          created_at: '',
          updated_at: '',
        }
        let other: CloudRow | undefined
        const transport: Transport = {
          pull: async () => [
            { kind: 'series', row: parent },
            ...(other ? [{ kind: 'tasks' as const, row: other }] : []),
          ],
          push: async (op: Operation) => {
            if (!other) {
              other = {
                ...parent,
                id: op.recordId,
                body: Object.fromEntries(Object.entries(op.body).reverse()),
                deleted: mode === 'deleted' || mode === 'conflict',
              }
              return { status: 'conflict', record: other }
            }
            if (op.base !== other.version || other.deleted)
              throw Error('No debe sobrescribirse una baja')
            other = { ...other, version: other.version + 1, body: op.body }
            return { status: 'ok', record: other }
          },
        }
        const device: AccountRepository = await new Repo(owner, transport).open()
        await device.sync()
        const stale = device.data
        const generated = materializeToday(stale, start)
        await device.edit(device.data, generated)
        if (mode === 'edit' || mode === 'conflict')
          await device.edit(
            device.data,
            persistTask(generated, { ...generated.tasks[0], actualMinutes: 30 }),
          )
        const reopened: AccountRepository = await new Repo(owner, transport).open()
        await reopened.sync()
        if (reopened.error) throw Error(reopened.error)
        const conflicts = Object.keys(reopened.state.conflicts)
        if (mode === 'conflict') await reopened.resolve(conflicts[0], 'remote')
        // Otra pestaña presenta un alta calculada antes de recibir la baja.
        await reopened.edit(stale, generated)
        const data = materializeToday(reopened.data, start)
        results.push([
          conflicts.length,
          reopened.state.outbox.length,
          data.tasks.length,
          data.tasks[0]?.actualMinutes ?? 0,
        ])
      }
      return results
    },
    { series, start },
  )
  expect(result).toEqual([
    [0, 0, 1, 0],
    [0, 0, 0, 0],
    [0, 0, 1, 30],
    [1, 0, 0, 0],
  ])
})

test('una tarea completada crea su serie desde mañana sin duplicar XP ni tiempo real', async ({
  page,
}) => {
  await setup(page)
  await button(page, 'Quitar repetición').click()
  await page.locator('.editor-details summary').click()
  await page.getByLabel('Tiempo real empleado (min)').fill('35')
  await page.getByLabel('Notas').fill('Traer agua')
  await button(page, 'Crear tarea').click()
  await page.getByRole('checkbox', { name: 'Completar: Paseo diario' }).click()
  const original = await saved(page)
  expect(earnedXp(original)).toBe(20)
  await button(page, 'Editar: Paseo diario').click()
  await button(page, 'Repetir tarea').click()
  await expect(page.getByLabel('Fecha de inicio')).toHaveValue('2028-02-29')
  await button(page, 'Crear serie').click()
  await expect.poll(async () => (await saved(page)).series).toHaveLength(1)
  expect((await saved(page)).tasks).toEqual(original.tasks)
  await page.clock.setFixedTime(new Date('2028-02-29T12:00:00Z'))
  await page.reload()
  await expect(button(page, 'Editar: Paseo diario')).toBeVisible()
  // La previsión ya es visible antes de que el efecto de persistencia guarde la aparición.
  await expect.poll(async () => (await saved(page)).tasks).toHaveLength(2)
  const next = await saved(page)
  expect(next.tasks[1].date).toBe('2028-02-29')
  expect(next.tasks[1].notes).toBe('Traer agua')
  expect(next.tasks[1].actualMinutes).toBeUndefined()
  expect(earnedXp(next)).toBe(20)
  await page.getByRole('checkbox', { name: 'Completar: Paseo diario' }).click()
  await page.reload()
  expect(earnedXp(await saved(page))).toBe(40)
})

test('selector semanal, mensual, Agenda virtual y eliminación futura persistente', async ({
  page,
}) => {
  await setup(page)
  await page.getByLabel('Frecuencia').selectOption('weekly')
  await button(page, 'miércoles').click()
  await expect(button(page, 'miércoles')).toHaveAttribute('aria-pressed', 'true')
  expect(await page.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  const audit = await new AxeBuilder({ page })
    .include('dialog')
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze()
  expect(audit.violations.map((v) => v.id)).toEqual([])
  await button(page, 'Crear serie').click()
  await navigate(page, 'Tareas')
  await page.locator('.series-manager summary').click()
  await button(page, 'Editar serie: Paseo diario').click()
  await page.getByLabel('Frecuencia').selectOption('monthly')
  await page.getByLabel('Día del mes').selectOption('31')
  await page.getByLabel('Fin (opcional)').fill('2028-03-31')
  await button(page, 'Guardar serie').click()
  await navigate(page, 'Agenda')
  await page.getByLabel('Ir a fecha').fill('2028-02-29')
  await button(page, 'Editar: Paseo diario').click()
  await button(page, 'Eliminar aparición').click()
  await button(page, 'Confirmar eliminación').click()
  await expect(button(page, 'Editar: Paseo diario')).toHaveCount(0)
  await page.reload()
  await page.getByLabel('Ir a fecha').fill('2028-02-29')
  await expect(button(page, 'Editar: Paseo diario')).toHaveCount(0)
  await page.getByLabel('Ir a fecha').fill('2028-03-31')
  await expect(button(page, 'Editar: Paseo diario')).toBeVisible()
  await page.getByLabel('Ir a fecha').fill('2028-04-30')
  await expect(button(page, 'Editar: Paseo diario')).toHaveCount(0)
  const data = await saved(page)
  expect(data.tasks).toHaveLength(1)
  expect(data.omitted).toEqual([occurrenceId(data.series![0].id, '2028-02-29')])
  const roundtrip = await page.evaluate(async (data) => {
    const path = '/src/core/sync/backup.ts'
    const { exportBackup, prepareImport } = await import(path)
    return (await prepareImport(await exportBackup(data))).data
  }, data)
  expect(roundtrip).toEqual(data)
})
