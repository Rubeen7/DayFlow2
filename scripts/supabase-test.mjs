// Real local Supabase, disposable test accounts only. No hosted target accepted.
import { execFileSync } from 'node:child_process'
import { preview } from 'vite'
import { createClient } from '@supabase/supabase-js'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { chromium, webkit, expect } from '@playwright/test'
const status = JSON.parse(
  execFileSync(
    process.execPath,
    ['node_modules/supabase/dist/supabase.js', 'status', '--output-format', 'json'],
    { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] },
  ),
)
const url = status.API_URL
assert.ok(
  /^http:\/\/(127\.0\.0\.1|localhost):54321\/?$/.test(url),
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
    taskVersion: 2,
    originalDate: '2026-12-10',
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
  assert.deepEqual(rich.data.record.body, richTask)
  const step = richTask.subtasks[0]
  for (const invalid of [
    { subtasks: [{}] },
    { subtasks: [step, step] },
    { subtasks: [{ ...step, done: 'false' }] },
    { dueDate: '2026-02-30' },
    { originalDate: '2026-13-01' },
    { actualMinutes: -1 },
    { minutes: 3.5 },
  ]) {
    const rejected = await a.rpc('df_apply_change', {
      kind: 'tasks',
      record_id: randomUUID(),
      operation_id: randomUUID(),
      expected_version: 0,
      content: { ...minimalTask, ...invalid },
      is_deleted: false,
    })
    assert.equal(rejected.error?.code, '23514')
  }
  const invalidPriorityWithoutDate = await a.rpc('df_apply_change', {
    kind: 'tasks',
    record_id: randomUUID(),
    operation_id: randomUUID(),
    expected_version: 0,
    content: { title: 'Sin fecha pero prioridad', required: true, priority: true },
    is_deleted: false,
  })
  assert.ok(invalidPriorityWithoutDate.error, 'Priority without date must be rejected')
  const removedMinimal = await a.rpc('df_apply_change', {
    kind: 'tasks',
    record_id: minimal.data.record.id,
    operation_id: randomUUID(),
    expected_version: 1,
    content: minimalTask,
    is_deleted: true,
  })
  const removedRich = await a.rpc('df_apply_change', {
    kind: 'tasks',
    record_id: rich.data.record.id,
    operation_id: randomUUID(),
    expected_version: 1,
    content: richTask,
    is_deleted: true,
  })
  assert.equal(removedMinimal.data?.record.deleted, true)
  assert.equal(removedRich.data?.record.deleted, true)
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
  assert.deepEqual(first.data.record.body, task, 'Una tarea de 2.5 se conserva sin cambios')
  const replay = await a.rpc('df_apply_change', command)
  assert.deepEqual(replay.data, first.data, 'Lost-response retry must return same receipt')
  assert.equal((await a.from('df_tasks').select('*').eq('deleted', false)).data.length, 1)
  assert.equal((await a.from('df_tasks').select('*').eq('deleted', true)).data.length, 2)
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
  // Solo fixtures de las cuentas desechables de Docker, con el contrato anterior.
  for (const weekday of [1, 2, 4]) {
    const created = await a.rpc('df_apply_change', {
      ...command,
      record_id: 'routine-' + weekday,
      kind: 'routines',
      operation_id: randomUUID(),
      content: {
        weekday,
        title: 'Plan ' + weekday,
        subtitle: 'Torso',
        minutes: 45,
        exercises: [{ name: 'Press', sets: '4 × 8-12' }],
      },
    })
    assert.equal(created.data?.status, 'ok')
  }
  const sampleDate = '2025-01-03'
  const personal = (id, content) =>
    a.rpc('df_apply_change', {
      ...command,
      kind: 'wellness',
      record_id: id,
      operation_id: randomUUID(),
      content,
    })
  for (const [id, body] of [
    ['vision', { kind: 'vision', text: 'Fixture' }],
    ['avoid', { kind: 'avoid', text: '' }],
    ['quote:base-0', { kind: 'quote', favorite: false, hidden: true, text: '' }],
    ['rotation', { kind: 'rotation', daily: true }],
    [
      'reminders',
      { kind: 'reminders', morning: '10:15', night: '23:00', morningOn: true, nightOn: true },
    ],
    ['journal:demo', { kind: 'journal', date: sampleDate, text: 'Fixture' }],
    [
      'concern:demo',
      { kind: 'concern', date: sampleDate, text: 'Fixture', resolved: false, review: sampleDate },
    ],
    ['night:' + sampleDate, { kind: 'night', date: sampleDate, skipped: true }],
  ]) {
    const result = await personal(id, body)
    assert.equal(result.data?.status, 'ok', 'wellness fixture ' + body.kind)
  }
  for (const bad of [
    { energy: 0 },
    { energy: null },
    { energy: 6 },
    { mood: 2 },
    { skipped: true, energy: 1 },
    { date: '2025-02-29' },
  ]) {
    const result = await personal('morning:' + sampleDate, {
      kind: 'morning',
      date: sampleDate,
      ...bad,
    })
    assert.equal(result.error?.code, '23514')
  }
  assert.ok((await client().from('df_wellness').select('id')).error)
  assert.equal((await b.from('df_wellness').select('id')).data.length, 0)
  assert.ok((await a.from('df_wellness').delete().eq('id', 'vision')).error)
  assert.ok(
    (
      await b
        .from('df_wellness')
        .insert({ id: 'avoid', owner_id: users[0].id, body: { kind: 'avoid', text: '' } })
    ).error,
  )
  const appEnv = {
    ...process.env,
    DAYFLOW_TEST: '1',
    VITE_DAYFLOW_LOCAL: '0',
    VITE_SUPABASE_URL: url,
    VITE_SUPABASE_PUBLISHABLE_KEY: status.PUBLISHABLE_KEY,
  }
  const output = 'artifacts/phase-4/sync-build'
  execFileSync(process.execPath, ['node_modules/vite/bin/vite.js', 'build', '--outDir', output], {
    env: appEnv,
    stdio: ['ignore', 'ignore', 'inherit'],
    windowsHide: true,
  })
  // No interceptar las peticiones del service worker en WebKit.
  server = await preview({
    configFile: false,
    envDir: false,
    build: { outDir: output },
    preview: {
      host: 'localhost',
      port: 5176,
      strictPort: true,
      headers: { 'Content-Security-Policy': `connect-src 'self' ${new URL(url).origin}` },
    },
  })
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
    await login(p1, users[0])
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
    await login(p2, users[0])
    await expect(p1.getByRole('heading', { name: 'Tus prioridades', exact: true })).toBeVisible({
      timeout: 15000,
    })
    const bar = (p) => p.getByRole('progressbar', { name: 'Obligaciones completadas' })
    const today = (p) => nav(p).getByRole('button', { name: 'Mi día', exact: true }).click()
    await expect(bar(p1)).toHaveAttribute('aria-valuetext', /Día libre/)
    const title = `Tarea offline ${name}`
    await ctx1.setOffline(true)
    await p1.getByLabel('Título de tarea rápida').fill(title)
    await p1.getByLabel('Título de tarea rápida').press('Enter')
    await p1.getByRole('button', { name: `Editar: ${title}`, exact: true }).click()
    await p1.getByLabel('Nueva subtarea').fill('Comprobar el archivo')
    await p1.getByLabel('Nueva subtarea').press('Enter')
    await p1.locator('.editor-details summary').click()
    await p1.getByLabel('Fecha límite').fill('2031-02-28')
    await p1.getByLabel('Tiempo real empleado (min)').fill('0')
    await p1.getByLabel('Notas').fill('https://ejemplo.invalid/archivo')
    await p1.getByRole('button', { name: 'Guardar cambios' }).click()
    await p1.getByRole('button', { name: 'Ver subtareas (0/1)' }).click()
    await p1.getByRole('checkbox', { name: 'Comprobar el archivo' }).click()
    await nav(p1).getByRole('button', { name: 'Más', exact: true }).click()
    await expect(p1.getByText('Sin conexión', { exact: true })).toBeVisible()
    await p1.reload()
    await expect(p1.getByText('Sin conexión', { exact: true })).toBeVisible({ timeout: 15000 })
    await ctx1.setOffline(false)
    await sync(p1)
    await sync(p2)
    await nav(p2).getByRole('button', { name: 'Tareas', exact: true }).click()
    await expect(p2.getByText(title, { exact: true })).toBeVisible()
    await p2.getByRole('button', { name: 'Ver subtareas (1/1)' }).click()
    await expect(p2.getByRole('checkbox', { name: 'Comprobar el archivo' })).toBeChecked()
    await expect(p2.getByText('Real: 0 min')).toBeVisible()
    await expect(p2.getByRole('link', { name: 'https://ejemplo.invalid/archivo' })).toBeVisible()
    await expect(p2.getByText(/Límite: 28 feb/)).toBeVisible()
    // La libertad se deriva en cada sesión, incluso tras completar sin red.
    await today(p2)
    await expect(bar(p2)).toHaveAttribute('aria-valuenow', '0')
    await expect(p2.locator('.freedom-load')).toContainText('1 sin estimación')
    await ctx2.setOffline(true)
    const toggle = (p) =>
      p.getByRole('checkbox', { name: 'Completar: ' + title, exact: true }).click()
    await toggle(p2)
    await expect(bar(p2)).toHaveAttribute('aria-valuenow', '100')
    await ctx2.setOffline(false)
    await sync(p2)
    await sync(p1)
    await today(p1)
    await expect(bar(p1)).toHaveAttribute('aria-valuenow', '100')
    await toggle(p1)
    await sync(p1)
    await sync(p2)
    await today(p2)
    await expect(bar(p2)).toHaveAttribute('aria-valuenow', '0')
    await nav(p2).getByRole('button', { name: 'Tareas', exact: true }).click()
    console.log('REAL LOCAL ' + name + ': freedom, offline completion and synced undo passed')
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
    // Un segundo dispositivo ocupa las tres plazas entre la edición offline y el envío.
    const date = name === 'chromium' ? '2030-03-01' : '2030-03-02'
    const fourth = `Prioridad offline ${name}`
    await ctx1.setOffline(true)
    await p1.getByRole('button', { name: 'Nueva tarea', exact: true }).click()
    await p1.getByLabel('¿Qué quieres hacer?').fill(fourth)
    await p1.getByLabel('Planificada para').fill(date)
    await p1.getByRole('checkbox', { name: /Una de mis tres prioridades/ }).check()
    await p1.getByRole('button', { name: 'Crear tarea', exact: true }).click()
    for (let i = 0; i < 3; i++) {
      const priority = await a.rpc('df_apply_change', {
        ...command,
        record_id: randomUUID(),
        operation_id: randomUUID(),
        content: { ...minimalTask, date, priority: true, title: `Prioridad ${i + 1}` },
      })
      assert.equal(priority.data?.status, 'ok')
    }
    await ctx1.setOffline(false)
    await nav(p1).getByRole('button', { name: 'Más', exact: true }).click()
    await p1.getByRole('button', { name: 'Sincronizar ahora' }).click()
    await expect(p1.getByText(/Ese día ya tiene tres prioridades/)).toBeVisible()
    await p1.getByRole('button', { name: 'Guardar mi tarea', exact: true }).click()
    await sync(p1)
    const plan = await a
      .from('df_tasks')
      .select('body')
      .eq('body->>date', date)
      .eq('deleted', false)
    assert.equal(plan.data.filter((row) => row.body.priority).length, 3)
    assert.equal(plan.data.find((row) => row.body.title === fourth)?.body.priority, false)
    // Reordenación con la PWA sin conexión y lectura del mismo plan en otra sesión.
    const agenda = async (p, day = date) => {
      await nav(p).getByRole('button', { name: 'Agenda', exact: true }).click()
      await p.getByLabel('Ir a fecha').fill(day)
    }
    const names = (p) => p.locator('.plan-row .task-name')
    await agenda(p1)
    await ctx1.setOffline(true)
    await expect(names(p1)).toHaveCount(4)
    const order = await names(p1).allTextContents()
    const moved = order[1]
    await p1.getByRole('button', { name: 'Organizar: ' + moved, exact: true }).click()
    await p1.getByRole('button', { name: 'Subir: ' + moved, exact: true }).click()
    const ordered = [moved, order[0], ...order.slice(2)]
    await expect(names(p1)).toHaveText(ordered)
    await nav(p1).getByRole('button', { name: 'Más', exact: true }).click()
    await expect(p1.getByText('Sin conexión', { exact: true })).toBeVisible()
    await p1.reload()
    await agenda(p1)
    await expect(names(p1)).toHaveText(ordered)
    await ctx1.setOffline(false)
    await sync(p1)
    await sync(p2)
    await agenda(p2)
    await expect(names(p2)).toHaveText(ordered)
    // Un cambio de orden y una edición de la misma fila no se pisan.
    await agenda(p1)
    await ctx1.setOffline(true)
    await p1.getByRole('button', { name: 'Organizar: ' + moved, exact: true }).click()
    await p1.getByRole('button', { name: 'Bajar: ' + moved, exact: true }).click()
    await edit(p2, moved, moved + ' editada')
    await sync(p2)
    await ctx1.setOffline(false)
    await nav(p1).getByRole('button', { name: 'Más', exact: true }).click()
    await p1.getByRole('button', { name: 'Sincronizar ahora' }).click()
    await expect(p1.getByRole('heading', { name: 'Conflicto · tasks' })).toBeVisible()
    await p1.getByRole('button', { name: 'Usar versión remota', exact: true }).click()
    await sync(p1)
    await agenda(p1)
    await expect(names(p1).first()).toHaveText(moved + ' editada')
    const toMove = moved === fourth ? moved + ' editada' : fourth
    await p1.getByRole('button', { name: 'Organizar: ' + toMove, exact: true }).click()
    await p1.getByRole('button', { name: 'Mover', exact: true }).click()
    const destination = name === 'chromium' ? '2031-02-01' : '2031-02-02'
    await p1.getByLabel('Nueva fecha prevista').fill(destination)
    await p1.getByRole('button', { name: 'Mover tarea', exact: true }).click()
    await sync(p1)
    await sync(p2)
    await agenda(p2, destination)
    await expect(names(p2)).toHaveText([toMove])
    const transferred = await a
      .from('df_tasks')
      .select('body')
      .eq('body->>date', destination)
      .single()
    assert.equal(transferred.data?.body.originalDate, date)
    assert.equal(transferred.data?.body.planOrder, undefined)
    console.log(
      'REAL LOCAL ' + name + ': offline week order, two sessions, conflict and rescheduling passed',
    )
    // Serie creada sin red, guardada en IndexedDB e importada por otra sesión.
    const seriesTitle = 'Serie offline ' + name
    await nav(p1).getByRole('button', { name: 'Tareas', exact: true }).click()
    await ctx1.setOffline(true)
    await p1.getByRole('button', { name: 'Nueva tarea', exact: true }).click()
    await p1.getByLabel('¿Qué quieres hacer?').fill(seriesTitle)
    await p1.getByRole('button', { name: 'Repetir tarea' }).click()
    await p1.getByRole('button', { name: 'Crear serie' }).click()
    await expect(p1.getByRole('status')).toContainText('Serie guardada')
    await expect(p1.getByRole('button', { name: 'Editar: ' + seriesTitle })).toBeVisible()
    await p1.reload()
    await expect(p1.getByRole('button', { name: 'Editar: ' + seriesTitle })).toBeVisible()
    await ctx1.setOffline(false)
    await sync(p1)
    await sync(p2)
    await nav(p2).getByRole('button', { name: 'Tareas', exact: true }).click()
    await expect(p2.getByRole('button', { name: 'Editar: ' + seriesTitle })).toHaveCount(1)
    const saved = await a
      .from('df_series')
      .select('*')
      .eq('body->template->>title', seriesTitle)
      .single()
    assert.equal(saved.error, null)
    const seriesId = saved.data.id
    const series = saved.data.body
    assert.deepEqual((await b.from('df_series').select('*')).data, [])
    assert.ok((await a.from('df_series').update({ deleted: true }).eq('id', seriesId)).error)
    const occurrence = {
      ...series.template,
      date,
      seriesId,
      taskVersion: 3,
      priority: true,
      generated: true,
    }
    const create = {
      ...command,
      record_id: 'repeat:' + seriesId + ':' + date,
      content: occurrence,
      operation_id: randomUUID(),
    }
    assert.ok((await b.rpc('df_apply_change', create)).error)
    assert.ok((await a.rpc('df_apply_change', { ...create, record_id: randomUUID() })).error)
    for (const invalid of [
      { frequency: 'weekly', weekdays: [1, 1] },
      { frequency: 'weekly', weekdays: [7] },
      { frequency: 'monthly', monthDay: 32 },
      { start: '2027-02-29' },
      { end: '2000-01-01' },
    ]) {
      assert.ok(
        (
          await a.rpc('df_apply_change', {
            ...command,
            kind: 'series',
            record_id: randomUUID(),
            operation_id: randomUUID(),
            content: { ...series, schedule: { ...series.schedule, ...invalid } },
          })
        ).error,
      )
    }
    const inserted = await a.rpc('df_apply_change', create)
    assert.equal(inserted.data?.record.body.priority, false)
    assert.deepEqual((await a.rpc('df_apply_change', create)).data, inserted.data)
    assert.equal(
      (await a.rpc('df_apply_change', { ...create, operation_id: randomUUID() })).data.status,
      'conflict',
    )
    await ctx2.setOffline(true)
    await p2.getByRole('button', { name: 'Editar: ' + seriesTitle }).click()
    await p2.getByRole('button', { name: 'Eliminar aparición' }).click()
    await p2.getByRole('button', { name: 'Confirmar eliminación' }).click()
    await ctx2.setOffline(false)
    await sync(p2)
    await sync(p1)
    await nav(p1).getByRole('button', { name: 'Tareas', exact: true }).click()
    await expect(p1.getByRole('button', { name: 'Editar: ' + seriesTitle })).toHaveCount(0)
    await p1.locator('.series-manager summary').click()
    await p1.getByRole('button', { name: 'Cancelar serie: ' + seriesTitle }).click()
    await p1.getByRole('button', { name: 'Cancelar serie', exact: true }).click()
    await sync(p1)
    assert.equal(
      (await a.from('df_series').select('body').eq('id', seriesId).single()).data.body.status,
      'cancelled',
    )
    console.log(
      'REAL LOCAL ' +
        name +
        ': series, RLS, SQL validation, priority downgrade, offline deletion and cancellation passed',
    )
    const gym = async (p) => nav(p).getByRole('button', { name: 'Gimnasio', exact: true }).click()
    const btn = (p, label) => p.getByRole('button', { name: label, exact: true })
    await gym(p1)
    await btn(p1, 'Rutina').click()
    const day = p1.getByLabel('Día de la semana')
    await day.selectOption('1')
    await expect(p1.getByLabel('Nombre del entrenamiento')).toHaveValue('Plan 1')
    const weekday = name === 'chromium' ? '2' : '4'
    await day.selectOption(weekday)
    await expect(p1.getByLabel('Nombre del entrenamiento')).toHaveValue('Plan ' + weekday)
    await ctx1.setOffline(true)
    await p1.getByLabel('Nombre del entrenamiento').fill('Sesión ' + name)
    await btn(p1, 'Guardar rutina').click()
    await p1
      .getByRole('button', {
        name: /Marcar entrenamiento completado|Registrar entrenamiento adicional/,
      })
      .click()
    await btn(p1, 'Peso').click()
    await btn(p1, 'Registrar peso').click()
    await p1.getByLabel('Peso (kg)').fill('71.5')
    await btn(p1, 'Guardar medición').click()
    await btn(p1, 'Fotos').click()
    const addPhoto = async (path) => {
      await btn(p1, 'Frontal').click()
      await p1.locator('dialog input[type=file]').last().setInputFiles(path)
      await expect(p1.getByRole('dialog')).toHaveCount(0)
      await expect(p1.locator('.photo-slots img')).toBeVisible()
    }
    await addPhoto('public/icon-192.png')
    await p1.reload()
    await btn(p1, 'Fotos').click()
    await expect(p1.locator('.photo-slots img')).toBeVisible()
    await ctx1.setOffline(false)
    await sync(p1)
    await sync(p2)
    await gym(p2)
    await expect(btn(p2, 'Registrado · Deshacer')).toBeVisible()
    await btn(p2, 'Rutina').click()
    await p2.getByLabel('Día de la semana').selectOption(weekday)
    await expect(p2.getByLabel('Nombre del entrenamiento')).toHaveValue('Sesión ' + name)
    await btn(p2, 'Cerrar').click()
    await btn(p2, 'Peso').click()
    await expect(p2.locator('.weight-now')).toHaveText('71,5 kg')
    await btn(p2, 'Fotos').click()
    await expect(p2.locator('.photo-slots img')).toBeVisible()
    const photoPath = async () => {
      const row = await a.from('df_photos').select('body').eq('deleted', false).single()
      assert.equal(row.error, null)
      return users[0].id + '/gym/' + row.data.body.file
    }
    const original = await photoPath()
    assert.ok((await b.storage.from('dayflow-private').download(original)).error)
    const ref = (await a.from('df_photos').select('*').eq('deleted', false).single()).data
    const foreign = await b.rpc('df_apply_change', {
      ...command,
      kind: 'photos',
      record_id: ref.id,
      operation_id: randomUUID(),
      content: ref.body,
    })
    assert.match(foreign.error?.message ?? '', /Missing private photograph/)
    for (const table of ['df_routines', 'df_weights', 'df_photos', 'df_workouts']) {
      assert.deepEqual((await b.from(table).select('*')).data, [])
      assert.ok(
        (await b.from(table).insert({ id: 'invalid', owner_id: users[0].id, body: {} })).error,
      )
    }
    // Dos sustituciones del mismo mes, con una sesión sin red.
    await ctx2.setOffline(true)
    await btn(p2, 'Frontal').click()
    await p2.locator('dialog input[type=file]').last().setInputFiles('public/icon-192.png')
    await expect(p2.getByRole('dialog')).toHaveCount(0)
    await gym(p1)
    await btn(p1, 'Fotos').click()
    await addPhoto('public/icon-512.png')
    await sync(p1)
    const replacement = await photoPath()
    assert.notEqual(original, replacement)
    const bucket = a.storage.from('dayflow-private')
    assert.ok((await bucket.download(original)).error)
    assert.equal((await bucket.download(replacement)).data.type, 'image/jpeg')
    await ctx2.setOffline(false)
    await nav(p2).getByRole('button', { name: 'Más', exact: true }).click()
    await btn(p2, 'Sincronizar ahora').click()
    await expect(p2.getByRole('heading', { name: 'Conflicto · photos' })).toBeVisible()
    await btn(p2, 'Usar versión remota').click()
    await sync(p2)
    assert.deepEqual(
      (await bucket.list(users[0].id + '/gym')).data.map((f) => f.name),
      [replacement.split('/').at(-1)],
    )
    await gym(p2)
    await btn(p2, 'Fotos').click()
    await expect(p2.locator('.photo-slots img')).toBeVisible()
    await btn(p2, 'Frontal').click()
    await btn(p2, 'Eliminar foto').click()
    await btn(p2, 'Confirmar eliminación').click()
    await btn(p2, 'Hoy').click()
    await btn(p2, 'Registrado · Deshacer').click()
    await sync(p2)
    await sync(p1)
    assert.ok((await bucket.download(replacement)).error)
    assert.equal((await a.from('df_workouts').select('*').eq('deleted', false)).data.length, 0)
    assert.equal(
      (await a.from('df_routines').select('*').like('id', 'routine-%').eq('version', 1)).data
        .length,
      3,
    )
    console.log(
      'REAL LOCAL ' +
        name +
        ': legacy routines intact, gym edits, weight, offline photo, private replacement, removal and workout undo OK',
    )
    const wake = name === 'chromium' ? '2026-03-29' : '2026-10-25'
    const openMind = async (p) => {
      await nav(p).getByRole('button', { name: 'Más', exact: true }).click()
      await p.getByRole('button', { name: /^Mente / }).click()
      await p.getByLabel('Fecha del check-in').fill(wake)
    }
    const morning = (p) => p.getByRole('button', { name: /^Mañana / })
    await openMind(p1)
    await openMind(p2)
    await ctx1.setOffline(true)
    await ctx2.setOffline(true)
    for (const p of [p1, p2]) {
      await morning(p).click()
      await btn(p, p === p1 ? 'Energía: Normal' : 'Energía: Con energía').click()
      if (p === p1) await p.getByLabel('Horas dormidas').fill('7.5')
      await btn(p, 'Guardar check-in').click()
      await expect(p.getByRole('dialog')).toHaveCount(0)
    }
    for (const p of [p1, p2]) {
      await p.getByRole('button', { name: /^Noche / }).click()
      await btn(p, 'Tristeza: 2').click()
      await btn(p, 'Guardar check-in').click()
      await expect(p.getByRole('dialog')).toHaveCount(0)
    }
    await p1.reload()
    await p1.getByLabel('Fecha del check-in').fill(wake)
    await expect(morning(p1)).toContainText('Registrado')
    await ctx1.setOffline(false)
    await sync(p1)
    await ctx2.setOffline(false)
    await nav(p2).getByRole('button', { name: 'Más', exact: true }).click()
    await btn(p2, 'Sincronizar ahora').click()
    await expect(p2.getByRole('heading', { name: 'Conflicto · Bienestar' })).toBeVisible()
    await btn(p2, 'Usar versión remota').click()
    await sync(p2)
    const daily = await a
      .from('df_wellness')
      .select('id')
      .like('id', '%:' + wake)
      .eq('deleted', false)
    assert.equal(daily.data.length, 3)
    await openMind(p2)
    await morning(p2).click()
    await expect(btn(p2, 'Energía: Normal')).toHaveAttribute('aria-pressed', 'true')
    await expect(p2.getByLabel('Horas dormidas')).toHaveCount(0)
    await btn(p2, 'Eliminar check-in').click()
    await btn(p2, 'Confirmar eliminación').click()
    await expect(p2.getByRole('dialog')).toHaveCount(0)
    await sync(p2)
    await sync(p1)
    await openMind(p1)
    await expect(morning(p1)).not.toContainText('Registrado')
    await sync(p1)
    assert.equal((await b.from('df_wellness').select('id')).data.length, 0)
    console.log(
      'REAL LOCAL ' +
        name +
        ': wellness RLS, validation, offline checks, sleep, conflict, uniqueness and deletion OK',
    )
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
      `REAL LOCAL ${name}: login/session restore, two devices, offline create/edit/delete, subtasks, notes, deadline, actual time, concurrent priority limit, conflict resolution, logout and account isolation passed`,
    )
    await browser.close()
  }
} finally {
  for (const browser of browsers) await browser.close()
  await server?.close()
  for (const user of users) await admin.auth.admin.deleteUser(user.id)
}
