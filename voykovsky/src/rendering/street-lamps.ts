import { Light, MathUtils, StorageBufferAttribute, type Vector3 } from 'three/webgpu'
import { renderGroup, texture, uniform } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import type { Entrance } from '../world/facade-job'
import { createLampDepths } from './create-lamp-depths'
import { lampGainAt } from './lamp-gain'
import { unpackLamps } from './lamp-list'
import { moverRows } from './mover-light'
import { lampCell as cell, leastRoof, roofCell, type LampPlan } from './plan-lamps'

/** Light of one road lamp straight below it, times its height squared; far brighter than real next to the sun, so both fit the same numbers */
export const roadLamp = 45
const usualHeight = 9
/** Just below 1, because the share is the part after the point of a number */
const mostShare = 0.999

/** All street lamps, and the lamps above doors after them, as one light; every cell of a grid lists the few lamps that reach it, so a pixel never looks at the others */
export class StreetLamps extends Light {
  environment: Environment | undefined = undefined
  /** Per lamp [x, y, z, radius] and [red, green, blue, height above the ground], then per cell the numbers of its lamps, see lamp-list.ts, then per cell the rank at its four corners below which a lamp counts for nothing, see lamp-rank.ts and findLeast, then per lamp the number of its small shadow map, -1 for none, that of its large one plus the share of the picture that shows it, how far its shadows have faded in, and half the width of its glass in metres, and last the lamps of movers, see mover-light.ts */
  buffer = new StorageBufferAttribute(new Float32Array(4), 4)
  grid: LampPlan['grid'] & { movers: number } = { cell, columns: 0, rows: 0, halfX: 0, halfZ: 0, start: 0, least: 0, shadows: 0, movers: 0 }
  /** Lamps of movers that shine in this picture, 0 by day, see MoverLamps */
  readonly moverCount = uniform(0, 'int').setGroup(renderGroup)
  /** People who hold off the light of those lamps: place of the feet and height, after the lamps of movers */
  readonly peopleCount = uniform(0, 'int').setGroup(renderGroup)
  /** Metres that houses reach up above every square metre, rounded up, see findFreeWay */
  roofs: LampPlan['roofs'] = { heights: new Uint8Array(0), columns: 0, rows: 0 }
  /** Stands in for the shadow maps by day, when there are none */
  readonly noDepths = createLampDepths({ size: 1, layers: 2 })
  /** Shadow maps of the lamps near the walker, see LampShadows */
  readonly depths = texture(this.noDepths)
  /** Lamps in the street; those above doors have higher numbers */
  streetCount = 0
  private posts: { x: number; z: number }[] = []

  get count() {
    return this.posts.length
  }

  radiusOf(lamp: number) {
    return this.buffer.array[lamp * 8 + 3]
  }

  /** Metres over the ground from a lamp to a spot */
  distanceTo({ lamp, position }: { lamp: number; position: Vector3 }) {
    const { array } = this.buffer
    return Math.hypot(array[lamp * 8] - position.x, array[lamp * 8 + 2] - position.z)
  }

  /** Place of the light of one lamp, its reach and its post */
  read(lamp: number) {
    const [x, y, z, radius] = this.buffer.array.subarray(lamp * 8)
    const post = this.posts[lamp]
    return { x, y, z, radius, postX: post.x, postZ: post.z }
  }

  /** Tells the materials which maps belong to a lamp, -1 for none; share is how much of the picture shows the large one */
  showShadow({ lamp, small, large, share, fade }: { lamp: number; small: number; large: number; share: number; fade: number }) {
    const at = (this.grid.shadows + lamp) * 4
    this.buffer.array.set([small, large < 0 ? -1 : large + Math.min(share, mostShare), fade], at)
    this.buffer.addUpdateRange(at, 4)
    this.buffer.needsUpdate = true
  }

  /** Hands the lamps of movers to the materials, moverRows numbers of four each */
  showMovers({ numbers, count }: { numbers: Float32Array; count: number }) {
    this.moverCount.value = count
    if (count === 0) return
    const at = this.grid.movers * 4
    this.buffer.array.set(numbers, at)
    this.buffer.addUpdateRange(at, numbers.length)
    this.buffer.needsUpdate = true
  }

  /** Hands over who stands in the light of movers, one number of four each */
  showPeople({ numbers, count }: { numbers: Float32Array; count: number }) {
    this.peopleCount.value = count
    if (count === 0) return
    const at = (this.grid.movers + config.movers.lights * moverRows) * 4
    this.buffer.array.set(numbers, at)
    this.buffer.addUpdateRange(at, numbers.length)
    this.buffer.needsUpdate = true
  }

  /** Metres from a spot to the first house in a direction over the ground, as far as is asked; what starts at some height above the ground passes above lower roofs */
  findFreeWay({ x, z, height, way, most }: { x: number; z: number; height: number; way: [number, number]; most: number }) {
    const { heights, columns, rows } = this.roofs
    for (let gone = 0; gone < most; gone += roofCell * 0.7) {
      const column = Math.floor((x + this.grid.halfX + way[0] * gone) / roofCell)
      const row = Math.floor((z + this.grid.halfZ + way[1] * gone) / roofCell)
      if (column < 0 || row < 0 || column >= columns || row >= rows) return most
      if (heights[row * columns + column] > Math.max(height, leastRoof)) return gone
    }
    return most
  }

  /** Light of the street lamps on the ground around a spot, 0 between them */
  lightAt({ x, z }: Vector3) {
    const { grid: { columns, rows, halfX, halfZ, start }, buffer: { array }, streetCount } = this
    const column = MathUtils.clamp(Math.floor((x + halfX) / cell), 0, columns - 1)
    const row = MathUtils.clamp(Math.floor((z + halfZ) / cell), 0, rows - 1)
    const at = (start + row * columns + column) * 4
    return unpackLamps(array.subarray(at, at + 4)).reduce((sum, lamp) => {
      if (lamp >= streetCount) return sum
      const [lampX, , lampZ, radius, , green] = array.subarray(lamp * 8)
      const distance = Math.hypot(lampX - x, lampZ - z)
      return sum + (green * roadLamp * Math.max(1 - distance / radius, 0)) / (distance ** 2 + usualHeight ** 2)
    }, 0)
  }

  /** Red and blue light of street lamps and of the lamps above doors on the level ground of every cell; green always lies between the two */
  measureGround(entrances: Entrance[]) {
    const { grid: { columns, rows, halfX, halfZ, start }, buffer: { array }, streetCount } = this
    const [red, blue] = [new Float32Array(columns * rows), new Float32Array(columns * rows)]
    for (let i = 0; i < columns * rows; i++) {
      const [x, z] = [((i % columns) + 0.5) * cell - halfX, (Math.floor(i / columns) + 0.5) * cell - halfZ]
      for (const lamp of unpackLamps(array.subarray((start + i) * 4, (start + i) * 4 + 4))) {
        if (lamp >= streetCount) continue
        const [lampX, , lampZ, radius, r, , b, height] = array.subarray(lamp * 8, lamp * 8 + 8)
        const light = roadLamp * lightOnGround({ power: 1, height, radius, distance: Math.hypot(lampX - x, lampZ - z) })
        red[i] += r * light
        blue[i] += b * light
      }
    }
    for (const entrance of entrances) addEntrance({ grid: this.grid, entrance, red, blue })
    return { red, blue }
  }

  /** Call once before the first picture; plan comes from planLamps */
  place({ plan: { data, grid, posts, roofs, streetCount }, environment }: { plan: LampPlan; environment: Environment }) {
    this.environment = environment
    this.streetCount = streetCount
    this.posts = posts
    this.roofs = roofs
    this.grid = { ...grid, movers: data.length / 4 }
    const numbers = new Float32Array(data.length + (config.movers.lights * moverRows + config.movers.mostPeople) * 4)
    numbers.set(data)
    this.buffer = new StorageBufferAttribute(numbers, 4)
  }
}

/** Adds the light of one lamp above a door to the cells within its radius */
function addEntrance({ grid: { columns, rows, halfX, halfZ }, entrance: { x, z, height, colour }, red, blue }: { grid: StreetLamps['grid']; entrance: Entrance; red: Float32Array; blue: Float32Array }) {
  const { entrancePower, entranceRadius } = config.lamps
  const [column, row, reach] = [(x + halfX) / cell - 0.5, (z + halfZ) / cell - 0.5, entranceRadius / cell]
  for (let r = Math.max(Math.ceil(row - reach), 0); r <= Math.min(row + reach, rows - 1); r++) {
    for (let c = Math.max(Math.ceil(column - reach), 0); c <= Math.min(column + reach, columns - 1); c++) {
      const distance = Math.hypot(c - column, r - row) * cell
      const light = roadLamp * lightOnGround({ power: entrancePower, height, radius: entranceRadius, distance })
      red[r * columns + c] += colour.r * light
      blue[r * columns + c] += colour.b * light
    }
  }
}

/** Light of a lamp on level ground at a distance from its foot, for 1 at a power and a height of 1 */
function lightOnGround({ power, height, radius, distance }: Record<'power' | 'height' | 'radius' | 'distance', number>) {
  const ray = Math.hypot(distance, height)
  return (power * height * lampGainAt({ down: height / ray, distance: ray, radius })) / ray ** 3
}
