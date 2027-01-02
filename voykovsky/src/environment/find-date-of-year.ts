const lengths = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]

/** Month and day of a day of the year, where 1 is the first of January; the opposite of findDayOfYear() */
export function findDateOfYear(dayOfYear: number) {
  let day = ((((dayOfYear - 1) % 365) + 365) % 365) + 1
  let month = 1
  while (day > lengths[month - 1]) day -= lengths[month++ - 1]
  return { month, day }
}
