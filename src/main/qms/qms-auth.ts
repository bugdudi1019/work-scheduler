import { safeStorage } from 'electron'
import { getQmsClient, setQmsSession, resetQmsClient, getQmsSession } from './supabase-client'
import { getDb, saveDb } from '../db/index'

export interface QmsUser {
  id: number
  name: string
  email: string
  department: string
  position: string
}

let currentUser: QmsUser | null = null

/**
 * 이메일/비밀번호로 QMS 로그인
 */
export async function qmsLogin(email: string, password: string): Promise<QmsUser> {
  const client = getQmsClient()

  const { data, error } = await client.auth.signInWithPassword({ email, password })
  if (error) throw new Error(`QMS 로그인 실패: ${error.message}`)

  setQmsSession({
    access_token: data.session.access_token,
    refresh_token: data.session.refresh_token
  })

  // users 테이블에서 사용자 정보 조회
  const { data: userRow, error: userError } = await client
    .from('users')
    .select('id, name, email, department, position')
    .eq('auth_uid', data.user.id)
    .single()

  if (userError || !userRow) {
    // auth_uid 매칭 실패시 email로 재시도
    const { data: userByEmail, error: emailError } = await client
      .from('users')
      .select('id, name, email, department, position')
      .eq('email', email)
      .single()

    if (emailError || !userByEmail) {
      throw new Error('QMS 사용자 정보를 찾을 수 없습니다.')
    }
    currentUser = userByEmail as QmsUser
  } else {
    currentUser = userRow as QmsUser
  }

  // 세션 정보를 DB에 암호화 저장
  saveQmsCredentials(email, password)
  saveQmsUserInfo(currentUser)

  console.log('[QMS Auth] 로그인 성공:', currentUser.name, '(ID:', currentUser.id, ')')
  return currentUser
}

/**
 * 저장된 자격증명으로 자동 로그인
 */
export async function qmsAutoLogin(): Promise<boolean> {
  const creds = loadQmsCredentials()
  if (!creds) return false

  try {
    await qmsLogin(creds.email, creds.password)
    return true
  } catch (err) {
    console.error('[QMS Auth] 자동 로그인 실패:', err)
    return false
  }
}

/**
 * QMS 연결 해제
 */
export async function qmsLogout(): Promise<void> {
  try {
    const client = getQmsClient()
    await client.auth.signOut()
  } catch {
    // ignore
  }
  currentUser = null
  resetQmsClient()
  deleteQmsCredentials()
  deleteQmsUserInfo()
  console.log('[QMS Auth] 로그아웃 완료')
}

/**
 * QMS 연결 상태 확인
 */
export function isQmsLoggedIn(): boolean {
  return currentUser !== null && getQmsSession() !== null
}

/**
 * 현재 QMS 사용자 정보 반환
 */
export function getQmsUser(): QmsUser | null {
  return currentUser
}

/**
 * 현재 QMS 사용자 ID 반환
 */
export function getQmsUserId(): number | null {
  return currentUser?.id ?? null
}

// --- 자격증명 저장/복원 ---

function saveQmsCredentials(email: string, password: string): void {
  const db = getDb()
  let encEmail = email
  let encPassword = password
  let encrypted = 0

  if (safeStorage.isEncryptionAvailable()) {
    encEmail = safeStorage.encryptString(email).toString('base64')
    encPassword = safeStorage.encryptString(password).toString('base64')
    encrypted = 1
  }

  db.run(
    `INSERT OR REPLACE INTO settings (key, value) VALUES ('qms_credentials', ?)`,
    [JSON.stringify({ email: encEmail, password: encPassword, encrypted })]
  )
  saveDb()
}

function loadQmsCredentials(): { email: string; password: string } | null {
  try {
    const db = getDb()
    const result = db.exec("SELECT value FROM settings WHERE key = 'qms_credentials'")
    if (result.length === 0 || result[0].values.length === 0) return null

    const data = JSON.parse(String(result[0].values[0][0]))
    let { email, password } = data

    if (data.encrypted && safeStorage.isEncryptionAvailable()) {
      email = safeStorage.decryptString(Buffer.from(email, 'base64'))
      password = safeStorage.decryptString(Buffer.from(password, 'base64'))
    }

    return { email, password }
  } catch {
    return null
  }
}

function deleteQmsCredentials(): void {
  const db = getDb()
  db.run("DELETE FROM settings WHERE key = 'qms_credentials'")
  saveDb()
}

function saveQmsUserInfo(user: QmsUser): void {
  const db = getDb()
  db.run(
    `INSERT OR REPLACE INTO settings (key, value) VALUES ('qms_user', ?)`,
    [JSON.stringify(user)]
  )
  saveDb()
}

function deleteQmsUserInfo(): void {
  const db = getDb()
  db.run("DELETE FROM settings WHERE key = 'qms_user'")
  saveDb()
}
