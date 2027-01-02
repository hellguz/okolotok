import { BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, MaxEquation, Mesh, NodeMaterial, OneFactor } from 'three/webgpu'
import { attribute, vec4 } from 'three/tsl'
import { wayMap } from './way-map'

/** One of public/data/car-ways.json, made by scripts/bake-car-ways.py: its layer from 0 to 2, and east, south and how worn it is from 0 to 1 at every point of the middle line. For a turn the last number is how deep it is pressed */
export interface CarWay { layer: number; isTurn?: boolean; points: WayPoint[] }
type WayPoint = [x: number, z: number, worn: number]
/** What the map holds from one side of a way to the other: metres from its middle and the number there */
type Profile = [aside: number, value: number][]

/** Metres before both ends of a way, and how narrow its tracks are there. The number between the wheels has to fall to 0 behind the last point; it passes that of a track on the way, which shows as a line across the lane unless it falls from very high */
const tips = [[0.75, 1], [0.5, 0.3], [0.32, 0.1], [0.16, 0.03], [0, 0.01]] as const
/** Tracks of a turn: how far the number stays below that of a full track where nothing and where everything is pressed. As it is the same on both sides of a tyre, a turn may end anywhere without a line across */
const turn = { none: 0.6, all: 0.09 }
/** Metres from the middle of a tyre in a turn, and how much the number has fallen there: soft, because cars take turns differently and the wide pixels of the map would show as steps on anything narrower */
const turnFall = [[-wayMap.aside, 0.6], [-0.55, 0.2], [-0.4, 0.06], [-0.25, 0], [0.25, 0], [0.4, 0.06], [0.55, 0.2], [0.82, 0.6], [1.2, 1.6]] as const

/** Flat strips along all ways of cars that write into the shelter map how far a spot lies from the line of the nearest tyre, see way-map.ts */
export function createWayRibbons(ways: CarWay[]) {
  const [corners, numbers, faces]: [number[], number[], number[]] = [[], [], []]
  for (const { layer, isTurn, points } of ways) {
    const line = isTurn ? points : addTips(points)
    for (const [i, [x, z, worn]] of line.entries()) {
      const [alongX, alongZ] = findDirection(line, i)
      const profile = isTurn ? findTurnProfile(worn) : findLaneProfile(worn)
      const first = corners.length / 3
      for (const [aside, value] of profile) {
        corners.push(x - alongZ * aside, 0, z + alongX * aside)
        numbers.push(...[0, 1, 2].map((other) => other === layer ? value : 0))
      }
      if (i > 0) for (const k of profile.slice(1).keys()) {
        const [before, now] = [first - profile.length + k, first + k]
        faces.push(before, before + 1, now, now, before + 1, now + 1)
      }
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(corners), 3))
  geometry.setAttribute('layers', new BufferAttribute(new Float32Array(numbers), 3))
  geometry.setIndex(faces)
  // the larger number wins, which leaves the heights in the red channel alone
  const material = new NodeMaterial()
  Object.assign(material, { side: DoubleSide, depthTest: false, depthWrite: false, transparent: true, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor })
  material.fragmentNode = vec4(0, attribute<'vec3'>('layers', 'vec3'))
  const mesh = new Mesh(geometry, material)
  mesh.frustumCulled = false
  return mesh
}

/** Highest between the wheels, falling evenly to both sides */
function findLaneProfile(worn: number): Profile {
  const half = wayMap.aside + wayMap.edge * worn
  return [[-half, 0], [0, half / worn], [half, 0]]
}

/** Two low ridges, one for the tyres of each side */
function findTurnProfile(depth: number): Profile {
  const top = wayMap.edge - turn.none + (turn.none - turn.all) * depth
  const right = turnFall.map(([aside, fall]): Profile[number] => [wayMap.aside + aside, Math.max(top - fall, 0)])
  return [...right.slice(1).reverse().map(([aside, value]): Profile[number] => [-aside, value]), ...right]
}

/** The same way with tracks no narrower than the map can hold, except for the last steps at both ends, where they run out */
function addTips(points: WayPoint[]): WayPoint[] {
  const held = points.map(([x, z, worn]): WayPoint => [x, z, Math.max(worn, wayMap.thinnest)])
  return addTip(addTip(held).reverse()).reverse()
}

/** Replaces the last piece of a line by steps on which its tracks run out */
function addTip(points: WayPoint[]): WayPoint[] {
  const [last, before] = [points[points.length - 1], points[points.length - 2]]
  const length = Math.hypot(last[0] - before[0], last[1] - before[1])
  const steps = tips.map(([metres, share]): WayPoint => {
    const back = Math.min(metres / length, 0.45 * metres / tips[0][0])
    return [last[0] + (before[0] - last[0]) * back, last[1] + (before[1] - last[1]) * back, last[2] * share]
  })
  return [...points.slice(0, -1), ...steps]
}

/** Direction at a point of a line: the mean of both pieces that meet there */
function findDirection(points: WayPoint[], i: number) {
  const [from, to] = [points[Math.max(i - 1, 0)], points[Math.min(i + 1, points.length - 1)]]
  const length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1
  return [(to[0] - from[0]) / length, (to[1] - from[1]) / length]
}
