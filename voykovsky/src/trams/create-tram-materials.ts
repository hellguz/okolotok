import { FrontSide, DoubleSide, MeshPhysicalNodeMaterial, Vector4, type Node } from 'three/webgpu'
import { attribute, float, max, mix, mx_noise_float, normalGeometry, positionGeometry, select, smoothstep, uniform, varying, vec3, vertexColor } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { markMover } from '../rendering/mark-mover'
import { addTramSnow } from './add-tram-snow'
import { lampKinds } from './tram-paints'

/** Brightness of the lamps of one tram: display, inside, head, tail; doors, left, right, dirt */
export interface TramState { lamps: Vector4; signals: Vector4 }

const finish = attribute<'vec4'>('finish', 'vec4')
const film = vec3(0.17, 0.155, 0.135)
/** The pattern above the windows and the flatter one under those of the old tram: distance between loops, half their distance in height, height of the middle, distance and half width of the three lines */
const pattern = { step: 0.13, half: 0.062, middle: 2.705, line: 0.021, thick: 0.0042 }
const waves = { step: 0.11, half: 0.006, middle: 1.52, line: 0.013, thick: 0.004 }

/** One material for everything painted and one for the glass, shared by all trams. What differs between trams comes from userData.tram of each mesh. With an environment, snow lies on them */
export function createTramMaterials({ environment }: { environment?: Environment } = {}) {
  return { painted: createPainted(environment), glass: createGlass() }
}

function createPainted(environment?: Environment) {
  const material = new MeshPhysicalNodeMaterial({ side: FrontSide })
  const kind = varying(finish.z)
  const isInside = isKind(kind, lampKinds.inside)
  const isWave = varying(isKind(finish.z, lampKinds.ornament).mul(finish.w))
  const own = mix(vertexColor().rgb, mix(vec3(0.62, 0.65, 0.68), vec3(0.85, 0.87, 0.88), isWave), ornament(isWave).mul(isKind(kind, lampKinds.ornament)))
  const dirt = roadFilm().mul(isInside.oneMinus())
  // no shadow falls inside, so most of the daylight is taken away from it here
  const surface = {
    colour: mix(own, film, dirt).mul(mix(1, 0.45, isInside)),
    rough: mix(finish.x, float(0.92), dirt),
    metal: finish.y.mul(dirt.oneMinus()),
    coat: smoothstep(0.34, 0.28, finish.x).mul(finish.y.oneMinus()).mul(dirt.mul(1.3).oneMinus().clamp()),
  }
  material.colorNode = surface.colour
  material.roughnessNode = surface.rough
  material.metalnessNode = surface.metal
  material.clearcoatNode = surface.coat
  if (environment && config.weather.hasSnow) addTramSnow({ material, environment, surface, open: findOpen().mul(isInside.oneMinus()) })
  material.clearcoatRoughnessNode = dirt.mul(0.4).add(0.04)
  material.emissiveNode = vertexColor().rgb.mul(varying(findPower().mul(finish.w)))
  material.mrtNode = markMover()
  return material
}

function createGlass() {
  const material = new MeshPhysicalNodeMaterial({ color: '#20272b', transparent: true, opacity: 0.34, roughness: 0.05, side: DoubleSide, depthWrite: false })
  // looked at along its surface, glass shows more of the sky than of the room
  material.clearcoat = 0
  return material
}

function isKind(kind: Node<'float'>, wanted: number) {
  return select(kind.sub(wanted).abs().lessThan(0.5), 1, 0)
}

/** 0 for what lies under or behind other parts, where no snow gets */
function findOpen() {
  const isSheltered = isKind(finish.z, lampKinds.none).mul(finish.w)
  return varying(isSheltered.oneMinus()).mul(smoothstep(0.5, 0.7, positionGeometry.y))
}

/** Brightness of the lamp that a corner belongs to */
function findPower() {
  const lamps = readState('lamps')
  const signals = readState('signals')
  const kind = finish.z
  const { display, inside, head, tail, doors, left, right } = lampKinds
  const shares = [isKind(kind, display).mul(lamps.x), isKind(kind, inside).mul(lamps.y).mul(shadeInside()), isKind(kind, head).mul(lamps.z), isKind(kind, tail).mul(lamps.w), isKind(kind, doors).mul(signals.x), isKind(kind, left).mul(signals.y), isKind(kind, right).mul(signals.z)]
  return shares.reduce((sum, share) => sum.add(share))
}

/** Lamps under the ceiling light seats from above and leave their sides and the floor darker */
function shadeInside() {
  const facing = normalGeometry.y.mul(0.3).add(0.7).add(smoothstep(0, -1, normalGeometry.y).mul(0.55))
  return facing.mul(mix(0.35, 1, smoothstep(0.3, 2.3, positionGeometry.y)))
}

function readState(name: keyof TramState) {
  const node = uniform(new Vector4())
  node.onObjectUpdate(({ object }) => {
    const state: TramState | undefined = object?.userData.tram
    if (!state) throw new Error('A tram mesh needs userData.tram')
    return state[name]
  })
  return node
}

/** Grey film that wheels throw up, thicker below */
function roadFilm() {
  const p = positionGeometry
  const clouds = mx_noise_float(p.mul(vec3(1.4, 2.6, 1.4))).mul(0.5).add(0.5)
  const grain = mx_noise_float(p.mul(vec3(9, 5, 9))).mul(0.5).add(0.5)
  const low = smoothstep(1.25, 0.25, p.y.add(clouds.mul(0.5)))
  return low.pow(1.5).mul(grain.mul(0.5).add(0.5)).add(clouds.mul(grain).mul(0.1)).mul(readState('signals').w).clamp()
}

/** Three thin lines side by side that wind in loops: arcs round two rows of centres. The line through two neighbouring centres parts their arcs, which touch on it, so the lines run on without a break */
function ornament(isWave: Node<'float'>) {
  const [step, half, middle, line, thick] = (['step', 'half', 'middle', 'line', 'thick'] as const).map((name) => mix(pattern[name], waves[name], isWave))
  const radius = step.mul(step).add(half.mul(half).mul(4)).sqrt().div(2)
  const [x, y] = [positionGeometry.x, positionGeometry.y.sub(middle)]
  const across = x.sub(x.div(step.mul(2)).round().mul(step).mul(2)).abs()
  const isUpper = y.sub(half).greaterThan(across.mul(half).mul(-2).div(step))
  const upper = across.mul(across).add(y.sub(half).pow2()).sqrt()
  const lower = across.sub(step).pow2().add(y.add(half).pow2()).sqrt()
  const off = select(isUpper, upper, lower).sub(radius)
  const nearest = off.sub(off.div(line).round().clamp(-1, 1).mul(line)).abs()
  const soft = max(positionGeometry.x.fwidth(), positionGeometry.y.fwidth()).max(0.0005)
  const share = smoothstep(soft.mul(0.5).add(thick), soft.mul(-0.5).add(thick), nearest)
  // further away the three lines run into a paler one, from afar only an even veil is left
  const reach = line.add(thick)
  const merged = smoothstep(soft.mul(0.5).add(reach), soft.mul(-0.5).add(reach), off.abs()).mul(thick.mul(3).div(reach))
  return mix(mix(share, merged, smoothstep(0.4, 0.9, soft.div(line))), float(0.16), smoothstep(0.03, 0.08, soft))
}
