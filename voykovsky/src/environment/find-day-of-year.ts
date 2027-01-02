const daysBefore = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334]

/** 1 on the first of January; leap days are left out */
export function findDayOfYear({ month, day }: { month: number; day: number }) {
  return daysBefore[month - 1] + day
}
