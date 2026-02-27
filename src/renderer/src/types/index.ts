export interface TaskData {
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
  qmsId: string | null
  qmsSourceType: 'issue' | 'schedule' | 'checklist' | 'cost' | null
  qmsProjectName: string | null
  qmsReadonly: boolean
}

export interface QmsUser {
  id: number
  name: string
  email: string
  department: string
  position: string
}

export interface QmsProject {
  id: string
  name: string
  code: string
}

export interface TaskCreateInput {
  title: string
  content?: string
  assignee?: string
  targetDate: string
  importance?: number
}

export interface TaskUpdateInput {
  title?: string
  content?: string
  assignee?: string
  targetDate?: string
  importance?: number
  status?: 'pending' | 'in_progress' | 'completed'
  completionDate?: string | null
}

export interface ElectronAPI {
  taskList: () => Promise<TaskData[]>
  taskCreate: (data: TaskCreateInput) => Promise<TaskData>
  taskUpdate: (id: string, data: TaskUpdateInput) => Promise<TaskData>
  taskDelete: (id: string) => Promise<void>
  windowMinimize: () => void
  windowClose: () => void
  windowSetAlwaysOnTop: (flag: boolean) => void
  windowGetAlwaysOnTop: () => Promise<boolean>
  settingGet: (key: string) => Promise<string | null>
  settingSet: (key: string, value: string) => Promise<void>
  googleConnect: () => Promise<boolean>
  googleDisconnect: () => Promise<void>
  googleIsConnected: () => Promise<boolean>
  googleSync: () => Promise<void>
  googleGetAccount: () => Promise<string | null>
  onTriggerSync: (callback: () => void) => () => void
  onSyncStatus: (callback: (status: string) => void) => () => void
  // QMS
  qmsConnect: (email: string, password: string) => Promise<{ success: boolean; user?: QmsUser; error?: string }>
  qmsDisconnect: () => Promise<void>
  qmsIsConnected: () => Promise<boolean>
  qmsGetUser: () => Promise<QmsUser | null>
  qmsSync: () => Promise<void>
  qmsProjects: () => Promise<QmsProject[]>
  qmsCreateIssue: (
    projectId: string,
    data: { title: string; description?: string; dueDate?: string; priority?: string }
  ) => Promise<string | null>
  qmsUpdateStatus: (qmsId: string, newStatus: 'pending' | 'in_progress' | 'completed') => Promise<boolean>
  onQmsSyncStatus: (callback: (status: string) => void) => () => void
}

declare global {
  interface Window {
    api: ElectronAPI
  }
}
