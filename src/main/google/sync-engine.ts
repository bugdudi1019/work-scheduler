import { BrowserWindow } from 'electron'
import { isConnected } from './auth'
import { pushToCalendar, pullFromCalendar, deleteFromCalendar } from './calendar-sync'
import { pushToGTasks, pullFromGTasks, deleteFromGTasks } from './tasks-sync'
import {
  getDirtyTasks,
  getTask,
  updateTask,
  createTask,
  markClean,
  listTasks
} from '../db/task-repository'
import { getDb, saveDb } from '../db/index'

let syncTimer: ReturnType<typeof setInterval> | null = null
let isSyncing = false

function sendSyncStatus(status: string): void {
  const windows = BrowserWindow.getAllWindows()
  for (const win of windows) {
    win.webContents.send('sync-status', status)
  }
}

export async function runSync(): Promise<void> {
  if (!isConnected() || isSyncing) {
    console.log('[Sync] Skipped:', !isConnected() ? 'not connected' : 'already syncing')
    return
  }

  isSyncing = true
  sendSyncStatus('syncing')
  console.log('[Sync] Starting sync...')

  try {
    // 1. Push dirty tasks
    await pushDirtyTasks()

    // 2. Pull changes from Google
    await pullChanges()

    // 3. Drain offline queue
    await drainOfflineQueue()

    console.log('[Sync] Sync completed successfully')
    sendSyncStatus('success')
  } catch (err) {
    console.error('[Sync] Sync error:', err)
    sendSyncStatus('error')
  } finally {
    isSyncing = false
  }
}

async function pushDirtyTasks(): Promise<void> {
  const dirtyTasks = getDirtyTasks()
  console.log(`[Sync] Dirty tasks to push: ${dirtyTasks.length}`)

  for (const task of dirtyTasks) {
    console.log(`[Sync] Pushing task: "${task.title}" (id: ${task.id}, targetDate: ${task.target_date})`)
    try {
      // Push to Calendar
      const calEventId = await pushToCalendar(task)
      console.log(`[Sync] Calendar push result: eventId=${calEventId}`)
      if (calEventId && calEventId !== task.gcal_event_id) {
        updateTask(task.id, { gcalEventId: calEventId, dirty: 1 })
      }

      // Push to Tasks
      const gtaskId = await pushToGTasks(task)
      console.log(`[Sync] Tasks push result: gtaskId=${gtaskId}`)
      if (gtaskId && gtaskId !== task.gtask_id) {
        updateTask(task.id, { gtaskId: gtaskId, dirty: 1 })
      }

      // Mark as synced
      markClean(task.id, task.sync_version + 1)
      console.log(`[Sync] Task "${task.title}" synced successfully`)
    } catch (err) {
      console.error(`[Sync] Failed to push task "${task.title}":`, err)
    }
  }
}

async function pullChanges(): Promise<void> {
  // Pull from Calendar
  try {
    const calChanges = await pullFromCalendar()
    console.log(`[Sync] Calendar changes pulled: ${calChanges.length}`)
    for (const change of calChanges) {
      const existing = listTasks().find((t) => t.gcal_event_id === change.eventId)

      if (change.deleted) {
        if (existing) {
          updateTask(existing.id, { gcalEventId: null, dirty: 0 })
        }
        continue
      }

      if (existing) {
        const localTask = getTask(existing.id)
        if (localTask && localTask.dirty) {
          if (change.fields.status === 'completed' || localTask.status === 'completed') {
            const winner =
              localTask.status === 'completed' ? localTask.status : change.fields.status
            updateTask(existing.id, { ...change.fields, status: winner, dirty: 0 })
          }
        } else {
          updateTask(existing.id, { ...change.fields, dirty: 0 })
        }
      }
    }
  } catch (err) {
    console.error('[Sync] Calendar pull error:', err)
  }

  // Pull from Tasks
  try {
    const taskChanges = await pullFromGTasks()
    console.log(`[Sync] Tasks changes pulled: ${taskChanges.length}`)
    for (const change of taskChanges) {
      const existing = listTasks().find((t) => t.gtask_id === change.gtaskId)

      if (change.deleted) {
        if (existing) {
          updateTask(existing.id, { gtaskId: null, dirty: 0 })
        }
        continue
      }

      if (existing) {
        const localTask = getTask(existing.id)
        if (localTask && localTask.dirty) {
          if (change.fields.status === 'completed' || localTask.status === 'completed') {
            const winner =
              localTask.status === 'completed' ? localTask.status : change.fields.status
            updateTask(existing.id, { ...change.fields, status: winner, dirty: 0 })
          }
        } else {
          updateTask(existing.id, { ...change.fields, dirty: 0 })
        }
      } else if (change.fields.title) {
        createTask({
          title: change.fields.title,
          content: change.fields.content || '',
          assignee: change.fields.assignee || '본인',
          targetDate: change.fields.target_date || new Date().toISOString().slice(0, 10),
          importance: change.fields.importance || 0
        })
        const allTasks = listTasks()
        const newest = allTasks[allTasks.length - 1]
        if (newest) {
          updateTask(newest.id, {
            gtaskId: change.gtaskId,
            status: change.fields.status,
            completionDate: change.fields.completion_date,
            dirty: 0
          })
        }
      }
    }
  } catch (err) {
    console.error('[Sync] Tasks pull error:', err)
  }
}

async function drainOfflineQueue(): Promise<void> {
  const db = getDb()
  const result = db.exec('SELECT * FROM offline_queue ORDER BY id ASC')
  if (result.length === 0) return

  const queue = result[0].values.map((row) => ({
    id: Number(row[0]),
    action: String(row[1]),
    payload: String(row[2])
  }))

  console.log(`[Sync] Draining offline queue: ${queue.length} items`)

  for (const item of queue) {
    try {
      const payload = JSON.parse(item.payload)

      if (item.action === 'calendar_delete' && payload.eventId) {
        await deleteFromCalendar(payload.eventId)
      }
      if (item.action === 'gtask_delete' && payload.gtaskId) {
        await deleteFromGTasks(payload.gtaskId)
      }

      db.run('DELETE FROM offline_queue WHERE id = ?', [item.id])
      saveDb()
    } catch (err) {
      console.error(`[Sync] Failed to drain queue item ${item.id}:`, err)
    }
  }
}

export function startPeriodicSync(): void {
  if (syncTimer) return
  console.log('[Sync] Starting periodic sync (60s interval)')
  syncTimer = setInterval(() => {
    runSync().catch(console.error)
  }, 60_000)
}

export function stopPeriodicSync(): void {
  if (syncTimer) {
    clearInterval(syncTimer)
    syncTimer = null
    console.log('[Sync] Stopped periodic sync')
  }
}
