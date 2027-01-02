import { DirectionalLight, MeshPhysicalNodeMaterial, OrthographicCamera, ShadowBaseNode, Vector3, type Node, type NodeBuilder } from 'three/webgpu'
import { float, Fn, If, nodeObject, normalWorld, positionWorld, smoothstep, uniform, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { LeafLightingModel } from '../materials/leaf-lighting-model'
import { createShadowFilter } from './create-shadow-filter'
import { StillShadowNode } from './still-shadow-node'
import { sunlit } from './sunlit'

/** One of the squares; node draws its map and lit is what a pixel reads from it */
export interface ShadowLevel { light: DirectionalLight; node: StillShadowNode; lit: Node<'float'>; reach: number; texel: number; centre: Vector3 }

/** Shares of its reach between which a square fades into the next one */
export const shadowRim = { from: 0.72, to: 0.86 }

const depthRange = 1000
/** Texels by which a surface is moved along its normal before the map is read */
const normalBias = 1.6
/** Shadow-only trees each square sees: detailed near the walker, simple around, very light for the whole area; 4 and 5 are the houses, see create-house-shadows.ts */
const casterLayers = [[1, 4], [1, 2, 5], [3]]
/** Nothing is on it */
const emptyLayer = 31

/**
 * Sun shadows in nested squares around the walker, the last one covering the whole area.
 * A square is only rendered again after the walker has left its middle or the sun has moved.
 */
export class CachedShadowNode extends ShadowBaseNode {
  private levels: ShadowLevel[]
  private environment: Environment
  /** Squares that still show the sun of before, and where it is now */
  private waiting: ShadowLevel[] = []
  private coming = new Vector3()
  /** Squares that turn all together in the next frame */
  private urgent: ShadowLevel[] = []

  constructor({ sun, environment, reaches, mapSizes }: { sun: DirectionalLight; environment: Environment; reaches: number[]; mapSizes: number[] }) {
    super(sun)
    this.environment = environment
    this.levels = reaches.map((reach, i) => createLevel({ reach, mapSize: mapSizes[i], layers: casterLayers[i] }))
  }

  /** The squares around the walker, without that of the whole area */
  get squares() {
    return this.levels.slice(0, -1)
  }

  setup(builder: NodeBuilder) {
    return Fn(() => {
      this.setupShadowPosition(builder)
      const lit = this.readNeeded(builder)
      sunlit.assign(lit)
      return lit
    })()
  }

  /** Share of the sun, reading only the map that counts at a pixel, or two where they blend, and none where no sunlight can fall */
  private readNeeded(builder: NodeBuilder) {
    const { sunLight, sunDirection } = this.environment.uniforms
    const lit = float(0).toVar()
    // the maps need it too, so it must not be declared inside a branch
    const facing = normalWorld.toVar()
    const turned = needsBothSides(builder) ? float(1) : facing.dot(vec3(sunDirection))
    If(turned.greaterThan(0).and(sunLight.dot(vec3(1)).greaterThan(0)), () => {
      const left = float(1).toVar()
      for (const { lit: part, reach, centre } of this.levels) {
        const isLast = part === this.levels[this.levels.length - 1].lit
        const rim = isLast ? float(0) : smoothstep(reach * shadowRim.from, reach * shadowRim.to, positionWorld.sub(uniform(centre)).length())
        const weight = left.mul(rim.oneMinus()).toVar()
        If(weight.greaterThan(0), () => {
          lit.addAssign(part.mul(weight))
        })
        left.subAssign(weight)
      }
    })
    return lit
  }

  /** Nothing to do per render: follow() moves the squares, the level nodes render themselves */
  updateBefore() {
    return undefined
  }

  /** Empties the squares or fills them again, without another shader; turn() afterwards draws them */
  cast(isOn: boolean) {
    this.levels.forEach(({ light: { shadow: { camera } } }, i) => {
      // a mask without any layer of its own would be replaced by that of the walker
      camera.layers.set(isOn ? 0 : emptyLayer)
      if (isOn) for (const layer of casterLayers[i]) camera.layers.enable(layer)
    })
  }

  /** Gives the squares other numbers of pixels; turn() afterwards draws them */
  resize(mapSizes: number[]) {
    this.levels.forEach((level, i) => {
      const { light: { shadow }, reach } = level
      level.texel = (reach * 2) / mapSizes[i]
      shadow.mapSize.set(mapSizes[i], mapSizes[i])
      shadow.normalBias = level.texel * normalBias
    })
  }

  /** Keeps maps that wait to be drawn from being drawn right now; the function it returns lets them wait again. For the turn in which materials are prepared: that lists the scene with other things visible than a picture has, and the first materials it builds would draw the maps of exactly that */
  hold() {
    const waiting = this.levels.filter(({ light }) => light.shadow.needsUpdate)
    for (const { light } of waiting) light.shadow.needsUpdate = false
    return () => {
      for (const { light } of waiting) light.shadow.needsUpdate = true
    }
  }

  /** Width of the soft edge in metres */
  soften(softness: number) {
    for (const { light, texel } of this.levels) light.shadow.radius = Math.max(softness / texel, 1)
  }

  /** Direction from the ground towards the sun; call it once before the first picture */
  turn(direction: Vector3) {
    this.waiting = []
    this.urgent = []
    for (const { light, centre } of this.levels) {
      light.position.copy(light.target.position).add(direction)
      centre.x = Infinity
    }
    place(this.levels[this.levels.length - 1], new Vector3())
  }

  /** The same, but redraws only one square per frame, the nearest first */
  turnSlowly(direction: Vector3) {
    this.coming.copy(direction)
    // squares already waiting keep their place, or a clock that never rests would only ever redraw the nearest
    for (const level of this.levels) if (!this.waiting.includes(level)) this.waiting.push(level)
  }

  /** Turns the nearest square and every one that is off by more than an angle in the next frame, and the others one per frame, so that none visibly lags behind */
  turnAtOnce({ direction, most }: { direction: Vector3; most: number }) {
    this.turnSlowly(direction)
    this.urgent = this.levels.filter(({ light, centre }, i) => i === 0 || centre.x === Infinity || light.position.clone().sub(light.target.position).angleTo(direction) > most)
    this.waiting = this.waiting.filter((level) => !this.urgent.includes(level))
  }

  /** While squares still wait for their turn */
  get isBusy() {
    return this.waiting.length + this.urgent.length > 0
  }

  /** Call every frame before rendering */
  follow(position: Vector3) {
    const next = this.waiting.shift()
    const turning = next ? [...this.urgent, next] : this.urgent
    this.urgent = []
    for (const level of turning) {
      const isLast = level === this.levels[this.levels.length - 1]
      level.light.position.copy(level.light.target.position).add(this.coming)
      place(level, isLast ? new Vector3() : position)
    }
    if (turning.length > 0) return
    for (const level of this.levels.slice(0, -1)) {
      if (level.centre.distanceTo(position) < level.reach * 0.12) continue
      const isFirst = level.centre.x === Infinity
      place(level, position)
      // one square per frame keeps the walk even
      if (!isFirst) return
    }
  }
}

/** Light shines through leaves, and paint under clear coat has two normals */
function needsBothSides({ context, material }: NodeBuilder) {
  if (material instanceof MeshPhysicalNodeMaterial && (material.clearcoat > 0 || material.clearcoatNode !== null)) return true
  return typeof context === 'object' && context !== null && 'lightingModel' in context && context.lightingModel instanceof LeafLightingModel
}

function createLevel({ reach, mapSize, layers }: { reach: number; mapSize: number; layers: number[] }): ShadowLevel {
  const light = new DirectionalLight()
  light.castShadow = true
  const texel = (reach * 2) / mapSize
  light.shadow.camera = new OrthographicCamera(-reach, reach, reach, -reach, 1, depthRange)
  for (const layer of layers) light.shadow.camera.layers.enable(layer)
  light.shadow.mapSize.set(mapSize, mapSize)
  light.shadow.bias = -0.03 / depthRange
  light.shadow.normalBias = texel * normalBias
  light.shadow.autoUpdate = false
  light.shadow.filterNode = createShadowFilter(light.shadow)
  const node = new StillShadowNode(light, light.shadow)
  // the typings do not tell that a shadow is a single number
  return { light, node, lit: nodeObject(node) as unknown as Node<'float'>, reach, texel, centre: new Vector3(Infinity, 0, 0) }
}

/** Moves in whole texels, so shadow edges do not crawl */
function place({ light, texel, centre }: ShadowLevel, position: Vector3) {
  centre.copy(position)
  const back = light.position.clone().sub(light.target.position).normalize()
  const right = new Vector3(0, 1, 0).cross(back).normalize()
  const up = back.clone().cross(right)
  light.target.position.copy(back).multiplyScalar(position.dot(back))
  for (const axis of [right, up]) light.target.position.addScaledVector(axis, Math.round(position.dot(axis) / texel) * texel)
  light.position.copy(light.target.position).addScaledVector(back, depthRange / 2)
  light.updateMatrixWorld()
  light.target.updateMatrixWorld()
  light.shadow.needsUpdate = true
}
