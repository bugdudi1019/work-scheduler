import { Check, Circle, Trash2, Pencil, Lock } from 'lucide-react'
import type { TaskData } from '../../types'
import { useTaskStore } from '../../stores/task-store'

function isOverdue(targetDate: string, status: string): boolean {
  if (status === 'completed') return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return new Date(targetDate) < today
}

function getDelayDays(task: { targetDate: string; completionDate: string | null; status: string }): number | null {
  const target = new Date(task.targetDate)
  target.setHours(0, 0, 0, 0)

  if (task.status === 'completed' && task.completionDate) {
    const completion = new Date(task.completionDate)
    completion.setHours(0, 0, 0, 0)
    const diff = Math.round((completion.getTime() - target.getTime()) / (1000 * 60 * 60 * 24))
    return diff > 0 ? diff : null
  }

  if (task.status !== 'completed') {
    const today = new Date()
    today.setHours(0, 0, 0, 0)
    const diff = Math.round((today.getTime() - target.getTime()) / (1000 * 60 * 60 * 24))
    return diff > 0 ? diff : null
  }

  return null
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '-'
  const d = new Date(dateStr)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

const QMS_BADGE_COLORS: Record<string, { bg: string; text: string; label: string }> = {
  issue: { bg: 'bg-orange-100', text: 'text-orange-600', label: '이슈' },
  schedule: { bg: 'bg-purple-100', text: 'text-purple-600', label: '스케줄' },
  checklist: { bg: 'bg-teal-100', text: 'text-teal-600', label: '체크' },
  cost: { bg: 'bg-pink-100', text: 'text-pink-600', label: '원가' }
}

export function TaskItem({ task, gridCols }: { task: TaskData; gridCols: string }) {
  const { toggleComplete, deleteTask, setEditingTask } = useTaskStore()
  const highlightedTaskId = useTaskStore((s) => s.highlightedTaskId)
  const completed = task.status === 'completed'
  const overdue = isOverdue(task.targetDate, task.status)
  const isHighlighted = highlightedTaskId === task.id
  const isQms = !!task.qmsId
  const isReadonly = task.qmsReadonly

  return (
    <div
      id={`task-${task.id}`}
      className={`group relative rounded-lg px-2 py-2 transition-colors hover:bg-blue-50 ${
        completed ? 'opacity-50' : ''
      } ${isHighlighted ? 'bg-blue-100' : ''} ${isQms ? 'border-l-2 border-emerald-400' : ''}`}
    >
      <div className={`grid ${gridCols} items-center gap-2`}>
        <button
          onClick={() => !isReadonly && toggleComplete(task)}
          className={`${completed ? 'text-green-500' : 'text-gray-300 hover:text-blue-500'} ${isReadonly ? 'cursor-not-allowed opacity-50' : ''}`}
          disabled={isReadonly}
          title={isReadonly ? '읽기 전용 (QMS 웹에서 변경)' : undefined}
        >
          {isReadonly ? <Lock size={14} /> : completed ? <Check size={16} /> : <Circle size={16} />}
        </button>

        <div className="min-w-0">
          <div className="flex items-center gap-1">
            <span className={`truncate text-sm font-semibold ${completed ? 'line-through text-gray-400' : overdue ? 'text-red-500' : 'text-blue-600'}`}>
              {task.title}
            </span>
            {isQms && task.qmsSourceType && QMS_BADGE_COLORS[task.qmsSourceType] && (
              <span
                className={`shrink-0 rounded px-1 py-0.5 text-[9px] font-bold ${QMS_BADGE_COLORS[task.qmsSourceType].bg} ${QMS_BADGE_COLORS[task.qmsSourceType].text}`}
              >
                {QMS_BADGE_COLORS[task.qmsSourceType].label}
              </span>
            )}
          </div>
          {task.qmsProjectName && (
            <div className="truncate text-[10px] text-emerald-600">{task.qmsProjectName}</div>
          )}
          {task.content && !task.qmsProjectName && (
            <div className="truncate text-xs text-gray-500">{task.content}</div>
          )}
        </div>

        <span className={`text-center text-xs ${overdue ? 'font-bold text-red-500' : 'text-gray-600'}`}>
          {formatDate(task.targetDate)}
        </span>

        <span className={`text-center text-xs ${completed ? 'text-green-500' : 'text-gray-400'}`}>
          {formatDate(task.completionDate)}
        </span>

        <span className={`text-center text-xs font-bold ${task.importance >= 3 ? 'text-red-500' : task.importance >= 2 ? 'text-orange-500' : 'text-blue-600'}`}>
          {task.importance}
        </span>

        <span className="text-center text-xs font-bold text-red-500">
          {(() => {
            const delay = getDelayDays(task)
            return delay ? `+${delay}` : '-'
          })()}
        </span>
      </div>

      {!isReadonly && (
        <div className="absolute right-2 top-1 flex gap-0.5 opacity-0 group-hover:opacity-100">
          {!isQms && (
            <button onClick={() => setEditingTask(task)} className="rounded p-1 text-gray-400 hover:bg-blue-100 hover:text-blue-600">
              <Pencil size={12} />
            </button>
          )}
          {!isQms && (
            <button onClick={() => deleteTask(task.id)} className="rounded p-1 text-gray-400 hover:bg-red-100 hover:text-red-500">
              <Trash2 size={12} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
