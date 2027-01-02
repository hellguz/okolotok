import { DoubleSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, Vector3, Vector4, type Node, type NodeBuilder, type NodeMaterial, type Texture, type UniformArrayNode } from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, float, Fn, int, interleavedGradientNoise, log2, max, min, mix, positionGeometry, positionPrevious, positionViewDirection, positionWorld, renderGroup, select, smoothstep, step, texture, textureSize, uniform, uniformArray, varyingProperty, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import { findCornerLight } from '../rendering/find-corner-light'
import { findIrradiance } from '../rendering/find-irradiance'
import type { Shortcuts } from '../rendering/find-shortcuts'
import { markLeaves } from '../rendering/mark-leaves'
import { markThin } from '../rendering/mark-thin'
import { PixelPlaceNode } from '../rendering/pixel-place-node'
import { findPictureShare, pictureIn } from '../trees/find-picture-share'
import { outlineRows } from '../trees/measure-tree-outline'
import { pad } from '../trees/plan-picture-atlas'
import { treeSpecies } from '../trees/tree-species'
import { leafRange, pictureDepth } from './far-tree-look'
import { findPixelSize } from './find-pixel-size'
import { leafDepth, needleDepth, outside, skyGlow, skyThrough } from './leaf-light'
import { LeafLightingModel } from './leaf-lighting-model'
import { leanTowards } from './lean-towards'
import { mipBias } from './mip-bias'
import { sunlit } from './sunlit'
import { TwigLightingModel } from './twig-lighting-model'

/** What the pictures are read with. For each shape: cells has the corner and size of its first picture in pixels, sizes its height in metres, its species and the middle of its crown, widths nine half widths in metres from bottom to top; glows has for each species the light that comes through a leaf against what it reflects */
export interface FarTreePictures { colours: Texture; infos: Texture; cells: Vector4[]; sizes: Vector4[]; widths: number[]; glows: Vector3[] }

/** Share of the step between two directions over which their pictures dissolve into each other */
const turning = 0.2
/** Stored light from which a pixel is wood, a little above that of the brightest leaves */
const woodFrom = leafRange + 0.08
/** Cover from which a pixel belongs to a leafy tree; more than half, or the gaps of thin crowns would close in the picture's coarser pixels */
const leastCover = 0.62
/** Opacity from which twigs count more for the motion in the picture than what is behind them, and that nobody can see */
const [leastFollowed, faintest] = [0.12, 0.01]
/** Smallest versions of the pictures that keep neighbours apart */
const coarsest = 2
/** How far a leaf turns away from the crown for the light of the sky */
const leafTurn = 0.4
/** How much shorter than a pixel of the picture the way from one of its pixels to the next is, 1 is the usual soft way */
const crispness = 2
/** Pictures until the noise repeats, and the step that spreads it best */
const [cycle, stride] = [64, 5.588238]

/** What corners hand to pixels */
const passed = {
  /** Metres beside the trunk and above the foot in the size of the picture, the direction of the camera around the tree in steps between pictures, and the shape */
  spot: varyingProperty('vec4', 'farTreeSpot'),
  /** Cosine and sine of the direction of the camera in the world, width of the tree against its picture, and which smaller version of the picture is read */
  frame: varyingProperty('vec4', 'farTreeFrame'),
  /** Tint of the tree, and how far the picture has taken over */
  tint: varyingProperty('vec4', 'farTreeTint'),
  light: varyingProperty('vec3', 'farTreeLight'),
}

/** Pictures of whole trees on upright cards that turn towards the camera, lit like the trees they stand for: one material for trees with leaves, one for bare ones */
export function createFarTreeMaterials(pictures: FarTreePictures) {
  return { leafy: createLeafy(pictures), bare: createBare(pictures) }
}

function createLeafy(pictures: FarTreePictures) {
  const { leavesSkipWalls, leafSamples, skipsLamps } = config.treeCost
  const material = new MeshPhysicalNodeMaterial({ side: DoubleSide, alphaTest: leastCover })
  const { colour, cover, normal: own, light: stored, point, beside, share, tint, noise, glow, look } = readPicture({ material, pictures })
  const wood = smoothstep(woodFrom, 0.85, stored)
  const light = mix(stored.div(leafRange).clamp(), float(1), wood).toVar()
  material.opacityNode = select(share.div(pictureIn).greaterThan(noise), cover, 0)
  const pale = min(min(colour.r, colour.g), colour.b).div(max(max(colour.r, colour.g), colour.b).max(1e-3))
  const frosted = config.weather.hasSnow ? smoothstep(0.7, 0.9, pale) : float(0)
  const through = colour.mul(glow).mul(wood.oneMinus()).mul(frosted.mul(0.85).oneMinus()).toVar()
  material.colorNode = colour.add(through.mul(skyThrough)).mul(tint)
  material.mrtNode = markLeaves()
  const crown = cameraViewMatrix.transformDirection(point.normalize()).toVar()
  const sky = cameraViewMatrix.transformDirection(vec3(0, 1, 0))
  const { isDeep, under } = config.crownShade
  const fromBelow = isDeep ? crown.dot(sky).negate().max(0).mul(under).oneMinus() : float(1)
  const [roughness, least, fade, sun] = [look.x, look.y, look.z, look.w]
  material.aoNode = mix(light.pow(fade).mul(least.oneMinus()).add(least).mul(fromBelow), float(1), max(wood, frosted.mul(0.85)))
  const shaded = mix(crown, own, leafTurn).add(sky.mul(wood.oneMinus()).mul(skyGlow)).normalize()
  const lit = leanTowards({ normal: shaded, direction: sky, least: mix(float(0.5), float(-1), wood) })
  material.normalNode = leanTowards({ normal: lit, direction: positionViewDirection, least: float(0.2) })
  material.roughnessNode = roughness
  material.specularIntensityNode = float(0.22)
  material.receivedShadowPositionNode = positionWorld.add(beside)
  const lamps = config.lampLeaves
  material.setupLightingModel = () => new LeafLightingModel({
    normal: own,
    sunlit: { reflected: mix(sunlit(colour), colour, max(wood, frosted)), through: sunlit(through), crown, light, reach: mix(smoothstep(0, outside, light).mul(sun.oneMinus()).add(sun), float(1), wood) },
    lamplit: { reflected: colour, through, crown, reach: mix(light.pow(lamps.fade).mul(1 - lamps.heart).add(lamps.heart), float(1), wood), away: lamps.away },
    gloss: float(0),
    isSimple: leavesSkipWalls,
  })
  if (leavesSkipWalls) material.setupEnvironment = (builder) => (findIrradiance(builder) ? null : MeshPhysicalNodeMaterial.prototype.setupEnvironment.call(material, builder))
  const shortcuts: Shortcuts = { skipsWalls: leavesSkipWalls, skipsLamps, shadowSamples: leafSamples || undefined }
  material.userData.shortcuts = shortcuts
  return material
}

function createBare(pictures: FarTreePictures) {
  const { twigsByCorner, twigSamples, skipsLamps } = config.treeCost
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, transparent: true, depthWrite: false, roughness: 1, alphaTest: faintest })
  const { colour, cover, normal, beside, share } = readPicture({ material, pictures })
  const opacity = cover.mul(share)
  material.opacityNode = opacity
  material.colorNode = colour
  material.normalNode = normal
  material.receivedShadowPositionNode = positionWorld.add(beside)
  material.mrtNode = markThin({ opacity, least: leastFollowed })
  if (twigsByCorner) {
    material.setupEnvironment = (builder) => (findCornerLight(builder) ? null : MeshStandardNodeMaterial.prototype.setupEnvironment.call(material, builder))
    material.setupLightingModel = (builder?: NodeBuilder) => (builder && findCornerLight(builder) ? new TwigLightingModel(passed.light) : MeshStandardNodeMaterial.prototype.setupLightingModel.call(material))
  }
  const shortcuts: Shortcuts = { hasCornerHaze: twigsByCorner, skipsLamps, shadowSamples: twigSamples || undefined }
  material.userData.shortcuts = shortcuts
  return material
}

/** Places the card and reads what the picture shows at a pixel. point is the way out from the middle of the crown and beside the way from the card to the leaves, both in the world */
function readPicture({ material, pictures: { colours, infos, cells, sizes, widths, glows } }: { material: NodeMaterial; pictures: FarTreePictures }) {
  const { directions, texel } = config.farTrees
  const shapes = { cells: uniformArray<'vec4'>(cells, 'vec4'), sizes: uniformArray<'vec4'>(sizes, 'vec4'), widths: uniformArray<'float'>(widths, 'float') }
  material.positionNode = placeCard(shapes)
  const { spot, frame, tint } = passed
  const shift = uniform(0).setGroup(renderGroup).onFrameUpdate(({ frameId }) => (config.picture.smoothing === 'temporal' ? (frameId % cycle) * stride : 0))
  const pixel = vec2(new PixelPlaceNode())
  const noise = interleavedGradientNoise(pixel.add(shift)).toVar()
  const other = interleavedGradientNoise(pixel.yx.add(shift).add(47))
  // between two directions each pixel takes one or the other, which smooths out over time and keeps outlines sharp
  const nearest = spot.z.round()
  const off = spot.z.sub(nearest)
  const swap = off.abs().sub(0.5 - turning).div(turning * 2).clamp().greaterThan(other).select(off.sign(), float(0))
  const picked = nearest.add(swap).add(directions).mod(directions)
  // each picture stands as it was taken: leaves moved by their depth to fit the ways between two directions would bend the trunk
  const angle = off.sub(swap).mul((Math.PI * 2) / directions).toVar()
  const [cos, sin] = [angle.cos().toVar(), angle.sin().toVar()]
  const shape = int(spot.w.round())
  const cell = shapes.cells.element(shape).toVar()
  const size = shapes.sizes.element(shape).toVar()
  const left = cell.x.add(picked.mul(cell.z)).toVar()
  const down = cell.y.add(cell.w).sub(pad).sub(spot.y.div(texel)).clamp(cell.y.add(1), cell.y.add(cell.w).sub(1))
  const atlas = vec2(textureSize(texture(colours), int(0)))
  const along = left.add(cell.z.mul(0.5)).add(spot.x.div(texel)).clamp(left.add(1), left.add(cell.z).sub(1))
  const place = vec2(along, down).div(atlas).toVar()
  const seen = texture(colours, crisp({ place, size: atlas })).level(frame.w).toVar()
  const info = texture(infos, crisp({ place, size: atlas.mul(0.5) })).level(frame.w.sub(1).max(0)).toVar()
  const bright = seen.rgb.div(seen.a.max(0.01))
  // the frame of the picture in the world
  const right = vec3(frame.x.mul(cos).add(frame.y.mul(sin)), 0, frame.x.mul(sin).sub(frame.y.mul(cos))).toVar()
  const front = vec3(right.z.negate(), 0, right.x).toVar()
  const flat = info.xy.mul(2).sub(1).toVar()
  const normal = right.mul(flat.x).add(vec3(0, flat.y, 0)).add(front.mul(flat.dot(flat).oneMinus().max(0.0025).sqrt()))
  const away = info.w.sub(0.5).mul(pictureDepth * 2).toVar()
  const species = int(size.y.round())
  return {
    colour: bright.mul(bright).toVar(),
    cover: seen.a,
    normal: cameraViewMatrix.transformDirection(normal).toVar(),
    light: info.z,
    point: right.mul(spot.x).add(front.mul(away)).add(vec3(0, spot.y.sub(size.z), 0)),
    beside: front.mul(away).mul(frame.z),
    share: tint.w,
    tint: tint.rgb,
    noise,
    glow: uniformArray<'vec3'>(glows, 'vec3').element(species),
    look: uniformArray<'vec4'>(Object.values(treeSpecies).map(describeLeaves), 'vec4').element(species),
  }
}

/** Moves a place in a texture towards the middle of its pixel, so that leaves keep their edges and their own light where the picture is enlarged; size is in pixels */
function crisp({ place, size }: { place: Node<'vec2'>; size: Node<'vec2'> }) {
  const spot = place.mul(size)
  const middle = spot.sub(0.5).floor().add(0.5).toVar()
  const between = spot.sub(middle).sub(0.5).mul(crispness).add(0.5).clamp()
  return middle.add(between).div(size)
}

/** Turns the card around the trunk towards the camera; its outline follows that of the tree, so that little of it is empty */
function placeCard({ cells, sizes, widths }: { cells: UniformArrayNode<'vec4'>; sizes: UniformArrayNode<'vec4'>; widths: UniformArrayNode<'float'> }) {
  const { directions, texel } = config.farTrees
  return Fn((builder: NodeBuilder) => {
    const place = attribute<'vec4'>('place', 'vec4')
    // width and height against the picture, turn in radians, lean to x for each metre up
    const form = attribute<'vec4'>('form', 'vec4')
    // tint, and lean to z
    const look = attribute<'vec4'>('look', 'vec4')
    const shape = int(place.w.round())
    const size = sizes.element(shape).toVar()
    const way = cameraPosition.sub(place.xyz).toVar()
    const towards = way.xz.normalize().toVar()
    const row = int(positionGeometry.y.round())
    const half = widths.element(shape.mul(outlineRows).add(row))
    const pixel = findPixelSize(place.xyz).toVar()
    const share = findPictureShare({ place: place.xyz, species: int(size.y.round()) }).toVar()
    const margin = pixel.div(form.x).max(texel).toVar()
    const across = half.add(margin).min(cells.element(shape).z.mul(texel / 2)).mul(positionGeometry.x)
    const height = positionGeometry.y.div(outlineRows - 1).mul(size.x.add(margin))
    const { spot, frame, tint, light } = passed
    const around = towards.x.atan(towards.y).sub(form.z).div(Math.PI * 2).fract().mul(directions)
    spot.assign(vec4(across, height, around, place.w))
    frame.assign(vec4(towards.y, towards.x, form.x, log2(pixel.div(form.x.mul(texel))).add(mipBias).clamp(0, coarsest)))
    tint.assign(vec4(look.rgb, share))
    const up = height.mul(form.y)
    // a card that is not shown shrinks to a line, which costs no pixels
    const corner = place.xyz.add(vec3(towards.y, 0, towards.x.negate()).mul(across.mul(form.x)).mul(step(0.001, share))).add(vec3(form.w, 1, look.w).mul(up)).toVar()
    positionPrevious.assign(corner)
    const corners = findCornerLight(builder)
    if (corners) light.assign(corners({ position: corner, normal: way.normalize().add(vec3(0, 0.55, 0)).normalize().toVar() }))
    return corner
  })()
}

/** Roughness, then the light in the heart of the crown as in create-leaf-material */
function describeLeaves({ leafShape, leafRoughness }: (typeof treeSpecies)[string]) {
  const { least, fade, sun } = leafShape === 'needle' ? needleDepth : leafDepth
  return new Vector4(leafRoughness, least, fade, sun)
}
