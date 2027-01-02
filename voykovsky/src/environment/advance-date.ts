/** Date and hour some hours later, to the minute; the year does not matter */
export function advanceDate({ month, day, hour, hours }: { month: number; day: number; hour: number; hours: number }) {
  const time = new Date(Date.UTC(2023, month - 1, day, 0, Math.round((hour + hours) * 60)))
  return { hour: time.getUTCHours() + time.getUTCMinutes() / 60, day: time.getUTCDate(), month: time.getUTCMonth() + 1 }
}
