import { createClient } from '@supabase/supabase-js'
import type { Database, Json } from './database.types'
import { kinds, type ApplyResult, type CloudRow, type Transport } from './types'
const env = import.meta.env as Record<string, string | undefined>
const url = env.VITE_SUPABASE_URL ?? ''
const key = env.VITE_SUPABASE_PUBLISHABLE_KEY ?? ''
export const configured =
  env.VITE_DAYFLOW_LOCAL !== '1' && !!url && key.startsWith('sb_publishable_')
export const supabase = configured
  ? createClient<Database>(url, key, {
      auth: {
        storageKey: 'dayflow.auth.v1',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
        flowType: 'pkce',
      },
    })
  : null
function isApplyResult(value: Json | null): value is Json & ApplyResult {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    'status' in value &&
    typeof value.status === 'string' &&
    ['ok', 'conflict'].includes(value.status)
  )
}
export function transport(owner: string): Transport {
  const client = supabase!
  async function authorized() {
    const { data, error } = await client.auth.getUser()
    if (error || data.user?.id !== owner) throw new Error('Session required')
  }
  return {
    async push(op) {
      await authorized()
      const { data, error } = await client.rpc('df_apply_change', {
        kind: op.kind,
        record_id: op.recordId,
        operation_id: op.id,
        expected_version: op.base,
        content: op.body as Json,
        is_deleted: op.deleted,
      })
      // Otro dispositivo puede ocupar la última plaza mientras este está sin red.
      // El rechazo es definitivo para esta operación, no un fallo de conectividad.
      if (
        op.kind === 'tasks' &&
        error?.code === 'P0001' &&
        error.message === 'Maximum three priorities per day'
      ) {
        const current = await client
          .from('df_tasks')
          .select('*')
          .eq('owner_id', owner)
          .eq('id', op.recordId)
          .maybeSingle()
        if (current.error) throw new Error('Sync failed')
        return { status: 'conflict', record: current.data as CloudRow | null, priorityFull: true }
      }
      if (error || !isApplyResult(data)) throw new Error('Sync failed')
      return data
    },
    async pull() {
      await authorized()
      const result = []
      for (const kind of kinds) {
        const table = `df_${kind}` as const
        for (let offset = 0; ; offset += 500) {
          const { data, error } = await client
            .from(table)
            .select('*')
            .eq('owner_id', owner)
            .order('id')
            .range(offset, offset + 499)
          if (error) throw new Error('Pull failed')
          for (const row of data ?? []) result.push({ kind, row: row as CloudRow })
          if (!data || data.length < 500) break
        }
      }
      return result
    },
  }
}
