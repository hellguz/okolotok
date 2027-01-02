import { Euler, MathUtils, type PerspectiveCamera } from 'three/webgpu'
import { config } from '../config'
import type { Area, Point2 } from '../world/area'
import { findPassageCorners } from '../world/find-passage-corners'
import { floorHeight } from '../world/floor-height'
import { isInside } from '../world/is-inside'
import { findWayOff, type SolidBox } from './find-way-off'

/** Where somebody stands or flies, and where they look */
export interface Place { position: [number, number, number]; look: Point2; isFlying: boolean }

/** Stops a walker whose body is between low and high; without them at any height */
interface Wall { a: Point2; b: Point2; low: number; high: number }

/** Metres; only the walls and trunks of the cells around a walker are checked, so small cells are fast */
const wallCell = 4
/** Everything on a barrier is this much higher than its foot, or a walker could step over a low one */
const barrierHeight = 2
/** Longest move between two collision checks, shorter than the walker is wide */
const longestStep = 0.2
/** Metres kept between a walker and walls or trams, on top of the walker's own width */
const wallGap = 0.15
/** Metres between the rails and the roof of a tram, and metres of climbing that still count as level with it */
const tramHeight = { top: 3.4, foot: 0.3 }
/** Radians the view turns for every pixel the mouse is dragged */
const dragSpeed = 0.003
const neighbours = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]]
const movementKeys: Record<string, Point2> = {
  KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0],
}

/** First-person walking, stopped by buildings, trunks and the given footprints; F toggles free flight */
export class Walker {
  private camera: PerspectiveCamera
  private element: HTMLElement
  private area: Area
  private moving: { write(out: SolidBox[]): void }
  /** Outlines nobody can stand in, a building with a yard has several */
  private solids: Point2[][][]
  /** Smallest x and z, then largest x and z of each of the solids */
  private bounds: number[][]
  /** Ways through buildings, reaching a little past the walls */
  private passages: Point2[][]
  private keys = new Set<string>()
  private walls = new Map<string, Wall[]>()
  private trunks = new Map<string, Point2[]>()
  private look = new Euler(0, 0, 0, 'YXZ')
  private speed: Point2 = [0, 0]
  /** The viewpoint visited last, counted from 0 */
  private view = 0
  /** Touch stick, sideways and forward, up to 1 */
  private stick: Point2 = [0, 0]
  private stride = 0
  private isFlying = false
  /** The pointer whose left button is held to look around */
  private dragging: number | undefined = undefined
  private hasStarted = false
  /** Trams where they are in this picture */
  private trams: SolidBox[] = []

  /** solids are the trams, which move */
  constructor({ camera, element, area, footprints, solids }: { camera: PerspectiveCamera; element: HTMLElement; area: Area; footprints: Point2[][]; solids: { write(out: SolidBox[]): void } }) {
    this.camera = camera
    this.element = element
    this.area = area
    this.moving = solids
    this.solids = [...area.buildings.map(({ rings }) => rings.map(({ points }) => points)), ...footprints.map((points) => [points]), ...area.street.solids.map((points) => [points])]
    this.bounds = this.solids.map(findBounds)
    this.passages = area.passages.map((passage) => lengthen(findPassageCorners({ area, passage })))
    this.indexObstacles()
  }

  /** Attach input listeners; onStart runs once when somebody first looks around or walks. Returns the cleanup function */
  connect({ onStart }: { onStart: () => void }) {
    const controller = new AbortController()
    const { signal } = controller
    // the pointer stays visible and free, so the settings are always one click away; fingers have their own controls
    this.element.addEventListener('pointerdown', (event) => this.startDrag({ event, onStart }), { signal })
    this.element.addEventListener('pointermove', (event) => this.drag(event), { signal })
    this.element.addEventListener('lostpointercapture', (event) => this.endDrag(event), { signal })
    window.addEventListener('keydown', (event) => this.onKeyDown({ event, onStart }), { signal })
    window.addEventListener('keyup', (event) => this.keys.delete(event.code), { signal })
    window.addEventListener('blur', () => this.keys.clear(), { signal })
    return () => controller.abort()
  }

  /** Walk with the touch stick; pushed all the way it runs */
  steer(stick: Point2) {
    this.stick = stick
  }

  /** Turn the view by angles in radians */
  turn({ yaw, pitch }: { yaw: number; pitch: number }) {
    this.look.y += yaw
    this.look.x = MathUtils.clamp(this.look.x + pitch, -1.5, 1.5)
    this.camera.quaternion.setFromEuler(this.look)
  }

  /** On to the next viewpoint, after the last one to the first */
  goToNextView() {
    this.goToView((this.view + 1) % config.views.length)
  }

  goToView(index: number) {
    const view = config.views[index]
    if (!view) throw new Error(`There is no view ${index + 1}`)
    this.view = index
    this.stand(view)
  }

  /** Where a visit begins; the next viewpoint after it is the first */
  goToStart() {
    this.view = -1
    this.stand(config.start.place)
  }

  /** Whether the visitor is on the ground, so that trams brake for them */
  get isOnFoot() {
    return !this.isFlying
  }

  get place(): Place {
    return { position: this.camera.position.toArray(), look: [this.look.x, this.look.y], isFlying: this.isFlying }
  }

  goToPlace({ position, look: [pitch, yaw], isFlying }: Place) {
    this.speed = [0, 0]
    this.isFlying = isFlying
    this.camera.position.fromArray(position)
    this.look.set(pitch, yaw, 0)
    this.camera.quaternion.setFromEuler(this.look)
  }

  update(delta: number) {
    this.moving.write(this.trams)
    const [side, forward] = this.readInput()
    const isRunning = this.keys.has('ShiftLeft') || this.keys.has('ShiftRight') || Math.hypot(...this.stick) > 0.97
    const pace = (isRunning ? config.player.runSpeed : config.player.walkSpeed) * (this.isFlying ? 5 : 1)
    const ease = 1 - Math.exp(-delta * 10)
    const { x: pitch, y: yaw } = this.look
    this.speed[0] += ((side * Math.cos(yaw) - forward * Math.sin(yaw)) * pace - this.speed[0]) * ease
    this.speed[1] += ((-side * Math.sin(yaw) - forward * Math.cos(yaw)) * pace - this.speed[1]) * ease
    const { position } = this.camera
    const { halfX, halfZ } = this.area
    const limits = this.isFlying ? [halfX, halfZ] : [this.area.walk.x, this.area.walk.z]
    const move: Point2 = [this.speed[0] * delta, this.speed[1] * delta]
    const [x, z] = this.isFlying ? [position.x + move[0], position.z + move[1]] : this.walk({ from: [position.x, position.z], move, feet: position.y - config.player.eyeHeight })
    position.x = MathUtils.clamp(x, -limits[0], limits[0])
    position.z = MathUtils.clamp(z, -limits[1], limits[1])
    const floor = this.floor(position.x, position.z)
    if (this.isFlying) {
      position.y = Math.max(position.y + Math.sin(pitch) * forward * pace * delta, floor)
      return
    }
    const travelled = Math.hypot(this.speed[0], this.speed[1])
    this.stride += travelled * delta
    const bob = Math.sin(this.stride * 4.4) * 0.018 * Math.min(travelled, 1)
    position.y += (floor + bob - position.y) * (1 - Math.exp(-delta * 14))
  }

  /** On viewpoints without an angle walkers look up a little */
  private stand({ from: [x, z], to, up, pitch = 0.06 }: typeof config.views[number] & { pitch?: number }) {
    this.speed = [0, 0]
    this.isFlying = up > 0
    this.camera.position.set(x, this.floor(x, z, Infinity) + up, z)
    const [dx, dz] = [to[0] - x, to[1] - z]
    this.look.set(up > 0 ? -Math.atan2(up, Math.hypot(dx, dz)) : pitch, Math.atan2(-dx, -dz), 0)
    this.camera.quaternion.setFromEuler(this.look)
  }

  /** Eye height above the ground or the bridge that the feet can reach from where they are */
  private floor(x: number, z: number, feet = this.camera.position.y - config.player.eyeHeight) {
    return floorHeight({ area: this.area, x, z, feet }) + config.player.eyeHeight
  }

  private readInput(): Point2 {
    let [x, y] = this.stick
    for (const key of this.keys) {
      x += movementKeys[key]?.[0] ?? 0
      y += movementKeys[key]?.[1] ?? 0
    }
    const length = Math.max(Math.hypot(x, y), 1)
    return [x / length, y / length]
  }

  private startDrag({ event, onStart }: { event: PointerEvent; onStart: () => void }) {
    if (event.pointerType !== 'mouse' || event.button !== 0) return
    this.dragging = event.pointerId
    // goes on turning when the pointer leaves the window
    this.element.setPointerCapture(event.pointerId)
    this.element.style.cursor = 'grabbing'
    this.start(onStart)
  }

  private drag({ pointerId, movementX, movementY }: PointerEvent) {
    if (pointerId === this.dragging) this.turn({ yaw: -movementX * dragSpeed, pitch: -movementY * dragSpeed })
  }

  private endDrag({ pointerId }: PointerEvent) {
    if (pointerId !== this.dragging) return
    this.dragging = undefined
    this.element.style.cursor = ''
  }

  private start(onStart: () => void) {
    if (this.hasStarted) return
    this.hasStarted = true
    onStart()
  }

  private onKeyDown({ event, onStart }: { event: KeyboardEvent; onStart: () => void }) {
    if (movementKeys[event.code]) this.start(onStart)
    const view = Number(event.key)
    if (view >= 1 && view <= config.views.length) this.goToView(view - 1)
    if (event.code === 'KeyF' && !event.repeat) this.toggleFlight()
    this.keys.add(event.code)
  }

  private indexObstacles() {
    this.solids.forEach((rings, building) => {
      rings.forEach((points, ring) => {
        points.forEach((a, edge) => {
          const gaps = this.area.passages.filter((passage) => passage.building === building).flatMap(({ ends }) => ends.filter((end) => end.ring === ring && end.edge === edge).map(({ at }) => at))
          for (const wall of splitWall({ wall: unlimited(a, points[(edge + 1) % points.length]), gaps })) this.addWall(wall)
        })
      })
    })
    for (const passage of this.area.passages) {
      const [a, b, c, d] = findPassageCorners({ area: this.area, passage })
      this.addWall(unlimited(b, c))
      this.addWall(unlimited(d, a))
    }
    const { barriers, screens, ledges = [], masonry } = this.area.street
    for (const line of screens) line.slice(1).forEach((b, i) => this.addWall(unlimited(line[i], b)))
    for (const line of ledges) {
      line.slice(1).forEach(([x, z, top], i) => {
        const [fromX, fromZ, fromTop] = line[i]
        this.addWall({ a: [fromX, fromZ], b: [x, z], low: -Infinity, high: Math.min(top, fromTop) })
      })
    }
    for (const { kind, points, onDeck } of barriers) {
      // low enough to step over
      if (kind === 'bed-kerb' || kind === 'white-kerb') continue
      const feet = points.map(([x, z]) => floorHeight({ area: this.area, x, z, feet: onDeck ? Infinity : -Infinity }))
      points.slice(1).forEach((b, i) => this.addWall({ a: points[i], b, low: Math.min(feet[i], feet[i + 1]), high: Math.max(feet[i], feet[i + 1]) + barrierHeight }))
    }
    for (const { points, height } of this.area.street.clippedHedges ?? []) {
      const feet = points.map(([x, z]) => floorHeight({ area: this.area, x, z, feet: -Infinity }))
      points.slice(1).forEach((b, i) => this.addWall({ a: points[i], b, low: Math.min(feet[i], feet[i + 1]), high: Math.max(feet[i], feet[i + 1]) + height }))
    }
    for (const wall of masonry) {
      wall.slice(1).forEach(([x, z, foot, top], i) => {
        const [fromX, fromZ, fromFoot, fromTop] = wall[i]
        this.addWall({ a: [fromX, fromZ], b: [x, z], low: Math.min(foot, fromFoot), high: Math.min(top, fromTop) })
      })
    }
    for (const [x, z] of this.area.street.columns) this.addTrunk(x, z)
    for (const [x, z, , , isOnBridge] of this.area.lamps) {
      const foot = floorHeight({ area: this.area, x, z, feet: isOnBridge ? Infinity : -Infinity })
      this.addWall({ a: [x, z], b: [x, z], low: foot, high: foot + barrierHeight })
    }
    for (const [name, x, z] of this.area.trees) {
      if (name === 'shrub') continue
      this.addTrunk(x, z)
    }
  }

  private addTrunk(x: number, z: number) {
    const key = cellKey(x, z)
    this.trunks.set(key, [...(this.trunks.get(key) ?? []), [x, z]])
  }

  private addWall(wall: Wall) {
    const steps = Math.ceil(Math.hypot(wall.b[0] - wall.a[0], wall.b[1] - wall.a[1]) / (wallCell / 2))
    const keys = new Set<string>()
    for (let i = 0; i <= steps; i++) {
      const t = steps === 0 ? 0 : i / steps
      keys.add(cellKey(wall.a[0] + (wall.b[0] - wall.a[0]) * t, wall.a[1] + (wall.b[1] - wall.a[1]) * t))
    }
    for (const key of keys) this.walls.set(key, [...(this.walls.get(key) ?? []), wall])
  }

  private toggleFlight() {
    this.isFlying = !this.isFlying
    const { position } = this.camera
    if (this.isFlying || !this.isInSolid([position.x, position.z])) return
    // landing on a roof would end inside the building, so step out through the nearest wall
    const [x, z] = this.nearestWayOut([position.x, position.z])
    position.x = x
    position.z = z
    this.speed = [0, 0]
  }

  private isInSolid(spot: Point2) {
    if (this.passages.some((corners) => isInside(spot, corners))) return false
    const [x, z] = spot
    return this.solids.some((rings, i) => {
      const [minX, minZ, maxX, maxZ] = this.bounds[i]
      return x >= minX && x <= maxX && z >= minZ && z <= maxZ && isInRings(spot, rings)
    })
  }

  private nearestWayOut([x, z]: Point2): Point2 {
    const exits = [...this.walls.values()].flat().flatMap(({ a, b }) => {
      const [px, pz] = nearestOnWall([x, z], unlimited(a, b))
      const length = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
      const [nx, nz] = [(b[1] - a[1]) / length, (a[0] - b[0]) / length]
      const sides: Point2[] = [[px + nx, pz + nz], [px - nx, pz - nz]]
      return sides.map((exit) => ({ exit, distance: Math.hypot(exit[0] - x, exit[1] - z) }))
    })
    const free = exits.sort((a, b) => a.distance - b.distance).find(({ exit }) => !this.isInSolid(exit) && this.pushOut(exit))
    if (!free) throw new Error('No free ground around this spot')
    return free.exit
  }

  private walk({ from: [x, z], move: [dx, dz], feet }: { from: Point2; move: Point2; feet: number }): Point2 {
    const steps = Math.max(Math.ceil(Math.hypot(dx, dz) / longestStep), 1)
    let spot: Point2 = [x, z]
    for (let i = 0; i < steps; i++) {
      const wanted: Point2 = [spot[0] + dx / steps, spot[1] + dz / steps]
      const free = this.pushOut(wanted, feet) ?? this.slipAway({ spot, wanted, feet })
      // wedged into a corner: stay, instead of being squeezed through the wall
      if (!free) return spot
      spot = free
    }
    return spot
  }

  /** Between a tram and a wall there may be no free place left; then walkers may still go wherever they get no deeper into the tram */
  private slipAway({ spot, wanted, feet }: { spot: Point2; wanted: Point2; feet: number }) {
    const before = this.depthInTrams(spot, feet)
    if (before === 0) return null
    const free = this.pushOut(wanted, feet, [])
    return free && this.depthInTrams(free, feet) <= before + 0.001 ? free : null
  }

  private depthInTrams(spot: Point2, feet: number) {
    let depth = 0
    for (const box of this.trams) if (isLevelWith(box, feet)) depth = Math.max(depth, findWayOff({ box, spot, margin: config.player.radius + wallGap })?.metres ?? 0)
    return depth
  }

  /** Free place next to a spot that may touch walls, trunks and trams; null when there is none */
  private pushOut(spot: Point2, feet = floorHeight({ area: this.area, x: spot[0], z: spot[1] }), trams = this.trams): Point2 | null {
    for (let pass = 0; pass < 24; pass++) {
      const { free, pushed } = this.pushOnce(spot, feet, trams)
      // the sum counts, as two walls of a narrow gap push back and forth without moving anyone
      if (pushed < 0.002) return free
      spot = free
    }
    return null
  }

  /** Step away from everything that is too close, and the metres this took in total */
  private pushOnce([x, z]: Point2, feet: number, trams: SolidBox[]): { free: Point2; pushed: number } {
    const { radius } = config.player
    let free: Point2 = [x, z]
    let pushed = 0
    for (const box of trams) {
      const way = isLevelWith(box, feet) ? findWayOff({ box, spot: free, margin: radius + wallGap }) : undefined
      if (!way) continue
      // in short steps, so that the walls below can hold walkers on their side
      const metres = Math.min(way.metres, longestStep)
      pushed += metres
      free = [free[0] + way.x * metres, free[1] + way.z * metres]
    }
    for (const [cx, cz] of neighbours) {
      const key = cellKey(x + cx * wallCell, z + cz * wallCell)
      const walls = this.walls.get(key) ?? []
      const trunks = this.trunks.get(key) ?? []
      for (let i = 0; i < walls.length + trunks.length; i++) {
        const isWall = i < walls.length
        // bridges carry walkers past what stands below them, and the other way round
        if (isWall && (feet > walls[i].high - 0.3 || feet + config.player.eyeHeight < walls[i].low)) continue
        const from = isWall ? nearestOnWall(free, walls[i]) : trunks[i - walls.length]
        const next = pushAway(free, from, radius + (isWall ? wallGap : 0.2))
        pushed += Math.hypot(next[0] - free[0], next[1] - free[1])
        free = next
      }
    }
    return { free, pushed }
  }
}

/** Parts of a wall that remain between openings given in metres from its start */
function splitWall({ wall: { a, b }, gaps }: { wall: Wall; gaps: Point2[] }): Wall[] {
  if (!gaps.length) return [unlimited(a, b)]
  const length = Math.hypot(b[0] - a[0], b[1] - a[1])
  const stops = [0, ...gaps.sort((p, q) => p[0] - q[0]).flat(), length].map((at): Point2 => [a[0] + ((b[0] - a[0]) * at) / length, a[1] + ((b[1] - a[1]) * at) / length])
  return Array.from({ length: stops.length / 2 }, (_, i) => unlimited(stops[i * 2], stops[i * 2 + 1]))
}

/** Inside the outline but not in a yard */
function isInRings(spot: Point2, rings: Point2[][]) {
  return rings.filter((points) => isInside(spot, points)).length % 2 === 1
}

/** Bridges carry walkers past trams below them, and the other way round */
function isLevelWith({ y }: SolidBox, feet: number) {
  return feet < y + tramHeight.top && feet + config.player.eyeHeight > y - tramHeight.foot
}

function findBounds(rings: Point2[][]) {
  const xs = rings.flatMap((points) => points.map(([x]) => x))
  const zs = rings.flatMap((points) => points.map(([, z]) => z))
  return [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)]
}

function unlimited(a: Point2, b: Point2): Wall {
  return { a, b, low: -Infinity, high: Infinity }
}

/** Passage corners moved out by 0.3 m at both ends, so that its thresholds count as free */
function lengthen([a, b, c, d]: Point2[]): Point2[] {
  return [extend(d, a), extend(c, b), extend(b, c), extend(a, d)]
}

function extend(from: Point2, to: Point2): Point2 {
  const [dx, dz] = [to[0] - from[0], to[1] - from[1]]
  const share = 1 + 0.3 / Math.hypot(dx, dz)
  return [from[0] + dx * share, from[1] + dz * share]
}

function nearestOnWall([x, z]: Point2, { a, b }: Wall): Point2 {
  const [dx, dz] = [b[0] - a[0], b[1] - a[1]]
  const t = MathUtils.clamp(((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz || 1), 0, 1)
  return [a[0] + dx * t, a[1] + dz * t]
}

function pushAway(p: Point2, from: Point2, distance: number): Point2 {
  const [dx, dz] = [p[0] - from[0], p[1] - from[1]]
  const length = Math.hypot(dx, dz)
  if (length >= distance || length === 0) return p
  return [from[0] + (dx / length) * distance, from[1] + (dz / length) * distance]
}

function cellKey(x: number, z: number) {
  return `${Math.floor(x / wallCell)},${Math.floor(z / wallCell)}`
}
