import type { Database } from 'sql.js'

export function runMigrations(db: Database): void {
  db.run(`
    CREATE TABLE IF NOT EXISTS settings (
      key   TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `)

  const version = getSchemaVersion(db)

  if (version < 1) {
    db.run(`
      CREATE TABLE IF NOT EXISTS tasks (
        id              TEXT PRIMARY KEY,
        title           TEXT NOT NULL,
        content         TEXT DEFAULT '',
        assignee        TEXT DEFAULT '본인',
        target_date     TEXT NOT NULL,
        completion_date TEXT DEFAULT NULL,
        status          TEXT DEFAULT 'pending' CHECK(status IN ('pending','in_progress','completed')),
        importance      INTEGER DEFAULT 0,
        gcal_event_id   TEXT,
        gtask_id        TEXT,
        sync_version    INTEGER DEFAULT 0,
        dirty           INTEGER DEFAULT 0,
        last_synced_at  TEXT,
        created_at      TEXT DEFAULT (datetime('now','localtime')),
        updated_at      TEXT DEFAULT (datetime('now','localtime'))
      );
    `)
    db.run('CREATE INDEX IF NOT EXISTS idx_tasks_target_date ON tasks(target_date);')
    db.run('CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);')
    db.run('CREATE INDEX IF NOT EXISTS idx_tasks_dirty ON tasks(dirty);')

    db.run(`
      CREATE TABLE IF NOT EXISTS google_tokens (
        id           INTEGER PRIMARY KEY CHECK(id = 1),
        access_token TEXT NOT NULL,
        refresh_token TEXT NOT NULL,
        expiry_date  INTEGER NOT NULL,
        encrypted    INTEGER DEFAULT 0
      );
    `)

    db.run(`
      CREATE TABLE IF NOT EXISTS sync_state (
        key   TEXT PRIMARY KEY,
        value TEXT NOT NULL
      );
    `)

    db.run(`
      CREATE TABLE IF NOT EXISTS offline_queue (
        id         INTEGER PRIMARY KEY AUTOINCREMENT,
        action     TEXT NOT NULL,
        payload    TEXT NOT NULL,
        created_at TEXT DEFAULT (datetime('now','localtime'))
      );
    `)

    setSchemaVersion(db, 1)
  }

  if (version < 2) {
    // QMS 연동 컬럼 추가
    db.run('ALTER TABLE tasks ADD COLUMN qms_id TEXT DEFAULT NULL')
    db.run('ALTER TABLE tasks ADD COLUMN qms_source_type TEXT DEFAULT NULL')
    db.run('ALTER TABLE tasks ADD COLUMN qms_project_name TEXT DEFAULT NULL')
    db.run('ALTER TABLE tasks ADD COLUMN qms_readonly INTEGER DEFAULT 0')
    db.run('CREATE INDEX IF NOT EXISTS idx_tasks_qms_id ON tasks(qms_id)')

    setSchemaVersion(db, 2)
  }
}

function getSchemaVersion(db: Database): number {
  const result = db.exec("SELECT value FROM settings WHERE key = 'schema_version'")
  if (result.length > 0 && result[0].values.length > 0) {
    return parseInt(String(result[0].values[0][0]), 10)
  }
  return 0
}

function setSchemaVersion(db: Database, version: number): void {
  db.run("INSERT OR REPLACE INTO settings (key, value) VALUES ('schema_version', ?)", [
    String(version)
  ])
}
