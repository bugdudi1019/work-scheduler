import { RefreshCw, Cloud, CloudOff } from 'lucide-react'
import { useSyncStore } from '../../stores/sync-store'

export function SyncStatus() {
  const { connected, syncing, sync } = useSyncStore()

  if (!connected) {
    return (
      <span className="text-gray-300" title="Google 미연결">
        <CloudOff size={14} />
      </span>
    )
  }

  return (
    <button
      onClick={() => sync()}
      disabled={syncing}
      className="text-blue-400 hover:text-blue-600 disabled:animate-spin"
      title={syncing ? '동기화 중...' : '동기화'}
    >
      {syncing ? <RefreshCw size={14} /> : <Cloud size={14} />}
    </button>
  )
}
