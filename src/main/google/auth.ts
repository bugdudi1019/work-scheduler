import { google } from 'googleapis'
import { OAuth2Client } from 'google-auth-library'
import { safeStorage, shell } from 'electron'
import { createServer, IncomingMessage, ServerResponse } from 'http'
import { getDb, saveDb } from '../db/index'

const CLIENT_ID = process.env.GOOGLE_CLIENT_ID || ''
const CLIENT_SECRET = process.env.GOOGLE_CLIENT_SECRET || ''
const REDIRECT_PORT = 18923
const REDIRECT_URI = `http://localhost:${REDIRECT_PORT}/callback`
const SCOPES = [
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/tasks'
]

let oauth2Client: OAuth2Client | null = null

export function getOAuth2Client(): OAuth2Client {
  if (!oauth2Client) {
    oauth2Client = new OAuth2Client({
      clientId: CLIENT_ID,
      clientSecret: CLIENT_SECRET,
      redirectUri: REDIRECT_URI
    })

    const tokens = loadTokens()
    if (tokens) {
      oauth2Client.setCredentials(tokens)
      oauth2Client.on('tokens', (newTokens) => {
        const current = oauth2Client!.credentials
        saveTokens({
          access_token: newTokens.access_token || current.access_token || '',
          refresh_token: newTokens.refresh_token || current.refresh_token || '',
          expiry_date: newTokens.expiry_date || current.expiry_date || 0
        })
      })
    }
  }
  return oauth2Client
}

export async function getAccountEmail(): Promise<string | null> {
  if (!isConnected()) {
    console.log('[Auth] getAccountEmail: not connected')
    return null
  }
  try {
    const client = getOAuth2Client()
    // tokeninfo로 이메일 가져오기 시도
    const tokenInfo = await client.getTokenInfo(client.credentials.access_token!)
    console.log('[Auth] tokenInfo email:', tokenInfo.email)
    if (tokenInfo.email) return tokenInfo.email

    // fallback: Calendar API
    const calendar = google.calendar({ version: 'v3', auth: client })
    const { data } = await calendar.calendars.get({ calendarId: 'primary' })
    console.log('[Auth] calendar primary id:', data.id)
    return data.id || null
  } catch (err) {
    console.error('[Auth] getAccountEmail error:', err)
    return null
  }
}

export function isConnected(): boolean {
  const tokens = loadTokens()
  return tokens !== null && !!tokens.refresh_token
}

export async function startAuthFlow(): Promise<void> {
  const client = getOAuth2Client()

  const authUrl = client.generateAuthUrl({
    access_type: 'offline',
    scope: SCOPES,
    prompt: 'consent'
  })

  shell.openExternal(authUrl)
  const code = await waitForAuthCode()
  const { tokens } = await client.getToken(code)
  client.setCredentials(tokens)

  saveTokens({
    access_token: tokens.access_token || '',
    refresh_token: tokens.refresh_token || '',
    expiry_date: tokens.expiry_date || 0
  })

  client.on('tokens', (newTokens) => {
    const current = client.credentials
    saveTokens({
      access_token: newTokens.access_token || current.access_token || '',
      refresh_token: newTokens.refresh_token || current.refresh_token || '',
      expiry_date: newTokens.expiry_date || current.expiry_date || 0
    })
  })
}

export async function disconnect(): Promise<void> {
  const db = getDb()
  db.run('DELETE FROM google_tokens WHERE id = 1')
  db.run('DELETE FROM sync_state')
  saveDb()
  if (oauth2Client) {
    oauth2Client.revokeCredentials().catch(() => {})
    oauth2Client = null
  }
}

let authServer: ReturnType<typeof createServer> | null = null

function waitForAuthCode(): Promise<string> {
  // 이전 서버가 남아있으면 닫기
  if (authServer) {
    try { authServer.close() } catch { /* ignore */ }
    authServer = null
  }

  return new Promise((resolve, reject) => {
    const server = createServer((req: IncomingMessage, res: ServerResponse) => {
      const url = new URL(req.url || '', `http://localhost:${REDIRECT_PORT}`)
      if (url.pathname === '/callback') {
        const code = url.searchParams.get('code')
        const error = url.searchParams.get('error')

        res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' })
        if (code) {
          res.end('<html><body><h2>인증 완료! 이 창을 닫아도 됩니다.</h2></body></html>')
          server.close()
          authServer = null
          resolve(code)
        } else {
          res.end(`<html><body><h2>인증 실패: ${error}</h2></body></html>`)
          server.close()
          authServer = null
          reject(new Error(`Auth failed: ${error}`))
        }
      }
    })

    authServer = server

    server.on('error', (err: NodeJS.ErrnoException) => {
      if (err.code === 'EADDRINUSE') {
        // 포트가 사용 중이면 잠시 후 재시도
        setTimeout(() => {
          server.close()
          server.listen(REDIRECT_PORT, '127.0.0.1')
        }, 2000)
      } else {
        reject(err)
      }
    })

    server.listen(REDIRECT_PORT, '127.0.0.1')

    setTimeout(() => {
      server.close()
      authServer = null
      reject(new Error('Auth timeout'))
    }, 120000)
  })
}

interface TokenData {
  access_token: string
  refresh_token: string
  expiry_date: number
}

function saveTokens(tokens: TokenData): void {
  const db = getDb()
  let encrypted = 0
  let accessToken = tokens.access_token
  let refreshToken = tokens.refresh_token

  if (safeStorage.isEncryptionAvailable()) {
    accessToken = safeStorage.encryptString(tokens.access_token).toString('base64')
    refreshToken = safeStorage.encryptString(tokens.refresh_token).toString('base64')
    encrypted = 1
  }

  db.run(
    `INSERT OR REPLACE INTO google_tokens (id, access_token, refresh_token, expiry_date, encrypted)
     VALUES (1, ?, ?, ?, ?)`,
    [accessToken, refreshToken, tokens.expiry_date, encrypted]
  )
  saveDb()
}

function loadTokens(): TokenData | null {
  try {
    const db = getDb()
    const result = db.exec('SELECT * FROM google_tokens WHERE id = 1')
    if (result.length === 0 || result[0].values.length === 0) return null

    const row = result[0].values[0]
    // columns: id, access_token, refresh_token, expiry_date, encrypted
    let accessToken = String(row[1])
    let refreshToken = String(row[2])
    const expiryDate = Number(row[3])
    const isEncrypted = Number(row[4])

    if (isEncrypted && safeStorage.isEncryptionAvailable()) {
      accessToken = safeStorage.decryptString(Buffer.from(accessToken, 'base64'))
      refreshToken = safeStorage.decryptString(Buffer.from(refreshToken, 'base64'))
    }

    return {
      access_token: accessToken,
      refresh_token: refreshToken,
      expiry_date: expiryDate
    }
  } catch {
    return null
  }
}
