import { LogIn, LogOut, Calendar, RefreshCw } from 'lucide-react'
import { useSyncStore } from '../../stores/sync-store'

export function GoogleConnect() {
  const { connected, accountEmail, connect, disconnect, changeAccount } = useSyncStore()

  const openCalendar = (): void => {
    window.open('https://calendar.google.com', '_blank')
  }

  if (connected) {
    return (
      <div className="flex items-center gap-1">
        <button
          onClick={openCalendar}
          className="flex items-center gap-1 rounded bg-blue-50 px-2 py-1 text-xs text-blue-600 hover:bg-blue-100"
          title="Google 캘린더 열기"
        >
          <Calendar size={12} />
          캘린더
        </button>
        <button
          onClick={() => changeAccount()}
          className="flex items-center gap-1 rounded bg-gray-100 px-1.5 py-1 text-xs text-gray-500 hover:bg-gray-200 hover:text-gray-700"
          title="계정 변경"
        >
          <RefreshCw size={11} />
          변경
        </button>
        <button
          onClick={() => disconnect()}
          className="flex items-center gap-1 rounded bg-gray-100 px-1.5 py-1 text-xs text-gray-500 hover:bg-gray-200 hover:text-gray-700"
          title="Google 연결 해제"
        >
          <LogOut size={11} />
          해제
        </button>
        {accountEmail && (
          <span className="max-w-[130px] truncate text-[10px] text-gray-500" title={accountEmail}>
            {accountEmail}
          </span>
        )}
      </div>
    )
  }

  return (
    <button
      onClick={() => connect()}
      className="flex items-center gap-1.5 rounded bg-blue-600 px-2 py-1 text-xs font-medium text-white hover:bg-blue-500"
    >
      <LogIn size={12} />
      Google 연결
    </button>
  )
}
