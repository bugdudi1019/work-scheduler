import type { TaskData } from '../types'

export function sortTasks(tasks: TaskData[]): TaskData[] {
  const active = tasks.filter((t) => t.status !== 'completed')
  const completed = tasks.filter((t) => t.status === 'completed')

  // Active: target date ascending, then importance descending within same date
  active.sort((a, b) => {
    const dateCompare = new Date(a.targetDate).getTime() - new Date(b.targetDate).getTime()
    if (dateCompare !== 0) return dateCompare
    return b.importance - a.importance
  })

  // Completed: most recently completed first
  completed.sort((a, b) => {
    const aDate = a.completionDate ? new Date(a.completionDate).getTime() : 0
    const bDate = b.completionDate ? new Date(b.completionDate).getTime() : 0
    return bDate - aDate
  })

  return [...active, ...completed]
}
