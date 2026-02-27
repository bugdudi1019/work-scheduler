import { Tray, Menu, BrowserWindow, nativeImage, app } from 'electron'
import { join } from 'path'

let tray: Tray | null = null

export function createTray(mainWindow: BrowserWindow): void {
  const iconPath = join(__dirname, '../../resources/icon.png')
  let icon: Electron.NativeImage
  try {
    icon = nativeImage.createFromPath(iconPath).resize({ width: 16, height: 16 })
  } catch {
    icon = nativeImage.createEmpty()
  }

  tray = new Tray(icon)
  tray.setToolTip('업무스케줄러')

  const updateMenu = (): void => {
    const isOnTop = mainWindow.isAlwaysOnTop()
    const contextMenu = Menu.buildFromTemplate([
      {
        label: '보이기/숨기기',
        click: (): void => {
          if (mainWindow.isVisible()) {
            mainWindow.hide()
          } else {
            mainWindow.show()
            mainWindow.focus()
          }
        }
      },
      {
        label: `항상 위 ${isOnTop ? '✓' : ''}`,
        click: (): void => {
          mainWindow.setAlwaysOnTop(!isOnTop)
          updateMenu()
        }
      },
      { type: 'separator' },
      {
        label: '동기화',
        click: (): void => {
          mainWindow.webContents.send('trigger-sync')
        }
      },
      { type: 'separator' },
      {
        label: '종료',
        click: (): void => {
          mainWindow.removeAllListeners('close')
          mainWindow.close()
          tray?.destroy()
          app.quit()
        }
      }
    ])
    tray!.setContextMenu(contextMenu)
  }

  updateMenu()

  tray.on('double-click', () => {
    if (mainWindow.isVisible()) {
      mainWindow.focus()
    } else {
      mainWindow.show()
      mainWindow.focus()
    }
  })
}
