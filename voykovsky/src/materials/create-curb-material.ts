import place from 'place-data'
import { Color, DoubleSide, MeshStandardNodeMaterial, type Node, type Texture } from 'three/webgpu'
import { attribute, float, floor, Fn, fract, fwidth, If, luminance, mix, mod, mx_noise_float, normalMap, positionWorld, smoothstep, step, texture, uv, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { addWetness } from './add-wetness'
import type { TextureSet } from './load-textures'
import { mipBias } from './mip-bias'
import { readScanNormal } from './read-scan-normal'
import { surfaceScans } from './surface-scans'
import { textureScale } from './texture-scale'

const vertexColour = attribute<'vec3'>('color', 'vec3')
const size = 2.12
const yellow = vec3(0.52, 0.36, 0.09)
const green = vec3(0.09, 0.22, 0.15)
/** Share of sand and dirt on kerbs */
const dirt = place.ground.worn?.kerbs ?? 0
const sand = vec3(...(place.ground.worn?.sand ?? [0, 0, 0]))
const [white, black] = [vec3(0.5, 0.49, 0.46), vec3(0.045, 0.045, 0.043)]
const [pale, red] = (place.ground.stoneKerbs?.colours ?? []).map((colour) => vec3(...new Color(colour).toArray()))
const [firstPaint, secondPaint] = place.ground.kerbPaint === 'black-white' ? [white, black] : [yellow, green]

/** Places in the uv of a kerb: the faces lie above side, meet the road at foot and end at top */
const [side, foot, top] = [0.39, 0.56, 0.74]
/** Metres from the road to the top of a kerb */
const rise = 0.13

/** Concrete kerb stones one metre long; the painted ones alternate between worn yellow and green, as in photo 363804551909949, or between white and black where the place says so */
export function createCurbMaterial({ set, isPainted, environment }: { set: TextureSet; isPainted: boolean; environment: Environment }) {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide })
  material.userData.isDusted = true
  material.userData.lift = uv().y.lessThan(side).select(rise, uv().y.sub(foot).mul(0.933))
  const st = uv().div(textureScale.follow({ group: 'ground', size: [size, size] }))
  surfaceScans.set(material, () => [{ map: set.color, st }])
  // the scan is of coarser stone than the kerbs here, so only part of its pattern shows
  const detail = mix(float(1), luminance(texture(set.color, st).bias(mipBias).rgb).div(readMean(set.color)), 0.5)
  // tyres and boots leave dark smears, frost breaks the edges
  const smears = smoothstep(-0.1, 0.6, mx_noise_float(positionWorld.mul(vec3(2.3, 5, 2.3)))).mul(0.3)
  const along = uv().x
  const gap = fract(along).sub(0.5).abs().sub(0.5).abs()
  const blur = fwidth(along).add(0.002)
  const joint = smoothstep(blur.add(0.008), 0.004, gap).mul(float(0.012).div(blur.max(0.012)))
  const wear = smoothstep(0.25, 0.55, mx_noise_float(positionWorld.mul(6)).add(detail.oneMinus().mul(0.8)))
  const paint = mix(firstPaint, secondPaint, step(0.5, mod(floor(along), 2)))
  const plain = pale ? createGranite() : vertexColour
  const stone = isPainted ? mix(paint, plain, wear) : plain
  const soiled = dirt ? mix(stone, sand, smoothstep(0.45, -0.35, mx_noise_float(positionWorld.mul(vec3(1.7, 4, 1.7))).add(mx_noise_float(positionWorld.mul(13)).mul(0.4))).mul(dirt)) : stone
  const tone = mx_noise_float(floor(along).mul(3.7)).mul(0.12).add(1)
  const damp = createDamp(environment.uniforms.damp)
  const colour = soiled.mul(detail).mul(tone).mul(joint.mul(-0.6).add(1)).mul(smears.oneMinus()).mul(damp.mul(0.5).oneMinus())
  material.normalNode = normalMap(readScanNormal(texture(set.normal, st).bias(mipBias)))
  addWetness({ material, colour, roughness: mix(texture(set.rough, st).bias(mipBias).r, float(0.6), damp.mul(0.7)), environment })
  return material
}

/** Every stone has its own share of red, with grains of feldspar and dark mica */
function createGranite() {
  const share = mx_noise_float(floor(uv().x).mul(5.3).add(0.4)).mul(0.9).add(0.5).clamp()
  const grain = mx_noise_float(positionWorld.mul(90)).mul(0.28).add(mx_noise_float(positionWorld.mul(21)).mul(0.14)).add(1)
  return mix(pale, red, share).mul(grain)
}

/** Meltwater climbs up the faces from the road, and the porous top keeps some of it; nothing is worked out in dry weather */
function createDamp(damp: Node<'float'>) {
  return Fn(() => {
    const result = float(0).toVar()
    If(damp.greaterThan(0), () => {
      const patchy = mx_noise_float(positionWorld.mul(1.1)).mul(0.6).add(mx_noise_float(positionWorld.mul(7)).mul(0.25))
      const low = mix(float(0.12), smoothstep(top, foot, uv().y).mul(0.75).add(0.1), step(side, uv().y))
      result.assign(smoothstep(0.1, 0.5, low.add(patchy).sub(damp.sqrt().oneMinus().mul(0.25))).mul(smoothstep(0, 0.1, damp)))
    })
    return result
  })().toVar()
}

/** The smallest version of a scan holds its mean colour */
function readMean(map: Texture) {
  return luminance(texture(map, uv()).level(float(10)).rgb).max(0.01)
}
