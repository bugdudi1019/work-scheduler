import { useEffect } from 'react'
import { Plus } from 'lucide-react'
import { WidgetShell } from './components/layout/WidgetShell'
import { TitleBar } from './components/layout/TitleBar'
import { TaskList } from './components/task/TaskList'
import { TaskForm } from './components/task/TaskForm'
import { Timeline } from './components/task/Timeline'
import { SyncStatus } from './components/sync/SyncStatus'
import { GoogleConnect } from './components/sync/GoogleConnect'
import { QmsConnect } from './components/sync/QmsConnect'
import { useTaskStore } from './stores/task-store'
import { useSettingsStore } from './stores/settings-store'
import { useSyncStore } from './stores/sync-store'
import { useQmsStore } from './stores/qms-store'
import './types'

function App() {
  const { loadTasks, showForm, setShowForm } = useTaskStore()
  const loadSettings = useSettingsStore((s) => s.loadSettings)
  const { checkConnection, sync } = useSyncStore()
  const { checkConnection: checkQmsConnection } = useQmsStore()

  useEffect(() => {
    loadSettings()
    loadTasks()
    checkConnection()
    checkQmsConnection()

    const unsub = window.api.onTriggerSync(() => {
      sync()
      loadTasks()
    })

    const unsubQms = window.api.onQmsSyncStatus((status: string) => {
      if (status === 'success') {
        loadTasks()
      }
    })

    return () => {
      unsub()
      unsubQms()
    }
  }, [])

  return (
    <WidgetShell>
      <TitleBar />

      {/* 툴바 */}
      <div className="flex items-center justify-between px-3 py-2">
        <div className="flex items-center gap-2">
          <GoogleConnect />
          <QmsConnect />
          <SyncStatus />
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="flex items-center gap-1 rounded bg-blue-600 px-2.5 py-1 text-xs font-bold text-white hover:bg-blue-500"
        >
          <Plus size={14} />
          추가
        </button>
      </div>

      {/* 할일 목록 */}
      <TaskList />

      {/* 타임라인 (하단) */}
      <Timeline />

      {/* 폼 */}
      {showForm && <TaskForm />}
    </WidgetShell>
  )
}

export default App
