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
