import { followYear } from '../environment/follow-year'
import { hoursOfYear } from './hours-of-year'
import type { Climate, Marks } from './climates/climate'
import type { YearFront } from './year-front'

/** Few different skies, as clouds are drawn anew for each */
const fairSkies = [{ cloudCover: 0.08, cloudDensity: 0.2 }, { cloudCover: 0.2, cloudDensity: 0.25 }, { cloudCover: 0.35, cloudDensity: 0.35 }]
const skies = { dull: { cloudCover: 0.92, cloudDensity: 0.45 }, wet: { cloudCover: 0.95, cloudDensity: 0.5 }, stormy: { cloudCover: 1, cloudDensity: 0.7 } }
/** Hours of the day in which mist lies */
const mistyHours = { from: 4, to: 8 }

/** The weather of a whole year as fronts without gaps: dry ones and wet ones in turn, with clouds that come up before the rain */
export function planFronts({ climate, random }: { climate: Climate; random: () => number }): YearFront[] {
  const fronts: YearFront[] = []
  while (findEnd(fronts) < hoursOfYear) {
    addDry({ climate, fronts, random })
    addWet({ climate, fronts, random })
  }
  return fronts.filter(({ start }) => start < hoursOfYear).map((front) => ({ ...front, hours: Math.min(front.hours, hoursOfYear - front.start) }))
}

function findEnd(fronts: YearFront[]) {
  const last = fronts.at(-1)
  return last ? last.start + last.hours : 0
}

function read(marks: Marks, hour: number) {
  return followYear({ marks, day: Math.floor(hour / 24) % 365 + 1 })
}

function addDry({ climate, fronts, random }: { climate: Climate; fronts: YearFront[]; random: () => number }) {
  const start = findEnd(fronts)
  const hours = Math.round(read(climate.dryHours, start) * (0.25 + 1.5 * random()))
  const wind = Math.round((1 + 3 * random() ** 1.5) * 2) / 2
  const windFrom = Math.round(180 + 180 * random())
  if (random() >= read(climate.fairShare, start)) {
    fronts.push({ start, hours, kind: 'dull', precipitation: 0, wind, windFrom, ...skies.dull })
    return
  }
  const closing = Math.min(3 + Math.floor(random() * 5), Math.floor(hours / 3))
  const sky = fairSkies[Math.floor(random() * fairSkies.length)]
  addFair({ mists: climate.mists, fronts, front: { start, hours: hours - closing, kind: 'fair', precipitation: 0, wind, windFrom, ...sky }, random })
  if (closing > 0) fronts.push({ start: findEnd(fronts), hours: closing, kind: 'dull', precipitation: 0, wind: wind + 1, windFrom, ...skies.dull })
}

/** Clear nights of early autumn end in mist */
function addFair({ mists, fronts, front, random }: { mists: Marks; fronts: YearFront[]; front: YearFront; random: () => number }) {
  const end = front.start + front.hours
  let from = front.start
  for (let day = Math.floor(from / 24); day * 24 < end; day++) {
    const [dawn, morning] = [day * 24 + mistyHours.from, day * 24 + mistyHours.to]
    const isMisty = random() < read(mists, dawn)
    if (!isMisty || dawn <= from || morning >= end) continue
    fronts.push({ ...front, start: from, hours: dawn - from }, { ...front, start: dawn, hours: morning - dawn, kind: 'mist', wind: 0.5 })
    from = morning
  }
  if (end > from) fronts.push({ ...front, start: from, hours: end - from })
}

function addWet({ climate, fronts, random }: { climate: Climate; fronts: YearFront[]; random: () => number }) {
  const start = findEnd(fronts)
  const windFrom = Math.round(200 + 110 * random())
  const kind = random()
  if (kind < read(climate.downpours, start)) {
    fronts.push({ start, hours: 1 + Math.floor(random() * 2), kind: 'wet', precipitation: round(0.6 + 0.35 * random()), wind: 5 + Math.round(random() * 3), windFrom, ...skies.stormy })
    return
  }
  if (kind > 1 - read(climate.blizzards, start)) {
    fronts.push({ start, hours: 6 + Math.floor(random() * 9), kind: 'wet', precipitation: round(0.5 + 0.3 * random()), wind: 8 + Math.round(random() * 3), windFrom, ...skies.stormy })
    return
  }
  const hours = Math.max(Math.round(read(climate.wetHours, start) * (0.3 + 1.4 * random())), 1)
  fronts.push({ start, hours, kind: 'wet', precipitation: round(read(climate.strength, start) * (0.4 + 1.2 * random())), wind: 2 + Math.round(random() * 6) / 2, windFrom, ...skies.wet })
}

function round(value: number) {
  return Math.round(value * 100) / 100
}
