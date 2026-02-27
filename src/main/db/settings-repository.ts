import { getDb, saveDb } from './index'

export function getSetting(key: string): string | null {
  try {
    const db = getDb()
    const result = db.exec('SELECT value FROM settings WHERE key = ?', [key])
    if (result.length > 0 && result[0].values.length > 0) {
      return String(result[0].values[0][0])
    }
    return null
  } catch {
    return null
  }
}

export function setSetting(key: string, value: string): void {
  const db = getDb()
  db.run('INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)', [key, value])
  saveDb()
}

export function deleteSetting(key: string): void {
  const db = getDb()
  db.run('DELETE FROM settings WHERE key = ?', [key])
  saveDb()
}
