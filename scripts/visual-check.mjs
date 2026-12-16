import { chromium, webkit } from '@playwright/test'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import { localOnly } from './local-only.mjs'
const output = 'artifacts/phase-2'
await fs.mkdir(output, { recursive: true })
const routes = {
  today: 'Mi día',
  tasks: 'Tareas',
  calendar: 'Agenda',
  gym: 'Gimnasio',
  more: 'Más',
}
const sizes = [
  { name: 'iphone-se', width: 375, height: 667, engine: webkit },
  { name: 'iphone-13', width: 390, height: 844, engine: webkit },
  { name: 'iphone-large', width: 430, height: 932, engine: webkit },
  { name: 'desktop-1280', width: 1280, height: 900, engine: chromium },
  { name: 'desktop-1440', width: 1440, height: 1000, engine: chromium },
]
const gallery = []
for (const size of sizes) {
  const browser = await size.engine.launch()
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({
      viewport: { width: size.width, height: size.height },
      colorScheme: theme,
      locale: 'es-ES',
      timezoneId: 'Europe/Madrid',
      isMobile: size.engine === webkit,
      hasTouch: size.engine === webkit,
      deviceScaleFactor: 1,
    })
    await localOnly(context, 5173)
    const page = await context.newPage()
    const errors = []
    page.on('pageerror', (error) => errors.push(error.message))
    for (const [route, label] of Object.entries(routes)) {
      await page.goto(`http://localhost:5173/#${route}`)
      await page.locator('h1').waitFor()
      await page.evaluate(() => document.fonts.ready)
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        true,
        `${size.name} ${theme} ${route}: horizontal overflow`,
      )
      const file = `${size.name}-${theme}-${route}.png`
      await page.screenshot({ path: `${output}/${file}`, fullPage: true, animations: 'disabled' })
      gallery.push({ file, label, size: size.name, theme, width: size.width })
    }
    assert.deepEqual(errors, [], `${size.name} ${theme}: JavaScript errors`)
    await context.close()
  }
  await browser.close()
  console.log(`${size.name}: five screens, light + dark captured; no overflow or JS errors`)
}
const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>DayFlow · Revisión visual fase 2</title><style>body{font-family:system-ui;background:#f7f8fa;color:#292a38;margin:0;padding:32px}h1{font-size:28px}p{color:#626575;line-height:1.6}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(280px,1fr));gap:20px}figure{margin:0;background:white;border:1px solid #e5e5ee;border-radius:14px;overflow:hidden}img{width:100%;height:430px;object-fit:contain;object-position:top;background:#eee}figcaption{padding:16px;font-size:14px}a{color:#7255bc}header{max-width:900px;margin-bottom:28px}</style><header><h1>DayFlow · Fase 2</h1><p>50 capturas: cinco pantallas, cinco tamaños y dos temas. Datos de demostración en contextos de navegador independientes; no contienen datos del usuario. Pulsa una imagen para verla completa. WebKit emulado no equivale a un iPhone físico.</p></header><main>${gallery.map((g) => `<figure><a href="${g.file}"><img loading="lazy" src="${g.file}" alt="${g.label}, ${g.size}, ${g.theme}"></a><figcaption><strong>${g.label}</strong> · ${g.size} (${g.width}px)<br>${g.theme === 'light' ? 'Claro' : 'Oscuro'}</figcaption></figure>`).join('')}</main></html>`
await fs.writeFile(`${output}/index.html`, html, 'utf8')
