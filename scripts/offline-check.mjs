import { chromium, webkit } from '@playwright/test'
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
  await page.getByRole('button', { name: 'Nueva tarea', exact: true }).click()
  await page.getByLabel('¿Qué quieres hacer?').fill('Tarea creada sin conexión')
  await page.getByRole('button', { name: 'Crear tarea', exact: true }).click()
  await page.reload()
  await page.getByText('Tarea creada sin conexión', { exact: true }).waitFor()
  for (const route of ['tasks', 'calendar', 'gym', 'more', 'today']) {
    await page.goto(`http://localhost:4173/#${route}`)
    await page.getByRole('heading', { level: 1 }).waitFor()
  }
  console.log(
    `${name}: standalone manifest, icons, service worker, five routes offline and persisted task OK`,
  )
  await browser.close()
}
