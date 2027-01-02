import { InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshBasicNodeMaterial, PlaneGeometry, Vector3, type Node, type StorageBufferAttribute } from 'three/webgpu'
import { attribute, cameraPosition, exp, float, Fn, min, mix, positionGeometry, smoothstep, varyingProperty, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { readShelter } from '../weather/read-shelter'
import { shelterBase } from '../weather/shelter-size'
import type { Area } from '../world/area'
import { floorHeight } from '../world/floor-height'
import { findLampHeads } from '../world/street/find-lamp-heads'
import { addsLight } from './adds-light'
import { readLampColour } from './read-lamp-colour'

/** A streak is drawn out to this many times its spread */
const ends = 2.6
/** Metres to the foot of a lamp between which its streak takes over from the shine of the lamp itself */
const nearest = { from: 6, to: 16 }
/** Places between road and lamp at which a house in the way is looked for */
const looks = 9
const up = new Vector3(0, 1, 0)

/** Long streaks of light on wet roads, one upright board per lamp head that hangs below the ground where a level mirror would show the lamp. LampStreaks draws them into a small picture of their own; the buffer is that of StreetLamps */
export function createLampStreaks({ area, buffer, environment }: { area: Area; buffer: StorageBufferAttribute; environment: Environment }) {
  const { lamps, rain, haze, weatherHaze } = environment.uniforms
  const spread = config.lampStreaks
  const material = new MeshBasicNodeMaterial({ transparent: true, ...addsLight, depthTest: false, depthWrite: false, fog: false })
  // x and y are the place of a head, z the ground below it, w its height above the ground
  const [head, shine] = [attribute<'vec4'>('head', 'vec4'), attribute<'vec3'>('shine', 'vec3')]
  // metres aside and below the eye, how steep the mirrored lamp lies, and metres to the lamp
  const board = varyingProperty('vec4', 'streakBoard')
  const light = varyingProperty('vec3', 'streakLight')
  material.positionNode = Fn(() => {
    const way = head.xy.sub(cameraPosition.xz).toVar()
    const distance = way.length().max(0.1).toVar()
    const eye = cameraPosition.y.sub(head.z).max(0.3).toVar()
    const steep = eye.add(head.w).div(distance).toVar()
    const below = mix(eye, steep.add(ends * spread.up).mul(distance), positionGeometry.y.oneMinus().sub(0.5)).toVar()
    const half = below.mul(spread.aside * ends).add(distance.mul(0.002))
    const aside = positionGeometry.x.mul(2).mul(half).toVar()
    board.assign(vec4(aside, below, steep, distance))
    const seen = findSight({ environment, head, from: cameraPosition.xz.add(way.mul(eye.div(eye.add(head.w)))) })
    const air = exp(distance.mul(haze.add(weatherHaze)).negate())
    light.assign(shine.mul(smoothstep(nearest.from, nearest.to, distance)).mul(seen).mul(air).mul(lamps).mul(rain.mul(0.5).add(0.5)).mul(spread.light).div(eye.add(head.w).pow(2)).div(distance.mul(0.012).add(1)))
    const flat = head.xy.add(vec2(way.y.negate(), way.x).div(distance).mul(aside))
    return vec3(flat.x, cameraPosition.y.sub(below), flat.y)
  })()
  const wide = board.x.div(board.y.mul(spread.aside).add(board.w.mul(0.0008)))
  const long = board.y.div(board.w).sub(board.z).div(spread.up)
  material.colorNode = light.mul(exp(wide.mul(wide).add(long.mul(long)).mul(-0.5)))
  const streaks = new Mesh(createGeometry({ area, buffer }), material)
  streaks.frustumCulled = false
  return streaks
}

/** 1 where the lamp is in sight of the spot on the road that mirrors it, 0 behind a house */
function findSight({ environment, head, from }: { environment: Environment; head: Node<'vec4'>; from: Node<'vec2'> }) {
  return Array.from({ length: looks }, (_, i) => {
    const part = (i + 1) / (looks + 1)
    const flat = mix(from, head.xy, part)
    const roof = readShelter({ environment, place: vec3(flat.x, 0, flat.y) }).r.sub(shelterBase)
    return smoothstep(1.5, 0.5, roof.sub(head.z).sub(head.w.mul(part)))
  }).reduce<Node<'float'>>((least, one) => min(least, one), float(1))
}

function createGeometry({ area, buffer }: { area: Area; buffer: StorageBufferAttribute }) {
  const geometry = new InstancedBufferGeometry()
  const plane = new PlaneGeometry(1, 1)
  geometry.setIndex(plane.index)
  for (const name of ['position', 'normal', 'uv']) geometry.setAttribute(name, plane.getAttribute(name))
  const found = area.lamps.flatMap((lamp, index) => placeHeads({ area, buffer, lamp, index }))
  geometry.setAttribute('head', new InstancedBufferAttribute(new Float32Array(found.flatMap(({ head }) => head)), 4))
  geometry.setAttribute('shine', new InstancedBufferAttribute(new Float32Array(found.flatMap(({ shine }) => shine)), 3))
  geometry.instanceCount = found.length
  return geometry
}

/** The heads of one lamp share its light */
function placeHeads({ area, buffer, lamp: [x, z, angle, kind], index }: { area: Area; buffer: StorageBufferAttribute; lamp: Area['lamps'][number]; index: number }) {
  const { colour, power } = readLampColour({ buffer, index })
  const ground = floorHeight({ area, x, z })
  const heads = findLampHeads(kind)
  colour.multiplyScalar(power / heads.length)
  return heads.map((head) => {
    const { x: aside, y, z: along } = head.applyAxisAngle(up, angle)
    return { head: [x + aside, z + along, ground, y], shine: colour.toArray() }
  })
}
