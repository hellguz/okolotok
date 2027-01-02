import parts from 'place-parts'
import { BufferAttribute, BufferGeometry, DoubleSide, IndirectStorageBufferAttribute, Mesh, MeshStandardNodeMaterial, type ComputeNode, type Node, type Vector3 } from 'three/webgpu'
import { atomicAdd, atomicStore, attribute, cameraViewMatrix, cos, float, Fn, hash, If, instancedArray, instanceIndex, max, mix, mod, positionLocal, positionPrevious, round, select, sign, sin, smoothstep, step, storage, texture, varying, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../../config'
import type { Environment } from '../../environment/environment'
import { createRandom } from '../../geometry/create-random'
import type { TrackMap } from '../../materials/create-track-map'
import { tramJoints } from '../../materials/create-tram-slabs'
import { createTramWeeds } from '../../materials/create-tram-weeds'
import { dullSheen } from '../../materials/dull-sheen'
import { locateTrack } from '../../materials/locate-track'
import type { LawnInput } from './find-lawn'

/** The west and north ends of the tram street with weeds */
const tram = parts.tramBed ?? { west: -1e5, smoothWest: 1e5, smoothNorth: 1e5 }
/** Tufts around the walker, the metres they reach, and how low they may get */
const weeds = { count: 26000, reach: 19, least: 0.02 }

interface WeedInput extends LawnInput {
  tracks: TrackMap
  /** Reads the height of the ground at a place */
  readHeight: (at: Node<'vec2'>) => Node<'float'>
  viewer: Node<'vec3'>
  view: Node<'mat4'>
}

/** Tufts in the joints of the tram slabs, which kinds shows in blue. They wrap around the walker; away from the tracks they cost nothing */
export class TramWeeds {
  readonly mesh: Mesh
  readonly steps: ComputeNode[]
  private readonly tracks: { west: number; east: number; north: number; south: number }

  constructor({ view, ...input }: WeedInput) {
    const { count } = weeds
    const lines = input.area.tracks.filter(({ kind }) => kind === 'tram').flatMap(({ points }) => points)
    this.tracks = {
      west: lines.reduce((edge, [x]) => Math.min(edge, x), Infinity),
      east: lines.reduce((edge, [x]) => Math.max(edge, x), -Infinity),
      north: lines.reduce((edge, [, z]) => Math.min(edge, z), Infinity),
      south: lines.reduce((edge, [, z]) => Math.max(edge, z), -Infinity),
    }
    const geometry = createTuft()
    const draw = new IndirectStorageBufferAttribute(new Uint32Array([geometry.index?.count ?? 0, 0, 0, 0, 0]), 5)
    geometry.setIndirect(draw)
    const drawn = storage(draw, 'uint').toAtomic().element(1)
    // place and size, then the number of the tuft
    const [places, numbers] = [instancedArray(count, 'vec4'), instancedArray(count, 'float')]
    const pick = Fn(() => {
      const { spot, ground, size } = findTuft(input)
      const seen = view.mul(vec4(spot.x, ground, spot.y, 1)).toVar()
      const edge = seen.w.mul(1.15).add(0.5)
      If(size.greaterThan(weeds.least).and(seen.w.greaterThan(-0.5)).and(seen.x.abs().lessThan(edge)).and(seen.y.abs().lessThan(edge)), () => {
        const slot = atomicAdd(drawn, 1).toVar()
        places.element(slot).assign(vec4(spot.x, ground, spot.y, size))
        numbers.element(slot).assign(instanceIndex.toFloat())
      })
    })
    this.steps = [Fn(() => { atomicStore(drawn, 0) })().compute(1), pick().compute(count)]
    this.mesh = new Mesh(geometry, createWeedMaterial({ place: places.element(instanceIndex), number: numbers.element(instanceIndex), viewer: input.viewer.xz, environment: input.environment }))
    this.mesh.frustumCulled = false
    this.mesh.receiveShadow = true
  }

  /** True where some may be in reach; elsewhere the mesh hides */
  isNear({ x, z }: Vector3) {
    const { west, east, north, south } = this.tracks
    const isNear = x > Math.max(west, tram.west) - weeds.reach && x < east + weeds.reach && z > north - weeds.reach && z < south + weeds.reach
    this.mesh.visible = isNear
    return isNear
  }
}

/** Place, height of the ground and size of the tuft with the number instanceIndex; size 0 where none grows */
function findTuft({ environment, area, kinds, tracks, viewer: { xz: viewer }, readHeight }: Omit<WeedInput, 'view' | 'surfaces'>) {
  const reach = float(weeds.reach)
  const seed = vec2(hash(instanceIndex), hash(instanceIndex.add(70001))).mul(reach.mul(2))
  const corner = viewer.sub(reach)
  const place = mod(seed.sub(corner), reach.mul(2)).add(corner)
  const half = vec2(area.halfX, area.halfZ)
  const isSmooth = step(tram.smoothWest, place.x).mul(step(tram.smoothNorth, place.y))
  const isBed = step(0.6, texture(kinds, place.add(half).div(half.mul(2))).level(float(0)).b).mul(step(tram.west, place.x)).mul(isSmooth.oneMinus())
  const joint = snapToJoint({ map: tracks, place, isNeeded: isBed.greaterThan(0) })
  const isTram = isBed.mul(joint.isCrossed.oneMinus()).mul(joint.isWithin)
  const spot = mix(place, joint.spot, isTram)
  const fade = smoothstep(reach, reach.mul(0.6), spot.sub(viewer).length())
  const { straw, snowDepth } = environment.uniforms
  const grown = smoothstep(0.25, 0.8, createTramWeeds({ at: spot })).mul(isTram).mul(0.55)
  const size = grown.mul(fade).mul(hash(instanceIndex.add(9)).mul(0.6).add(0.45)).mul(straw.mul(0.55).oneMinus()).mul(snowDepth.mul(9).oneMinus().clamp())
  return { spot: spot.toVar(), ground: readHeight(spot).toVar(), size: size.toVar() }
}

function createWeedMaterial({ place, number, viewer, environment }: { environment: Environment; place: Node<'vec4'>; number: Node<'float'>; viewer: Node<'vec2'> }) {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, roughness: 0.7 })
  const [spot, ground, size] = [place.xz, place.y, place.w]
  const key = number.toUint()
  const distance = spot.sub(viewer).length()
  const angle = hash(key.add(333)).mul(6.283)
  // distant blades are drawn wider, otherwise they shrink below a pixel and flicker
  const widening = distance.mul(0.16).add(1)
  const p = positionLocal.add(attribute<'vec3'>('across', 'vec3').mul(widening)).mul(vec3(size.sqrt(), size, size.sqrt())).mul(smoothstep(0, 0.02, size))
  const turned = vec3(p.x.mul(cos(angle)).sub(p.z.mul(sin(angle))), p.y, p.x.mul(sin(angle)).add(p.z.mul(cos(angle))))
  material.positionNode = settle(turned.add(vec3(spot.x, ground, spot.y)))
  const blade = attribute<'vec2'>('uv', 'vec2')
  const tone = varying(hash(key.add(77)).mul(0.45).add(0.75))
  const dryness = varying(max(smoothstep(0.86, 1, hash(key.add(511))).mul(0.7), hash(key.add(612)).mul(0.5).add(0.6).mul(environment.uniforms.straw)))
  const fresh = mix(vec3(0.032, 0.055, 0.016), vec3(0.095, 0.145, 0.042), blade.y).mul(mix(vec3(0.85, 1, 0.9), vec3(1.15, 1, 0.8), blade.x))
  const dry = mix(vec3(0.05, 0.05, 0.02), vec3(0.26, 0.22, 0.1), blade.y)
  material.colorNode = mix(fresh, dry, dryness).mul(tone)
  material.aoNode = blade.y.mul(0.35).add(0.65)
  // lit like the lawn it grows from, with a slight lean per tuft
  const lean = varying(vec3(sin(angle).mul(0.25), 1, cos(angle).mul(0.25)))
  material.normalNode = cameraViewMatrix.transformDirection(lean).normalize()
  dullSheen({ material, gloss: float(config.gloss.lawn) })
  return material
}

/** Nearest joint along the track, with a little scatter, and whether it lies on the same side of the rail and of the middle to the next track */
function snapToJoint({ map, place, isNeeded }: { map: TrackMap; place: Node<'vec2'>; isNeeded: Node<'bool'> }) {
  const { inner, rail, outer, pitch } = tramJoints
  const { at, dir, seam, isCrossed } = locateTrack({ map, place, isNeeded })
  const off = at.y.abs()
  // from on top of a rail they would jump into the asphalt of a switch
  const isRail = step(rail, off).mul(step(off, outer))
  // none grow right beside the rails, where the wheels pass
  const joint = select(off.lessThan(outer), float(inner), max(round(off.sub(outer).div(pitch)), 1).mul(pitch).add(outer))
  const scatter = hash(instanceIndex.add(4100)).sub(0.5).mul(0.07)
  const move = joint.mul(sign(at.y)).add(scatter).sub(at.y)
  return { spot: place.add(vec2(dir.y.negate(), dir.x).mul(move)), isCrossed, isWithin: step(joint.sub(off), seam).mul(isRail.oneMinus()) }
}

/** Blades stay put while the patch follows the walker; keep anti-aliasing from smearing them */
const settle = Fn(([place]: [Node<'vec3'>]) => {
  const settled = place.toVar()
  positionPrevious.assign(settled)
  return settled
})

/** Bent blades: the position is their centre line, "across" is half their width */
function createTuft() {
  const random = createRandom(5)
  const positions: number[] = []
  const across: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  for (let blade = 0; blade < 9; blade++) {
    const angle = random() * Math.PI * 2
    const [x, z] = [(random() - 0.5) * 0.24, (random() - 0.5) * 0.24]
    const [dx, dz] = [Math.cos(angle), Math.sin(angle)]
    const width = 0.0018 + random() * 0.0016
    const lean = 0.015 + random() * 0.05
    const height = 0.05 + random() * 0.085
    const shade = random()
    const start = positions.length / 3
    for (const [t, side] of [[0, -1], [0, 1], [0.55, -0.85], [0.55, 0.85], [1, 0]]) {
      const bend = t * t * lean
      positions.push(x - dz * bend, height * t, z + dx * bend)
      across.push(dx * width * side, 0, dz * width * side)
      uvs.push(shade, t)
    }
    indices.push(start, start + 1, start + 3, start, start + 3, start + 2, start + 2, start + 3, start + 4)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3))
  geometry.setAttribute('across', new BufferAttribute(new Float32Array(across), 3))
  geometry.setAttribute('uv', new BufferAttribute(new Float32Array(uvs), 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}
