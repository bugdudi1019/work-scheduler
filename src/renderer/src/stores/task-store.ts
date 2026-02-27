import { create } from 'zustand'
import type { TaskData, TaskCreateInput, TaskUpdateInput } from '../types'
import { sortTasks } from '../lib/sort'

interface TaskState {
  tasks: TaskData[]
  loading: boolean
  error: string | null
  editingTask: TaskData | null
  showForm: boolean
  highlightedTaskId: string | null

  loadTasks: () => Promise<void>
  addTask: (input: TaskCreateInput) => Promise<void>
  updateTask: (id: string, input: TaskUpdateInput) => Promise<void>
  deleteTask: (id: string) => Promise<void>
  toggleComplete: (task: TaskData) => Promise<void>
  setEditingTask: (task: TaskData | null) => void
  setShowForm: (show: boolean) => void
  setHighlightedTaskId: (id: string | null) => void
}

export const useTaskStore = create<TaskState>((set, get) => ({
  tasks: [],
  loading: false,
  error: null,
  editingTask: null,
  showForm: false,
  highlightedTaskId: null,

  loadTasks: async () => {
    set({ loading: true, error: null })
    try {
      const tasks = await window.api.taskList()
      set({ tasks: sortTasks(tasks), loading: false })
    } catch (err) {
      set({ error: (err as Error).message, loading: false })
    }
  },

  addTask: async (input) => {
    try {
      await window.api.taskCreate(input)
      await get().loadTasks()
      set({ showForm: false })
    } catch (err) {
      set({ error: (err as Error).message })
    }
  },

  updateTask: async (id, input) => {
    try {
      await window.api.taskUpdate(id, input)
      await get().loadTasks()
      set({ editingTask: null, showForm: false })
    } catch (err) {
      set({ error: (err as Error).message })
    }
  },

  deleteTask: async (id) => {
    try {
      await window.api.taskDelete(id)
      await get().loadTasks()
    } catch (err) {
      set({ error: (err as Error).message })
    }
  },

  toggleComplete: async (task) => {
    const isCompleting = task.status !== 'completed'
    const now = new Date().toISOString().slice(0, 19).replace('T', ' ')
    await get().updateTask(task.id, {
      status: isCompleting ? 'completed' : 'pending',
      completionDate: isCompleting ? now : null
    })
  },

  setEditingTask: (task) => set({ editingTask: task, showForm: task !== null }),
  setShowForm: (show) => set({ showForm: show, editingTask: show ? get().editingTask : null }),
  setHighlightedTaskId: (id) => set({ highlightedTaskId: id })
}))
