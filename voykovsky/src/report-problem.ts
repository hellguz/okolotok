import { takesReports } from './takes-reports'

/** Sends a line to the computer that serves the phone, as phones have no console */
export function reportProblem(message: string) {
  if (!takesReports()) return
  void fetch('./report', { method: 'POST', body: message }).catch(() => undefined)
}
