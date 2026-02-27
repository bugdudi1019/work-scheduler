import { google, calendar_v3 } from 'googleapis'
import { getOAuth2Client } from './auth'
import { getDb, saveDb } from '../db/index'
import {
  taskToCalendarEvent,
  calendarEventToTaskFields,
  type CalendarEventData
} from './field-mapper'
import type { TaskRow } from '../db/task-repository'

function getCalendar(): calendar_v3.Calendar {
  return google.calendar({ version: 'v3', auth: getOAuth2Client() })
}

function getSyncToken(): string | null {
  const db = getDb()
  const result = db.exec("SELECT value FROM sync_state WHERE key = 'calendar_sync_token'")
  if (result.length > 0 && result[0].values.length > 0) {
    return String(result[0].values[0][0])
  }
  return null
}

function setSyncToken(token: string): void {
  const db = getDb()
  db.run("INSERT OR REPLACE INTO sync_state (key, value) VALUES ('calendar_sync_token', ?)", [token])
  saveDb()
}

export async function pushToCalendar(task: TaskRow): Promise<string | null> {
  const calendar = getCalendar()
  const eventData = taskToCalendarEvent(task) as calendar_v3.Schema$Event

  try {
    if (task.gcal_event_id) {
      const res = await calendar.events.update({
        calendarId: 'primary',
        eventId: task.gcal_event_id,
        requestBody: eventData
      })
      return res.data.id || null
    } else {
      const res = await calendar.events.insert({
        calendarId: 'primary',
        requestBody: eventData
      })
      return res.data.id || null
    }
  } catch (err: unknown) {
    const error = err as { code?: number }
    if (error.code === 404 && task.gcal_event_id) {
      const res = await calendar.events.insert({
        calendarId: 'primary',
        requestBody: eventData
      })
      return res.data.id || null
    }
    throw err
  }
}

export async function deleteFromCalendar(eventId: string): Promise<void> {
  const calendar = getCalendar()
  try {
    await calendar.events.delete({
      calendarId: 'primary',
      eventId
    })
  } catch (err: unknown) {
    const error = err as { code?: number }
    if (error.code !== 404) throw err
  }
}

export async function pullFromCalendar(): Promise<
  Array<{
    eventId: string
    fields: Partial<TaskRow>
    deleted: boolean
  }>
> {
  const calendar = getCalendar()
  const syncToken = getSyncToken()
  const changes: Array<{ eventId: string; fields: Partial<TaskRow>; deleted: boolean }> = []

  try {
    let pageToken: string | undefined
    do {
      const params: calendar_v3.Params$Resource$Events$List = {
        calendarId: 'primary',
        singleEvents: true,
        showDeleted: true,
        maxResults: 100,
        pageToken
      }

      if (syncToken) {
        params.syncToken = syncToken
      } else {
        const timeMin = new Date()
        timeMin.setDate(timeMin.getDate() - 30)
        params.timeMin = timeMin.toISOString()
      }

      const res = await calendar.events.list(params)
      const events = res.data.items || []

      for (const event of events) {
        const taskId = event.extendedProperties?.private?.taskId
        if (!taskId && !syncToken) continue

        changes.push({
          eventId: event.id!,
          fields: event.status === 'cancelled' ? {} : calendarEventToTaskFields(event as Parameters<typeof calendarEventToTaskFields>[0]),
          deleted: event.status === 'cancelled'
        })
      }

      pageToken = res.data.nextPageToken || undefined

      if (res.data.nextSyncToken) {
        setSyncToken(res.data.nextSyncToken)
      }
    } while (pageToken)
  } catch (err: unknown) {
    const error = err as { code?: number }
    if (error.code === 410) {
      const db = getDb()
      db.run("DELETE FROM sync_state WHERE key = 'calendar_sync_token'")
      saveDb()
      return pullFromCalendar()
    }
    throw err
  }

  return changes
}
