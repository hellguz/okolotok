import type { Column, FacadeJob, FacadePlan, Foot } from './facade-job'
import { groundAt } from './ground-at'

/** How far the ground may fall before the plinth steps down */
const plinthRange = 1

/** Splits a wall into bays, following the pattern that photos show or the rhythm of the style */
export function planFacade(job: FacadeJob): FacadePlan | undefined {
  const { building, style, face, side, bottom, top } = job
  const bay = side?.bay ?? style.bay
  const count = side && face.length >= 1.8 ? Math.max(Math.round(face.length / bay), 1) : Math.floor(face.length / bay)
  if (count < 1 || building.height < 2.4) return undefined
  const width = face.length / count
  const levels = side ? building.levels : Math.max(1, Math.min(building.levels, Math.floor((top - bottom + 0.6) / style.floor)))
  const { letters, marks } = side?.pattern ? readPattern({ pattern: side.pattern, middle: side.middle ?? '', count }) : usualRhythm({ job, count })
  if (side?.balcony === 'none') letters.forEach((letter, i) => { if ('BGL'.includes(letter)) letters[i] = 'W' })
  const doors = new Map(job.doors.map((u) => [Math.min(Math.floor(u / width), count - 1), u]))
  const isYard = !job.shops.length && !side?.shops
  if (isYard && building.levels > 2 && doors.size) {
    // strips beside a stairwell move with it
    const strips = letters.flatMap((letter, i) => (letter === 'n' && marks[i] === '!' && marks[i + 1] === '!' ? [i] : []))
    for (const i of strips) marks[i] = marks[i + 1] = ''
    letters.forEach((letter, i) => { if (letter === 'n') letters[i] = 'W' })
    for (const i of doors.keys()) letters[i] = 'n'
    if (strips.length) for (const i of doors.keys()) marks[i] = marks[i + 1] = '!'
  }
  const feet = planFeet({ job, count, width })
  const columns = letters.map((letter, index): Column => {
    const u = index * width
    const foot = feet.find(({ from, to }) => u + width / 2 > from && u + width / 2 < to)
    return { index, u, width, letter, door: doors.get(index), below: foot?.below ?? 0, ground: groundAt(job, u + width / 2) }
  })
  return { width, levels, columns, marks, feet, shopTop: side?.shops ? bottom + side.shops.levels * style.floor : -Infinity }
}

/** The pattern repeats from the middle outwards; marks belong to the left edge of the bay that follows them */
function readPattern({ pattern, middle, count }: { pattern: string; middle: string; count: number }) {
  const cells = parseCells(pattern)
  const start = Math.floor((count % cells.length) / 2)
  const all = Array.from({ length: count }, (_, i) => cells[(i - start + cells.length) % cells.length])
  const inner = parseCells(middle)
  if (inner.length && inner.length <= count) all.splice(Math.floor((count - inner.length) / 2), inner.length, ...inner)
  return { letters: all.map(({ letter }) => letter), marks: [...all.map(({ mark }) => mark), all[0].mark] }
}

function parseCells(pattern: string) {
  const cells = [...pattern.matchAll(/([|!]?)([^|!])/g)].map(([, mark, letter]) => ({ mark, letter }))
  const last = pattern.at(-1) ?? ''
  if (cells.length && '|!'.includes(last) && last) cells[0].mark ||= last
  return cells
}

/** Balconies stand in regular vertical stacks, mirrored about the middle of the wall */
function usualRhythm({ job: { style, building }, count }: { job: FacadeJob; count: number }) {
  const seen = building.look?.balconies
  const letters = Array.from({ length: count }, (_, i) => {
    const mirrored = Math.min(i, count - 1 - i)
    if (count < 3 || style.balcony === 'none' || seen === 'none') return 'W'
    if (seen === 'bands') return mirrored % 5 > 1 ? 'L' : 'W'
    if (style.balcony === 'loggia') return mirrored % 3 === 1 ? 'L' : 'W'
    return mirrored % 4 === 2 ? 'B' : 'W'
  })
  return { letters, marks: Array.from({ length: count + 1 }, () => '') }
}

/** The plinth keeps one level top edge as long as the ground allows; falling ground uncovers extra levels */
function planFeet({ job, count, width }: { job: FacadeJob; count: number; width: number }) {
  const { style, building, bottom, side } = job
  const grounds = Array.from({ length: count + 1 }, (_, i) => groundAt(job, i * width))
  const feet: Foot[] = []
  let start = 0
  for (let end = 1; end <= count; end++) {
    const next = grounds.slice(start, end + 2)
    if (end < count && Math.max(...next) - Math.min(...next) <= plinthRange) continue
    const range = grounds.slice(start, end + 1)
    const highest = Math.max(...range)
    const wanted = highest + (side?.plinthHeight ?? 0.4)
    const crown = !side?.plinthHeight && bottom - wanted < 0.35 ? bottom : Math.min(wanted, bottom)
    const below = building.levels > 2 ? Math.max(Math.floor((bottom - crown + 0.05) / style.floor), 0) : 0
    feet.push({ from: start * width, to: end * width, lowest: Math.min(...range), highest, crown, below })
    start = end
  }
  return feet
}
