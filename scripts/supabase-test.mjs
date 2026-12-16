// Real local Supabase, disposable test accounts only. No hosted target accepted.
import { execFileSync, spawn } from 'node:child_process'
import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { chromium, webkit, expect } from '@playwright/test'
import fs from 'node:fs/promises'
const status = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '--output-format', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  ),
)
const url = status.API_URL
assert.ok(
  ['127.0.0.1', 'localhost'].includes(new URL(url).hostname),
  'Only a local test stack is allowed',
)
const client = () =>
  createClient(url, status.PUBLISHABLE_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
  })
const admin = createClient(url, status.SECRET_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
})
const users = []
let server
const browsers = []
try {
  for (let i = 0; i < 2; i++) {
    const email = `dayflow-test-${randomUUID()}@example.test`,
      password = `Test-${randomUUID()}-9a!`
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    })
    assert.equal(error, null)
    users.push({ id: data.user.id, email, password })
  }
  const [a, b] = [client(), client()]
  assert.equal((await a.auth.signInWithPassword(users[0])).error, null)
  assert.equal((await b.auth.signInWithPassword(users[1])).error, null)
  assert.ok(
    (
      await client().auth.signUp({
        email: `blocked-${randomUUID()}@example.test`,
        password: users[0].password,
      })
    ).error,
    'Public signups must be disabled',
  )
  const minimalTask = {
    title: 'Solo nombre',
    required: true,
    priority: false,
  }
  const minimal = await a.rpc('df_apply_change', {
    kind: 'tasks',
    record_id: randomUUID(),
    operation_id: randomUUID(),
    expected_version: 0,
    content: minimalTask,
    is_deleted: false,
  })
  assert.equal(minimal.error, null)
  assert.equal(minimal.data.status, 'ok')
  const richTask = {
    title: 'Con subtareas y límite',
    date: '2026-12-14',
    dueDate: '2026-12-20',
    actualMinutes: 15,
    notes: 'Ver https://ejemplo.invalid',
    subtasks: [{ id: randomUUID(), title: 'Primer paso', done: true }],
    required: true,
    priority: false,
  }
  const rich = await a.rpc('df_apply_change', {
    kind: 'tasks',
    record_id: randomUUID(),
    operation_id: randomUUID(),
    expected_version: 0,
    content: richTask,
    is_deleted: false,
  })
  assert.equal(rich.error, null)
  assert.equal(rich.data.status, 'ok')
  const invalidPriorityWithoutDate = await a.rpc('df_apply_change', {
    kind: 'tasks',
    record_id: randomUUID(),
    operation_id: randomUUID(),
    expected_version: 0,
    content: { title: 'Sin fecha pero prioridad', required: true, priority: true },
    is_deleted: false,
  })
  assert.ok(invalidPriorityWithoutDate.error, 'Priority without date must be rejected')
  await a.rpc('df_apply_change', {
    kind: 'tasks',
    record_id: minimal.data.record.id,
    operation_id: randomUUID(),
    expected_version: 1,
    content: minimalTask,
    is_deleted: true,
  })
  await a.rpc('df_apply_change', {
    kind: 'tasks',
    record_id: rich.data.record.id,
    operation_id: randomUUID(),
    expected_version: 1,
    content: richTask,
    is_deleted: true,
  })
  const task = {
    title: 'Prueba de persistencia',
    date: '2026-12-14',
    minutes: 25,
    category: 'Personal',
    required: true,
    priority: false,
  }
  const command = {
    kind: 'tasks',
    record_id: randomUUID(),
    operation_id: randomUUID(),
    expected_version: 0,
    content: task,
    is_deleted: false,
  }
  const first = await a.rpc('df_apply_change', command)
  assert.equal(first.error, null)
  assert.equal(first.data.status, 'ok')
  assert.equal(first.data.record.version, 1)
  const replay = await a.rpc('df_apply_change', command)
  assert.deepEqual(replay.data, first.data, 'Lost-response retry must return same receipt')
  assert.equal((await a.from('df_tasks').select('*')).data.length, 1)
  assert.deepEqual((await b.from('df_tasks').select('*')).data, [])
  assert.ok((await client().from('df_tasks').select('*')).error)
  assert.ok(
    (await b.from('df_tasks').update({ owner_id: users[1].id }).eq('id', command.record_id)).error,
  )
  assert.ok(
    (await a.from('df_tasks').insert({ owner_id: users[0].id, id: 'bypass', body: task })).error,
  )
  assert.ok((await a.from('df_tasks').delete().eq('id', command.record_id)).error)
  assert.equal(
    (
      await a.rpc('df_apply_change', {
        ...command,
        operation_id: randomUUID(),
        content: { ...task, title: 'Conflicting' },
      })
    ).data.status,
    'conflict',
  )
  const deletion = await a.rpc('df_apply_change', {
    ...command,
    operation_id: randomUUID(),
    expected_version: 1,
    is_deleted: true,
  })
  assert.equal(deletion.data.record.deleted, true)
  const stale = await a.rpc('df_apply_change', {
    ...command,
    operation_id: randomUUID(),
    expected_version: 1,
    content: { ...task, title: 'Stale' },
  })
  assert.equal(stale.data.status, 'conflict')
  assert.equal(stale.data.record.deleted, true)
  assert.ok((await client().rpc('df_apply_change', command)).error)
  const filename = `${users[0].id}/test.png`
  const png = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=',
    'base64',
  )
  assert.equal(
    (await a.storage.from('dayflow-private').upload(filename, png, { contentType: 'image/png' }))
      .error,
    null,
  )
  assert.ok((await b.storage.from('dayflow-private').download(filename)).error)
  assert.ok(
    (
      await b.storage
        .from('dayflow-private')
        .upload(`${users[0].id}/forbidden.png`, png, { contentType: 'image/png' })
    ).error,
  )
  const signed = await a.storage.from('dayflow-private').createSignedUrl(filename, 60)
  assert.equal(signed.error, null)
  assert.equal((await fetch(signed.data.signedUrl)).status, 200)
  assert.equal((await a.storage.from('dayflow-private').remove([filename])).error, null)
  console.log(
    'REAL LOCAL: Auth, blocked signup, RLS read/write/owner protection, CAS conflicts, idempotency, tombstones and private Storage passed',
  )
  const appEnv = {
    ...process.env,
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  }
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build'], {
    env: appEnv,
    stdio: 'ignore',
    windowsHide: true,
  })
  server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--port', '5176'], {
    env: appEnv,
    stdio: 'ignore',
    windowsHide: true,
  })
  await expect
    .poll(
      async () => {
        try {
          return (await fetch('http://localhost:5176')).status
        } catch {
          return 0
        }
      },
      { timeout: 20000 },
    )
    .toBe(200)
  await fs.mkdir('artifacts/phase-2.5', { recursive: true })
  for (const [name, engine] of [
    ['chromium', chromium],
    ['webkit', webkit],
  ]) {
    const browser = await engine.launch()
    browsers.push(browser)
    const ctx1 = await browser.newContext({
      viewport: { width: 390, height: 844 },
      locale: 'es-ES',
    })
    const ctx2 = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      locale: 'es-ES',
    })
    const p1 = await ctx1.newPage(),
      p2 = await ctx2.newPage()
    const nav = (p) => p.getByRole('navigation', { name: /Navegación/ }).filter({ visible: true })
    const login = async (p, user) => {
      await p.goto('http://localhost:5176')
      await p.getByLabel('Correo electrónico').fill(user.email)
      await p.getByLabel('Contraseña', { exact: true }).fill(user.password)
      await p.getByRole('button', { name: 'Iniciar sesión', exact: true }).click()
      await expect(p.getByRole('heading', { name: 'Tus prioridades', exact: true })).toBeVisible({
        timeout: 15000,
      })
    }
    const sync = async (p) => {
      await nav(p).getByRole('button', { name: 'Más', exact: true }).click()
      await p.getByRole('button', { name: 'Sincronizar ahora', exact: true }).click()
      await expect(p.getByText('Sin cambios pendientes', { exact: true })).toBeVisible({
        timeout: 15000,
      })
    }
    await p1.goto('http://localhost:5176')
    await p1.getByRole('button', { name: 'Iniciar sesión', exact: true }).waitFor()
    await p1.screenshot({ path: `artifacts/phase-2.5/${name}-access.png` })
    await login(p1, users[0])
    await login(p2, users[0])
    await p1.evaluate(() =>
      Promise.race([
        navigator.serviceWorker.ready.then(() => true),
        new Promise((_, reject) =>
          setTimeout(() => reject(new Error('serviceWorker.ready timeout')), 15000),
        ),
      ]),
    )
    await p1.reload()
    await p1.waitForFunction(() => !!navigator.serviceWorker.controller)
    await expect(p1.getByRole('heading', { name: 'Tus prioridades', exact: true })).toBeVisible({
      timeout: 15000,
    })
    const title = `Tarea offline ${name}`
    await ctx1.setOffline(true)
    await p1.getByLabel('Título de tarea rápida').fill(title)
    await p1.getByLabel('Título de tarea rápida').press('Enter')
    await nav(p1).getByRole('button', { name: 'Más', exact: true }).click()
    await expect(p1.getByText('Sin conexión', { exact: true })).toBeVisible()
    await p1.reload()
    await expect(p1.getByText('Sin conexión', { exact: true })).toBeVisible({ timeout: 15000 })
    await ctx1.setOffline(false)
    await sync(p1)
    await sync(p2)
    await nav(p2).getByRole('button', { name: 'Tareas', exact: true }).click()
    await expect(p2.getByText(title, { exact: true })).toBeVisible()
    // Both clients start at the same revision; their incompatible edits must be explicit.
    await nav(p1).getByRole('button', { name: 'Tareas', exact: true }).click()
    await ctx1.setOffline(true)
    const edit = async (p, from, to) => {
      await p.getByRole('button', { name: `Editar: ${from}`, exact: true }).click()
      await p.getByLabel('¿Qué quieres hacer?').fill(to)
      await p.getByRole('button', { name: 'Guardar cambios', exact: true }).click()
    }
    await edit(p1, title, `${title} local`)
    await edit(p2, title, `${title} remoto`)
    await sync(p2)
    await ctx1.setOffline(false)
    await nav(p1).getByRole('button', { name: 'Más', exact: true }).click()
    await p1.getByRole('button', { name: 'Sincronizar ahora', exact: true }).click()
    await expect(p1.getByRole('heading', { name: 'Conflicto · tasks' })).toBeVisible({
      timeout: 15000,
    })
    await p1.screenshot({ path: `artifacts/phase-2.5/${name}-conflict.png`, fullPage: true })
    await p1.getByRole('button', { name: 'Usar versión remota', exact: true }).click()
    await sync(p1)
    await nav(p1).getByRole('button', { name: 'Tareas', exact: true }).click()
    await ctx1.setOffline(true)
    await p1.getByRole('button', { name: `Editar: ${title} remoto`, exact: true }).click()
    await p1.getByRole('button', { name: 'Eliminar', exact: true }).click()
    await p1.getByRole('button', { name: 'Confirmar eliminación', exact: true }).click()
    await ctx1.setOffline(false)
    await sync(p1)
    await sync(p2)
    await nav(p2).getByRole('button', { name: 'Tareas', exact: true }).click()
    await expect(p2.getByText(`${title} remoto`, { exact: true })).toHaveCount(0)
    await p1.reload()
    await expect(p1.getByRole('heading', { name: 'Datos y sincronización' })).toBeVisible()
    await ctx1.setOffline(true)
    await p1.getByRole('button', { name: 'Cerrar sesión', exact: true }).click()
    await p1.getByRole('button', { name: 'Confirmar cierre de sesión', exact: true }).click()
    await expect(p1.getByRole('button', { name: 'Iniciar sesión', exact: true })).toBeVisible()
    await p1.reload()
    await expect(p1.getByRole('button', { name: 'Iniciar sesión', exact: true })).toBeVisible()
    await ctx1.setOffline(false)
    await login(p1, users[1])
    await nav(p1).getByRole('button', { name: 'Tareas', exact: true }).click()
    await expect(p1.locator('.task-row')).toHaveCount(0)
    console.log(
      `REAL LOCAL ${name}: login/session restore, two devices, offline create/edit/delete, conflict resolution, logout and account isolation passed`,
    )
    await browser.close()
  }
} finally {
  for (const browser of browsers) await browser.close()
  server?.kill()
  for (const user of users) await admin.auth.admin.deleteUser(user.id)
}
