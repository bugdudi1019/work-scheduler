import { create } from 'zustand'

interface SettingsState {
  opacity: number
  alwaysOnTop: boolean

  loadSettings: () => Promise<void>
  setOpacity: (value: number) => Promise<void>
  setAlwaysOnTop: (value: boolean) => Promise<void>
}

export const useSettingsStore = create<SettingsState>((set) => ({
  opacity: 85,
  alwaysOnTop: true,

  loadSettings: async () => {
    const opacity = await window.api.settingGet('opacity')
    const alwaysOnTop = await window.api.windowGetAlwaysOnTop()
    set({
      opacity: opacity ? parseInt(opacity, 10) : 85,
      alwaysOnTop
    })
  },

  setOpacity: async (value) => {
    set({ opacity: value })
    await window.api.settingSet('opacity', String(value))
  },

  setAlwaysOnTop: async (value) => {
    set({ alwaysOnTop: value })
    window.api.windowSetAlwaysOnTop(value)
  }
}))
