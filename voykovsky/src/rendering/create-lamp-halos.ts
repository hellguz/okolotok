import { Sprite, SpriteNodeMaterial, StorageBufferAttribute, Vector3 } from 'three/webgpu'
import { cameraPosition, cameraProjectionMatrix, cameraWorldMatrix, exp, float, instanceIndex, int, mrt, normalView, screenSize, smoothstep, storage, uniform, uv, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { shownPixel } from '../materials/shown-pixel'
import type { Area } from '../world/area'
import { floorHeight } from '../world/floor-height'
import { findLampHeads } from '../world/street/find-lamp-heads'
import { addsLight } from './adds-light'
import { readLampColour } from './read-lamp-colour'

/** Metres between which the glass, by then thinner than a pixel, hands over to a steady point of light */
export const glassEnds = { from: 40, to: 110 }
/** Width of a far lamp in drawn pixels, its light at 100 m, and how fast that falls with distance */
const point = { pixels: 6, light: 0.6, fall: 0.8 }
/** Metres across and light of the glow in wet or snowy air, and of the plain one while the bloom of the picture is switched off */
const glow = { size: 1.5, wetSize: 3, wet: 0.12, plain: 0.05 }
/** How narrow the bright middle of the glow is; the rest falls with the square of the distance */
const narrow = 4.2
/** Numbers per head of a lamp; a buffer must hold at least one, even where there is no lamp */
const headSize = 8
const up = new Vector3(0, 1, 0)

/** What the glass and the bloom around it cannot show: lamps too far for either, and the lit air below the heads in bad weather. Not drawn by day; the buffer is that of StreetLamps */
export function createLampHalos({ area, buffer, environment }: { area: Area; buffer: StorageBufferAttribute; environment: Environment }) {
  const { lamps, haze, weatherHaze, rain, snowfall, mist } = environment.uniforms
  const heads = area.lamps.flatMap((lamp, index) => placeHeads({ area, buffer, lamp, index }))
  const numbers = storage(new StorageBufferAttribute(heads.length > 0 ? new Float32Array(heads.flat()) : new Float32Array(headSize), 4), 'vec4').toReadOnly()
  const isPlain = uniform(0).onRenderUpdate(() => (config.picture.hasGlow ? 0 : 1))
  const spot = vec4(numbers.element(int(instanceIndex).mul(2))).xyz
  const toLamp = spot.sub(cameraPosition)
  const distance = toLamp.length()
  const pixel = distance.mul(2).div(cameraProjectionMatrix.mul(vec4(0, 1, 0, 0)).y.mul(screenSize.y)).mul(shownPixel)
  // the housing hides the glass from above
  const isBelow = smoothstep(-0.06, 0.02, toLamp.y.div(distance))
  const wet = weatherHaze.mul(60).add(rain.mul(0.3)).add(snowfall.mul(0.35)).add(mist.mul(0.15)).clamp()
  const pointLight = smoothstep(glassEnds.from, glassEnds.to, distance).mul(isBelow).mul(point.light).mul(distance.max(100).div(100).pow(-point.fall))
  const glowLight = wet.mul(glow.wet).add(isPlain.mul(glow.plain)).mul(isBelow)
  // without either the sprite has no size and costs nothing
  const size = pointLight.greaterThan(0).select(pixel.mul(point.pixels), 0).max(glowLight.greaterThan(0).select(wet.mul(glow.wetSize - glow.size).add(glow.size), 0))
  const seenSize = size.toVarying()
  const offset = uv().sub(0.5).mul(seenSize)
  const inPixels = offset.length().div(pixel.toVarying())
  const away = offset.length().div(seenSize.max(1e-6)).mul(2)
  // the second part flattens out to exactly zero at the rim, so the glow has no edge
  const soft = away.mul(narrow).pow(2).add(1).reciprocal().mul(away.pow(2).oneMinus().max(0).pow(2))
  // no light reaches the air above the housing
  const rise = cameraWorldMatrix.mul(vec4(offset, 0, 0)).y
  const isLit = smoothstep(0.3, -0.15, rise)
  const light = exp(inPixels.pow(2).mul(-0.7)).mul(pointLight.toVarying()).add(soft.mul(isLit).mul(glowLight.toVarying()))

  const material = new SpriteNodeMaterial({ transparent: true, ...addsLight, depthWrite: false, fog: false })
  material.positionNode = spot
  material.scaleNode = size
  const colour = vec4(numbers.element(int(instanceIndex).mul(2).add(1))).rgb.mul(exp(distance.mul(haze.add(weatherHaze)).negate())).toVarying()
  material.colorNode = colour.mul(light).mul(lamps)
  material.opacityNode = float(1)
  // as if in full sun, which keeps corner shading away; it would draw the square of the sprite onto the wall behind
  material.mrtNode = mrt({ normal: vec4(normalView, 1) })
  const halos = new Sprite(material)
  halos.count = heads.length
  halos.frustumCulled = false
  return halos
}

/** Place and colour of every head of a lamp, eight numbers each; small lamps are weaker points */
function placeHeads({ area, buffer, lamp: [x, z, angle, kind], index }: { area: Area; buffer: StorageBufferAttribute; lamp: Area['lamps'][number]; index: number }) {
  const { colour, power } = readLampColour({ buffer, index })
  colour.multiplyScalar(Math.min(power, 1) ** 0.5)
  const foot = new Vector3(x, floorHeight({ area, x, z }), z)
  return findLampHeads(kind).map((head) => [...head.applyAxisAngle(up, angle).add(foot).toArray(), 0, ...colour.toArray(), 0])
}
