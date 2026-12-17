import { chromium, webkit, expect } from '@playwright/test'
import assert from 'node:assert/strict'
import { localOnly } from './local-only.mjs'
for (const [name, engine] of Object.entries({ chromium, webkit })) {
  const browser = await engine.launch()
  const context = await browser.newContext()
  await localOnly(context, 4173)
  const page = await context.newPage()
  await page.goto('http://localhost:4173/')
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
  })
  await page.reload()
  await page.waitForFunction(() => !!navigator.serviceWorker.controller)
  const manifest = await page.evaluate(async () => (await fetch('/manifest.webmanifest')).json())
  assert.equal(manifest.short_name, 'DayFlow')
  assert.equal(manifest.display, 'standalone')
  assert.equal(manifest.start_url, '/')
  for (const icon of manifest.icons) {
    const result = await page.request.get(`http://localhost:4173${icon.src}`)
    assert.equal(result.status(), 200)
  }
  await context.setOffline(true)
  await page.reload()
  await page.getByRole('heading', { level: 1 }).waitFor()
  const bar = page.getByRole('progressbar', { name: 'Obligaciones completadas' })
  await page.getByRole('button', { name: /Empezar sin ejemplos/ }).click()
  await expect(bar).toHaveAttribute('aria-valuetext', /Día libre/)
  await page.getByRole('button', { name: 'Nueva tarea', exact: true }).click()
  await page.getByLabel('¿Qué quieres hacer?').fill('Tarea creada sin conexión')
  await page.getByRole('button', { name: 'Crear tarea', exact: true }).click()
  await page.reload()
  await page.getByText('Tarea creada sin conexión', { exact: true }).waitFor()
  await expect(bar).toHaveAttribute('aria-valuenow', '0')
  await expect(page.locator('.freedom-load')).toContainText('1 sin estimación')
  await page.getByRole('checkbox', { name: 'Completar: Tarea creada sin conexión' }).click()
  await expect(bar).toHaveAttribute('aria-valuenow', '100')
  await page.reload()
  await expect(bar).toHaveAttribute('aria-valuenow', '100')
  await expect(page.locator('.freedom-card')).toContainText('Disfruta de tu tiempo.')
  for (const route of ['tasks', 'calendar', 'gym', 'more', 'today']) {
    await page.goto(`http://localhost:4173/#${route}`)
    await page.getByRole('heading', { level: 1 }).waitFor()
  }
  await page.goto('http://localhost:4173/#gym')
  const gymButton = (label) => page.getByRole('button', { name: label, exact: true })
  await gymButton('Peso').click()
  await gymButton('Registrar peso').click()
  await page.getByLabel('Peso (kg)').fill('71.5')
  await gymButton('Guardar medición').click()
  await gymButton('Fotos').click()
  await gymButton('Frontal').click()
  await page.locator('dialog input[type=file]').last().setInputFiles('public/icon-192.png')
  await expect(page.locator('.photo-slots img')).toBeVisible()
  await page.reload()
  await gymButton('Peso').click()
  await expect(page.locator('.weight-now')).toHaveText('71,5 kg')
  await gymButton('Fotos').click()
  await expect(page.locator('.photo-slots img')).toBeVisible()
  console.log(
    `${name}: standalone manifest, icons, service worker, five routes offline, persisted freedom, weight and photo OK`,
  )
  await browser.close()
}
