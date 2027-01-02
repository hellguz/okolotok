import { MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import { attribute, cameraViewMatrix, float, max, mix, mx_noise_float, normalWorldGeometry, positionWorld, smoothstep, texture, vec2, vec3 } from 'three/tsl'
import type { TrackMap } from './create-track-map'
import type { TextureSet } from './load-textures'
import { mipBias } from './mip-bias'
import { readScanNormal } from './read-scan-normal'

const vertexColour = attribute<'vec3'>('color', 'vec3')
/** Metres that the picture shows, and the direction in which it lies a second time to hide that it repeats */
const size = 2
const secondTurn = 2.1

/** Crushed stone under rails from a scan, tinted by the vertex colour */
export function createBallastMaterial({ set, tracks }: { set: TextureSet; tracks: TrackMap[] }) {
  const material = new MeshStandardNodeMaterial()
  material.userData.tracks = tracks
  // on the sides the picture runs on downwards instead of stretching
  const at = positionWorld.xz.sub(normalWorldGeometry.xz.mul(positionWorld.y))
  const share = smoothstep(-0.12, 0.12, mx_noise_float(at.mul(0.55)))
  const [one, two] = [0, secondTurn].map((turn) => readScan({ set, at, turn }))
  const mean = max(texture(set.color, at.div(size)).level(float(10)).rgb, vec3(0.01))
  const dirt = mx_noise_float(at.mul(0.7)).mul(0.08).add(0.97)
  material.colorNode = vertexColour.mul(mix(one.colour, two.colour, share).div(mean)).mul(dirt)
  material.roughnessNode = mix(one.rough, two.rough, share).max(0.7)
  const relief = mix(one.relief, two.relief, share)
  material.normalNode = cameraViewMatrix.transformDirection(normalWorldGeometry.mul(relief.y).add(vec3(relief.x, 0, relief.z)).normalize())
  return material
}

function readScan({ set, at: { x, y: z }, turn }: { set: TextureSet; at: Node<'vec2'>; turn: number }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  const st = vec2(x.mul(cos).add(z.mul(sin)), z.mul(cos).sub(x.mul(sin))).div(size)
  const tilt = readScanNormal(texture(set.normal, st).bias(mipBias)).mul(2).sub(1)
  const relief = vec3(tilt.x.mul(cos).sub(tilt.y.mul(sin)), tilt.z, tilt.x.mul(sin).add(tilt.y.mul(cos)))
  return { colour: texture(set.color, st).bias(mipBias).rgb, rough: texture(set.rough, st).bias(mipBias).r, relief }
}
