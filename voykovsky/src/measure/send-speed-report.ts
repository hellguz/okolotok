import { takesReports } from '../takes-reports'

/** The server keeps 2000 characters of each message */
const mostCharacters = 1800

/** Sends the lines to the computer that serves the phone, in as many messages as they need and in their order, and resolves to a sentence that says how that went, for the screen. The text is the same that the screen shows */
export async function sendSpeedReport(lines: string[]) {
  if (!takesReports()) return 'Not sent: this page does not come from scripts/serve-phone.mjs. Please copy the table.'
  const parts = splitLines(lines)
  const failures: string[] = []
  // the same name in every part lets the computer put them into one file
  const run = Date.now().toString(36)
  for (const [i, part] of parts.entries()) {
    const problem = await sendPart(`speed ${run} ${i + 1}/${parts.length}\n${part}`)
    if (problem) failures.push(`part ${i + 1}: ${problem}`)
  }
  return failures.length === 0 ? `Sent to the computer in ${parts.length} parts.` : `Sending failed for ${failures.length} of ${parts.length} parts (${failures[0]}). Please copy the table.`
}

/** Tries twice; resolves to what went wrong, or to nothing */
async function sendPart(body: string) {
  let problem = ''
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch('./report', { method: 'POST', body, headers: { 'Content-Type': 'text/plain;charset=UTF-8' } })
      if (response.ok) return undefined
      problem = `answer ${response.status}`
    } catch (error) {
      problem = String(error)
    }
  }
  return problem
}

function splitLines(lines: string[]) {
  const parts: string[] = []
  let part = ''
  for (const line of lines.flatMap(cutLine)) {
    if (part.length + line.length + 1 > mostCharacters) {
      parts.push(part)
      part = ''
    }
    part += `${line}\n`
  }
  return part ? [...parts, part] : parts
}

/** A line that alone is too long goes out in pieces */
function cutLine(line: string) {
  return Array.from({ length: Math.ceil(line.length / (mostCharacters - 1)) || 1 }, (_, i) => line.slice(i * (mostCharacters - 1), (i + 1) * (mostCharacters - 1)))
}
