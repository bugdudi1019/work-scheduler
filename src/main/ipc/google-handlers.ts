import { ipcMain } from 'electron'
import { startAuthFlow, isConnected, disconnect, getAccountEmail } from '../google/auth'
import { runSync, startPeriodicSync, stopPeriodicSync } from '../google/sync-engine'

export function registerGoogleHandlers(): void {
  ipcMain.handle('google:connect', async () => {
    try {
      await startAuthFlow()
      // 인증 성공 후 동기화는 별도로 (실패해도 연결은 유지)
      startPeriodicSync()
      runSync().catch((err) => console.error('Initial sync failed:', err))
      return true
    } catch (err) {
      console.error('Google auth failed:', err)
      return false
    }
  })

  ipcMain.handle('google:disconnect', async () => {
    stopPeriodicSync()
    await disconnect()
  })

  ipcMain.handle('google:is-connected', () => {
    const connected = isConnected()
    // 이미 연결되어 있으면 주기적 동기화 시작
    if (connected) startPeriodicSync()
    return connected
  })

  ipcMain.handle('google:sync', async () => {
    await runSync()
  })

  ipcMain.handle('google:get-account', async () => {
    return await getAccountEmail()
  })
}
