import { test, expect, type Page } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { makeInitialData, earnedXp, type AppData } from '../src/core/model'
import { changePlan, recordWorkout, trainingStats, workoutOn } from '../src/core/gym'
import { entries, project } from '../src/core/sync/codec'
import { blankAccount } from '../src/core/sync/types'
import { validateImport } from '../src/core/sync/backup'
const routine = {
  title: 'Torso',
  subtitle: 'Espalda',
  minutes: 45,
  exercises: [{ name: 'Remo', sets: '4 × 8-12' }],
}
const monday = '2025-12-29'
test('rutinas anteriores, historial por vigencia, rachas entre años y XP sin duplicados', () => {
  const state = blankAccount('owner')
  for (const weekday of [1, 2, 4]) {
    const id = 'routine-' + weekday
    state.rows['routines:' + id] = {
      owner_id: 'owner',
      id,
      version: 1,
      deleted: false,
      created_at: monday + 'T09:00:00Z',
      updated_at: monday + 'T09:00:00Z',
      body: { ...routine, weekday },
    }
  }
  let d = project(state)
  expect(workoutOn(d, '2025-12-22')).toBeNull()
  expect(trainingStats(d, '2025-11', monday).consistency).toBeNull()
  for (const date of [monday, '2025-12-30', '2025-12-31', '2026-01-01']) d = recordWorkout(d, date)
  expect(trainingStats(d, '2026-01', '2026-01-05')).toMatchObject({
    streak: 3,
    best: 3,
    consistency: 50,
  })
  expect(trainingStats(d, '2026-01', '2026-01-06').streak).toBe(0)
  d = recordWorkout(d, '2026-01-06')
  expect(trainingStats(d, '2026-01', '2026-01-07').streak).toBe(1)
  d = changePlan(d, 1, null, '2026-01-07')
  expect(workoutOn(d, '2026-01-12')).toBeNull()
  expect(workoutOn(d, monday)?.title).toBe('Torso')
  expect(trainingStats(d, '2026-01', '2026-01-07').best).toBe(3)
  expect(earnedXp(d)).toBe(200)
  expect(earnedXp(recordWorkout(d, monday))).toBe(160)
  expect(entries(d).get('workouts:' + monday)?.body.routine).toEqual(routine)
  validateImport(d)
})
const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function gym(page: Page, data: AppData = makeInitialData(false)) {
  await page.clock.setFixedTime(new Date(monday + 'T10:00:00Z'))
  await page.addInitScript((d) => {
    if (!localStorage.getItem('dayflow.local.v1'))
      localStorage.setItem('dayflow.local.v1', JSON.stringify(d))
  }, data)
  await page.goto('/#gym')
  await expect(button(page, 'Rutina')).toBeVisible()
}
test('configurar, reordenar, registrar, consultar y corregir una sesión', async ({ page }) => {
  await gym(page)
  await button(page, 'Rutina').click()
  await page.getByLabel('Nombre del entrenamiento').fill('Pecho')
  await page.getByLabel('Ejercicio 1', { exact: true }).fill('Press')
  await page.getByLabel('Series × repeticiones').fill('4 × 10')
  await button(page, 'Añadir ejercicio').click()
  await page.getByLabel('Ejercicio 2', { exact: true }).fill('Fondos')
  await page.getByLabel('Series × repeticiones').last().fill('3 × 8')
  await button(page, 'Subir 2').click()
  await button(page, 'Guardar rutina').click()
  await expect(page.locator('.exercise-list strong')).toHaveText(['Fondos', 'Press'])
  await button(page, 'Marcar entrenamiento completado').click()
  await page.reload()
  await button(page, 'Rutina').click()
  await page.getByLabel('Nombre del entrenamiento').fill('Pecho y hombro')
  await button(page, 'Guardar rutina').click()
  await expect(page.locator('.workout-title h2')).toHaveText('Pecho')
  await button(page, 'Calendario').click()
  await expect(page.locator('.gym-stats strong').first()).toHaveText('1')
  await button(page, 'Mes siguiente').click()
  await button(page, '2026-01-05 · Previsto').click()
  await expect(page.getByRole('dialog')).toContainText('Pecho y hombro')
  await expect(page.getByRole('dialog').getByRole('button', { name: /Registrar/ })).toHaveCount(0)
  await button(page, 'Cerrar').click()
  await button(page, 'Mes anterior').click()
  await button(page, monday + ' · Hecho').click()
  await expect(
    page.getByRole('dialog').getByRole('heading', { name: 'Pecho', exact: true }),
  ).toBeVisible()
  await button(page, 'Deshacer registro').click()
  await button(page, '2025-12-28 · Sin seguimiento').click()
  await button(page, 'Registrar entrenamiento adicional').click()
  await expect(button(page, '2025-12-28 · Extra')).toBeVisible()
  await expect(page.locator('.gym-stats strong').first()).toHaveText('0')
})
test('peso privado: altas, gráfico, edición, recarga y eliminación', async ({ page }) => {
  await gym(page)
  await button(page, 'Peso').click()
  for (const [date, value] of [
    ['2025-12-20', '73.5'],
    [monday, '74'],
  ]) {
    await button(page, 'Registrar peso').click()
    await page.getByLabel('Peso (kg)').fill(value)
    await page.getByLabel('Fecha de medición').fill(date)
    await button(page, 'Guardar medición').click()
  }
  await expect(page.locator('.weight-chart')).toBeVisible()
  await expect(page.locator('.weight-changes strong').first()).toHaveText('+0,5 kg')
  await page.locator('.history-group button').first().click()
  await page.getByLabel('Peso (kg)').fill('73')
  await button(page, 'Guardar medición').click()
  await expect(page.locator('.weight-now')).toHaveText('73 kg')
  await page.reload()
  await button(page, 'Peso').click()
  await expect(page.locator('.weight-now')).toHaveText('73 kg')
  expect(await page.evaluate(() => localStorage.getItem('dayflow.local.v1'))).not.toContain(
    'weights',
  )
  await page.locator('.history-group button').first().click()
  await button(page, 'Eliminar medición').click()
  await button(page, 'Confirmar eliminación').click()
  await expect(page.locator('.weight-now')).toHaveText('73,5 kg')
})
test('fotos privadas: dos meses, sustitución, recuperación, comparación y baja', async ({
  page,
  isMobile,
}) => {
  if (isMobile) await page.setViewportSize({ width: 375, height: 720 })
  await gym(page)
  await button(page, 'Fotos').click()
  const file = 'public/icon-192.png'
  for (const month of ['2025-11', '2025-12', '2025-12']) {
    await page.getByLabel('Mes de seguimiento').fill(month)
    await button(page, 'Frontal').click()
    await page.locator('dialog input[type=file]').last().setInputFiles(file)
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect(page.locator('.photo-slots img')).toHaveAttribute('src', /^blob:/)
  }
  await page.reload()
  await button(page, 'Fotos').click()
  await expect(page.locator('.comparison img')).toHaveCount(2)
  await button(page, 'Deslizador').click()
  await page.getByRole('slider').press('ArrowRight')
  await expect(page.getByRole('slider')).toHaveValue('51')
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBeTruthy()
  expect(await page.evaluate(() => localStorage.getItem('dayflow.local.v1'))).not.toContain('.jpg')
  await button(page, 'Frontal').click()
  await button(page, 'Eliminar foto').click()
  await button(page, 'Confirmar eliminación').click()
  await expect(page.locator('.comparison')).toHaveCount(0)
})

test('copia fotográfica: valida el archivo y restaura el JPEG por su referencia', async ({
  page,
}) => {
  await gym(page)
  await button(page, 'Fotos').click()
  await button(page, 'Frontal').click()
  const file = page.locator('dialog input[type=file]').last()
  await file.setInputFiles({
    name: 'roto.jpg',
    mimeType: 'image/jpeg',
    buffer: Buffer.from('no es un JPEG'),
  })
  await expect(page.getByRole('dialog').getByRole('alert')).toBeVisible()
  await file.setInputFiles('public/icon-192.png')
  await expect(page.locator('.photo-slots img')).toBeVisible()
  await button(page, 'Frontal').click()
  async function download(label: string) {
    const waiting = page.waitForEvent('download')
    await button(page, label).click()
    const result = await waiting
    return { name: result.suggestedFilename(), buffer: await readFile(await result.path()) }
  }
  const jpeg = await download('Descargar copia')
  expect(jpeg.buffer[0]).toBe(255)
  await button(page, 'Cerrar').click()
  await page.goto('/#more')
  const json = await download('Exportar copia verificada')
  expect(JSON.parse(json.buffer.toString()).data.photos[0].file).toBe(jpeg.name)
  await page.goto('/#gym')
  await button(page, 'Fotos').click()
  await button(page, 'Frontal').click()
  await button(page, 'Eliminar foto').click()
  await button(page, 'Confirmar eliminación').click()
  await page.goto('/#more')
  await page
    .getByLabel('Importar copia de seguridad')
    .setInputFiles({ ...json, mimeType: 'application/json' })
  await button(page, 'Confirmar importación').click()
  await expect(page.getByRole('dialog').getByRole('alert')).toContainText('Adjunta la copia')
  await page.getByLabel(/Adjuntar JPEG/).setInputFiles({ ...jpeg, mimeType: 'image/jpeg' })
  await button(page, 'Confirmar importación').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.goto('/#gym')
  await button(page, 'Fotos').click()
  await expect(page.locator('.photo-slots img')).toBeVisible()
})
