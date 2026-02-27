import { registerTaskHandlers } from './task-handlers'
import { registerWindowHandlers } from './window-handlers'
import { registerGoogleHandlers } from './google-handlers'
import { registerQmsHandlers } from './qms-handlers'

export function registerAllIpcHandlers(): void {
  registerTaskHandlers()
  registerWindowHandlers()
  registerGoogleHandlers()
  registerQmsHandlers()
}
