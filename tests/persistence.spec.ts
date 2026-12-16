import { test, expect } from '@playwright/test'
import { makeInitialData, dayKey } from '../src/core/model'
test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.waitForFunction(() => localStorage.getItem('dayflow.local.v1') !== null)
})
test('importación confirmada, idempotente y exportación verificable', async ({ page }) => {
  const data = makeInitialData(false)
  data.tasks = [
    {
      id: 'import-test',
      title: 'Mi copia recuperada',
      date: dayKey(),
      minutes: 20,
      category: 'Personal',
      required: true,
      priority: false,
    },
  ]
  await page
    .getByRole('navigation', { name: /Navegación/ })
    .filter({ visible: true })
    .getByRole('button', { name: 'Más', exact: true })
    .click()
  const original = await page.evaluate(() => localStorage.getItem('dayflow.local.v1'))
  for (let i = 0; i < 2; i++) {
    await page.getByLabel('Importar copia de seguridad').setInputFiles({
      name: 'backup.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(data)),
    })
    await expect(page.getByRole('dialog', { name: 'Revisar importación' })).toBeVisible()
    if (i === 0)
      expect(await page.evaluate(() => localStorage.getItem('dayflow.local.v1'))).toBe(original)
    await page.getByRole('button', { name: 'Confirmar importación', exact: true }).click()
    await expect(page.getByRole('dialog')).toHaveCount(0)
  }
  await page.reload()
  expect(
    await page.evaluate(
      () =>
        JSON.parse(localStorage.getItem('dayflow.local.v1')!).tasks.filter(
          (t: { id: string }) => t.id === 'import-test',
        ).length,
    ),
  ).toBe(1)
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Exportar copia verificada', exact: true }).click()
  expect((await download).suggestedFilename()).toBe('dayflow-copia-verificada.json')
})
test('copia inválida o alterada no sustituye datos existentes', async ({ page }) => {
  const result = await page.evaluate(async () => {
    const path = '/src/core/sync/backup.ts'
    const { prepareImport, exportBackup } = await import(path)
    const original = localStorage.getItem('dayflow.local.v1')!
    const envelope = JSON.parse(await exportBackup(JSON.parse(original)))
    envelope.data.settings.name = 'Alterado'
    let failed = false
    try {
      await prepareImport(JSON.stringify(envelope))
    } catch {
      failed = true
    }
    let corrupt = false
    try {
      await prepareImport('{broken')
    } catch {
      corrupt = true
    }
    return { failed, corrupt, unchanged: localStorage.getItem('dayflow.local.v1') === original }
  })
  expect(result).toEqual({ failed: true, corrupt: true, unchanged: true })
})
test('outbox persistente, fallo después del commit remoto e importación repetible', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const path = '/src/core/sync/repository.ts',
      model = '/src/core/model.ts'
    const { AccountRepository } = await import(path),
      { makeInitialData } = await import(model)
    const owner = crypto.randomUUID(),
      rows = new Map(),
      receipts = new Map()
    let fail = true,
      calls = 0
    const transport = {
      pull: async () => [...rows.values()].map((row) => ({ kind: 'tasks', row })),
      push: async (op: {
        id: string
        recordId: string
        body: unknown
        deleted: boolean
        base: number
      }) => {
        calls++
        if (receipts.has(op.id)) return receipts.get(op.id)
        const row = {
          owner_id: owner,
          id: op.recordId,
          body: op.body,
          version: op.base + 1,
          deleted: op.deleted,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
        }
        const reply = { status: 'ok', record: row }
        receipts.set(op.id, reply)
        rows.set(row.id, row)
        if (fail) {
          fail = false
          throw new Error('simulated lost response')
        }
        return reply
      },
    }
    let repo = await new AccountRepository(owner, transport).open()
    const before = repo.data,
      after = structuredClone(before)
    after.tasks.push({
      id: 'stable',
      title: 'Offline',
      date: '2026-12-14',
      minutes: 25,
      category: 'Personal',
      required: true,
      priority: false,
    })
    await repo.edit(before, after)
    await repo.sync()
    const pending = repo.state.outbox.length
    repo = await new AccountRepository(owner, transport).open()
    const recovered = repo.data.tasks[0].title
    await repo.sync()
    const synced =
      repo.state.outbox.length === 0 &&
      rows.size === 1 &&
      repo.state.rows['tasks:stable'].version === 1
    const copy = makeInitialData(false)
    copy.tasks = after.tasks
    await repo.importData(copy, 'same-backup')
    const count = repo.state.outbox.length
    await repo.importData(copy, 'same-backup')
    const another = await new AccountRepository(crypto.randomUUID(), transport).open()
    return {
      pending,
      recovered,
      synced,
      calls,
      repeat: count === repo.state.outbox.length,
      separate: another.data.tasks.length === 0,
    }
  })
  expect(result).toEqual({
    pending: 1,
    recovered: 'Offline',
    synced: true,
    calls: 2,
    repeat: true,
    separate: true,
  })
})
test('eliminación conserva su operación y los cambios incompatibles requieren elección', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const path = '/src/core/sync/repository.ts'
    const { AccountRepository } = await import(path)
    const owner = crypto.randomUUID()
    let conflict = false
    const remote = {
      owner_id: owner,
      id: 'stable',
      body: {
        title: 'Remoto',
        date: '2026-12-14',
        minutes: 25,
        category: 'Personal',
        required: true,
        priority: false,
      },
      version: 1,
      deleted: false,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    }
    const transport = {
      pull: async () => [{ kind: 'tasks', row: remote }],
      push: async () => ({ status: 'conflict', record: { ...remote, version: 2, deleted: true } }),
    }
    const repo = await new AccountRepository(owner, transport).open()
    await repo.sync()
    const before = repo.data,
      after = structuredClone(before)
    after.tasks[0].title = 'Local'
    await repo.edit(before, after)
    await repo.sync()
    conflict = !!repo.state.conflicts['tasks:stable'] && repo.state.outbox.length === 1
    await repo.resolve('tasks:stable', 'remote')
    return { conflict, removed: repo.data.tasks.length === 0, pending: repo.state.outbox.length }
  })
  expect(result).toEqual({ conflict: true, removed: true, pending: 0 })
})
test('la importación en cuenta rechaza superar tres prioridades en un día sin alterar datos', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const path = '/src/core/sync/repository.ts',
      model = '/src/core/model.ts'
    const { AccountRepository } = await import(path),
      { makeInitialData } = await import(model)
    const owner = crypto.randomUUID()
    const transport = {
      pull: async () => [],
      push: async () => {
        throw new Error('offline')
      },
    }
    const repo = await new AccountRepository(owner, transport).open()
    const before = repo.data,
      after = structuredClone(before)
    after.tasks.push(
      {
        id: 'p1',
        title: 'Prioridad 1',
        date: '2026-12-14',
        minutes: 20,
        category: 'Personal',
        required: true,
        priority: true,
      },
      {
        id: 'p2',
        title: 'Prioridad 2',
        date: '2026-12-14',
        minutes: 20,
        category: 'Personal',
        required: true,
        priority: true,
      },
    )
    await repo.edit(before, after)
    const outboxBefore = repo.state.outbox.length
    const incoming = makeInitialData(false)
    incoming.tasks = [
      {
        id: 'p3',
        title: 'Prioridad 3',
        date: '2026-12-14',
        minutes: 20,
        category: 'Personal',
        required: true,
        priority: true,
      },
      {
        id: 'p4',
        title: 'Prioridad 4',
        date: '2026-12-14',
        minutes: 20,
        category: 'Personal',
        required: true,
        priority: true,
      },
    ]
    let rejected = false
    try {
      await repo.importData(incoming, 'four-priorities')
    } catch (e) {
      rejected = e instanceof Error && e.message.includes('tres prioridades')
    }
    const reopened = await new AccountRepository(owner, transport).open()
    return {
      rejected,
      unchangedOutbox: reopened.state.outbox.length === outboxBefore,
      count: reopened.data.tasks.length,
    }
  })
  expect(result).toEqual({ rejected: true, unchangedOutbox: true, count: 2 })
})
test('importación y outbox admiten tareas mínimas, subtareas, notas y tiempo real sin romper v1', async ({
  page,
}) => {
  const result = await page.evaluate(async () => {
    const repoPath = '/src/core/sync/repository.ts',
      backupPath = '/src/core/sync/backup.ts',
      modelPath = '/src/core/model.ts'
    const { AccountRepository } = await import(repoPath),
      { prepareImport, exportBackup } = await import(backupPath),
      { makeInitialData } = await import(modelPath)
    const sample = makeInitialData(false)
    sample.tasks = [
      { id: 'only-title', title: 'Solo nombre', required: true, priority: false },
      {
        id: 'rich-task',
        title: 'Con detalles',
        date: '2026-12-14',
        dueDate: '2026-12-18',
        actualMinutes: 12,
        notes: 'Ver https://ejemplo.invalid',
        subtasks: [{ id: 's1', title: 'Paso uno', done: true }],
        required: false,
        priority: false,
      },
    ]
    const raw = await exportBackup(sample)
    const prepared = await prepareImport(raw)
    const repo = await new AccountRepository(crypto.randomUUID(), {
      pull: async () => [],
      push: async () => {
        throw new Error('offline')
      },
    }).open()
    await repo.importData(prepared.data, prepared.fingerprint)
    return {
      count: repo.data.tasks.length,
      subtasks: repo.data.tasks.find((t) => t.id === 'rich-task')?.subtasks?.length ?? 0,
      actual: repo.data.tasks.find((t) => t.id === 'rich-task')?.actualMinutes ?? null,
    }
  })
  expect(result).toEqual({ count: 2, subtasks: 1, actual: 12 })
})
