import { useState } from 'react'
import { LogIn, LogOut, RefreshCw, Database } from 'lucide-react'
import { useQmsStore } from '../../stores/qms-store'
import { useTaskStore } from '../../stores/task-store'

export function QmsConnect() {
  const { connected, user, connect, disconnect, sync, syncing } = useQmsStore()
  const loadTasks = useTaskStore((s) => s.loadTasks)

  const [showLogin, setShowLogin] = useState(false)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleLogin = async (e: React.FormEvent): Promise<void> => {
    e.preventDefault()
    if (!email.trim() || !password.trim()) return

    setLoading(true)
    setError('')

    const result = await connect(email, password)
    if (result.success) {
      setShowLogin(false)
      setEmail('')
      setPassword('')
      // 동기화 후 목록 새로고침
      setTimeout(() => loadTasks(), 2000)
    } else {
      setError(result.error || '로그인 실패')
    }
    setLoading(false)
  }

  const handleSync = async (): Promise<void> => {
    await sync()
    loadTasks()
  }

  const handleDisconnect = async (): Promise<void> => {
    await disconnect()
    loadTasks()
  }

  if (connected) {
    return (
      <div className="flex items-center gap-1">
        <button
          onClick={handleSync}
          disabled={syncing}
          className="flex items-center gap-1 rounded bg-emerald-50 px-2 py-1 text-xs text-emerald-600 hover:bg-emerald-100"
          title="QMS 동기화"
        >
          <RefreshCw size={11} className={syncing ? 'animate-spin' : ''} />
          QMS
        </button>
        <button
          onClick={handleDisconnect}
          className="flex items-center gap-1 rounded bg-gray-100 px-1.5 py-1 text-xs text-gray-500 hover:bg-gray-200 hover:text-gray-700"
          title="QMS 연결 해제"
        >
          <LogOut size={11} />
        </button>
        {user && (
          <span className="max-w-[100px] truncate text-[10px] text-emerald-600" title={user.name}>
            {user.name}
          </span>
        )}
      </div>
    )
  }

  if (showLogin) {
    return (
      <div className="rounded border border-emerald-200 bg-emerald-50 p-2">
        <form onSubmit={handleLogin} className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold text-emerald-700">QMS 로그인</span>
            <button
              type="button"
              onClick={() => setShowLogin(false)}
              className="text-[10px] text-gray-400 hover:text-gray-600"
            >
              취소
            </button>
          </div>
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="이메일"
            autoFocus
            className="w-full rounded bg-white px-2 py-1 text-xs text-gray-800 placeholder-gray-400 outline-none ring-1 ring-emerald-300 focus:ring-emerald-500"
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="비밀번호"
            className="w-full rounded bg-white px-2 py-1 text-xs text-gray-800 placeholder-gray-400 outline-none ring-1 ring-emerald-300 focus:ring-emerald-500"
          />
          {error && <div className="text-[10px] text-red-500">{error}</div>}
          <button
            type="submit"
            disabled={loading || !email.trim() || !password.trim()}
            className="w-full rounded bg-emerald-600 py-1 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-40"
          >
            {loading ? '로그인 중...' : '로그인'}
          </button>
        </form>
      </div>
    )
  }

  return (
    <button
      onClick={() => setShowLogin(true)}
      className="flex items-center gap-1 rounded bg-emerald-600 px-2 py-1 text-xs font-medium text-white hover:bg-emerald-500"
    >
      <Database size={12} />
      QMS
    </button>
  )
}
