import { useTaskStore } from '../../stores/task-store'
import { TaskItem } from './TaskItem'
import { ClipboardList } from 'lucide-react'

export function TaskList() {
  const { tasks, loading } = useTaskStore()

  if (loading) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-blue-200 border-t-blue-600" />
      </div>
    )
  }

  if (tasks.length === 0) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center gap-2 text-gray-400">
        <ClipboardList size={40} strokeWidth={1} />
        <p className="text-sm">할일이 없습니다</p>
        <p className="text-xs">+ 버튼을 눌러 추가하세요</p>
      </div>
    )
  }

  const activeTasks = tasks.filter((t) => t.status !== 'completed')
  const completedTasks = tasks.filter((t) => t.status === 'completed')

  const gridCols = 'grid-cols-[24px_1fr_40px_40px_32px_32px]'

  return (
    <div className="flex-1 overflow-y-auto px-2">
      {/* 헤더 */}
      <div className={`grid ${gridCols} items-center gap-2 px-2 pb-1 text-xs font-bold text-gray-400`}>
        <span />
        <span>할일</span>
        <span className="text-center">목표</span>
        <span className="text-center">완료</span>
        <span className="text-center">중요</span>
        <span className="text-center">지연</span>
      </div>

      {activeTasks.length > 0 && (
        <div className="space-y-0.5">
          {activeTasks.map((task) => (
            <TaskItem key={task.id} task={task} gridCols={gridCols} />
          ))}
        </div>
      )}

      {completedTasks.length > 0 && (
        <div className="mt-3">
          <div className="px-2 pb-1 text-xs font-bold text-gray-400">
            완료 ({completedTasks.length})
          </div>
          <div className="space-y-0.5">
            {completedTasks.map((task) => (
              <TaskItem key={task.id} task={task} gridCols={gridCols} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
