import { Box3, Frustum, Group, Matrix4, Mesh, MathUtils, Vector3, type MeshStandardNodeMaterial, type Object3D, type PerspectiveCamera } from 'three/webgpu'
import type { Sight } from '../culling/sight'
import { TownMesh } from '../culling/town-mesh'
import type { Environment } from '../environment/environment'
import { reportProblem } from '../report-problem'
import type { Area } from '../world/area'
import { floorHeight } from '../world/floor-height'
import { groundHeight } from '../world/ground-height'
import type { CarSpot } from './car-spot'
import { copyStores } from './copy-stores'
import { createCapGeometry } from './create-cap-geometry'
import { capLift, capReach, createCapMaterial, type GroundMasks } from './create-cap-material'
import { findLedgeSnow } from './find-ledge-snow'
import { topSize } from './find-narrow-tops'
import { findLedges, readTops, type Around, type Ledge } from './find-ledges'
import { findNearWalls } from './find-near-walls'
import { GroundSnow } from './ground-snow'
import { GroundSnowMaker } from './ground-snow-maker'
import { hasNewDepth } from './has-new-depth'
import { joinLedges } from './join-ledges'
import { leanOnWall } from './lean-on-wall'
import { leaveOutTwins } from './leave-out-twins'
import { listWalls, type Wall } from './list-walls'
import { moveFromWalls } from './move-from-walls'
import type { LedgeSnow, OpenLedge } from './ledge-snow'
import { nextTurn } from './next-turn'
import type { PlannedSnow } from './plan-snow'
import { roundLedgeSnow } from './round-ledge-snow'
import type { LyingSnow, SnowPlan, SnowSheet } from './snow-sheet'
import type { SnowHeights } from './snow-heights'
import type { Steps } from './steps'
import { usualSnow } from './usual-snow'
import type { WeatherStores } from './weather-stores'
import { workOn } from './work-on'

/** Metres across a cell */
const cellSize = 20
/** Metres that a cell in the picture counts as nearer than one outside it: more than any cell is away */
const inPicture = 1000
/** Milliseconds per picture for looking for ledges, for cells that are not within reach yet, for ones that are but that nobody looks at, and for the others, and the most on slow machines for those of them that are in the picture; while the page loads, the ones after which it may answer */
const patience = { ledges: 3, far: 2, unseen: 3, near: 8, most: 60, loading: 40 }
/** Milliseconds within which a picture comes in time, and by how many more per picture the work that nobody sees grows while they do, up to that for near cells */
const spare = { inTime: 20, more: 0.5 }
/** Metres beyond the farthest snow that is seen at which its cells are made, enough for somebody who runs */
const ahead = 14
/** Metres to every side within which ledges are looked for first while the page loads: all that the cells within reach of a walker need who goes no farther than ahead */
const firstLook = 100
/** Ledges looked at in one step */
const ledgesPerStep = 16
/** Metres above the ground up to which trams sweep snow off things */
const low = 0.6
/** Metres: narrowest piece of the floor of a bridge, wider than a step or a kerb, and how exactly it lies at the height of the floor */
const floor = { width: 1.2, level: 0.05 }

/** Share of the snow that is left where other cars or people went, and the most metres */
const flattened = { share: 0.45, most: 0.12 }
/** Metres from the middle of a cell within which snow is looked up, along the way of a car as well */
const lookedUp = 30
/** Corners of triangles looked through in one go, a multiple of three */
const partSize = 30000
/** Tops of a town that are read in one go */
const topsPerPart = 2000
const noTops = new Float32Array(0)

/** The snow of a cell, the stores that it was made for, whether the chip has it and the snow on its ground for feet */
interface Cell { mesh: Mesh | undefined; made: WeatherStores; isDrawn: boolean; surface: SnowHeights | undefined }

interface SnowCapsOptions { environment: Environment; masks: GroundMasks; area: Area; weather: { readonly stores: WeatherStores }; roots: Object3D[]; planSnow: () => PlannedSnow; /** Brings the tops that a town does not have from the start */ loadTops?: () => Promise<void> }

interface LoadingOptions { camera: PerspectiveCamera; tell: (text: string) => void }

interface Point { x: number; z: number }

/** Triangles of a mesh, or tops of a town, that are still to be looked through for ledges */
type Part = { mesh: Mesh; start: number; end: number } | { town: TownMesh; start: number; end: number }

/** Snow with a real thickness on sills, rails, benches, signs and cars, along kerbs, walls and fences and around trunks near the walker, and deep snow on the ground. Nothing is made before the first snow, and a cell is made again when its snow has changed */
export class SnowCaps extends Group {
  private environment: Environment
  private masks: GroundMasks
  private area: Area
  private weather: SnowCapsOptions['weather']
  private ground: GroundSnow | undefined
  private maker: GroundSnowMaker | undefined
  /** What all cells are made for, so that they fit together, and the sheets and the snow that several of them need */
  private now: WeatherStores | undefined
  private sheets = new Map<SnowPlan, SnowSheet | undefined>()
  private lying = new Map<string, LyingSnow>()
  /** The work on one cell, over several pictures; only one at a time, as cells share their scratch arrays */
  private begun: Steps<void> | undefined
  /** When the last picture was, and milliseconds from it to this one */
  private last = performance.now()
  private passed = 0
  private waiting: Part[] = []
  /** While the page loads, the parts still to be looked through for the ledges around its first place, and that place */
  private waitingNear: Part[] = []
  private known: Around | undefined
  private seen = new Map<unknown, Uint8Array>()
  private ledges = new Map<string, Ledge[]>()
  private open = new Map<string, OpenLedge[]>()
  private plans = new Map<string, SnowPlan[]>()
  private traces: PlannedSnow['traces'] | undefined
  private walls: Wall[] = []
  private planSnow: () => PlannedSnow
  private loadTops: () => Promise<void>
  private topsLoading: Promise<void> | undefined
  private hasTops = false
  /** Towns whose tops are still to be read */
  private towns: TownMesh[] = []
  private cells = new Map<string, Cell>()
  private roots: Object3D[]
  /** Cells within sight that are missing or out of date, not known before the first look, how many of them are in the picture, and whether one waits for its first picture */
  private missing = Infinity
  private missingInPicture = 0
  private isHolding = false
  /** Milliseconds for what nobody sees: more while pictures come in time, so that little is left to do when somebody turns around */
  private unseen = patience.unseen
  private readonly box = { west: 0, east: 0, bottom: heights[0], top: heights[1], north: 0, south: 0 }
  private material: MeshStandardNodeMaterial | undefined

  constructor({ environment, masks, area, weather, roots, planSnow, loadTops }: SnowCapsOptions) {
    super()
    this.environment = environment
    this.masks = masks
    this.roots = roots
    this.area = area
    this.weather = weather
    this.planSnow = planSnow
    this.hasTops = loadTops === undefined
    this.loadTops = loadTops ?? (async () => undefined)
  }

  /** Makes everything around a place at once, for pictures */
  finish(position: Vector3) {
    do this.advance({ position, cells: Infinity })
    while (!this.isReady)
  }

  /** Makes the first piece of what a camera sees while the page loads, so that its material can be prepared, if there is any snow; tell hears what is being done */
  async begin({ camera, tell }: LoadingOptions) {
    this.followWeather()
    if (!this.visible) return
    await this.bringTops()
    if (!this.material) this.start()
    const { x, z } = camera.position
    this.known = { x, z, reach: firstLook }
    this.waitingNear = [...this.waiting]
    while (this.waitingNear.length > 0) {
      this.search({ parts: this.waitingNear, milliseconds: patience.loading, around: this.known })
      tell(`places where snow lies, ${this.waitingNear.length} to look through`)
      await nextTurn()
    }
    await this.fillView({ camera, tell, isEnough: () => this.children.length > 0 })
  }

  /** Makes the rest of what the camera sees, in turns between which the page can answer; what is behind it follows once the page runs */
  async prepare({ camera, tell }: LoadingOptions) {
    if (this.visible) await this.fillView({ camera, tell, isEnough: () => false })
  }

  private async fillView({ camera, tell, isEnough }: LoadingOptions & { isEnough: () => boolean }) {
    const view = findView(camera)
    const position = camera.position.clone()
    do {
      this.fill({ position, milliseconds: patience.loading, view })
      tell(`snow, pieces to go: ${this.missing}`)
      await nextTurn()
    } while ((this.isMaking || this.isHolding) && !isEnough())
  }

  /** Whether all snow within sight is there */
  get isReady() {
    if (!this.visible) return true
    if (!this.now || this.waiting.length > 0 || this.isMaking || this.isHolding) return false
    return !hasNewDepth({ before: this.now, now: this.weather.stores })
  }

  /** Call once per picture; sight tells what is in the picture, which is made first and in a hurry */
  update({ position, sight }: { position: Vector3; sight: Pick<Sight, 'framesCell'> }) {
    const now = performance.now()
    this.passed = now - this.last
    this.last = now
    this.advance({ position, cells: undefined, sight })
  }

  /** Goes on for some milliseconds; without a number for the cells, as many as the picture can spare */
  private advance({ position, cells, sight }: { position: Vector3; cells: number | undefined; sight?: Pick<Sight, 'framesCell'> }) {
    this.followWeather()
    if (!this.visible) return
    if (!this.hasTops) return void this.bringTops()
    if (!this.material) this.start()
    const isKnown = this.waiting.length === 0 || this.knowsAround(position)
    if (isKnown) this.fill({ position, milliseconds: cells, sight })
    if (this.waiting.length > 0 && !(isKnown && this.isMaking)) this.search({ parts: this.waiting, milliseconds: patience.ledges })
  }

  /** Without them snow still lies on everything but the houses */
  private bringTops() {
    return this.topsLoading ??= this.loadTops().catch((error: unknown) => reportProblem(`snow: ${String(error)}`)).then(() => { this.hasTops = true })
  }

  private followWeather() {
    const { depths, slid, bank } = this.weather.stores
    this.visible = Math.max(bank, ...Object.values(depths), ...Object.values(slid)) > 0
  }

  /** Whether all ledges were found that the cells around a place need, though not yet those of the whole area */
  private knowsAround({ x, z }: Vector3) {
    return this.known !== undefined && Math.hypot(x - this.known.x, z - this.known.z) < ahead
  }

  private start() {
    this.ground = new GroundSnow(this.masks)
    this.material = createCapMaterial({ environment: this.environment, masks: this.masks })
    const { plans, tops, traces, trunks } = this.planSnow()
    this.traces = traces
    this.walls = listWalls(this.area)
    this.maker = new GroundSnowMaker({ area: this.area, walls: this.walls, trunks })
    for (const plan of plans) addTo({ cells: this.plans, x: plan.x, z: plan.z, item: plan })
    for (const ledge of tops) addTo({ cells: this.ledges, x: ledge[0].x, z: ledge[0].z, item: ledge })
    for (const root of this.roots) for (const source of findSources(root)) {
      if (source instanceof TownMesh) {
        source.updateWorldMatrix(true, false)
        this.towns.push(source)
        for (let start = 0; start < source.tops.length / topSize; start += topsPerPart) this.waiting.push({ town: source, start, end: start + topsPerPart })
        continue
      }
      const count = source.geometry.index?.count ?? 0
      for (let start = 0; start < count; start += partSize) this.waiting.push({ mesh: source, start, end: start + partSize })
    }
  }

  private get isMaking() {
    return this.missing > 0
  }

  private search({ parts, milliseconds, around }: { parts: Part[]; milliseconds: number; around?: Around }) {
    const started = performance.now()
    while (parts.length > 0 && performance.now() - started < milliseconds) {
      const part = parts.pop()
      if (!part) continue
      const found = (ledge: Ledge) => addTo({ cells: this.ledges, x: ledge[0].x, z: ledge[0].z, item: ledge })
      if ('town' in part) readTops({ ...part, seen: this.seen, around, found })
      else findLedges({ ...part, seen: this.seen, around, found })
    }
    if (this.waiting.length > 0) return
    this.seen.clear()
    // they are ledges now
    for (const town of this.towns.splice(0)) town.tops = noTops
  }

  /** Shows the cells within sight and works on the nearest one that is missing or out of date; with view, only on those in it; with sight, on those in the picture before the others */
  private fill({ position, milliseconds, view, sight }: { position: Vector3; milliseconds: number | undefined; view?: Frustum; sight?: Pick<Sight, 'framesCell'> }) {
    for (const { mesh } of this.cells.values()) if (mesh) mesh.visible = false
    const [left, top] = [Math.floor(position.x / cellSize), Math.floor(position.z / cellSize)]
    const stores = this.findStores()
    this.missing = 0
    this.missingInPicture = 0
    this.isHolding = false
    let [next, nearest, hasFirst] = ['', Infinity, false]
    for (const [i, j] of around) {
      const [x, z] = [left + i, top + j]
      const away = findAway({ position, x, z })
      if (away >= capReach.far + ahead) continue
      const key = findKey({ x, z })
      const cell = this.cells.get(key)
      const isNear = away < capReach.far
      if (cell?.mesh && isNear) {
        // the chip gets one new shape per picture
        const isHeld = !cell.isDrawn && hasFirst
        hasFirst ||= !cell.isDrawn
        cell.mesh.visible = !isHeld
        cell.isDrawn ||= !isHeld
        this.isHolding ||= isHeld
      }
      if (view && !view.intersectsBox(findBox({ x, z }))) continue
      if (cell?.made === stores || (!this.ledges.has(key) && !this.plans.has(key) && !this.isInside({ x, z }))) continue
      if (isNear) this.missing++
      // what is in the picture counts as nearer than everything else
      const isInPicture = isNear && sight !== undefined && this.isInPicture({ x, z, sight })
      if (isInPicture) this.missingInPicture++
      const rank = isInPicture ? away - inPicture : away
      if (rank >= nearest) continue
      next = key
      nearest = rank
    }
    // work that is asked for by the millisecond is for what is within sight
    if (!next || (milliseconds !== undefined && !this.isMaking)) return
    this.begun ??= this.make({ key: next, stores })
    if (workOn({ steps: this.begun, patience: milliseconds ?? this.findPatience() })) this.begun = undefined
  }

  /** Milliseconds for this picture: few for what is still out of reach, more for what should be there, and a fair share where pictures are slow anyway, but only for what is in the picture: behind the eye nobody misses the snow, and a picture that took long for another reason would take longer still */
  private findPatience() {
    if (!this.isMaking) return patience.far
    if (this.missingInPicture > 0) return Math.min(Math.max(patience.near, this.passed / 3), patience.most)
    this.unseen = this.passed < spare.inTime ? Math.min(this.unseen + spare.more, patience.near) : patience.unseen
    return this.unseen
  }

  private isInPicture({ x, z, sight }: Point & { sight: Pick<Sight, 'framesCell'> }) {
    const { box } = this
    box.west = x * cellSize
    box.east = (x + 1) * cellSize
    box.north = z * cellSize
    box.south = (z + 1) * cellSize
    return sight.framesCell(box)
  }

  /** The stores of the last time that the snow had changed; new ones only when all cells within sight are made */
  private findStores() {
    const { stores } = this.weather
    if (this.now && (this.isMaking || !hasNewDepth({ before: this.now, now: stores }))) return this.now
    this.sheets.clear()
    this.lying.clear()
    this.begun = undefined
    this.now = copyStores(stores)
    return this.now
  }

  private isInside({ x, z }: Point) {
    const { halfX, halfZ } = this.area
    return Math.abs((x + 0.5) * cellSize) < halfX + cellSize / 2 && Math.abs((z + 0.5) * cellSize) < halfZ + cellSize / 2
  }

  /** All work on a cell: the heaps in and around it, the snow that fell there, and at last its mesh, which takes the place of the old one */
  private *make({ key, stores }: { key: string; stores: WeatherStores }): Steps<void> {
    const { area, maker } = this
    if (!maker) throw new Error('Snow is made before the walls are known')
    yield* this.prepareSheets({ key, stores })
    const ledges: LedgeSnow[] = []
    for (const [n, own] of (yield* this.findOwnLedges(key)).entries()) {
      const { ledge } = own
      if (n % ledgesPerStep === 0) yield
      const ground = groundHeight({ area, x: ledge[0].x, z: ledge[0].z })
      const metres = findLedgeSnow({ ledge, ground, stores })
      if (metres > 0) ledges.push({ ...own, metres, above: ledge[0].y - ground })
    }
    const sheets = this.listSheets([key]).filter(({ isOnGround }) => !isOnGround)
    for (const [n, snow] of ledges.filter(isRound).entries()) {
      if (n % ledgesPerStep === 0) yield
      sheets.push(roundLedgeSnow(snow))
    }
    const narrow = ledges.filter((snow) => !isRound(snow))
    const [left, top] = key.split(',').map((n) => Number(n) * cellSize)
    const onGround = this.listSheets(listAround(key)).filter(({ isOnGround }) => isOnGround)
    const ground = yield* maker.shape({ left, top, snow: this.findSnow({ key, stores }), sheets: onGround })
    const hasShape = narrow.length + sheets.length + ground.count > 0
    const mesh = hasShape ? new Mesh(yield* createCapGeometry({ ledges: narrow, sheets, ground, lift: capLift }), this.material) : undefined
    this.replace({ key, mesh, stores, surface: ground.count > 0 ? ground.surface : undefined })
  }

  /** Metres of snow that are drawn above the ground at a place, less towards the end of the reach, where all of it is only painted. Makes no garbage but the name of the cell */
  heightAt({ x, z, from }: { x: number; z: number; from: Point }) {
    const nearby = MathUtils.smoothstep(capReach.far - Math.hypot(x - from.x, z - from.z), 0, capReach.far - capReach.near)
    if (!this.visible || nearby === 0) return 0
    const cell = this.cells.get(`${Math.floor(x / cellSize)},${Math.floor(z / cellSize)}`)
    return cell?.isDrawn && cell.surface ? cell.surface.heightAt(x, z) * nearby : 0
  }

  private replace({ key, mesh, stores, surface }: { key: string; mesh: Mesh | undefined; stores: WeatherStores; surface: SnowHeights | undefined }) {
    const old = this.cells.get(key)
    this.cells.set(key, { mesh, made: stores, surface, isDrawn: old?.mesh?.visible ?? false })
    if (mesh) {
      mesh.visible = old?.mesh?.visible ?? false
      mesh.receiveShadow = true
      // hides the ground below it before that is drawn
      mesh.renderOrder = -1
      this.add(mesh)
    }
    if (!old?.mesh) return
    this.remove(old.mesh)
    old.mesh.geometry.dispose()
  }

  /** Works out heaps and sheets in and around a cell, which may reach into it */
  private *prepareSheets({ key, stores }: { key: string; stores: WeatherStores }): Steps<void> {
    for (const other of listAround(key)) for (const plan of this.plans.get(other) ?? []) {
      if (this.sheets.has(plan)) continue
      this.sheets.set(plan, plan.create(this.findSnow({ key: other, stores })))
      yield
    }
  }

  /** The heaps and sheets whose middle lies in some cells */
  private listSheets(keys: string[]) {
    return keys.flatMap((key) => this.plans.get(key) ?? []).flatMap((plan) => this.sheets.get(plan) ?? [])
  }

  private findSnow({ key, stores }: { key: string; stores: WeatherStores }) {
    const snow = this.lying.get(key) ?? this.lookUpSnow({ key, stores })
    this.lying.set(key, snow)
    return snow
  }

  /** What lies in a cell and just beside it */
  private lookUpSnow({ key, stores }: { key: string; stores: WeatherStores }): LyingSnow {
    const { ground, traces } = this
    if (!ground || !traces) throw new Error('Snow is made before the pictures of the ground are there')
    const usualAt = (place: Point) => ground.depthAt({ ...place, depths: usualSnow })
    const [x, z] = key.split(',').map((n) => (Number(n) + 0.5) * cellSize)
    const walls = findNearWalls({ walls: this.walls, x, z, reach: lookedUp })
    const wholeAt = (place: Point) => ground.depthAt({ ...moveFromWalls({ walls, ...place }), depths: stores.depths })
    const clearedAt = traces.findCleared({ x, z, reach: cellSize, stores, usualAt })
    const findAround = (spot: CarSpot) => {
      const others = traces.findCleared({ x: spot.x, z: spot.z, reach: cellSize, stores, usualAt, except: spot })
      return (place: Point) => {
        const whole = wholeAt(place)
        return Math.max(whole * (1 - others(place)), Math.min(whole * flattened.share, flattened.most))
      }
    }
    return { stores, wholeAt, clearedAt, usualAt, findAround, depthAt: (place) => wholeAt(place) * (1 - clearedAt(place)) }
  }

  /** Whether something low lies where trams keep the ground or the bridge free */
  private isSwept([a, , c]: Ledge) {
    const [x, z] = [(a.x + c.x) / 2, (a.z + c.z) / 2]
    if (!this.maker) return false
    if (a.y - groundHeight({ area: this.area, x, z }) < low) return this.maker.isSwept({ x, z })
    return this.maker.isSweptOnDeck({ x, y: (a.y + c.y) / 2, z })
  }

  /** Whether a ledge is a piece of a footway or a road on a bridge: people walk there, and a heap on every piece would look like a row of blocks */
  private isBridgeFloor([a, b, c]: Ledge) {
    if (Math.min(a.distanceTo(b), b.distanceTo(c)) < floor.width) return false
    const { area } = this
    const [x, y, z] = [(a.x + c.x) / 2, (a.y + c.y) / 2, (a.z + c.z) / 2]
    const height = floorHeight({ area, x, z })
    return height - groundHeight({ area, x, z }) > low && Math.abs(height - y) < floor.level
  }

  /** The first time, tops that were built twice are left out, slats become one ledge and what lies inside walls is cut off */
  private *findOwnLedges(key: string): Steps<OpenLedge[]> {
    const known = this.open.get(key)
    if (known) return known
    const [x, z] = key.split(',').map((n) => (Number(n) + 0.5) * cellSize)
    const walls = findNearWalls({ walls: this.walls, x, z, reach: cellSize })
    const open: OpenLedge[] = []
    for (const [n, ledge] of joinLedges(leaveOutTwins(this.ledges.get(key) ?? [])).entries()) {
      if (n % ledgesPerStep === 0) yield
      if (!this.isSwept(ledge) && !this.isBridgeFloor(ledge)) open.push(leanOnWall({ ledge, walls }))
    }
    this.open.set(key, open)
    this.ledges.set(key, [])
    return open
  }
}

/** Tops that are wide and carry enough snow for a round heap, and the height up to which a walker sees it, metres; narrower ones stay simple */
const round = { width: 0.2, snow: 0.03, high: 3.6 }

/** Steps to the cells within reach */
const reach = Math.ceil((capReach.far + ahead) / cellSize)
const steps = Array.from({ length: reach * 2 + 1 }, (_, i) => i - reach)
const around = steps.flatMap((i) => steps.map((j): [number, number] => [i, j]))

/** Solid meshes below an object, and solid towns, which know their tops themselves; the meshes of a town all share one shape and material */
function findSources(object: Object3D): (Mesh | TownMesh)[] {
  if (object instanceof TownMesh) return findSources(object.children[0]).length > 0 ? [object] : []
  const isSolid = object instanceof Mesh && ![object.material].flat().some(({ transparent, userData }) => transparent || userData.staysBare)
  return [...(isSolid ? [object] : []), ...object.children.flatMap(findSources)]
}

/** Metres below and above the ground at zero between which snow is seen */
const heights = [-60, 160]

function findBox({ x, z }: Point) {
  return new Box3(new Vector3(x * cellSize, heights[0], z * cellSize), new Vector3((x + 1) * cellSize, heights[1], (z + 1) * cellSize))
}

function findView(camera: PerspectiveCamera) {
  camera.updateMatrixWorld()
  return new Frustum().setFromProjectionMatrix(new Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem)
}

/** Metres from a place to the nearest edge of a cell */
function findAway({ position, x, z }: { position: Vector3; x: number; z: number }) {
  return Math.hypot(Math.max(x * cellSize - position.x, position.x - (x + 1) * cellSize, 0), Math.max(z * cellSize - position.z, position.z - (z + 1) * cellSize, 0))
}

function findKey({ x, z }: { x: number; z: number }) {
  return `${x},${z}`
}

function isRound({ ledge: [a, b, c], metres, above }: LedgeSnow) {
  return metres > round.snow && above < round.high && Math.min(a.distanceTo(b), b.distanceTo(c)) > round.width
}

/** A cell and the eight around it */
function listAround(key: string) {
  const [x, z] = key.split(',').map(Number)
  return [-1, 0, 1].flatMap((j) => [-1, 0, 1].map((i) => findKey({ x: x + i, z: z + j })))
}

function addTo<T>({ cells, x, z, item }: { cells: Map<string, T[]>; x: number; z: number; item: T }) {
  const key = findKey({ x: Math.floor(x / cellSize), z: Math.floor(z / cellSize) })
  const cell = cells.get(key)
  if (cell) cell.push(item)
  else cells.set(key, [item])
}
