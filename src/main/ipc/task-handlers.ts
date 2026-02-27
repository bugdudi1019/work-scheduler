import { ipcMain } from 'electron'
import {
  listTasks,
  createTask,
  updateTask,
  deleteTask,
  getTask,
  TaskRow
} from '../db/task-repository'
import { isConnected } from '../google/auth'
import { runSync } from '../google/sync-engine'
import { pushQmsStatusChange } from '../qms/qms-sync-engine'
import { isQmsLoggedIn } from '../qms/qms-auth'

function rowToDto(row: TaskRow) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    assignee: row.assignee,
    targetDate: row.target_date,
    completionDate: row.completion_date,
    status: row.status,
    importance: row.importance,
    gcalEventId: row.gcal_event_id,
    gtaskId: row.gtask_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    qmsId: row.qms_id,
    qmsSourceType: row.qms_source_type,
    qmsProjectName: row.qms_project_name,
    qmsReadonly: row.qms_readonly === 1
  }
}

// 변경 후 Google 연결 시 즉시 동기화
function syncIfConnected(): void {
  if (isConnected()) {
    runSync().catch((err) => console.error('Auto sync failed:', err))
  }
}

export function registerTaskHandlers(): void {
  ipcMain.handle('task:list', () => {
    return listTasks().map(rowToDto)
  })

  ipcMain.handle('task:create', (_, data) => {
    const row = createTask(data)
    syncIfConnected()
    return rowToDto(row)
  })

  ipcMain.handle('task:update', (_, id: string, data) => {
    // QMS 작업의 상태 변경 시 QMS에도 반영
    const existing = getTask(id)
    if (existing?.qms_id && data.status && isQmsLoggedIn() && !existing.qms_readonly) {
      pushQmsStatusChange(existing.qms_id, data.status).catch(console.error)
    }

    const row = updateTask(id, data)
    syncIfConnected()
    return rowToDto(row)
  })

  ipcMain.handle('task:delete', (_, id: string) => {
    deleteTask(id)
    syncIfConnected()
  })
}
