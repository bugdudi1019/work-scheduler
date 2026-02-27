import { create } from 'zustand'

interface SyncState {
  connected: boolean
  syncing: boolean
  lastSyncStatus: string | null
  accountEmail: string | null

  checkConnection: () => Promise<void>
  connect: () => Promise<boolean>
  disconnect: () => Promise<void>
  sync: () => Promise<void>
  fetchAccount: () => Promise<void>
  changeAccount: () => Promise<void>
}

export const useSyncStore = create<SyncState>((set, get) => ({
  connected: false,
  syncing: false,
  lastSyncStatus: null,
  accountEmail: null,

  checkConnection: async () => {
    const connected = await window.api.googleIsConnected()
    set({ connected })
    if (connected) {
      get().fetchAccount()
    }
  },

  connect: async () => {
    const success = await window.api.googleConnect()
    set({ connected: success })
    if (success) {
      get().fetchAccount()
    }
    return success
  },

  disconnect: async () => {
    await window.api.googleDisconnect()
    set({ connected: false, accountEmail: null })
  },

  sync: async () => {
    set({ syncing: true })
    try {
      await window.api.googleSync()
      set({ syncing: false, lastSyncStatus: 'success' })
    } catch (err) {
      set({ syncing: false, lastSyncStatus: (err as Error).message })
    }
  },

  fetchAccount: async () => {
    try {
      const email = await window.api.googleGetAccount()
      set({ accountEmail: email })
    } catch {
      set({ accountEmail: null })
    }
  },

  changeAccount: async () => {
    await get().disconnect()
    await get().connect()
  }
}))
