import { napAdvice } from '../src/core/recovery'
import { test, expect, type Page } from '@playwright/test'
import { makeInitialData, earnedXp } from '../src/core/model'
import { updatePersonal, validWellness } from '../src/core/wellness'
import { entries, project } from '../src/core/sync/codec'
import { blankAccount } from '../src/core/sync/types'
import { validateImport, mergeLocal } from '../src/core/sync/backup'
const date = '2026-03-29'
const btn = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
async function start(page: Page, route = 'mind') {
  await page.clock.setFixedTime(new Date(date + 'T09:00:00Z'))
  await page.goto('/#' + route)
  await page.getByRole('heading', { level: 1 }).waitFor()
}
const morning = (p: Page) => p.getByRole('button', { name: /^Mañana / })
const night = (p: Page) => p.getByRole('button', { name: /^Noche / })
test('bienestar: identidad diaria, codec, compatibilidad y aislamiento de XP', () => {
  const base = makeInitialData(false)
  const row = { id: 'morning:' + date, kind: 'morning' as const, date, energy: 1 }
  const next = updatePersonal(
    base,
    row,
    { ...row, energy: 3 },
    { id: 'night:' + date, kind: 'night', date, skipped: true },
  )
  expect(next.wellness).toHaveLength(2)
  expect(earnedXp(next)).toBe(earnedXp(base))
  expect(next.tasks).toEqual(base.tasks)
  expect(validWellness([row, row])).toBe(false)
  for (const fields of [
    { energy: 0 },
    { energy: null },
    { energy: 6 },
    { mood: 2 },
    { skipped: true },
    { id: 'unknown' },
    { date: '2026-02-29' },
  ])
    expect(validWellness([{ ...row, ...fields }])).toBe(false)
  validateImport(base)
  validateImport(next)
  const state = blankAccount('test')
  for (const [key, item] of entries(next))
    state.rows[key] = {
      id: item.id,
      body: item.body,
      owner_id: 'test',
      version: 1,
      deleted: false,
      created_at: '',
      updated_at: '',
    }
  expect(project(state).wellness).toEqual(next.wellness)
  expect(mergeLocal(base, next).wellness).toEqual(next.wellness)
})
test('mañana y noche: omisión, edición parcial y sueño sin repetir', async ({ page }) => {
  await start(page)
  await morning(page).click()
  await expect(page.getByRole('button', { name: /^Energía:/ })).toHaveCount(5)
  await page.getByLabel('Horas dormidas').fill('6.5')
  await btn(page, 'Energía: Normal').click()
  await btn(page, 'Guardar check-in').click()
  await night(page).click()
  await btn(page, 'Omitir este registro').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await expect(night(page)).toContainText('Omitido')
  await night(page).click()
  await btn(page, 'Estado de ánimo: Bueno').click()
  await btn(page, 'Estrés: 2').click()
  await btn(page, 'Guardar check-in').click()
  await morning(page).click()
  await expect(page.getByLabel('Horas dormidas')).toHaveCount(0)
  await btn(page, 'Cerrar').click()
  await night(page).click()
  await expect(btn(page, 'Estrés: 2')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('dialog [aria-pressed=true]')).toHaveCount(2)
  await btn(page, 'Cerrar').click()
  await page.getByLabel('Fecha del check-in').fill('2026-03-28')
  await expect(night(page)).not.toContainText('Editar')
  expect(await page.evaluate(() => localStorage.getItem('dayflow.local.v1'))).not.toContain(
    'wellness',
  )
})
test('mente ligera y diario: revisar, convertir explícitamente y compartir una reflexión nocturna', async ({
  page,
}) => {
  await start(page)
  await night(page).click()
  await btn(page, 'Estrés: 3').click()
  await page.getByLabel('Reflexión opcional').fill('Texto nocturno de prueba')
  await btn(page, 'Guardar check-in').click()
  await btn(page, 'Diario').click()
  await btn(page, 'Nueva entrada').click()
  await page.getByLabel('Tu reflexión').fill('Nota de prueba')
  await btn(page, 'Guardar texto').click()
  await page.getByLabel('Buscar textos').fill('nocturno')
  await expect(page.locator('.well-row')).toHaveCount(1)
  await page.locator('.well-row').click()
  await btn(page, 'Eliminar texto').click()
  await btn(page, 'Confirmar eliminación').click()
  await btn(page, 'Check-ins').click()
  await night(page).click()
  await expect(page.getByLabel('Reflexión opcional')).toHaveValue('')
  await expect(btn(page, 'Estrés: 3')).toHaveAttribute('aria-pressed', 'true')
  await btn(page, 'Cerrar').click()
  await btn(page, 'Ligera').click()
  await btn(page, 'Escribir preocupación').click()
  await page.getByLabel('¿Qué tienes en mente?').fill('Ejemplo privado')
  await page.getByLabel('Revisar el día').fill(date)
  await btn(page, 'Guardar texto').click()
  await expect(page.getByRole('heading', { name: 'Para revisar' })).toBeVisible()
  await page.locator('.well-row').click()
  await btn(page, 'Convertir en tarea').click()
  await expect(page.getByLabel('Título de la tarea')).toHaveValue('')
  await page.getByLabel('Título de la tarea').fill('Actividad de prueba')
  await btn(page, 'Crear tarea').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.locator('.well-row').click()
  await page.getByLabel('Resuelta').check()
  await btn(page, 'Guardar texto').click()
  await expect(page.locator('.well-row')).toContainText('Resuelta')
  const raw = await page.evaluate(() => localStorage.getItem('dayflow.local.v1')!)
  expect(raw).not.toContain('Ejemplo privado')
  expect(
    JSON.parse(raw).tasks.filter((t: { title: string }) => t.title === 'Actividad de prueba'),
  ).toMatchObject([{ required: false }])
})
test('mi porqué: favoritas, fijación, rotación, visión y bajas persistentes', async ({ page }) => {
  await start(page)
  await btn(page, 'Mi porqué').click()
  await expect(page.locator('.phrase-edit')).toHaveCount(7)
  const first = 'Esta etapa de mi vida es temporal.'
  await btn(page, 'Favorita: ' + first).click()
  await btn(page, first).click()
  await btn(page, 'Eliminar frase').click()
  await btn(page, 'Confirmar eliminación').click()
  await btn(page, 'Añadir frase').click()
  await page.getByLabel('Texto personal').fill('Frase de prueba')
  await btn(page, 'Guardar cambios').click()
  await btn(page, 'Fijar: Frase de prueba').click()
  await expect(page.locator('.daily-phrase p')).toHaveText('Frase de prueba')
  await btn(page, 'Otra frase').click()
  await expect(page.locator('.daily-phrase p')).not.toHaveText('Frase de prueba')
  await page.getByLabel('Rotación diaria').check()
  await btn(page, 'Editar La vida que quiero evitar').click()
  await page.getByLabel('Texto personal').fill('Texto de prueba')
  await btn(page, 'Guardar cambios').click()
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await page.reload()
  await btn(page, 'Mi porqué').click()
  await expect(btn(page, first)).toHaveCount(0)
  await expect(page.getByLabel('Rotación diaria')).toBeChecked()
  await expect(page.getByText('Texto de prueba', { exact: true })).toBeVisible()
  await expect(page.locator('.phrase-edit')).toHaveCount(7)
})
test('siesta prudente: ausencia, ventana, medianoche y descanso nocturno', () => {
  expect(napAdvice(undefined, 1, '10:15').title).toContain('Faltan')
  expect(napAdvice(5, undefined, '10:15').duration).toBeUndefined()
  expect(napAdvice(6, 2, '10:15', '00:30').duration).toBe('10–20 min')
  expect(napAdvice(0, 2, '14:00').duration).toBeDefined()
  expect(napAdvice(6, 1, '13:00', '18:00').duration).toBeUndefined()
  expect(napAdvice(6, 1, '14:55').duration).toBeUndefined()
  expect(napAdvice(5, 1, '01:00').duration).toBeUndefined()
  expect(napAdvice(8, 5, '13:00').title).toContain('No parece')
})
test('sueño manual: despertar, edición y orientación compartida con la mañana', async ({
  page,
}) => {
  await start(page, 'sleep')
  await expect(page.locator('.nap-advice')).toContainText('Faltan datos')
  await btn(page, 'Registrar sueño').click()
  await page.getByLabel('Horas dormidas').fill('6')
  await btn(page, 'Guardar sueño').click()
  await btn(page, 'Registrar otra fecha').click()
  await page.getByLabel('Horas dormidas').fill('7')
  await btn(page, 'Guardar sueño').click()
  await expect(page.locator('.well-row')).toHaveCount(2)
  await page.locator('.well-row').last().click()
  await page.getByLabel('Horas dormidas').fill('8')
  await btn(page, 'Guardar sueño').click()
  await expect(page.locator('.well-row').last()).toContainText('8 h')
  await page.goto('/#mind')
  await morning(page).click()
  await expect(page.getByLabel('Horas dormidas')).toHaveCount(0)
  await btn(page, 'Energía: Cansado').click()
  await btn(page, 'Guardar check-in').click()
  await expect(page.locator('.nap-advice')).toContainText('10–20 min')
  await page.goto('/#sleep')
  await page.getByLabel('Hora habitual de acostarte').fill('17:00')
  await btn(page, 'Guardar horario').click()
  await expect(page.locator('.nap-advice')).toContainText('reservar')
  await expect(page.locator('.well-row').first()).toContainText('Cansado')
})
