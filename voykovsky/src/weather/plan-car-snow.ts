import { MathUtils, Vector3, type BufferGeometry, type Matrix4 } from 'three/webgpu'
import { findCarTop, type CarTop } from './find-car-top'
import { findUnevenness } from './find-unevenness'
import { pickCarCare, type CarCare } from './pick-car-care'
import type { SnowPlan, SnowPoint } from './snow-sheet'
import type { WeatherStores } from './weather-stores'

/** One shape of car, where such cars stand and the random value of each */
export interface CarGroup { geometry: BufferGeometry; places: Matrix4[]; chances: number[] }

/** Across a block of snow from its left foot to its right one: share of the half width, metres out and in per metre of snow, share of the height; the feet hang down over the side */
const across = [
  { side: -1, out: 0.03, rise: -0.22 }, { side: -1, out: 0.13, rise: 0.04 }, { side: -1, out: 0.14, rise: 0.42 }, { side: -1, out: -0.02, rise: 0.76 }, { side: -1, out: -0.34, rise: 0.96 },
  { side: -0.4, out: 0, rise: 1.04 }, { side: 0, out: 0, rise: 1.07 }, { side: 0.4, out: 0, rise: 1.04 },
  { side: 1, out: -0.34, rise: 0.96 }, { side: 1, out: -0.02, rise: 0.76 }, { side: 1, out: 0.14, rise: 0.42 }, { side: 1, out: 0.13, rise: 0.04 }, { side: 1, out: 0.03, rise: -0.22 },
]
/** The round nose of a block at bumper and tail, away from it: metres per metre of snow, share of the height there */
const nose = [{ out: 0.12, share: 0.72 }, { out: 0.17, share: 0.3 }, { out: 0.1, share: -0.25 }]
/** Share of the height that snow has at the edge above its nose */
const brim = 0.72
/** Metres between two cross-sections */
const pace = 0.12
/** Metres below the middle at which the side of a car begins, and that snow keeps from it */
const drop = 0.13
const inset = 0.02
/** Rise per metre at which snow begins to hold at the front of a car, and at its rear, where it hangs from the roof over the window of a hatchback */
const steepest = { front: 0.6, rear: 1.6 }
/** Metres of snow that is too thin for a shape of its own */
const least = 0.012
/** Thickest blankets in metres: on glass that leans like the one of a usual car, on bonnets and on roofs, where they grow with the length that carries them */
const most = { glass: 0.3, low: 0.36, roof: { least: 0.15, perMetre: 0.14, all: 0.4 } }
/** Rise per metre of the windscreen of a usual car; steeper ones hold less */
const usualLean = 0.6
/** Metres of snow that stay on the roof of cars that people drive and of ones that they dug out */
const left = { driven: 0.05, dug: 0.24 }
/** Shortest bonnet in metres on which a slab stays when the rest slides off */
const slabBonnet = 0.75
/** Metres along a car over which thick snow evens out what lies below it, per metre of snow */
const evens = 0.9
const place = new Vector3()
const tip = new Vector3()

type Zone = 'roof' | 'glass' | 'low'

/** A line across a car: metres from its middle to front, height and half width there, and how thick snow gets on it */
interface Section { x: number; zone: Zone; half: number; heights: number[]; middle: number; most: number; keepsSlab: boolean }

/** Blocks of snow on roof, glass and bonnet of every parked car: one rounded hump on those that nobody uses */
export function planCarSnow(groups: CarGroup[]): SnowPlan[] {
  return groups.flatMap(({ geometry, places, chances }) => {
    const sections = divide(findCarTop(geometry))
    return places.map((matrix, i) => ({ x: matrix.elements[12], z: matrix.elements[14], create: ({ stores }) => createBlanket({ sections, matrix, chance: chances[i], stores }) }))
  })
}

function divide(top: CarTop): Section[] {
  const [front, rear] = [findEnd({ top, from: top.front, way: -1, steepest: steepest.front }), findEnd({ top, from: top.rear, way: 1, steepest: steepest.rear })]
  const count = Math.round((front - rear) / pace)
  const lines = Array.from({ length: count + 1 }, (_, i) => rear + ((front - rear) * i) / count).map((x) => ({ x, middle: top.heightAt(x, 0), slope: Math.abs(top.heightAt(x + 0.12, 0) - top.heightAt(x - 0.12, 0)) / 0.24 }))
  const highest = Math.max(...lines.map(({ middle }) => middle))
  const roof = lines.filter(({ middle }) => middle > highest - 0.16).map(({ x }) => x)
  const [roofRear, roofFront] = [Math.min(...roof), Math.max(...roof)]
  const bonnet = lines.filter(({ x, slope }) => x > roofFront && slope <= 0.3).length * pace
  return lines.map(({ x, middle, slope }) => {
    const half = findHalf({ top, x })
    const zone = middle > highest - 0.16 ? 'roof' : slope > 0.3 ? 'glass' : 'low'
    const keepsSlab = zone === 'low' && x > roofFront ? bonnet > slabBonnet : x < roofRear
    return { x, zone, half, middle, keepsSlab, most: findMost({ zone, slope, roof: roofFront - roofRear }), heights: across.map(({ side }) => findRest({ top, x, z: side * half, isRearGlass: zone === 'glass' && x < roofRear }) - 0.012) }
  })
}

/** Height on which snow rests; over a rear window the highest close by, or the edge of the roof would come through between two cross-sections */
function findRest({ top, x, z, isRearGlass }: { top: CarTop; x: number; z: number; isRearGlass: boolean }) {
  if (!isRearGlass) return top.heightAt(x, z)
  return Math.max(...[-0.5, 0, 0.5].map((share) => top.heightAt(x + share * pace, z)))
}

function findMost({ zone, slope, roof }: { zone: Zone; slope: number; roof: number }) {
  if (zone === 'roof') return Math.min(most.roof.least + roof * most.roof.perMetre, most.roof.all)
  return zone === 'low' ? most.low : most.glass / Math.max(slope / usualLean, 1)
}

function createBlanket({ sections, matrix, chance, stores }: { sections: Section[]; matrix: Matrix4; chance: number; stores: WeatherStores }) {
  const care = pickCarCare({ chance, stores })
  const thick = sections.map((section) => findThickness({ section, care, stores }))
  if (thick.every((metres) => metres < least)) return undefined
  const even = evenOut({ sections, thick })
  const rounded = sections.map((section, i) => roundOff({ thick: even, i }) * (1 + (findUnevenness({ x: chance * 90 + section.x * 1.1, z: chance * 50 }) - 0.9) * 0.3))
  const rows = smooth(sections.map((section, i) => createRow({ section, metres: rounded[i], out: 0, share: 1, matrix, chance })))
  const [rear, front] = [sections[0], sections[sections.length - 1]]
  const [behind, ahead] = [rounded[0], rounded[rounded.length - 1]]
  const all = [
    ...nose.map(({ out, share }) => createRow({ section: rear, metres: behind, out: -out, share, matrix, chance })).reverse(),
    ...rows,
    ...nose.map(({ out, share }) => createRow({ section: front, metres: ahead, out, share, matrix, chance })),
  ]
  return { rows: all, soil: all.map(() => 0), isOnGround: false }
}

/** One cross-section; out moves it along the car per metre of snow, share is what is left of its height there */
function createRow({ section: { x, half, heights }, metres, out, share, matrix, chance }: { section: Section; metres: number; out: number; share: number; matrix: Matrix4; chance: number }) {
  return across.map(({ side, out: wide, rise }, k): SnowPoint => {
    // snow hangs over the side unevenly
    const ragged = 1 + (findUnevenness({ x: x * 1.7 + chance * 70, z: side * 3 }) - 0.9) * 0.6
    const aside = side === 0 ? 0 : Math.sign(side) * Math.max(wide * metres * ragged, -half * 0.45)
    const up = metres < least ? -0.03 : (rise < 0 || share < 0 ? Math.min(rise * ragged, share) : rise * share) * metres
    place.set(x, heights[k], side * half).applyMatrix4(matrix)
    tip.set(x + out * metres, heights[k] + up, side * half + aside).applyMatrix4(matrix).sub(place)
    return { x: place.x, y: place.y, z: place.z, outX: tip.x, outZ: tip.z, up: tip.y, blend: 0 }
  })
}

/** Creases of the car below do not show in the snow on it */
function smooth(rows: SnowPoint[][]) {
  return rows.map((row, r) => row.map((point, k) => {
    if (r === 0 || r === rows.length - 1 || point.up < least) return point
    const beside = [rows[r - 1][k], rows[r + 1][k]]
    if (beside.some(({ up }) => up < least)) return point
    const lean = beside.reduce((sum, { y, up }) => sum + y + up, 0) / 2 - point.y - point.up
    return { ...point, up: Math.max(point.up + lean / 2, point.up * 0.5) }
  }))
}

/** Metres of snow on a part of a car */
function findThickness({ section: { zone, most: thickest, keepsSlab }, care, stores: { depths, slid } }: { section: Section; care: CarCare; stores: WeatherStores }) {
  if (zone === 'roof') return Math.min(depths.carRoof, thickest, care === 'driven' ? left.driven : care === 'dug' ? left.dug : Infinity)
  if (care === 'driven' || care === 'dug' || (care === 'scraped' && zone === 'glass')) return 0
  const [lies, gone] = zone === 'glass' ? [depths.carGlass, slid.carGlass] : [depths.carBonnet, slid.carBonnet]
  const isHeld = care === 'holds' || (care === 'slab' && keepsSlab)
  return Math.min(isHeld ? lies + gone : lies, thickest)
}

/** The deeper the snow, the less its surface follows the steps between bonnet, glass and roof */
function evenOut({ sections, thick }: { sections: Section[]; thick: number[] }) {
  return thick.map((own, i) => {
    if (own < least) return own
    const reach = Math.round((own * evens) / pace)
    let [sum, weights] = [0, 0]
    for (let k = i - reach; k <= i + reach; k++) {
      // snow does not lean on parts that are bare
      if (k < 0 || k >= thick.length || thick[k] < least) continue
      const weight = 1 - Math.abs(k - i) / (reach + 1)
      sum += (sections[k].middle + thick[k]) * weight
      weights += weight
    }
    return MathUtils.clamp(sum / weights - sections[i].middle, own * 0.5, own * 1.5)
  })
}

/** Thick snow ends in a round edge instead of a step */
function roundOff({ thick, i }: { thick: number[]; i: number }) {
  const own = thick[i]
  const reach = own * 0.7 + 0.03
  let metres = own
  for (let k = -1; k <= thick.length; k++) {
    const other = thick[k] ?? own * brim
    const away = Math.max(Math.abs(k - i) - (k < 0 || k === thick.length ? 1 : 0), 0) * pace
    if (other >= own || away >= reach) continue
    metres = Math.min(metres, other + (own - other) * Math.sqrt(1 - (1 - away / reach) ** 2))
  }
  return metres
}

/** Where the bonnet, the boot or the rear window begins, in from the bumper */
function findEnd({ top, from, way, steepest: limit }: { top: CarTop; from: number; way: number; steepest: number }) {
  for (let i = 1; i < 30; i++) {
    const x = from + way * i * 0.05
    if (top.heightAt(x, 0) > 0.6 && Math.abs(top.heightAt(x + way * 0.1, 0) - top.heightAt(x, 0)) < limit * 0.1) return x
  }
  throw new Error('A car without a bonnet')
}

function findHalf({ top, x }: { top: CarTop; x: number }) {
  const middle = top.heightAt(x, 0)
  let half = 0.2
  while (half < 1.2 && middle - top.heightAt(x, half + 0.05) < drop) half += 0.05
  return MathUtils.clamp(half - inset, 0.2, 1.2)
}
