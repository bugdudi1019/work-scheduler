import { ipcMain, BrowserWindow } from 'electron'
import { getSetting, setSetting } from '../db/settings-repository'

export function registerWindowHandlers(): void {
  ipcMain.on('window:minimize', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    win?.minimize()
  })

  ipcMain.on('window:close', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    win?.hide()
  })

  ipcMain.on('window:set-always-on-top', (event, flag: boolean) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    win?.setAlwaysOnTop(flag)
  })

  ipcMain.handle('window:get-always-on-top', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender)
    return win?.isAlwaysOnTop() ?? true
  })

  ipcMain.handle('setting:get', (_, key: string) => {
    return getSetting(key)
  })

  ipcMain.handle('setting:set', (_, key: string, value: string) => {
    setSetting(key, value)
  })
}
