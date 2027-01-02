import { DoubleSide, MeshStandardNodeMaterial, type Node } from 'three/webgpu'
import { attribute, float, floor, fract, fwidth, hash, luminance, max, min, mix, mx_noise_float, normalMap, normalWorld, positionWorld, smoothstep, texture, uniform, uv, vec2, vec3, vertexStage } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { addWetness } from './add-wetness'
import { createChips } from './create-chips'
import type { Stains } from './create-stains'
import { createWear } from './create-wear'
import { dullSheen } from './dull-sheen'
import type { TextureSet } from './load-textures'
import { mipBias } from './mip-bias'
import { readScanNormal } from './read-scan-normal'
import { noiseAt } from './noise-at'
import { readNoise } from './read-noise'
import { surfaceScans } from './surface-scans'
import { textureScale } from './texture-scale'

/** How a wall looks, apart from its pictures and surroundings */
export interface WallLook {
  /** Real width and height of the scan in metres */
  size: [number, number]
  /** How strongly the light and dark spots of the scan show */
  contrast: number
  /** Without it only the brightness of the scan shows. ratio: the scan also shifts the hue of the vertex colour, for bricks, tiles and stones that differ. own: the vertex colour tints what is grey in the scan, while rust, moss and bare wood keep their own colour */
  hues?: 'ratio' | 'own'
  /** Share of the vertex colour that stays, instead of the shares of config.walls; burnt clay is duller than red paint */
  saturation?: number
  /** The scan lies on its side */
  isTurned?: boolean
  /** Tiles that differ in tone: width, height and strength; every other row is shifted by half */
  tones?: [number, number, number]
  /** Drawn joints: width and height of a piece and width of the joint in metres; contrasting joints are light on dark walls and dark on light ones */
  joints?: { size: [number, number]; width: number; stagger?: number; isContrasting?: boolean; /** One row in so many shows the short ends of the pieces */ headerEvery?: number; /** How much darker plain joints are */ depth?: number; /** Share of the joints that has been filled or painted over, in short stretches */ filled?: number; /** Share by which the depth changes from place to place */ unevenness?: number; /** How strongly single pieces differ, from warm and light to cool and dark */ variety?: number }
  metalness?: number
  /** How strongly the bumps of the scan show */
  relief?: number
  /** Dirt of an outside wall, see create-wear; needs stains */
  wear?: { strength: number; courses?: number }
  /** Share of the dirt that stays; rain washes polished stone */
  dirt?: number
  /** Thick glossy paint instead of the bare scan: its roughness, and the share that has chipped off and shows the lighter ground */
  paint?: { roughness: number; chips: number }
  /** Snow slides off it where it is steep */
  isSlippery?: boolean
}

interface WallOptions extends WallLook {
  set: TextureSet
  /** Dirt near sills, pipes and the ground, see create-stains */
  stains?: Stains
  /** Given where rain falls on the material */
  environment?: Environment
}

const vertexColour = attribute<'vec3'>('color', 'vec3')
/** Smallest version of a 1024 pixel scan, which holds its mean colour */
const meanLevel = 10
/** Render under chipped paint */
const bareGround = vec3(0.2, 0.2, 0.19)

/** Scan tinted by the vertex colour; uv is in metres. Sizes and strengths are uniforms, so that walls of the same kind share one shader, which shortens the start */
export function createWallMaterial({ set, size, contrast, hues, saturation: ownSaturation, isTurned = false, tones, joints, metalness = 0, relief = 1, wear, stains, dirt = 1, paint, environment, isSlippery = false }: WallOptions) {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, metalness })
  material.userData.isSlippery = isSlippery
  const st = (isTurned ? vec2(uv().y, uv().x.negate()) : uv()).div(textureScale.follow({ group: 'walls', size }))
  surfaceScans.set(material, () => [{ map: set.color, st }])
  const detail = luminance(texture(set.color, st).bias(mipBias).rgb).div(readMean({ set, st }))
  if (wear && !stains) throw new Error('A wall with wear needs stains')
  const weather = wear && stains ? createWear({ ...wear, pattern: stains.pattern }) : vec3(createClouds().mul(0.07).add(1))
  const { saturation, redSaturation, redness: [from, to] } = config.walls
  const redness = vertexColour.r.add(vertexColour.b).sub(vertexColour.g.mul(2)).div(max(vertexColour.r, 0.01))
  const pigment = mix(vec3(luminance(vertexColour)), vertexColour, ownSaturation === undefined ? mix(float(saturation), float(redSaturation), smoothstep(from, to, redness)) : uniform(ownSaturation))
  const tinted = hues ? tintByHue({ set, st, pigment, contrast, hues }) : pigment.mul(mix(float(1), detail, uniform(contrast)))
  const colour = tinted.mul(weather)
  const toned = tones ? colour.mul(createTones(tones)) : colour
  const joined = joints ? addJoints({ colour: toned, joints }) : toned
  const chips = paint ? createChips(paint.chips).toVar() : undefined
  const worn = chips ? mix(joined, bareGround.mul(detail), chips.mul(0.8)) : joined
  const dirty = stains ? worn.mul(mix(vec3(1), stains.colour, uniform(dirt))) : worn
  material.colorNode = dirty
  const bumps = readScanNormal(texture(set.normal, st).bias(mipBias))
  material.normalNode = normalMap(isTurned ? vec3(bumps.g.oneMinus(), bumps.r, bumps.b) : bumps, vec2(uniform(relief)))
  const rough = texture(set.rough, st).bias(mipBias).r
  const surface = paint && chips ? mix(rough.sub(0.5).mul(0.35).add(uniform(paint.roughness)).max(0.12), float(0.85), chips) : rough.max(0.3)
  const dirtyRough = stains ? surface.mul(stains.roughness) : surface
  material.roughnessNode = dirtyRough
  const { sheen: dry } = config.facades
  // what looks sideways mirrors houses and trees, not the sky
  const sheen = paint ? smoothstep(-0.2, 0.75, normalWorld.y).mul(0.9).add(0.1) : dry < 1 && !metalness ? float(dry) : undefined
  if (sheen) dullSheen({ material, gloss: sheen })
  if (environment) addWetness({ material, colour: dirty, roughness: dirtyRough, environment, sheen })
  return material
}

/** Mean brightness of the scan; it is the same everywhere, so the corners of a triangle can look it up for all its points */
function readMean({ set, st }: { set: TextureSet; st: Node<'vec2'> }) {
  const mean = max(luminance(texture(set.color, st).level(float(meanLevel)).rgb), 0.01)
  return config.walls.readsNoise ? vertexStage(mean) : mean
}

/** Vertex colour with the hues of the scan, see hues in WallLook */
function tintByHue({ set, st, pigment, contrast, hues }: { set: TextureSet; st: Node<'vec2'>; pigment: Node<'vec3'>; contrast: number; hues: NonNullable<WallLook['hues']> }) {
  const scan = texture(set.color, st).bias(mipBias).rgb
  if (hues === 'ratio') {
    const smallest = max(texture(set.color, st).level(float(meanLevel)).rgb, vec3(0.01))
    const mean = config.walls.readsNoise ? vertexStage(smallest) : smallest
    return pigment.mul(mix(vec3(1), scan.div(mean), uniform(contrast)))
  }
  const brightest = max(scan.r, max(scan.g, scan.b))
  const saturation = brightest.sub(min(scan.r, min(scan.g, scan.b))).div(max(brightest, 0.01))
  const isOwn = smoothstep(0.3, 0.6, saturation)
  return mix(pigment.mul(mix(float(1), luminance(scan).div(readMean({ set, st })), uniform(contrast))), scan, isOwn)
}

/** Faint light and dark areas several metres wide */
function createClouds() {
  if (!config.walls.readsNoise) return mx_noise_float(positionWorld.mul(vec3(0.35, 0.12, 0.35)))
  return readNoise(positionWorld.xz.mul(0.35).add(positionWorld.y.mul(0.12)))
}

function createTones(tones: [number, number, number]) {
  const [width, height, strength] = tones.map((value) => uniform(value))
  const row = floor(uv().y.div(height))
  const column = floor(uv().x.div(width).add(row.mul(0.5)))
  const blur = max(fwidth(uv().x), fwidth(uv().y))
  // too small to see from afar, where single tiles would only flicker
  const visible = smoothstep(height, height.mul(0.2), blur)
  return hash(column.add(row.mul(71)).add(5000)).sub(0.5).mul(strength).mul(visible).add(1)
}

function addJoints({ colour, joints: { isContrasting = false, headerEvery = 0, stagger = 0, depth = 0.4, filled = 0, unevenness = 0, variety = 0, ...joints } }: { colour: Node<'vec3'>; joints: NonNullable<WallOptions['joints']> }) {
  const [length, height, half] = [...joints.size, joints.width / 2].map((value) => uniform(value))
  const row = floor(uv().y.div(height))
  const wide = headerEvery ? mix(length, length.div(2), row.mod(headerEvery).equal(headerEvery - 1).select(1, 0)) : length
  const cell = vec2(uv().x.div(wide).add(row.mul(uniform(stagger))), uv().y.div(height))
  const edge = fract(cell).sub(0.5).abs().sub(0.5).abs().mul(vec2(wide, height))
  const piece = floor(cell)
  const chance = hash(piece.x.add(piece.y.mul(57)).add(3000)).sub(0.5).mul(uniform(variety)).mul(smoothstep(height, height.mul(0.2), max(fwidth(uv().x), fwidth(uv().y))))
  const varied = colour.mul(vec3(0.75, 0.95, 1.25).mul(chance).add(1))
  const blur = fwidth(uv()).add(0.002)
  // joints narrower than a pixel fade instead of growing, each direction for itself because walls are mostly seen from the side
  const upright = smoothstep(blur.x.add(half), half.mul(0.6), edge.x).mul(half.div(blur.x.max(half)))
  const level = smoothstep(blur.y.add(half), half.mul(0.6), edge.y).mul(half.div(blur.y.max(half)))
  const even = max(upright, level)
  const open = filled ? mix(float(1), smoothstep(-0.16, 0.2, noiseAt(vec3(uv().mul(6.5), 3)).add(noiseAt(vec3(uv().mul(1.1), 8)).mul(0.6))), uniform(filled)) : float(1)
  const line = (unevenness ? even.mul(noiseAt(vec3(uv().mul(2.3), 0)).mul(uniform(unevenness * 1.4)).add(1).clamp(0, 1.4)) : even).mul(open)
  if (!isContrasting) return varied.mul(vec3(0.94, 1, 1.05).mul(line.mul(uniform(-depth))).add(1))
  const isDark = smoothstep(0.42, 0.3, luminance(vertexColour))
  return mix(varied, mix(varied.mul(0.45), vec3(0.74, 0.72, 0.67), isDark), line.mul(0.92))
}
