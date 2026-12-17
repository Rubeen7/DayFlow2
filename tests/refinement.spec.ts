import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import { makeInitialData, dayKey, addDays } from '../src/core/model'
const nav = (page: Page) =>
  page.getByRole('navigation', { name: /Navegación/ }).filter({ visible: true })
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => localStorage.getItem('dayflow.local.v1') !== null)
})
test('tarea rápida, progreso XP y deshacer sin duplicar experiencia', async ({ page }) => {
  await page.getByLabel('Título de tarea rápida').fill('Revisar el presupuesto')
  await page.getByLabel('Título de tarea rápida').press('Enter')
  const progress = page.getByRole('progressbar', { name: 'Obligaciones completadas' })
  await expect(progress).toHaveAttribute('aria-valuenow', '23')
  await page.getByRole('checkbox', { name: 'Completar: Revisar el presupuesto' }).click()
  await expect(progress).toHaveAttribute('aria-valuenow', '43')
  await expect(
    page.getByRole('progressbar', { name: 'Avance al siguiente nivel' }),
  ).toHaveAttribute('aria-valuenow', '60')
  await page.getByRole('button', { name: 'Deshacer', exact: true }).click()
  await expect(progress).toHaveAttribute('aria-valuenow', '23')
  await page.reload()
  await expect(
    page.getByRole('checkbox', { name: 'Completar: Revisar el presupuesto' }),
  ).toHaveAttribute('aria-checked', 'false')
  await expect(
    page.getByRole('progressbar', { name: 'Avance al siguiente nivel' }),
  ).toHaveAttribute('aria-valuenow', '40')
})
test('acceso de cinco minutos no sustituye una sesión existente', async ({ page }) => {
  await page.getByRole('button', { name: 'Empezar 5 minutos' }).click()
  await expect(page.getByRole('timer')).toContainText('05:00')
  await page.getByRole('button', { name: 'Empezar', exact: true }).click()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await nav(page).getByRole('button', { name: 'Tareas', exact: true }).click()
  await page.getByRole('button', { name: 'Abrir concentración' }).click()
  const total = await page.evaluate(
    () => JSON.parse(localStorage.getItem('dayflow.local.v1')!).focus.total,
  )
  expect(total).toBe(300)
  await expect(page.getByRole('button', { name: 'Pausar' })).toBeVisible()
  await expect(page.locator('.floating-focus')).toHaveCount(0)
})
test('filtros por tipo y búsqueda conservan las tareas', async ({ page }) => {
  await nav(page).getByRole('button', { name: 'Tareas', exact: true }).click()
  await page.getByRole('button', { name: 'Opcionales', exact: true }).click()
  await expect(page.locator('.task-row')).toHaveCount(1)
  await expect(page.getByText('Leer un capítulo, sin prisa', { exact: true })).toBeVisible()
  await page.getByLabel('Buscar una tarea').fill('no coincide')
  await expect(page.getByText('No encontramos esa tarea')).toBeVisible()
  await page.getByRole('button', { name: 'Limpiar búsqueda' }).click()
  await expect(page.locator('.task-row')).toHaveCount(1)
})
test('agenda selecciona fecha, anuncia indicadores y crea tarea en esa fecha', async ({ page }) => {
  await nav(page).getByRole('button', { name: 'Agenda', exact: true }).click()
  await expect(page.locator('.week-strip button[aria-pressed=true]')).toHaveAttribute(
    'aria-label',
    /2 eventos, 5 tareas/,
  )
  await page.getByRole('button', { name: 'Día', exact: true }).click()
  await page.getByRole('button', { name: 'Periodo siguiente' }).click()
  await expect(page.getByLabel('Ir a fecha')).toHaveValue(addDays(dayKey(), 1))
  await page.getByLabel('Ir a fecha').fill('2028-02-29')
  await page.getByRole('button', { name: 'Tarea', exact: true }).click()
  await expect(page.getByLabel('Planificada para')).toHaveValue('2028-02-29')
  await page.getByLabel('¿Qué quieres hacer?').fill('Plan del día bisiesto')
  await page.getByRole('button', { name: 'Crear tarea', exact: true }).click()
  await expect(page.getByText('Plan del día bisiesto', { exact: true })).toBeVisible()
})
test('gimnasio distingue historial real, descanso y módulos pendientes', async ({ page }) => {
  await nav(page).getByRole('button', { name: 'Gimnasio', exact: true }).click()
  await page
    .getByRole('navigation', { name: 'Secciones de gimnasio' })
    .getByRole('button', { name: 'Constancia', exact: true })
    .click()
  await expect(page.locator('.training-heatmap>div')).toHaveCount(28)
  await expect(page.getByText(/Aún no has registrado entrenamientos/)).toBeVisible()
  await page.getByRole('button', { name: 'Fotografías', exact: true }).click()
  await expect(page.getByText(/Todavía no se almacenan fotografías/)).toBeVisible()
  await expect(page.locator('input[type=file]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Evolución física', exact: true }).click()
  await expect(page.getByText(/No se recogen datos de salud/)).toBeVisible()
})
test('v1 conserva íntegros todos los registros al navegar y recargar', async ({ page }) => {
  const legacy = makeInitialData(false)
  legacy.settings = { name: 'Lucía', theme: 'dark', haptics: false }
  legacy.tasks = [
    {
      id: 'legacy-task',
      title: 'Un pendiente mío',
      date: dayKey(),
      minutes: 35,
      category: 'Trabajo',
      required: true,
      priority: true,
    },
  ]
  legacy.events = [
    { id: 'legacy-event', title: 'Una cita', date: dayKey(), time: '16:00', duration: 30 },
  ]
  legacy.workouts = [addDays(dayKey(), -3)]
  legacy.sessions = [
    { id: 'legacy-focus', date: addDays(dayKey(), -2), minutes: 25, taskId: 'legacy-task' },
  ]
  legacy.focus = { total: 1500, remaining: 900, endsAt: null, taskId: 'legacy-task' }
  await page.evaluate(
    (data) => localStorage.setItem('dayflow.local.v1', JSON.stringify(data)),
    legacy,
  )
  await page.reload()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Lucía')
  for (const name of ['Tareas', 'Agenda', 'Gimnasio', 'Más', 'Mi día'])
    await nav(page).getByRole('button', { name, exact: true }).click()
  await page.reload()
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('dayflow.local.v1')!))).toEqual(
    legacy,
  )
})
test('al terminar obligaciones se invita a descansar, sin añadir trabajo', async ({ page }) => {
  await page.getByRole('checkbox', { name: 'Completar: Avanzar con el proyecto personal' }).click()
  await page.getByRole('checkbox', { name: 'Completar: Repasar el próximo examen' }).click()
  await expect(page.getByRole('progressbar', { name: 'Obligaciones completadas' })).toHaveAttribute(
    'aria-valuenow',
    '100',
  )
  await expect(page.getByText('El resto del día es tuyo.')).toBeVisible()
  await expect(page.locator('.freedom-card').getByRole('button')).toHaveCount(0)
})
test('modales accesibles, Escape y foco devuelto; padding no cierra el formulario', async ({
  page,
}) => {
  const trigger = page.getByRole('button', { name: 'Nueva tarea', exact: true })
  // WebKit intentionally does not focus buttons on touch; verify the keyboard flow.
  await trigger.focus()
  await page.keyboard.press('Enter')
  const dialog = page.getByRole('dialog', { name: 'Nueva tarea', exact: true })
  await expect(page.getByLabel('¿Qué quieres hacer?')).toBeFocused()
  await page.getByRole('button', { name: 'Crear tarea', exact: true }).focus()
  await page.keyboard.press('Tab')
  await expect(dialog.getByRole('button', { name: 'Cerrar' })).toBeFocused()
  await dialog.click({ position: { x: 4, y: 4 } })
  await expect(dialog).toBeVisible()
  const axe = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21aa']).analyze()
  expect(axe.violations.map((v) => v.id)).toEqual([])
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(trigger).toBeFocused()
})

test('el editor sigue utilizable con poca altura y no hereda la fecha de Agenda en Mi día', async ({
  page,
}) => {
  await nav(page).getByRole('button', { name: 'Agenda', exact: true }).click()
  await page.getByLabel('Ir a fecha').fill('2028-02-29')
  await page.getByRole('button', { name: 'Tarea', exact: true }).click()
  await page.getByRole('button', { name: 'Cerrar', exact: true }).click()
  await nav(page).getByRole('button', { name: 'Mi día', exact: true }).click()
  await page.getByRole('button', { name: /Empezar sin ejemplos/ }).click()
  await page.getByRole('button', { name: 'Elegir una prioridad' }).click()
  await expect(page.getByLabel('Planificada para')).toHaveValue(dayKey())
  await page.setViewportSize({ width: 375, height: 360 })
  await page.getByLabel('¿Qué quieres hacer?').fill('Crear con poca altura')
  const submit = page.getByRole('button', { name: 'Crear tarea', exact: true })
  await submit.scrollIntoViewIfNeeded()
  const rect = await submit.boundingBox()
  expect(rect!.y).toBeGreaterThanOrEqual(0)
  expect(rect!.y + rect!.height).toBeLessThanOrEqual(360)
  await submit.click()
  await expect(page.getByText('Crear con poca altura', { exact: true })).toBeVisible()
})
test('más agrupa módulos y diferencia niveles actuales de logros pendientes', async ({ page }) => {
  await nav(page).getByRole('button', { name: 'Más', exact: true }).click()
  for (const title of [
    'Bienestar',
    'Desarrollo personal',
    'Responsabilidades y proyectos',
    'Progreso',
    'Configuración',
  ])
    await expect(page.getByRole('heading', { name: title, exact: true })).toBeVisible()
  await page.getByRole('button', { name: /Niveles y logros Niveles activos/ }).click()
  await expect(page.getByRole('heading', { name: 'Logros · Próximamente' })).toBeVisible()
  await expect(
    page
      .getByRole('dialog', { name: 'Niveles y logros' })
      .getByRole('progressbar', { name: 'Avance al siguiente nivel' }),
  ).toHaveAttribute('aria-valuenow', '40')
})
test('prioridades cerca del inicio y controles táctiles suficientes', async ({
  page,
  isMobile,
}) => {
  if (isMobile) {
    await page.setViewportSize({ width: 375, height: 667 })
    const box = await page
      .getByRole('heading', { name: 'Tus prioridades', exact: true })
      .boundingBox()
    expect(box!.y).toBeLessThan(460)
  }
  for (const selector of [
    '.task-check',
    '.edit-task',
    '.topbar .button.primary',
    '.topbar .focus-shortcut',
  ]) {
    const box = await page.locator(selector).first().boundingBox()
    // Account for fractional coordinates during the subtle entrance transform.
    expect(box!.width).toBeGreaterThanOrEqual(43.99)
    expect(box!.height).toBeGreaterThanOrEqual(43.99)
  }
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await expect
    .poll(
      async () =>
        await page
          .locator('.progress-track>span')
          .first()
          .evaluate((e) => getComputedStyle(e).transitionDuration),
    )
    .toBe('0s')
  // Seven day targets must remain comfortable even on the smallest tested iPhone.
  await page.setViewportSize({ width: 375, height: 667 })
  await nav(page).getByRole('button', { name: 'Agenda', exact: true }).click()
  const week = await page.locator('.week-strip>button').first().boundingBox()
  expect(week!.width).toBeGreaterThanOrEqual(44)
  await page.getByRole('button', { name: 'Mes', exact: true }).click()
  const month = await page.locator('.month-grid>button').first().boundingBox()
  expect(month!.width).toBeGreaterThanOrEqual(44)
  expect(month!.height).toBeGreaterThanOrEqual(44)
  await nav(page).getByRole('button', { name: 'Gimnasio', exact: true }).click()
  const gymDay = await page.locator('.week-strip>button').first().boundingBox()
  expect(gymDay!.width).toBeGreaterThanOrEqual(44)
})
