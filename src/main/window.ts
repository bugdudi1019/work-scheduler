import { BrowserWindow, screen, shell } from 'electron'
import { join } from 'path'
import { is } from '@electron-toolkit/utils'
import { getSetting, setSetting } from './db/settings-repository'

export function createWindow(): BrowserWindow {
  const mainWindow = new BrowserWindow({
    width: 500,
    height: 700,
    center: true,
    frame: true,
    transparent: false,
    alwaysOnTop: false,
    hasShadow: true,
    backgroundColor: '#ffffff',
    resizable: true,
    skipTaskbar: false,
    minimizable: true,
    maximizable: false,
    minWidth: 320,
    minHeight: 400,
    show: false,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      sandbox: false,
      contextIsolation: true,
      nodeIntegration: false
    }
  })

  // Save window position/size on move/resize
  const saveBounds = (): void => {
    if (!mainWindow.isMinimized() && !mainWindow.isMaximized()) {
      const b = mainWindow.getBounds()
      setSetting('window_bounds', JSON.stringify(b))
    }
  }
  mainWindow.on('moved', saveBounds)
  mainWindow.on('resized', saveBounds)

  // Hide instead of close (tray keeps running)
  mainWindow.on('close', (e) => {
    e.preventDefault()
    mainWindow.hide()
  })

  mainWindow.once('ready-to-show', () => {
    mainWindow.show()
    mainWindow.focus()
  })

  mainWindow.webContents.setWindowOpenHandler((details) => {
    shell.openExternal(details.url)
    return { action: 'deny' }
  })

  if (is.dev && process.env['ELECTRON_RENDERER_URL']) {
    mainWindow.loadURL(process.env['ELECTRON_RENDERER_URL'])
  } else {
    mainWindow.loadFile(join(__dirname, '../renderer/index.html'))
  }

  return mainWindow
}

function getDefaultBounds(): { width: number; height: number; x: number; y: number } {
  const { width: screenW, height: screenH } = screen.getPrimaryDisplay().workAreaSize
  const w = 380
  const h = 600
  return {
    width: w,
    height: h,
    x: screenW - w - 20,
    y: screenH - h - 20
  }
}
