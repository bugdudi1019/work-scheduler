import { ipcMain } from 'electron'
import { qmsLogin, qmsLogout, isQmsLoggedIn, getQmsUser, qmsAutoLogin } from '../qms/qms-auth'
import {
  runQmsSync,
  startQmsPeriodicSync,
  stopQmsPeriodicSync,
  pushQmsStatusChange
} from '../qms/qms-sync-engine'
import { fetchQmsProjects } from '../qms/qms-task-fetcher'
import { createQmsIssue } from '../qms/qms-task-writer'

export function registerQmsHandlers(): void {
  ipcMain.handle('qms:connect', async (_event, email: string, password: string) => {
    try {
      const user = await qmsLogin(email, password)
      startQmsPeriodicSync()
      runQmsSync().catch((err) => console.error('[QMS] Initial sync failed:', err))
      return { success: true, user }
    } catch (err) {
      console.error('[QMS] Login failed:', err)
      return { success: false, error: (err as Error).message }
    }
  })

  ipcMain.handle('qms:disconnect', async () => {
    stopQmsPeriodicSync()
    await qmsLogout()
  })

  ipcMain.handle('qms:is-connected', async () => {
    const connected = isQmsLoggedIn()
    if (connected) {
      startQmsPeriodicSync()
    } else {
      // 저장된 자격증명으로 자동 로그인 시도
      const autoResult = await qmsAutoLogin()
      if (autoResult) {
        startQmsPeriodicSync()
        runQmsSync().catch(console.error)
      }
      return autoResult
    }
    return connected
  })

  ipcMain.handle('qms:get-user', () => {
    return getQmsUser()
  })

  ipcMain.handle('qms:sync', async () => {
    await runQmsSync()
  })

  ipcMain.handle('qms:projects', async () => {
    return await fetchQmsProjects()
  })

  ipcMain.handle(
    'qms:create-issue',
    async (
      _event,
      projectId: string,
      data: { title: string; description?: string; dueDate?: string; priority?: string }
    ) => {
      const issueId = await createQmsIssue(projectId, data)
      if (issueId) {
        // 생성 후 동기화
        runQmsSync().catch(console.error)
      }
      return issueId
    }
  )

  ipcMain.handle(
    'qms:update-status',
    async (_event, qmsId: string, newStatus: 'pending' | 'in_progress' | 'completed') => {
      return await pushQmsStatusChange(qmsId, newStatus)
    }
  )
}
