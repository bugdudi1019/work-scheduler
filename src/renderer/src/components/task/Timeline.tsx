import { useRef, useState, useCallback } from 'react'
import { Check } from 'lucide-react'
import { useTaskStore } from '../../stores/task-store'

function formatDate(dateStr: string): string {
  const d = new Date(dateStr)
  return `${d.getMonth() + 1}/${d.getDate()}`
}

function daysFromToday(dateStr: string): number {
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const target = new Date(dateStr)
  target.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24))
}

function getDayLabel(days: number): string {
  if (days < 0) return `${Math.abs(days)}일 지남`
  if (days === 0) return '오늘'
  if (days === 1) return '내일'
  return `${days}일 남음`
}

export function Timeline() {
  const tasks = useTaskStore((s) => s.tasks)
  const highlightedTaskId = useTaskStore((s) => s.highlightedTaskId)
  const setHighlightedTaskId = useTaskStore((s) => s.setHighlightedTaskId)

  const scrollRef = useRef<HTMLDivElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [startX, setStartX] = useState(0)
  const [scrollLeft, setScrollLeft] = useState(0)

  const timelineTasks = [...tasks]
    .sort((a, b) => new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime())

  const handleMouseDown = useCallback((e: React.MouseEvent) => {
    if (!scrollRef.current) return
    setIsDragging(true)
    setStartX(e.pageX - scrollRef.current.offsetLeft)
    setScrollLeft(scrollRef.current.scrollLeft)
  }, [])

  const handleMouseMove = useCallback((e: React.MouseEvent) => {
    if (!isDragging || !scrollRef.current) return
    e.preventDefault()
    const x = e.pageX - scrollRef.current.offsetLeft
    const walk = (x - startX) * 1.5
    scrollRef.current.scrollLeft = scrollLeft - walk
  }, [isDragging, startX, scrollLeft])

  const handleMouseUp = useCallback(() => {
    setIsDragging(false)
  }, [])

  const handleMouseLeave = useCallback(() => {
    setIsDragging(false)
  }, [])

  if (timelineTasks.length === 0) return null

  const handleClick = (taskId: string): void => {
    if (isDragging) return
    if (highlightedTaskId === taskId) {
      setHighlightedTaskId(null)
    } else {
      setHighlightedTaskId(taskId)
      const el = document.getElementById(`task-${taskId}`)
      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }
  }

  return (
    <div className="border-t border-gray-200 bg-gray-50 px-3 py-2">
      <div className="mb-2 text-xs font-bold text-gray-500">타임라인</div>
      <div
        ref={scrollRef}
        className="overflow-x-auto"
        style={{ cursor: isDragging ? 'grabbing' : 'grab' }}
        onMouseDown={handleMouseDown}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseLeave}
      >
        <div className="flex items-start gap-0" style={{ userSelect: 'none' }}>
          {timelineTasks.map((task, i) => {
            const days = daysFromToday(task.targetDate)
            const isOverdue = days < 0
            const isToday = days === 0
            const isSelected = highlightedTaskId === task.id
            const isCompleted = task.status === 'completed'

            return (
              <div key={task.id} className="flex items-start">
                <button
                  onClick={() => handleClick(task.id)}
                  className={`flex flex-col items-center rounded-lg px-1 py-1 transition-colors ${
                    isSelected ? 'bg-blue-100' : 'hover:bg-gray-100'
                  }`}
                  style={{ minWidth: 80 }}
                >
                  {/* 날짜 - 밝고 명확한 색상 */}
                  <div
                    className="text-[10px] font-bold"
                    style={{
                      color: isCompleted ? '#16a34a' : isOverdue ? '#ef4444' : isToday ? '#2563eb' : '#6b7280'
                    }}
                  >
                    {formatDate(task.targetDate)}
                  </div>

                  {/* 노드 */}
                  {isCompleted ? (
                    <div
                      className="mt-1 flex h-3.5 w-3.5 items-center justify-center rounded-full"
                      style={{ backgroundColor: '#16a34a' }}
                    >
                      <Check size={9} className="text-white" strokeWidth={3} />
                    </div>
                  ) : (
                    <div
                      className="mt-1 h-3.5 w-3.5 rounded-full ring-2 ring-white"
                      style={{
                        backgroundColor: isOverdue ? '#ef4444' : isToday ? '#2563eb' : '#3b82f6'
                      }}
                    />
                  )}

                  {/* 제목 */}
                  <div
                    className="mt-1 max-w-[72px] truncate text-center text-[11px] font-medium"
                    style={{
                      color: isCompleted ? '#16a34a' : isOverdue ? '#ef4444' : '#374151',
                      textDecoration: isCompleted ? 'line-through' : 'none'
                    }}
                  >
                    {task.title}
                  </div>

                  {/* 라벨 */}
                  <div
                    className="text-[10px]"
                    style={{
                      color: isCompleted ? '#22c55e' : isOverdue ? '#f87171' : isToday ? '#3b82f6' : '#9ca3af'
                    }}
                  >
                    {isCompleted ? '완료' : getDayLabel(days)}
                  </div>
                </button>

                {/* 연결선 */}
                {i < timelineTasks.length - 1 && (
                  <div
                    className="mt-[1.75rem] h-0.5 w-4"
                    style={{
                      backgroundColor: isCompleted ? '#86efac' : '#93c5fd'
                    }}
                  />
                )}
              </div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
