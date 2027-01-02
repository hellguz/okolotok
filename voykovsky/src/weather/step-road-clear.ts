import { MathUtils } from 'three/webgpu'
import type { GroundState } from './ground-state'
import { readMarks } from './read-marks'

/** Share of the traffic of the day by hour, a guess from the usual course of a day in Moscow */
const trafficByHour: [number, number][] = [[0, 0.35], [2, 0.18], [5, 0.2], [8, 1], [20, 1], [24, 0.35]]
/** Hours in which wheels, ploughs and salt take away two thirds of what still lies in the lanes by day, and share of that work that goes on without traffic: the avenue is ploughed at night too */
const roads = { avenue: { hours: 2.5, always: 0.5 }, street: { hours: 10, always: 0.15 } }
/** Metres of new snow that hide two thirds of what is bare */
const hiding = 0.015
/** How much faster it goes in a thaw, and share of that speed that is left in hard frost, where salt does not work */
const [warm, cold] = [2, 0.6]

/** Part of an hour passes over the lanes of roads: snowfall turns them white, and traffic wears them bare again. Hour is that of the day; without one it is noon */
export function stepRoadClear({ ground, temperature, fallen, part, hour = 12 }: { ground: GroundState['ground']; temperature: number; fallen: number; part: number; hour?: number }) {
  const traffic = readMarks(trafficByHour, MathUtils.euclideanModulo(hour, 24))
  const pace = temperature > 0 ? warm : MathUtils.lerp(1, cold, MathUtils.smoothstep(-temperature, 8, 18))
  const hidden = Math.exp(-fallen / hiding)
  ground.avenueClear = wear({ clear: ground.avenueClear * hidden, hours: part * pace, traffic, road: roads.avenue })
  ground.streetClear = wear({ clear: ground.streetClear * hidden, hours: part * pace, traffic, road: roads.street })
}

function wear({ clear, hours, traffic, road }: { clear: number; hours: number; traffic: number; road: { hours: number; always: number } }) {
  return 1 - (1 - clear) * Math.exp((-hours * MathUtils.lerp(road.always, 1, traffic)) / road.hours)
}
