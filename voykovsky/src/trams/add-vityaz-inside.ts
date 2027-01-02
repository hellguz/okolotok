import { Vector3 } from 'three/webgpu'
import { addTramSeat, type SeatLook } from './add-tram-seat'
import { findBone } from './find-bone'
import type { TramKit } from './tram-kit'
import { vityazShape } from './vityaz-shape'

interface Room { from: number; to: number }
interface Options { kit: TramKit; bone: string; room: Room; arch: number; end: number; hasCab: boolean; doorSpots: number[] }

const { floor, heights, wheelbase } = vityazShape
const wide = 1.17
const seatPitch = 0.78
const seatLook: SeatLook = { cushion: 'seat', shell: 'seatShell', handle: 'rail', isShell: false }
/** Solid parts of the wall behind the driver, across in shares of its half width */
const cabWall = [{ low: floor, high: 1.15, from: -1, to: 1 }, { low: 2.4, high: heights.bandTop, from: -1, to: 1 }, ...[-1, -0.36, 0.32, 0.95].map((from) => ({ low: 1.15, high: 2.4, from, to: from + 0.05 }))]
const up = new Vector3(0, 1, 0)
const down = new Vector3(0, -1, 0)

/** Floor, ceiling with light strips, seats and handrails that are seen through the windows. room is in metres along the tram */
export function addVityazInside(options: Options) {
  const { kit: { parts, glass, bones, isNear }, bone, room: { from, to } } = options
  parts.use({ bone: findBone({ bones, name: bone }), paint: 'floorInside' })
  glass.use({ bone: findBone({ bones, name: bone }) })
  parts.flat({ corners: level({ from, to, y: floor }), normal: up })
  parts.use({ paint: 'under' })
  parts.flat({ corners: level({ from, to, y: floor - 0.05 }), normal: down })
  parts.use({ paint: 'ceiling' })
  parts.flat({ corners: level({ from, to, y: heights.ceiling }), normal: down })
  parts.use({ paint: 'lightStrip' })
  for (const z of [-0.62, 0.62]) parts.flat({ corners: level({ from: from + 0.1, to: to - 0.1, y: heights.ceiling - 0.006, z, half: 0.05 }), normal: down })
  addWheelBoxes(options)
  if (options.hasCab) addCab(options)
  if (!isNear) return
  addSeats(options)
  addRails(options)
}

function level({ from, to, y, z = 0, half = wide }: Room & { y: number; z?: number; half?: number }): [Vector3, Vector3, Vector3, Vector3] {
  return [new Vector3(from, y, z - half), new Vector3(to, y, z - half), new Vector3(to, y, z + half), new Vector3(from, y, z + half)]
}

/** Boxes over the wheels, which carry the seats there */
function addWheelBoxes({ kit: { parts }, arch }: Options) {
  parts.use({ paint: 'wallInside' })
  const half = wheelbase / 2 + 0.42
  for (const side of [1, -1]) parts.box({ min: [arch - half, floor, side > 0 ? 0.5 : -wide], max: [arch + half, 0.78, side > 0 ? wide : -0.5], bevel: 0.03 })
  // the wheel openings show the outer side of the boxes, which must not shine
  parts.use({ paint: 'under' })
  for (const side of [1, -1]) parts.box({ min: [arch - half - 0.02, floor - 0.06, side > 0 ? wide + 0.004 : -wide - 0.012], max: [arch + half + 0.02, 0.8, side > 0 ? wide + 0.012 : -wide - 0.004] })
}

/** Wall behind the driver, desk and driver's seat */
function addCab({ kit: { parts, glass }, end }: Options) {
  const x = (at: number) => end * at
  parts.use({ paint: 'partition' })
  const wall = [x(11.53), x(11.57)].sort((a, b) => a - b)
  const outer = wide - 0.06
  for (const { low, high, from, to } of cabWall) parts.box({ min: [wall[0], low, from * outer], max: [wall[1], high, to * outer] })
  // the lit saloon shows softly through the wall of the cab and the windscreen
  glass.flat({ corners: [new Vector3(x(11.55), 1.15, -outer), new Vector3(x(11.55), 1.15, outer), new Vector3(x(11.55), 2.4, outer), new Vector3(x(11.55), 2.4, -outer)], normal: new Vector3(end, 0, 0) })
  parts.use({ paint: 'cabInside' })
  const desk = [x(12.75), x(13.3)].sort((a, b) => a - b)
  parts.box({ min: [desk[0], 0.8, -0.85], max: [desk[1], 1.14, 0.85], bevel: 0.05 })
  const top = [x(11.5), x(12.9)].sort((a, b) => a - b)
  parts.flat({ corners: level({ from: top[0], to: top[1], y: 2.86, half: 0.98 }), normal: down })
  const base = [x(11.6), x(12.9)].sort((a, b) => a - b)
  parts.box({ min: [base[0], 0.3, -0.8], max: [base[1], 0.62, 0.8] })
  const cushion = [x(11.85), x(12.35)].sort((a, b) => a - b)
  parts.box({ min: [cushion[0], 1, -0.26], max: [cushion[1], 1.12, 0.26], bevel: 0.03 })
  const rest = [x(11.78), x(11.9)].sort((a, b) => a - b)
  parts.box({ min: [rest[0], 1.08, -0.25], max: [rest[1], 1.85, 0.25], bevel: 0.03 })
}

/** Pairs of seats along both sides, none at the doors */
function addSeats({ kit: { parts }, room: { from, to }, arch, doorSpots }: Options) {
  const count = Math.floor((to - from - 0.6) / seatPitch)
  for (const side of [1, -1]) for (let i = 0; i < count; i++) {
    const x = from + 0.5 + i * seatPitch
    if (side > 0 && doorSpots.some((spot) => Math.abs(spot - x) < 1)) continue
    // opposite the doors stand people and prams
    if (side < 0 && doorSpots.some((spot) => Math.abs(spot - x) < 0.5)) continue
    const isRaised = Math.abs(x - arch) < 1.25
    const base = isRaised ? 0.78 : floor
    const facing = x > arch ? -1 : 1
    for (const z of [side * 0.93, side * 0.5]) addTramSeat({ parts, x, z, seat: base + (isRaised ? 0.32 : 0.45), base, facing, look: seatLook })
  }
}

/** Bars from floor to ceiling beside the doors and two long ones overhead */
function addRails({ kit: { parts }, room: { from, to }, doorSpots, arch }: Options) {
  parts.use({ paint: 'rail' })
  for (const z of [-0.55, 0.55]) parts.tube({ path: [new Vector3(from + 0.2, 2.08, z), new Vector3(to - 0.2, 2.08, z)], radius: 0.017, sides: 6 })
  const spots = doorSpots.length > 0 ? doorSpots.flatMap((x) => [x - 0.85, x + 0.85]) : [arch - 1.6, arch + 1.6]
  for (const x of spots.filter((x) => x > from + 0.1 && x < to - 0.1)) for (const z of [-0.55, 0.55]) {
    const low = Math.abs(x - arch) < 1.32 ? 0.78 : floor
    parts.tube({ path: [new Vector3(x, low, z), new Vector3(x, heights.ceiling, z)], radius: 0.017, sides: 6 })
  }
}
