import { v4 as uuidv4 } from 'uuid'
import { getDb, saveDb } from './index'

export interface TaskRow {
  id: string
  title: string
  content: string
  assignee: string
  target_date: string
  completion_date: string | null
  status: 'pending' | 'in_progress' | 'completed'
  importance: number
  gcal_event_id: string | null
  gtask_id: string | null
  sync_version: number
  dirty: number
  last_synced_at: string | null
  created_at: string
  updated_at: string
  qms_id: string | null
  qms_source_type: string | null
  qms_project_name: string | null
  qms_readonly: number
}

export interface TaskCreateInput {
  title: string
  content?: string
  assignee?: string
  targetDate: string
  importance?: number
}

export interface TaskUpdateInput {
  title?: string
  content?: string
  assignee?: string
  targetDate?: string
  importance?: number
  status?: 'pending' | 'in_progress' | 'completed'
  completionDate?: string | null
  gcalEventId?: string | null
  gtaskId?: string | null
  dirty?: number
  lastSyncedAt?: string | null
  syncVersion?: number
}

function rowToTask(row: unknown[]): TaskRow {
  return {
    id: String(row[0]),
    title: String(row[1]),
    content: String(row[2] ?? ''),
    assignee: String(row[3] ?? '본인'),
    target_date: String(row[4]),
    completion_date: row[5] ? String(row[5]) : null,
    status: String(row[6] ?? 'pending') as TaskRow['status'],
    importance: Number(row[7] ?? 0),
    gcal_event_id: row[8] ? String(row[8]) : null,
    gtask_id: row[9] ? String(row[9]) : null,
    sync_version: Number(row[10] ?? 0),
    dirty: Number(row[11] ?? 0),
    last_synced_at: row[12] ? String(row[12]) : null,
    created_at: String(row[13]),
    updated_at: String(row[14]),
    qms_id: row[15] ? String(row[15]) : null,
    qms_source_type: row[16] ? String(row[16]) : null,
    qms_project_name: row[17] ? String(row[17]) : null,
    qms_readonly: Number(row[18] ?? 0)
  }
}

export function listTasks(): TaskRow[] {
  const db = getDb()
  const result = db.exec('SELECT * FROM tasks ORDER BY target_date ASC, importance DESC')
  if (result.length === 0) return []
  return result[0].values.map(rowToTask)
}

export function getTask(id: string): TaskRow | undefined {
  const db = getDb()
  const result = db.exec('SELECT * FROM tasks WHERE id = ?', [id])
  if (result.length === 0 || result[0].values.length === 0) return undefined
  return rowToTask(result[0].values[0])
}

export function createTask(input: TaskCreateInput): TaskRow {
  const db = getDb()
  const id = uuidv4()
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')

  db.run(
    `INSERT INTO tasks (id, title, content, assignee, target_date, importance, dirty, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)`,
    [
      id,
      input.title,
      input.content ?? '',
      input.assignee ?? '본인',
      input.targetDate,
      input.importance ?? 0,
      now,
      now
    ]
  )

  saveDb()
  return getTask(id)!
}

export function updateTask(id: string, input: TaskUpdateInput): TaskRow {
  const existing = getTask(id)
  if (!existing) throw new Error(`Task ${id} not found`)

  const db = getDb()
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')

  const fields: string[] = []
  const values: unknown[] = []

  if (input.title !== undefined) {
    fields.push('title = ?')
    values.push(input.title)
  }
  if (input.content !== undefined) {
    fields.push('content = ?')
    values.push(input.content)
  }
  if (input.assignee !== undefined) {
    fields.push('assignee = ?')
    values.push(input.assignee)
  }
  if (input.targetDate !== undefined) {
    fields.push('target_date = ?')
    values.push(input.targetDate)
  }
  if (input.importance !== undefined) {
    fields.push('importance = ?')
    values.push(input.importance)
  }
  if (input.status !== undefined) {
    fields.push('status = ?')
    values.push(input.status)
  }
  if (input.completionDate !== undefined) {
    fields.push('completion_date = ?')
    values.push(input.completionDate)
  }
  if (input.gcalEventId !== undefined) {
    fields.push('gcal_event_id = ?')
    values.push(input.gcalEventId)
  }
  if (input.gtaskId !== undefined) {
    fields.push('gtask_id = ?')
    values.push(input.gtaskId)
  }
  if (input.dirty !== undefined) {
    fields.push('dirty = ?')
    values.push(input.dirty)
  }
  if (input.lastSyncedAt !== undefined) {
    fields.push('last_synced_at = ?')
    values.push(input.lastSyncedAt)
  }
  if (input.syncVersion !== undefined) {
    fields.push('sync_version = ?')
    values.push(input.syncVersion)
  }

  if (input.dirty === undefined) {
    fields.push('dirty = 1')
  }
  fields.push('updated_at = ?')
  values.push(now)
  values.push(id)

  db.run(`UPDATE tasks SET ${fields.join(', ')} WHERE id = ?`, values)
  saveDb()

  return getTask(id)!
}

export function deleteTask(id: string): void {
  const db = getDb()
  db.run('DELETE FROM tasks WHERE id = ?', [id])
  saveDb()
}

export function getDirtyTasks(): TaskRow[] {
  const db = getDb()
  const result = db.exec('SELECT * FROM tasks WHERE dirty = 1')
  if (result.length === 0) return []
  return result[0].values.map(rowToTask)
}

export function markClean(id: string, syncVersion: number): void {
  const db = getDb()
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
  db.run('UPDATE tasks SET dirty = 0, sync_version = ?, last_synced_at = ? WHERE id = ?', [
    syncVersion,
    now,
    id
  ])
  saveDb()
}
