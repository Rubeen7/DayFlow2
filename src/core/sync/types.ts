import type { AppData } from '../model'
export const kinds = [
  'profiles',
  'preferences',
  'series',
  'tasks',
  'events',
  'sessions',
  'workouts',
  'routines',
  'weights',
  'photos',
  'wellness',
] as const
export type Kind = (typeof kinds)[number]
export type Body = Record<string, unknown>
export interface CloudRow {
  owner_id: string
  id: string
  body: Body
  version: number
  deleted: boolean
  created_at: string
  updated_at: string
}
export interface Operation {
  id: string
  kind: Kind
  recordId: string
  body: Body
  deleted: boolean
  base: number
}
export interface Conflict {
  priorityFull?: boolean
  operation: Operation
  remote: CloudRow | null
}
export interface LocalAccount {
  version: 2
  owner: string
  rows: Record<string, CloudRow>
  outbox: Operation[]
  conflicts: Record<string, Conflict>
  focus: AppData['focus']
  lastSync: string | null
  imported: string[]
  retiredPhotos?: string[]
}
export type ApplyResult =
  | { status: 'ok'; record: CloudRow }
  | { status: 'conflict'; record: CloudRow | null; priorityFull?: boolean }
export interface Transport {
  removePhoto?(file: string): Promise<void>
  downloadPhoto?(file: string): Promise<Blob>
  pull(): Promise<{ kind: Kind; row: CloudRow }[]>
  push(op: Operation): Promise<ApplyResult>
}
export const keyOf = (kind: Kind, id: string) => `${kind}:${id}`
export const blankAccount = (owner: string): LocalAccount => ({
  version: 2,
  owner,
  rows: {},
  outbox: [],
  conflicts: {},
  focus: null,
  lastSync: null,
  imported: [],
})
