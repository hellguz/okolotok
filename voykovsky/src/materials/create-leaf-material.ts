import { Color, DoubleSide, EqualDepth, MathUtils, Mesh, MeshBasicNodeMaterial, MeshPhysicalNodeMaterial, Vector3, Vector4, type DataTexture, type Node, type NodeFrame, type NodeMaterial } from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, cameraWorldMatrix, context, float, Fn, int, max, mix, mrt, normalLocal, normalViewGeometry, positionLocal, positionPrevious, positionView, positionViewDirection, select, sin, smoothstep, step, texture, time, uniform, uniformArray, uv, varying, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import { highestCushion } from '../trees/add-cushions'
import { LeafLightingModel } from './leaf-lighting-model'
import type { Environment } from '../environment/environment'
import type { DrawnLeaves } from '../trees/leaf-pictures'
import type { Foliage } from '../trees/find-foliage'
import { findPictureShare, pictureIn } from '../trees/find-picture-share'
import { hasPictures } from '../trees/has-pictures'
import { treeBands } from '../trees/tree-bands'
import { leafBands } from '../trees/create-bands'
import { treeSpecies, type TreeSpecies } from '../trees/tree-species'
import { findIrradiance } from '../rendering/find-irradiance'
import type { Shortcuts } from '../rendering/find-shortcuts'
import { markLeaves } from '../rendering/mark-leaves'
import { previousTime } from '../rendering/previous-time'
import { rimeColour } from './find-rime'
import { findDumped, findHeaped, findTreeSnow, whiten } from './find-tree-snow'
import { createFlatMaterial } from './create-flat-material'
import { createPictureSource, type PictureLook } from './create-picture-source'
import { leafPasses } from './leaf-passes'
import { createLeafCover, createLeafTexture, redrawLeafTexture } from './create-leaf-texture'
import { leafAlphaTest as alphaTest } from './draw-leaf-picture'
import { leafDepth, needleDepth, outside, skyGlow, skyThrough, sunThrough } from './leaf-light'
import { leanTowards } from './lean-towards'
import { mipBias } from './mip-bias'
import { sunlit } from './sunlit'

type PictureName = 'spray' | 'clump' | 'sprayCover' | 'clumpCover'
type LeafModel = ReturnType<typeof createFoliage>

/** What differs between species of leaves. Every material carries its own in userData.leaf and all share the nodes that read it, so that a shader is only written once for all species */
interface Leaf {
  /** How bare the twigs are, how much sharper the pictures are read, metres of stir in the breeze, and the number of the species. In fours, so that few values are set for each drawn object */
  season: Vector4
  /** Spread of the colours, light that comes through, roughness, and how fast sky light fades into the crown */
  kind: Vector4
  /** Sky light left in the heart of a crown and what comes on top outside, and the same for the sun, see leafDepth */
  depth: Vector4
  leaf: Color
  glow: Color
  twig: Color
  /** Colours of open flowers and of buds, for species that flower */
  petal: Color
  bud: Color
  pictures: Partial<Record<PictureName, DataTexture>>
}

/** The first materials of each kind of leaf, which those of all species are copies of; a forest keeps them while it is planted */
export type LeafModels = Map<string, LeafModel>

/** How much single leaves tilt away from the surface of the crown, for the sky and for the sun */
const leafTurn = 0.9
const sunTurn = 2
/** Brightness of all leaves against the colours measured for their species */
const leafTone = 0.97
/** Weak shine of leaves turned to the sun */
const leafGloss = 0.03
/** Metres between leaves and what casts their shadow */
const casterGap = 0.08
/** Least turn of leaf normals towards the camera, as a cosine */
const leastFacing = float(0.2)
/** Least turn of leaf normals towards the sky, as a cosine */
const leastSky = float(0.5)
/** Part of the overlap in which a single cluster withers or grows, 0-1 */
const fadeWidth = 0.15
/** Negative picks sharper mipmaps; temporal anti-aliasing smooths the result. Young leaves on bare twigs need calmer ones, or they would flicker */
const sharpness = { leafy: -1.3, bare: -0.45 }
/** Metres that grown and young leaves move in the breeze */
const stir = { leafy: 0.022, bare: 0.008 }
/** Colours that leaves take on in spring and autumn, and how far those go */
const young = { leaf: new Color('#b9b030'), glow: new Color('#e8d83c'), most: 0.95 }
const yellow = { leaf: new Color('#a98a34'), glow: new Color('#d2a63a'), most: 0.85 }
/** Light that comes through a petal against what it reflects, warmer than the petal itself, and how much of it there is for the eye that sees a whole crown from afar */
const petalGlow = new Color(0.62, 0.55, 0.43)
const petalShare = 0.5
/** Brightness of the yellow middle of a flower, and of the darkest and the brightest petal */
const petalTone = { middle: 0.44, from: 0.62, to: 0.97 }
const flowerMiddle = vec3(0.5, 0.42, 0.11)
/** Light in the heart of a leafless crown against that at its outside */
const bareLight = 0.85
/** How much more opaque leaves are on cards without a fold, which are 8 % smaller, so that crowns keep their cover; found by counting leaf pixels */
const flatCover = 1.07
/** Metres from the foot of a tree to the middle of its crown, roughly, for telling the near side of a distant crown from its far side */
const crownHeight = 8
/** Hoar frost on needles: share of it in the heart of a crown and on the underside, how much it whitens at most, and how much of the shade in the crown it lights up */
const hoar = { heart: 0.6, below: 0.85, most: 0.97, light: 0.85 }

/** Foliage of one species: close sprays, bigger clumps for distant crowns, and shadow casters; pictures are given where they have been drawn beside the page */
export function createLeafMaterials({ species, foliage: first, pictures, environment, models }: { species: TreeSpecies; foliage: Foliage; pictures?: DrawnLeaves; environment: Environment; models: LeafModels }) {
  const spray = createLeafTexture({ species, kind: 'spray', foliage: first, levels: pictures?.spray })
  const clump = createLeafTexture({ species, kind: 'clump', foliage: first, levels: pictures?.clump })
  const covers = config.treeCost.leafCoverMap ? { sprayCover: createLeafCover(spray), clumpCover: createLeafCover(clump) } : undefined
  const maps = [spray, clump, ...(covers ? [covers.sprayCover, covers.clumpCover] : [])]
  leafPasses.addMaps(maps)
  leafPasses.setBackCut(config.treeCost.leafBackCut)
  leafPasses.flatGain.value = flatCover
  const leaf = createLeaf({ species, pictures: { spray, clump, ...covers } })
  turnLeaf({ leaf, species, foliage: first })
  let drawnFor = JSON.stringify(first)
  const shadow = new MeshBasicNodeMaterial({ side: DoubleSide })
  // three.js writes the shader of shadows again for every material, so there is nothing to share
  const [sharp, reach] = [uniform(0).onObjectUpdate(() => leaf.season.y), uniform(0).onObjectUpdate(() => leaf.season.z)]
  // shadow maps do not read opacityNode, so whole cards would cast rectangles; the wood in the same mesh has no holes
  shadow.maskShadowNode = max(texture(spray).bias(sharp).a, varying(step(0.5, attribute<'vec4'>('color', 'vec4').w))).greaterThan(alphaTest)
  // seen from the sun, casters stand a little behind the leaves they belong to, or those would be dotted with their own shadow
  shadow.positionNode = sway(positionLocal, reach).sub(cameraWorldMatrix.transformDirection(vec3(0, 0, 1)).mul(casterGap))
  let isBlooming = first.blossom !== undefined
  const near = copyModel({ model: findModel({ models, species, leaf, environment, isFar: false, isBlooming }), leaf, isFar: false })
  const distant = copyModel({ model: findModel({ models, species, leaf, environment, isFar: true, isBlooming }), leaf, isFar: true })
  return {
    near: near.material,
    distant: distant.material,
    /** Drawn before the others when trees are shared, see drawDepthFirst */
    depth: { near: near.depth, distant: distant.depth },
    shadow,
    /** What the distant leaves are drawn with into pictures of whole trees */
    picture: distant.picture,
    /** The pictures of the leaves, which belong to these materials alone */
    maps,
    /** Light that comes through a leaf against what it reflects */
    findGlow: () => {
      const glow = new Vector3(leaf.glow.r / leaf.leaf.r, leaf.glow.g / leaf.leaf.g, leaf.glow.b / leaf.leaf.b).multiplyScalar(leaf.kind.y)
      return isBlooming ? glow.lerp(new Vector3().setFromColor(petalGlow), petalShare) : glow
    },
    /** The work of changing to another season, in parts that are short enough for one picture each */
    follow: (foliage: Foliage) => {
      const wanted = JSON.stringify(foliage)
      if (foliage.share === 0 || wanted === drawnFor) return []
      // from now on, as all parts are done in the order in which they were asked for
      drawnFor = wanted
      return [
        () => {
          turnLeaf({ leaf, species, foliage })
          if (isBlooming !== (foliage.blossom !== undefined)) {
            isBlooming = !isBlooming
            changeLook({ own: near, model: findModel({ models, species, leaf, environment, isFar: false, isBlooming }) })
            changeLook({ own: distant, model: findModel({ models, species, leaf, environment, isFar: true, isBlooming }) })
          }
          redrawLeafTexture({ map: spray, species, kind: 'spray', foliage })
        },
        () => redrawLeafTexture({ map: clump, species, kind: 'clump', foliage }),
      ]
    },
  }
}

function createLeaf({ species, pictures }: { species: TreeSpecies; pictures: Leaf['pictures'] }): Leaf {
  const { least, fade, sun } = species.leafShape === 'needle' ? needleDepth : leafDepth
  return {
    season: new Vector4(0, 0, 0, Object.values(treeSpecies).indexOf(species)),
    kind: new Vector4(species.leafColourVariation * 2, sunThrough * species.leafTranslucency, species.leafRoughness, fade),
    depth: new Vector4(least, 1 - least, sun, 1 - sun),
    leaf: new Color(),
    glow: new Color(),
    twig: new Color(),
    petal: new Color(species.flowers?.petal),
    bud: new Color(species.flowers?.bud),
    pictures,
  }
}

/** Gives leaves the look of a season */
function turnLeaf({ leaf, species, foliage: { bare, size, yellow: turned } }: { leaf: Leaf; species: TreeSpecies; foliage: Foliage }) {
  leaf.season.set(bare, MathUtils.lerp(sharpness.leafy, sharpness.bare, bare), MathUtils.lerp(stir.leafy, stir.bare, bare), leaf.season.w)
  const fresh = (1 - size) * young.most
  leaf.leaf.copy(pale(species.leafColour, 0.08)).lerp(young.leaf, fresh).lerp(yellow.leaf, turned * yellow.most)
  leaf.glow.copy(pale(species.leafGlow, 0.26)).lerp(young.glow, fresh).lerp(yellow.glow, turned * yellow.most)
  leaf.twig.set(species.barkColour)
  if (species.habit) leaf.twig.lerp(new Color(species.habit.colour), Math.min(bare * 2, 1))
}

/** All species share a model, but needles have one of their own where snow can lie on them, and so have trees in flower, which is only made in those weeks */
function findModel({ models, species: { leafShape }, leaf, environment, isFar, isBlooming }: { models: LeafModels; species: TreeSpecies; leaf: Leaf; environment: Environment; isFar: boolean; isBlooming: boolean }) {
  const isLaden = leafShape === 'needle' && config.weather.hasSnow
  const name = `${isLaden} ${isFar} ${isBlooming}`
  const model = models.get(name) ?? createFoliage({ isLaden, pictures: leaf.pictures, environment, isFar, isBlooming })
  models.set(name, model)
  return model
}

/** The materials of one species: the same nodes as those of the model with other values */
function copyModel({ model: { material, depth, picture }, leaf, isFar }: { model: LeafModel; leaf: Leaf; isFar: boolean }) {
  const own = { material: copyMaterial({ material, leaf }), depth: depth && copyMaterial({ material: depth, leaf }), picture: copyMaterial({ material: picture, leaf }) }
  if (own.depth) leafPasses.add({ lit: own.material, depth: own.depth, isFar })
  return own
}

/** Gives the materials of a species the colours and light of another model. What cuts the leaves out and where they stand is the same in all models, so the depth pass stays */
function changeLook({ own, model }: { own: ReturnType<typeof copyModel>; model: LeafModel }) {
  own.material.colorNode = model.material.colorNode
  own.material.aoNode = model.material.aoNode
  own.material.normalNode = model.material.normalNode
  own.material.setupLightingModel = model.material.setupLightingModel
  own.picture.mrtNode = model.picture.mrtNode
  own.material.needsUpdate = true
  own.picture.needsUpdate = true
}

function copyMaterial<Kind extends NodeMaterial>({ material, leaf }: { material: Kind; leaf: Leaf }) {
  const copy = material.clone()
  // three.js copies nodes but not the functions that a material got for itself
  copy.setupLightingModel = material.setupLightingModel
  copy.setupEnvironment = material.setupEnvironment
  copy.userData.leaf = leaf
  return copy
}

/** Values of the species whose leaves are being drawn; asks the mesh for its material, as shadows and the view of all edges draw with one of their own */
function readLeaf({ object }: NodeFrame): Leaf {
  const leaf: Leaf | undefined = object instanceof Mesh ? object.material.userData.leaf : undefined
  if (!leaf) throw new Error('A material of leaves needs userData.leaf')
  return leaf
}

function createState() {
  const season = uniform(new Vector4()).onObjectUpdate((frame) => readLeaf(frame).season)
  const kind = uniform(new Vector4()).onObjectUpdate((frame) => readLeaf(frame).kind)
  const depth = uniform(new Vector4()).onObjectUpdate((frame) => readLeaf(frame).depth)
  return {
    bare: season.x,
    sharpness: season.y,
    stir: season.z,
    species: int(season.w),
    variation: kind.x,
    through: kind.y,
    roughness: kind.z,
    fade: kind.w,
    skyLeast: depth.x,
    skyRest: depth.y,
    sunLeast: depth.z,
    sunRest: depth.w,
    leaf: uniform(new Color()).onObjectUpdate((frame) => readLeaf(frame).leaf),
    glow: uniform(new Color()).onObjectUpdate((frame) => readLeaf(frame).glow),
    twig: uniform(new Color()).onObjectUpdate((frame) => readLeaf(frame).twig),
  }
}

/** Reads a picture of the species whose leaves are being drawn; first is that of any species */
function readPicture({ name, first, coarser }: { name: PictureName; first: DataTexture; coarser: Node<'float'> }) {
  const drawn = texture(first).bias(coarser)
  drawn.onObjectUpdate((frame) => {
    const picture = readLeaf(frame).pictures[name]
    if (!picture) throw new Error(`Leaves lack their picture ${name}`)
    drawn.value = picture
  })
  return drawn
}

/** Two-sided leaves that let sunlight glow through, with a light breeze; what differs per species is read from the material */
function createFoliage({ isLaden, pictures, environment, isFar, isBlooming }: { isLaden: boolean; pictures: Leaf['pictures']; environment: Environment; isFar: boolean; isBlooming: boolean }) {
  const { leavesFirst, leavesSkipWalls, leafSamples, skipsLamps, flatLeaves, hidesLitLeaves } = config.treeCost
  const material = new MeshPhysicalNodeMaterial({ side: DoubleSide, alphaTest })
  const name = isFar ? 'clump' : 'spray'
  const { [name]: map, [`${name}Cover` as const]: cover } = pictures
  if (!map) throw new Error('Leaves need a picture')
  const state = createState()
  const cluster = attribute<'vec4'>('color', 'vec4')
  const [light, hue, isTrunk] = [mix(cluster.x, float(1), state.bare.mul(bareLight)), cluster.y, step(0.5, cluster.w)]
  // the same at all corners of a triangle; on its own the depth pass need not carry the whole colour along
  const wood = varying(isTrunk)
  const { place, band, isFlat } = config.trees.isShared ? readSharedPlace() : readOwnPlace()
  // clusters leave while the picture of the whole tree, which comes a little earlier, stays behind them
  const pictured = hasPictures() ? findPictureShare({ place, species: state.species }).sub(1 - pictureIn).div(pictureIn).clamp() : float(0)
  // only the cards of distant crowns have one direction each, and only shared meshes can leave some out while the page runs
  const front = isFar && config.trees.isShared ? isInFront(place) : float(1)
  const share = max(shareShown({ hue, place, band }).mul(front), isTrunk).mul(step(pictured, hue.mul(47.3).fract().mul(0.98).add(0.01)))
  const shown = varying(share)
  const coarser = state.sharpness.add(mipBias).add(leafPasses.blur)
  const drawn = readPicture({ name, first: map, coarser })
  // what cuts the leaves out; the lit pass does not read it when the depth pass has done so
  const read = cover ? readPicture({ name: `${name}Cover`, first: cover, coarser }).r : drawn.a
  const opacity = !isFar && config.trees.flatFrom > 0 ? read.mul(mix(float(1), leafPasses.flatGain, varying(isFlat))) : read
  const isWood = isBlooming ? wood : max(wood, smoothstep(0.35, 0.7, drawn.g))
  const isLeaf = isWood.oneMinus()
  const shift = drawn.b.sub(0.5).add(hue.sub(0.5)).mul(state.variation)
  // brightness 0.6 is the average leaf in the texture
  const brightness = drawn.r.div(0.6).mul(isWood.oneMinus().mul(leafTone - 1).add(1))
  const leaf = state.leaf.mul(brightness).mul(vec3(shift.add(1), shift.mul(0.35).add(1), shift.mul(-1).add(1)))
  const leafy = mix(leaf, mix(state.twig, cluster.rgb, wood), isWood)
  const flower = isBlooming ? createPetals({ drawn, wood }) : undefined
  const green = flower ? mix(leafy, flower.colour, flower.share) : leafy
  // the side of a cluster that is seen: its upper side carries snow, its lower side stays dark
  const face = positionView.dFdx().cross(positionView.dFdy()).normalize()
  const seen = face.mul(face.dot(positionViewDirection).sign())
  const sky = cameraViewMatrix.transformDirection(vec3(0, 1, 0))
  const snow = isLaden ? createLoad({ environment, light, hue, drawn, opacity, cluster, upwards: seen.dot(sky) }) : undefined
  const laden = snow ? snow.laden : float(0)
  const rime = snow ? findHoar({ environment, light, drawn, upwards: seen.dot(sky) }) : float(0)
  const frosted = max(laden, rime)
  const reflected = snow ? mix(mix(green.mul(snow.dark), rimeColour, rime), snow.white, laden) : green
  const passed = state.glow.mul(brightness).mul(isLeaf).mul(frosted.mul(0.85).oneMinus()).mul(state.through)
  const through = flower ? mix(passed, flower.through, flower.share) : passed
  material.colorNode = reflected.add(through.mul(skyThrough))
  const flat = smoothstep(0.05, 0.4, face.dot(positionView.normalize()).abs())
  material.opacityNode = max((snow ? mix(opacity.mul(flat), snow.cover, snow.isCushion) : opacity.mul(flat)).mul(shown), wood)
  material.mrtNode = markLeaves()
  const skyReach = light.pow(state.fade).mul(state.skyRest).add(state.skyLeast)
  const sunReach = mix(smoothstep(0, outside, light).mul(state.sunRest).add(state.sunLeast), float(1), wood)
  const crown = normalViewGeometry.normalize()
  const turn = vec3(drawn.b, drawn.b.mul(7).fract(), drawn.b.mul(13).fract()).sub(0.5).mul(wood.oneMinus())
  // sky light follows the crown, so both faces of a leaf cluster get about the same
  // the ground below a crown lies in its shade, so little light comes from there
  const { isDeep, under } = config.crownShade
  const fromBelow = isDeep ? crown.dot(sky).negate().max(0).mul(under).oneMinus() : float(1)
  material.aoNode = mix(skyReach.mul(fromBelow), float(1), max(wood, rime.mul(hoar.light)))
  const shaded = crown.add(turn.mul(laden.mul(-0.75).add(1)).mul(leafTurn)).add(sky.mul(wood.oneMinus()).mul(skyGlow)).normalize()
  // the ground reflects almost nothing, so leaves facing down would be black instead of lit through from above
  const lit = leanTowards({ normal: shaded, direction: sky, least: mix(leastSky, float(-1), wood) })
  // normals facing away from the camera would count as fully occluded
  material.normalNode = leanTowards({ normal: lit, direction: positionViewDirection, least: leastFacing })
  material.roughnessNode = state.roughness
  material.specularIntensityNode = float(0.22)
  // sunlight falls on every leaf by its own angle, which gives crowns their sparkle and depth
  const own = seen.mul(0.55).add(crown.mul(0.45)).add(turn.mul(sunTurn)).normalize()
  const normal = leanTowards({ normal: mix(own, crown, wood), direction: positionViewDirection, least: float(0.05) }).toVar()
  // light creeps on inside snow, so its dark side begins later and softer. After wobble-fx, MIT, Copyright (c) 2026 dxu
  const piled = snow ? crown.add(sky.mul(0.5)).add(turn.mul(0.35)).add(cameraViewMatrix.transformDirection(vec3(environment.uniforms.sunDirection)).mul(0.22)).normalize() : normal
  const { heart, fade, away } = config.lampLeaves
  const lampReach = mix(light.pow(fade).mul(1 - heart).add(heart), float(1), wood)
  material.setupLightingModel = () => new LeafLightingModel({
    normal: snow ? mix(normal, piled, laden).normalize().toVar() : normal,
    sunlit: { reflected: mix(sunlit(reflected), reflected, flower ? max(isWood, flower.share) : max(isWood, frosted)), through: flower ? mix(sunlit(through), through, flower.share) : sunlit(through), crown, light: mix(light, float(1), wood), reach: sunReach },
    lamplit: { reflected, through, crown, reach: lampReach, away },
    gloss: isLeaf.mul(leafGloss),
    isSimple: leavesSkipWalls,
  })
  // the lighting model finds the light of the sky itself, without what is mirrored
  if (leavesSkipWalls) material.setupEnvironment = (builder) => (findIrradiance(builder) ? null : MeshPhysicalNodeMaterial.prototype.setupEnvironment.call(material, builder))
  const look: PictureLook = { colour: reflected, normal, light, wood: isWood }
  const shortcuts: Shortcuts = { skipsWalls: leavesSkipWalls, skipsLamps, shadowSamples: leafSamples || undefined }
  material.userData.shortcuts = shortcuts
  // a cluster that is not shown shrinks to a point, which costs no pixels
  material.positionNode = select(share.mul(snow ? snow.left : 1).greaterThan(0.3), sway(snow ? snow.settle(positionLocal) : positionLocal, state.stir), place)
  const first = config.trees.isShared && leavesFirst ? drawDepthFirst(material) : undefined
  const visible = flatLeaves ? createFlatMaterial({ like: material, colour: '#4c5a2c' }) : material
  visible.visible = !hidesLitLeaves
  return { material: visible, depth: first, picture: createPictureSource({ material: visible, depthMaterial: first, look }) }
}

/** Petals of the pictures that draw-blossom.ts draws: green is their share, red their brightness with the yellow middle as its lowest, blue runs from open petals to buds */
function createPetals({ drawn, wood }: { drawn: Node<'vec4'>; wood: Node<'float'> }) {
  const [petal, bud] = [uniform(new Color()).onObjectUpdate((frame) => readLeaf(frame).petal), uniform(new Color()).onObjectUpdate((frame) => readLeaf(frame).bud)]
  const tone = smoothstep(petalTone.middle, 1, drawn.r).mul(petalTone.to - petalTone.from).add(petalTone.from)
  const open = mix(petal, bud, smoothstep(0.2, 0.9, drawn.b)).mul(tone)
  const colour = mix(flowerMiddle, open, smoothstep(petalTone.middle - 0.02, petalTone.middle + 0.1, drawn.r))
  return { colour, through: colour.mul(vec3(petalGlow.r, petalGlow.g, petalGlow.b)), share: drawn.g.mul(wood.oneMinus()) }
}

/** Leaves overlap many times over and are full of holes, so a small material finds the nearest ones first and then each pixel is lit only once. Both must reach exactly the same depth */
function drawDepthFirst(material: MeshPhysicalNodeMaterial) {
  const depth = new MeshBasicNodeMaterial({ side: DoubleSide, alphaTest, colorWrite: false, fog: false })
  // no colour is written, so lamps and their shadows would be worked out for nothing
  depth.lights = !config.treeCost.leafDepthBare
  depth.opacityNode = material.opacityNode
  depth.positionNode = material.positionNode
  depth.mrtNode = mrt({ normal: vec4(0), velocity: vec4(0) })
  depth.contextNode = context({ invariant: true })
  material.contextNode = context({ invariant: true })
  material.opacityNode = null
  material.alphaTest = 0
  material.depthWrite = false
  material.depthFunc = EqualDepth
  return depth
}

/** The same brightness with less colour: cameras see leaves duller than a leaf held against white */
function pale(colour: string, share: number) {
  const full = new Color(colour)
  const grey = full.r * 0.2126 + full.g * 0.7152 + full.b * 0.0722
  return full.lerp(new Color(grey, grey, grey), share)
}

/** Snow on needles: dusted over their upper sides, and piled up on cushions, whose rim ends in needles */
function createLoad({ environment, light, hue, drawn, opacity, cluster, upwards }: { environment: Environment; light: Node<'float'>; hue: Node<'float'>; drawn: Node<'vec4'>; opacity: Node<'float'>; cluster: Node<'vec4'>; upwards: Node<'float'> }) {
  const load = findTreeSnow({ environment })
  const isCushion = step(0.15, cluster.w).mul(step(cluster.w, 0.5))
  // wind and sun take one load after the other, and too much snow makes boughs dump theirs
  const left = smoothstep(hue.mul(0.75), hue.mul(0.75).add(0.25), load).mul(findDumped({ environment, key: hue.mul(9.1).fract() }).oneMinus())
  // round lumps with a wavy, needled outline
  const from = uv().sub(0.5).mul(2)
  const waves = sin(from.y.mul(7).add(hue.mul(40))).mul(sin(from.x.mul(5).add(hue.mul(70))))
  const round = from.x.mul(from.x).add(from.y.mul(from.y)).oneMinus().add(waves.mul(0.13))
  const packed = smoothstep(0.12, 0.24, round.add(drawn.a.mul(0.35)))
  const isTop = smoothstep(-0.3, 0.12, upwards)
  const dusted = varying(smoothstep(0.15, 0.8, light).mul(load).mul(1.25).sub(hue.mul(13.7).fract().mul(0.5)))
  const dust = smoothstep(0, 0.2, dusted.sub(drawn.r.oneMinus().mul(0.45)))
  const height = varying(cluster.z)
  return {
    isCushion,
    laden: mix(dust, packed, isCushion).mul(isTop),
    // from below only the needles of the bough are seen
    cover: max(smoothstep(0.12, 0.24, round.add(opacity.mul(0.35))).mul(isTop), opacity),
    /** Snow keeps the light off what is below it */
    dark: load.mul(-0.35).add(1).mul(mix(float(1), float(0.6), isCushion)),
    white: whiten(mix(float(0.45), smoothstep(0, 0.22, height), isCushion).add(drawn.r.sub(0.6).mul(0.3)).clamp()),
    settle: (from: Node<'vec3'>) => from.sub(vec3(0, cluster.z.mul(highestCushion).mul(left.mul(findHeaped(environment)).oneMinus()).mul(isCushion), 0)),
    left: mix(float(1), step(0.02, left), isCushion),
  }
}

/** White crystals on needles, thickest on the bright outer shoots; reads no picture */
function findHoar({ environment, light, drawn, upwards }: { environment: Environment; light: Node<'float'>; drawn: Node<'vec4'>; upwards: Node<'float'> }) {
  const outer = varying(smoothstep(0.05, 0.7, light).mul(1 - hoar.heart).add(hoar.heart).mul(smoothstep(0.1, 0.8, environment.uniforms.frost)))
  const crystals = smoothstep(0.1, 0.5, drawn.r).mul(0.35).add(0.65)
  return outer.mul(crystals).mul(mix(float(hoar.below), float(1), smoothstep(-0.4, 0.4, upwards))).mul(hoar.most)
}

/** Where detail levels overlap, clusters change over one by one: the same key hides a cluster in one level and shows it in the other */
function shareShown({ hue, place, band }: { hue: Node<'float'>; place: Node<'vec3'>; band: Node<'vec4'> }) {
  const distance = place.sub(cameraPosition).length()
  const key = hue.mul(47.3).fract()
  const left = (from: Node<'float'>, to: Node<'float'>) => key.add(fadeWidth).sub(distance.sub(from).div(to.sub(from)).clamp().mul(1 + fadeWidth)).div(fadeWidth).clamp()
  return left(band.x, band.y).oneMinus().mul(left(band.z, band.w))
}

/** 0 for a leaf cluster on the far side of a distant crown, which those in front of it hide; all corners of a card get the same answer, or it would be torn */
function isInFront(place: Node<'vec3'>) {
  const away = place.add(vec3(0, crownHeight, 0)).sub(cameraPosition).normalize()
  return step(normalLocal.dot(away), leafPasses.backCut)
}

/** Where the tree stands and the distances of its detail level, for a mesh with trees of one level */
function readOwnPlace(): { place: Node<'vec3'>; band: Node<'vec4'>; isFlat: Node<'float'> } {
  return { place: attribute<'vec3'>('place', 'vec3'), band: uniform(new Vector4()).onObjectUpdate(({ object }) => object?.userData.band), isFlat: float(0) }
}

/** The same for a mesh with trees of several levels, whose number each tree brings along; isFlat is 1 for the nearest leaves on cards without a fold */
function readSharedPlace(): { place: Node<'vec3'>; band: Node<'vec4'>; isFlat: Node<'float'> } {
  const tree = attribute<'vec4'>('place', 'vec4')
  const bands = uniformArray<'vec4'>(treeBands.vectors, 'vec4')
  return { place: tree.xyz, band: bands.element(int(tree.w)), isFlat: step(leafBands.flat - 0.5, tree.w) }
}

/** Instances are already placed here, so positionLocal is in metres in the world */
const sway = Fn(([from, reach]: [Node<'vec3'>, Node<'float'>]) => {
  const place = from.toVar()
  // trees change slots when detail is re-sorted, so the previous place is worked out instead of looked up
  positionPrevious.assign(place.add(breeze({ place, now: previousTime, reach })))
  return place.add(breeze({ place, now: time, reach }))
})

function breeze({ place, now, reach }: { place: Node<'vec3'>; now: Node<'float'>; reach: Node<'float'> }) {
  const gust = sin(now.mul(0.5).add(place.x.mul(0.05))).mul(0.4).add(0.8)
  const flutter = sin(now.mul(1.3).add(place.x.mul(0.9)).add(place.z.mul(0.6)).add(place.y.mul(0.7))).mul(gust).mul(reach)
  return vec3(flutter, flutter.mul(0.4), flutter.mul(-0.7))
}
