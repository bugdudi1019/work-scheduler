import { google, tasks_v1 } from 'googleapis'
import { getOAuth2Client } from './auth'
import { getDb, saveDb } from '../db/index'
import { taskToGTask, gTaskToTaskFields } from './field-mapper'
import type { TaskRow } from '../db/task-repository'

const TASK_LIST_NAME = '업무스케줄러'

function getTasksApi(): tasks_v1.Tasks {
  return google.tasks({ version: 'v1', auth: getOAuth2Client() })
}

let cachedTaskListId: string | null = null

async function getOrCreateTaskList(): Promise<string> {
  if (cachedTaskListId) return cachedTaskListId

  const tasksApi = getTasksApi()
  const res = await tasksApi.tasklists.list({ maxResults: 100 })
  const lists = res.data.items || []

  const existing = lists.find((l) => l.title === TASK_LIST_NAME)
  if (existing) {
    cachedTaskListId = existing.id!
    return cachedTaskListId
  }

  const created = await tasksApi.tasklists.insert({
    requestBody: { title: TASK_LIST_NAME }
  })
  cachedTaskListId = created.data.id!
  return cachedTaskListId
}

function getLastUpdated(): string | null {
  const db = getDb()
  const result = db.exec("SELECT value FROM sync_state WHERE key = 'tasks_last_updated'")
  if (result.length > 0 && result[0].values.length > 0) {
    return String(result[0].values[0][0])
  }
  return null
}

function setLastUpdated(ts: string): void {
  const db = getDb()
  db.run("INSERT OR REPLACE INTO sync_state (key, value) VALUES ('tasks_last_updated', ?)", [ts])
  saveDb()
}

export async function pushToGTasks(task: TaskRow): Promise<string | null> {
  const tasksApi = getTasksApi()
  const listId = await getOrCreateTaskList()
  const gtaskData = taskToGTask(task) as tasks_v1.Schema$Task

  try {
    if (task.gtask_id) {
      const res = await tasksApi.tasks.update({
        tasklist: listId,
        task: task.gtask_id,
        requestBody: gtaskData
      })
      return res.data.id || null
    } else {
      const res = await tasksApi.tasks.insert({
        tasklist: listId,
        requestBody: gtaskData
      })
      return res.data.id || null
    }
  } catch (err: unknown) {
    const error = err as { code?: number }
    if (error.code === 404 && task.gtask_id) {
      const res = await tasksApi.tasks.insert({
        tasklist: listId,
        requestBody: gtaskData
      })
      return res.data.id || null
    }
    throw err
  }
}

export async function deleteFromGTasks(gtaskId: string): Promise<void> {
  const tasksApi = getTasksApi()
  const listId = await getOrCreateTaskList()
  try {
    await tasksApi.tasks.delete({ tasklist: listId, task: gtaskId })
  } catch (err: unknown) {
    const error = err as { code?: number }
    if (error.code !== 404) throw err
  }
}

export async function pullFromGTasks(): Promise<
  Array<{
    gtaskId: string
    fields: Partial<TaskRow>
    deleted: boolean
  }>
> {
  const tasksApi = getTasksApi()
  const listId = await getOrCreateTaskList()
  const lastUpdated = getLastUpdated()
  const changes: Array<{ gtaskId: string; fields: Partial<TaskRow>; deleted: boolean }> = []

  const now = new Date().toISOString()

  const params: tasks_v1.Params$Resource$Tasks$List = {
    tasklist: listId,
    maxResults: 100,
    showCompleted: true,
    showDeleted: true,
    showHidden: true
  }

  if (lastUpdated) {
    params.updatedMin = lastUpdated
  }

  let pageToken: string | undefined
  do {
    if (pageToken) params.pageToken = pageToken

    const res = await tasksApi.tasks.list(params)
    const items = res.data.items || []

    for (const item of items) {
      changes.push({
        gtaskId: item.id!,
        fields: item.deleted ? {} : gTaskToTaskFields(item as Parameters<typeof gTaskToTaskFields>[0]),
        deleted: !!item.deleted
      })
    }

    pageToken = res.data.nextPageToken || undefined
  } while (pageToken)

  setLastUpdated(now)
  return changes
}
