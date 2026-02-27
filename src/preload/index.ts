import { contextBridge, ipcRenderer } from 'electron'

export type TaskData = {
  id: string
  title: string
  content: string
  assignee: string
  targetDate: string
  completionDate: string | null
  status: 'pending' | 'in_progress' | 'completed'
  importance: number
  gcalEventId: string | null
  gtaskId: string | null
  createdAt: string
  updatedAt: string
}

export type TaskCreateInput = {
  title: string
  content?: string
  assignee?: string
  targetDate: string
  importance?: number
}

export type TaskUpdateInput = Partial<TaskCreateInput> & {
  status?: 'pending' | 'in_progress' | 'completed'
  completionDate?: string | null
}

const api = {
  // Task operations
  taskList: (): Promise<TaskData[]> => ipcRenderer.invoke('task:list'),
  taskCreate: (data: TaskCreateInput): Promise<TaskData> =>
    ipcRenderer.invoke('task:create', data),
  taskUpdate: (id: string, data: TaskUpdateInput): Promise<TaskData> =>
    ipcRenderer.invoke('task:update', id, data),
  taskDelete: (id: string): Promise<void> => ipcRenderer.invoke('task:delete', id),

  // Window operations
  windowMinimize: (): void => ipcRenderer.send('window:minimize'),
  windowClose: (): void => ipcRenderer.send('window:close'),
  windowSetAlwaysOnTop: (flag: boolean): void =>
    ipcRenderer.send('window:set-always-on-top', flag),
  windowGetAlwaysOnTop: (): Promise<boolean> => ipcRenderer.invoke('window:get-always-on-top'),

  // Settings
  settingGet: (key: string): Promise<string | null> => ipcRenderer.invoke('setting:get', key),
  settingSet: (key: string, value: string): Promise<void> =>
    ipcRenderer.invoke('setting:set', key, value),

  // Google sync
  googleConnect: (): Promise<boolean> => ipcRenderer.invoke('google:connect'),
  googleDisconnect: (): Promise<void> => ipcRenderer.invoke('google:disconnect'),
  googleIsConnected: (): Promise<boolean> => ipcRenderer.invoke('google:is-connected'),
  googleSync: (): Promise<void> => ipcRenderer.invoke('google:sync'),
  googleGetAccount: (): Promise<string | null> => ipcRenderer.invoke('google:get-account'),

  // QMS operations
  qmsConnect: (email: string, password: string): Promise<{ success: boolean; user?: unknown; error?: string }> =>
    ipcRenderer.invoke('qms:connect', email, password),
  qmsDisconnect: (): Promise<void> => ipcRenderer.invoke('qms:disconnect'),
  qmsIsConnected: (): Promise<boolean> => ipcRenderer.invoke('qms:is-connected'),
  qmsGetUser: (): Promise<{ id: number; name: string; email: string; department: string; position: string } | null> =>
    ipcRenderer.invoke('qms:get-user'),
  qmsSync: (): Promise<void> => ipcRenderer.invoke('qms:sync'),
  qmsProjects: (): Promise<{ id: string; name: string; code: string }[]> =>
    ipcRenderer.invoke('qms:projects'),
  qmsCreateIssue: (
    projectId: string,
    data: { title: string; description?: string; dueDate?: string; priority?: string }
  ): Promise<string | null> => ipcRenderer.invoke('qms:create-issue', projectId, data),
  qmsUpdateStatus: (
    qmsId: string,
    newStatus: 'pending' | 'in_progress' | 'completed'
  ): Promise<boolean> => ipcRenderer.invoke('qms:update-status', qmsId, newStatus),

  // Events from main
  onTriggerSync: (callback: () => void): (() => void) => {
    const handler = (): void => callback()
    ipcRenderer.on('trigger-sync', handler)
    return () => ipcRenderer.removeListener('trigger-sync', handler)
  },
  onSyncStatus: (callback: (status: string) => void): (() => void) => {
    const handler = (_: unknown, status: string): void => callback(status)
    ipcRenderer.on('sync-status', handler)
    return () => ipcRenderer.removeListener('sync-status', handler)
  },
  onQmsSyncStatus: (callback: (status: string) => void): (() => void) => {
    const handler = (_: unknown, status: string): void => callback(status)
    ipcRenderer.on('qms-sync-status', handler)
    return () => ipcRenderer.removeListener('qms-sync-status', handler)
  }
}

export type ElectronAPI = typeof api

contextBridge.exposeInMainWorld('api', api)
