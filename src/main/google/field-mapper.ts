import type { TaskRow } from '../db/task-repository'

// --- Calendar Event Mapping ---

export interface CalendarEventData {
  summary: string
  description?: string
  start: { date: string }
  end: { date: string }
  extendedProperties?: {
    private: Record<string, string>
  }
}

export function taskToCalendarEvent(task: TaskRow): CalendarEventData {
  const endDate = new Date(task.target_date)
  endDate.setDate(endDate.getDate() + 1) // All-day events need end = start + 1

  return {
    summary: task.title,
    description: task.content || undefined,
    start: { date: task.target_date.slice(0, 10) },
    end: { date: endDate.toISOString().slice(0, 10) },
    extendedProperties: {
      private: {
        taskId: task.id,
        status: task.status,
        importance: String(task.importance),
        assignee: task.assignee,
        completionDate: task.completion_date || '',
        syncVersion: String(task.sync_version)
      }
    }
  }
}

export function calendarEventToTaskFields(event: {
  summary?: string
  description?: string
  start?: { date?: string; dateTime?: string }
  extendedProperties?: { private?: Record<string, string> }
}): Partial<TaskRow> {
  const priv = event.extendedProperties?.private || {}
  const startDate = event.start?.date || event.start?.dateTime?.slice(0, 10) || ''

  return {
    title: event.summary || '',
    content: event.description || '',
    target_date: startDate,
    status: (priv.status as TaskRow['status']) || 'pending',
    importance: priv.importance ? parseInt(priv.importance, 10) : 0,
    assignee: priv.assignee || '본인',
    completion_date: priv.completionDate || null
  }
}

// --- Google Tasks Mapping ---

export interface GTaskData {
  title: string
  notes?: string
  due?: string
  status: 'needsAction' | 'completed'
  completed?: string
}

export function taskToGTask(task: TaskRow): GTaskData {
  const notes = buildTaskNotes(task)
  return {
    title: task.title,
    notes: notes || undefined,
    due: task.target_date ? new Date(task.target_date).toISOString() : undefined,
    status: task.status === 'completed' ? 'completed' : 'needsAction',
    completed: task.completion_date ? new Date(task.completion_date).toISOString() : undefined
  }
}

export function gTaskToTaskFields(gtask: {
  title?: string
  notes?: string
  due?: string
  status?: string
  completed?: string
}): Partial<TaskRow> {
  const { importance, assignee, content } = parseTaskNotes(gtask.notes || '')

  return {
    title: gtask.title || '',
    content,
    target_date: gtask.due ? gtask.due.slice(0, 10) : '',
    status: gtask.status === 'completed' ? 'completed' : 'pending',
    importance,
    assignee,
    completion_date: gtask.completed ? gtask.completed.slice(0, 19).replace('T', ' ') : null
  }
}

function buildTaskNotes(task: TaskRow): string {
  const parts: string[] = []
  if (task.content) parts.push(task.content)
  parts.push(`[importance:${task.importance}]`)
  if (task.assignee && task.assignee !== '본인') {
    parts.push(`[assignee:${task.assignee}]`)
  }
  return parts.join('\n')
}

function parseTaskNotes(notes: string): {
  importance: number
  assignee: string
  content: string
} {
  let importance = 0
  let assignee = '본인'
  let content = notes

  const impMatch = notes.match(/\[importance:(\d+)\]/)
  if (impMatch) {
    importance = parseInt(impMatch[1], 10)
    content = content.replace(impMatch[0], '').trim()
  }

  const assigneeMatch = notes.match(/\[assignee:([^\]]+)\]/)
  if (assigneeMatch) {
    assignee = assigneeMatch[1]
    content = content.replace(assigneeMatch[0], '').trim()
  }

  return { importance, assignee, content }
}
