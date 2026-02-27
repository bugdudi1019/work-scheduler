import { BrowserWindow } from 'electron'
import { isQmsLoggedIn, getQmsUserId } from './qms-auth'
import { fetchAllQmsTasks, QmsTask } from './qms-task-fetcher'
import { updateQmsTaskStatus } from './qms-task-writer'
import { getDb, saveDb } from '../db/index'
import { v4 as uuidv4 } from 'uuid'

let qmsSyncTimer: ReturnType<typeof setInterval> | null = null
let isQmsSyncing = false

function sendQmsSyncStatus(status: string): void {
  const windows = BrowserWindow.getAllWindows()
  for (const win of windows) {
    win.webContents.send('qms-sync-status', status)
  }
}

/**
 * QMS → 로컬 DB 동기화 (Pull)
 */
export async function runQmsSync(): Promise<void> {
  if (!isQmsLoggedIn() || isQmsSyncing) {
    console.log('[QMS Sync] Skipped:', !isQmsLoggedIn() ? 'not connected' : 'already syncing')
    return
  }

  const userId = getQmsUserId()
  if (!userId) return

  isQmsSyncing = true
  sendQmsSyncStatus('syncing')
  console.log('[QMS Sync] Starting sync...')

  try {
    const qmsTasks = await fetchAllQmsTasks(userId)
    syncQmsTasksToLocal(qmsTasks)

    console.log('[QMS Sync] Sync completed successfully')
    sendQmsSyncStatus('success')
  } catch (err) {
    console.error('[QMS Sync] Sync error:', err)
    sendQmsSyncStatus('error')
  } finally {
    isQmsSyncing = false
  }
}

/**
 * QMS 작업을 로컬 DB에 upsert
 */
function syncQmsTasksToLocal(qmsTasks: QmsTask[]): void {
  const db = getDb()
  const now = new Date().toISOString().slice(0, 19).replace('T', ' ')

  // 현재 로컬의 QMS 작업 목록
  const existingResult = db.exec('SELECT id, qms_id FROM tasks WHERE qms_id IS NOT NULL')
  const existingMap = new Map<string, string>()
  if (existingResult.length > 0) {
    for (const row of existingResult[0].values) {
      existingMap.set(String(row[1]), String(row[0]))
    }
  }

  const receivedQmsIds = new Set<string>()

  for (const task of qmsTasks) {
    receivedQmsIds.add(task.qmsId)

    // 스케줄러 status 매핑 (overdue → pending으로 저장, 표시에서만 구분)
    const localStatus = task.status === 'overdue' ? 'pending' : task.status

    // priority → importance 변환
    const importanceMap: Record<string, number> = {
      low: 1,
      medium: 2,
      high: 3,
      critical: 4
    }
    const importance = importanceMap[task.priority] ?? 2

    if (existingMap.has(task.qmsId)) {
      // UPDATE 기존 작업
      const localId = existingMap.get(task.qmsId)!
      db.run(
        `UPDATE tasks SET
          title = ?, content = ?, target_date = ?, completion_date = ?,
          status = ?, importance = ?, qms_source_type = ?, qms_project_name = ?,
          qms_readonly = ?, updated_at = ?, dirty = 0
        WHERE id = ?`,
        [
          task.title,
          task.description,
          task.dueDate || now.slice(0, 10),
          task.completedAt,
          localStatus,
          importance,
          task.sourceType,
          `[${task.projectCode}] ${task.projectName}`,
          task.readonly ? 1 : 0,
          now,
          localId
        ]
      )
    } else {
      // INSERT 새 작업
      const id = uuidv4()
      db.run(
        `INSERT INTO tasks (id, title, content, assignee, target_date, completion_date,
          status, importance, qms_id, qms_source_type, qms_project_name, qms_readonly,
          dirty, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
        [
          id,
          task.title,
          task.description,
          '본인',
          task.dueDate || now.slice(0, 10),
          task.completedAt,
          localStatus,
          importance,
          task.qmsId,
          task.sourceType,
          `[${task.projectCode}] ${task.projectName}`,
          task.readonly ? 1 : 0,
          now,
          now
        ]
      )
    }
  }

  // QMS에서 삭제된 작업은 로컬에서도 제거
  for (const [qmsId, localId] of existingMap) {
    if (!receivedQmsIds.has(qmsId)) {
      db.run('DELETE FROM tasks WHERE id = ?', [localId])
      console.log(`[QMS Sync] 삭제된 QMS 작업 제거: ${qmsId}`)
    }
  }

  saveDb()
}

/**
 * 로컬 상태 변경 → QMS 반영 (Push)
 */
export async function pushQmsStatusChange(
  qmsId: string,
  newStatus: 'pending' | 'in_progress' | 'completed'
): Promise<boolean> {
  if (!isQmsLoggedIn()) return false

  try {
    const result = await updateQmsTaskStatus(qmsId, newStatus)
    if (result) {
      console.log(`[QMS Sync] 상태 변경 Push 성공: ${qmsId} → ${newStatus}`)
    }
    return result
  } catch (err) {
    console.error(`[QMS Sync] 상태 변경 Push 실패:`, err)
    return false
  }
}

/**
 * 60초 주기 폴링 시작
 */
export function startQmsPeriodicSync(): void {
  if (qmsSyncTimer) return
  console.log('[QMS Sync] Starting periodic sync (60s interval)')
  qmsSyncTimer = setInterval(() => {
    runQmsSync().catch(console.error)
  }, 60_000)
}

/**
 * 주기 폴링 중지
 */
export function stopQmsPeriodicSync(): void {
  if (qmsSyncTimer) {
    clearInterval(qmsSyncTimer)
    qmsSyncTimer = null
    console.log('[QMS Sync] Stopped periodic sync')
  }
}
