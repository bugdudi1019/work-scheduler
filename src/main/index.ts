import { app, BrowserWindow } from 'electron'
import { electronApp, optimizer } from '@electron-toolkit/utils'
import { createWindow } from './window'
import { createTray } from './tray'
import { registerAllIpcHandlers } from './ipc/index'
import { initDb } from './db/index'

let mainWindow: BrowserWindow | null = null

app.whenReady().then(async () => {
  electronApp.setAppUserModelId('com.taskscheduler.overlay')

  app.on('browser-window-created', (_, window) => {
    optimizer.watchWindowShortcuts(window)
  })

  // Initialize DB (async for sql.js WASM loading)
  await initDb()

  // Register IPC handlers
  registerAllIpcHandlers()

  // Create window & tray
  mainWindow = createWindow()
  createTray(mainWindow)
})

app.on('window-all-closed', () => {
  // Keep app running in tray on Windows
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    mainWindow = createWindow()
  }
})
