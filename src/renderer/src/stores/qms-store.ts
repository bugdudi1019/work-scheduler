import { create } from 'zustand'
import type { QmsUser, QmsProject } from '../types'

interface QmsState {
  connected: boolean
  syncing: boolean
  lastSyncStatus: string | null
  user: QmsUser | null
  projects: QmsProject[]

  checkConnection: () => Promise<void>
  connect: (email: string, password: string) => Promise<{ success: boolean; error?: string }>
  disconnect: () => Promise<void>
  sync: () => Promise<void>
  fetchProjects: () => Promise<void>
  createIssue: (
    projectId: string,
    data: { title: string; description?: string; dueDate?: string; priority?: string }
  ) => Promise<string | null>
}

export const useQmsStore = create<QmsState>((set, get) => ({
  connected: false,
  syncing: false,
  lastSyncStatus: null,
  user: null,
  projects: [],

  checkConnection: async () => {
    const connected = await window.api.qmsIsConnected()
    set({ connected })
    if (connected) {
      const user = await window.api.qmsGetUser()
      set({ user })
    }
  },

  connect: async (email: string, password: string) => {
    const result = await window.api.qmsConnect(email, password)
    if (result.success) {
      set({ connected: true, user: result.user as QmsUser })
      return { success: true }
    }
    return { success: false, error: result.error }
  },

  disconnect: async () => {
    await window.api.qmsDisconnect()
    set({ connected: false, user: null, projects: [] })
  },

  sync: async () => {
    set({ syncing: true })
    try {
      await window.api.qmsSync()
      set({ syncing: false, lastSyncStatus: 'success' })
    } catch (err) {
      set({ syncing: false, lastSyncStatus: (err as Error).message })
    }
  },

  fetchProjects: async () => {
    if (!get().connected) return
    const projects = await window.api.qmsProjects()
    set({ projects })
  },

  createIssue: async (projectId, data) => {
    return await window.api.qmsCreateIssue(projectId, data)
  }
}))
