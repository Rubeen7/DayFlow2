import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { addDays, dayKey, makeInitialData, type Task } from '../src/core/model'
import { isAppData } from '../src/core/storage'

const nav = (page: Page) =>
  page.getByRole('navigation', { name: /Navegación/ }).filter({ visible: true })

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => localStorage.getItem('dayflow.local.v1') !== null)
})

test('crea tarea solo con nombre, sin fecha/categoría/duración obligatorias, y conserva datos previos', async ({
  page,
}) => {
  await page.getByRole('button', { name: /Empezar sin ejemplos/ }).click()
  await page.getByRole('button', { name: 'Nueva tarea', exact: true }).click()
  await page.getByLabel('¿Qué quieres hacer?').fill('Llamar al taller')
  await page.getByRole('button', { name: 'Sin fecha', exact: true }).click()
  await page.getByRole('button', { name: 'Crear tarea', exact: true }).click()

  await nav(page).getByRole('button', { name: 'Tareas', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Sin fecha prevista' })).toBeVisible()
  await expect(page.getByText('Llamar al taller', { exact: true })).toBeVisible()

  await page.reload()
  const saved = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem('dayflow.local.v1')!)
    return raw.tasks.find((t: Task) => t.title === 'Llamar al taller')
  })
  expect(saved.date).toBeUndefined()
  expect(saved.minutes).toBeUndefined()
  expect(saved.category).toBeUndefined()
  expect(saved.required).toBe(true)
  expect(isAppData(makeInitialData())).toBe(true)
})

test('subtareas: alta, edición, reordenación, eliminación, progreso sin XP y aviso no bloqueante', async ({
  page,
}) => {
  await page.getByRole('button', { name: /Empezar sin ejemplos/ }).click()
  await page.getByRole('button', { name: 'Nueva tarea', exact: true }).click()
  await page.getByLabel('¿Qué quieres hacer?').fill('Preparar presentación')
  await page.getByLabel('Nueva subtarea').fill('Paso A')
  await page.getByRole('button', { name: 'Añadir', exact: true }).click()
  await page.getByLabel('Nueva subtarea').fill('Paso B')
  await page.getByRole('button', { name: 'Añadir', exact: true }).click()
  await page.getByLabel('Nueva subtarea').fill('Paso sobrante')
  await page.getByRole('button', { name: 'Añadir', exact: true }).click()

  await page.getByRole('button', { name: 'Eliminar subtarea: Paso sobrante' }).click()
  await page.getByRole('button', { name: 'Subir subtarea: Paso B' }).click()
  await page.getByLabel('Editar subtarea 1').fill('Paso B primero')
  expect(await page.locator('dialog').evaluate((d) => d.scrollWidth <= d.clientWidth)).toBe(true)
  await page.getByRole('button', { name: 'Crear tarea', exact: true }).click()

  const rowProgress = page.getByRole('progressbar', { name: 'Subtareas de Preparar presentación' })
  await expect(rowProgress).toHaveAttribute('aria-valuenow', '0')
  await page.getByRole('button', { name: 'Ver subtareas (0/2)' }).click()
  await page.getByRole('checkbox', { name: 'Paso B primero' }).click()
  await expect(rowProgress).toHaveAttribute('aria-valuenow', '50')
  await expect(
    page.getByRole('progressbar', { name: 'Avance al siguiente nivel' }),
  ).toHaveAttribute('aria-valuenow', '0')

  await page.getByRole('checkbox', { name: 'Completar: Preparar presentación' }).click()
  await expect(page.getByRole('status')).toContainText('Queda 1 subtarea pendiente')
  await expect(
    page.getByRole('progressbar', { name: 'Avance al siguiente nivel' }),
  ).toHaveAttribute('aria-valuenow', '20')

  await page.reload()
  await expect(page.getByRole('button', { name: 'Ver subtareas (1/2)' })).toBeVisible()
  await page.getByRole('button', { name: 'Ver subtareas (1/2)' }).click()
  const steps = page.locator('.subtask-inline-item')
  await expect(steps).toHaveText(['Paso B primero', 'Paso A'])
  await expect(steps.first()).toBeChecked()
  await expect(steps.last()).not.toBeChecked()
})

test('tiempo real opcional al completar y editable posteriormente, notas con enlaces y fecha límite', async ({
  page,
}) => {
  const futureDue = addDays(dayKey(), 3)
  await page.getByRole('button', { name: /Empezar sin ejemplos/ }).click()
  await page.getByRole('button', { name: 'Nueva tarea', exact: true }).click()
  await page.getByLabel('¿Qué quieres hacer?').fill('Revisar factura')
  await page.getByText('Más detalles (fecha límite, tiempo real y notas)').click()
  await page.getByLabel('Fecha límite').fill(futureDue)
  await page.getByLabel('Notas').fill('Portal en https://ejemplo.invalid/factura')
  await page.getByRole('button', { name: 'Crear tarea', exact: true }).click()

  await page.getByRole('button', { name: 'Ver notas', exact: true }).click()
  await expect(page.getByRole('link', { name: 'https://ejemplo.invalid/factura' })).toHaveAttribute(
    'href',
    'https://ejemplo.invalid/factura',
  )

  await page.getByRole('checkbox', { name: 'Completar: Revisar factura' }).click()
  await page.getByRole('button', { name: 'Anotar tiempo', exact: true }).click()
  await page.getByLabel('Minutos empleados (opcional)').fill('18')
  await page.getByRole('button', { name: 'Guardar tiempo', exact: true }).click()
  await expect(page.getByText('Real: 18 min', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Editar: Revisar factura' }).click()
  await page.getByLabel('Tiempo real empleado (min)').fill('22')
  await page.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
  await page.reload()
  await expect(page.getByText('Real: 22 min', { exact: true })).toBeVisible()
})

test('pendientes de reprogramar: no cuentan en libertad hasta moverlas, muestran límite vencido y conservan prioridad dentro del tope', async ({
  page,
}) => {
  const today = dayKey()
  const yesterday = addDays(today, -1)
  const twoDaysAgo = addDays(today, -2)
  const seed = makeInitialData(false)
  seed.tasks = [
    {
      id: 'past-overdue',
      title: 'Enviar informe atrasado',
      date: twoDaysAgo,
      dueDate: yesterday,
      minutes: 30,
      required: true,
      priority: true,
    },
    {
      id: 'past-second',
      title: 'Ordenar escritorio',
      date: yesterday,
      minutes: 15,
      required: true,
      priority: false,
    },
  ]
  await page.evaluate((d) => localStorage.setItem('dayflow.local.v1', JSON.stringify(d)), seed)
  await page.reload()

  const freedomBar = page.getByRole('progressbar', { name: 'Obligaciones completadas' })
  await expect(freedomBar).toHaveAttribute('aria-valuenow', '100')
  await expect(page.getByRole('button', { name: 'Por reprogramar 2' })).toBeVisible()

  await page.getByRole('button', { name: 'Por reprogramar 2', exact: true }).click()
  await expect(page.getByRole('heading', { name: 'Pendientes de reprogramar' })).toBeVisible()
  await expect(page.getByText('Fecha límite vencida', { exact: true })).toBeVisible()
  await expect(page.getByText('Enviar informe atrasado', { exact: true })).toHaveCount(1)
  await page.getByLabel('Buscar una tarea').fill('escritorio')
  await expect(page.locator('.reschedule-item')).toHaveCount(1)
  await page.getByLabel('Limpiar búsqueda').click()

  const overdueCard = page.locator('.reschedule-card')
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(axe.violations.map((v) => v.id)).toEqual([])
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
  ).toBeTruthy()

  await overdueCard
    .locator('.reschedule-item')
    .filter({ hasText: 'Enviar informe atrasado' })
    .getByRole('button', { name: 'Hoy', exact: true })
    .click()
  await overdueCard
    .locator('.reschedule-item')
    .filter({ hasText: 'Ordenar escritorio' })
    .getByRole('button', { name: 'Mañana', exact: true })
    .click()

  await expect(page.getByRole('heading', { name: 'Pendientes de reprogramar' })).toHaveCount(0)
  await nav(page).getByRole('button', { name: 'Mi día', exact: true }).click()
  await expect(freedomBar).toHaveAttribute('aria-valuenow', '0')
  await expect(page.getByText('Enviar informe atrasado', { exact: true })).toBeVisible()
  await page.reload()
  const saved = await page.evaluate(
    () => JSON.parse(localStorage.getItem('dayflow.local.v1')!).tasks,
  )
  expect(saved[0]).toMatchObject({
    date: today,
    originalDate: twoDaysAgo,
    dueDate: yesterday,
    priority: true,
  })
  expect(saved[1]).toMatchObject({ date: addDays(today, 1), originalDate: yesterday })
  const destination = addDays(today, 7)
  seed.tasks.push(
    ...[1, 2, 3].map((n) => ({
      id: 'existing-' + n,
      title: 'Prioridad ' + n,
      date: destination,
      required: true,
      priority: true,
    })),
  )
  await page.evaluate((d) => localStorage.setItem('dayflow.local.v1', JSON.stringify(d)), seed)
  await page.goto('/#tasks')
  await page.reload()
  await overdueCard
    .locator('.reschedule-item')
    .filter({ hasText: 'Enviar informe atrasado' })
    .getByRole('button', { name: 'Elegir fecha' })
    .click()
  await page.getByLabel('Reprogramar Enviar informe atrasado a una fecha').fill(destination)
  await page.getByRole('button', { name: 'Reprogramar', exact: true }).click()
  await expect(page.getByRole('status')).toContainText('tres prioridades')
  await page.getByRole('button', { name: 'Editar: Enviar informe atrasado' }).click()
  await page.getByLabel('Planificada para').fill(today)
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await page.reload()
  const after = await page.evaluate(
    () => JSON.parse(localStorage.getItem('dayflow.local.v1')!).tasks,
  )
  expect(after[0]).toMatchObject({
    date: today,
    originalDate: twoDaysAgo,
    dueDate: yesterday,
    priority: false,
  })
  expect(after.filter((t: Task) => t.date === destination && t.priority)).toHaveLength(3)
})
