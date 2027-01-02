import { Color, DoubleSide, MeshBasicNodeMaterial, MeshStandardNodeMaterial, Vector3, type Node, type NodeBuilder } from 'three/webgpu'
import { attribute, cameraPosition, cameraProjectionMatrix, cameraViewMatrix, cameraWorldMatrix, cross, float, Fn, If, int, max, min, mix, mx_noise_float, normalLocal, positionLocal, positionPrevious, positionWorld, sin, smoothstep, step, uniformArray, varying, varyingProperty, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { findPictureShare } from '../trees/find-picture-share'
import { levelCount } from '../trees/find-place-tag'
import { treeBands } from '../trees/tree-bands'
import { hasPictures } from '../trees/has-pictures'
import { widestRibbon } from '../trees/mesh-bare-tree'
import { treeSpecies, type TreeSpecies } from '../trees/tree-species'
import { findCornerLight } from '../rendering/find-corner-light'
import type { Shortcuts } from '../rendering/find-shortcuts'
import { markThin } from '../rendering/mark-thin'
import { createFlatMaterial } from './create-flat-material'
import { findPixelSize } from './find-pixel-size'
import { linePixel } from './line-pixel'
import { rimeColour } from './find-rime'
import { findTreeSnow, whiten } from './find-tree-snow'
import { TwigLightingModel } from './twig-lighting-model'

/** Light and dark twigs against the mean */
const contrast = 0.35
/** Buds, which are not modelled, make the finest twigs hide a little more than their width */
const budded = 1.15
/** Opacity from which a twig counts more for the motion in the picture than what is behind it */
const leastFollowed = 0.12
/** Opacity that nobody can see */
const faintest = 0.01
/** How far twigs are lit as if they faced the sky and curved round, for want of a real surface */
const [skyward, round] = [0.55, 0.6]
/** Metres of snow that a level twig carries, and how much more on each metre of its width */
const load = { least: 0.0085, perWidth: 0.35 }
/** Metres by which needles of hoar frost widen a twig, how much of it they whiten, and crystals per metre along its ragged edge */
const hoar = { width: 0.0038, most: 0.92, grain: 280 }

/**
 * Leafless twigs as ribbons that always face the camera. They let through what is behind them as far as they are thinner than a pixel,
 * so the finest order dissolves into a soft veil instead of black lines; far levels also spread each twig over the width of those it stands for.
 * All species share them, so that one mesh can draw the twigs of all trees; `place` says which species and detail level a tree is.
 */
export function createTwigMaterials({ environment }: { environment: Environment }) {
  const shadow = new MeshBasicNodeMaterial({ side: DoubleSide })
  // the rays of the sun are parallel, those of a street lamp spread out from it
  const facing = mix(cameraPosition.sub(positionLocal).normalize(), cameraWorldMatrix.transformDirection(vec3(0, 0, 1)), cameraProjectionMatrix.mul(vec4(0, 0, 0, 1)).w)
  shadow.positionNode = positionLocal.add(cross(normalLocal, facing).normalize().mul(readSide()).mul(readWidths().x.mul(0.5)))
  return { twigs: createTwigs({ environment }), shadow }
}

function createTwigs({ environment }: { environment: Environment }) {
  const material = new MeshStandardNodeMaterial({ side: DoubleSide, transparent: true, depthWrite: false, roughness: 1 })
  const look = attribute<'vec4'>('color', 'vec4')
  const hasSnow = config.weather.hasSnow && config.treeCost.woodHasSnow
  const { twigsByCorner, twigsSkipFaint, twigsBranch, twigSamples, skipsLamps, flatTwigs, hidesTwigs } = config.treeCost
  // worked out once per corner, from places before the ribbon is widened, and packed because WebGPU guarantees only 16 numbers from corners to pixels
  const passed = {
    /** Real width, drawn width and half the ribbon in pixels, and the share of this detail level */
    sizes: varyingProperty('vec4', 'twigSizes'),
    /** Where the twig looks, and which edge is near */
    facing: varyingProperty('vec4', 'twigFacing'),
    /** The way across, and the share of the ribbon that is snow; below 0 its upper edge is the other one */
    aside: varyingProperty('vec4', 'twigAside'),
    light: varyingProperty('vec3', 'twigLight'),
  }
  // a light frost covers only the ground
  const needles = hasSnow ? smoothstep(0.15, 0.8, environment.uniforms.frost) : float(0)
  const widen = Fn((builder: NodeBuilder) => {
    const widths = readWidths()
    const pixel = findPixelSize(positionLocal).mul(linePixel).toVar()
    const towards = cameraPosition.sub(positionLocal).normalize().toVar()
    const aside = cross(normalLocal, towards).normalize().toVar()
    // snow lies on the side that faces up and slides off steep twigs
    const snow = smoothstep(0.92, 0.45, normalLocal.y.abs()).mul(aside.y.abs()).mul(hasSnow ? findTreeSnow({ environment, key: look.z.mul(2).fract() }) : 0).mul(widths.x.mul(load.perWidth).add(load.least)).toVar()
    const grown = needles.mul(hoar.width).toVar()
    const half = widths.y.add(snow).add(grown).mul(0.5).add(pixel.mul(0.5)).toVar()
    const edge = readSide()
    const share = shareShown().toVar()
    passed.sizes.assign(vec4(widths.x.mul(budded).add(snow).add(grown).div(pixel), widths.y.add(snow).add(grown).div(pixel), half.div(pixel), share))
    const skywards = towards.add(vec3(0, skyward, 0)).normalize().toVar()
    passed.facing.assign(vec4(cameraViewMatrix.transformDirection(skywards), edge))
    passed.aside.assign(vec4(cameraViewMatrix.transformDirection(aside), snow.div(snow.add(widths.x)).mul(aside.y.sign())))
    // a twig that is not shown shrinks to a line, which costs no pixels
    const place = positionLocal.add(aside.mul(edge).mul(half).mul(step(0.001, share))).toVar()
    // trees never move, but they change instance slots; keep anti-aliasing from seeing that as motion
    positionPrevious.assign(place)
    const light = findCornerLight(builder)
    if (light) passed.light.assign(light({ position: place, normal: skywards.add(aside.mul(edge).mul(round)).normalize().toVar() }))
    return place
  })
  material.positionNode = widen()
  const [thin, wide, reach, share] = [passed.sizes.x, passed.sizes.y, passed.sizes.z, passed.sizes.w]
  const [facing, across, aside, carried] = [passed.facing.xyz, passed.facing.w, passed.aside.xyz, passed.aside.w]
  const ribbon = min(min(thin, 1), reach.sub(across.abs().mul(reach))).clamp()
  const line = hasSnow ? ribbon.mul(twigsBranch ? onlyWhere({ needed: needles, value: findFringe({ across, wide, needles }), otherwise: 1 }) : findFringe({ across, wide, needles })) : ribbon
  const spread = smoothstep(1.3, 2.5, wide.div(thin))
  const noise = mx_noise_float(positionWorld.mul(vec3(5, 3.5, 5))).mul(0.9).add(1).clamp(0.1, 2)
  const streaks = twigsBranch ? onlyWhere({ needed: spread, value: noise, otherwise: 1 }) : noise
  const veil = thin.div(max(wide, 1)).mul(1.5).mul(across.mul(across).oneMinus()).mul(streaks)
  const opacity = mix(line, veil, spread).clamp().mul(share)
  material.opacityNode = opacity
  const colour = mix(pickColour(findFineColour), pickColour(findThickColour), look.w)
  const bare = varying(colour.mul(look.z.mul(2).fract().sub(0.5).mul(contrast * 2).add(1)))
  // a ribbon that stands for several twigs has no upper edge of its own, so it takes their mean
  const upper = smoothstep(-0.25, 0.25, across.mul(carried.sign()).sub(1).add(carried.abs().mul(2)))
  const snow = mix(upper, carried.abs(), spread).mul(step(0.02, carried.abs()))
  material.colorNode = mix(mix(bare, rimeColour, needles.mul(hoar.most)), whiten(float(1)), snow)
  const sky = cameraViewMatrix.transformDirection(vec3(0, 1, 0))
  material.normalNode = facing.add(aside.mul(across).mul(round)).add(sky.mul(snow).mul(0.5)).normalize()
  material.mrtNode = markThin({ opacity, least: leastFollowed })
  if (twigsSkipFaint) material.alphaTest = faintest
  if (twigsByCorner) {
    material.setupEnvironment = (builder) => (findCornerLight(builder) ? null : MeshStandardNodeMaterial.prototype.setupEnvironment.call(material, builder))
    material.setupLightingModel = (builder?: NodeBuilder) => (builder && findCornerLight(builder) ? new TwigLightingModel(passed.light) : MeshStandardNodeMaterial.prototype.setupLightingModel.call(material))
  }
  const shortcuts: Shortcuts = { hasCornerHaze: twigsByCorner, skipsLamps, shadowSamples: twigSamples || undefined }
  material.userData.shortcuts = shortcuts
  const drawn = flatTwigs ? createFlatMaterial({ like: material, colour: '#3a322c' }) : material
  drawn.visible = !hidesTwigs
  return drawn
}

/** A number that is only worked out where another one is above 0 */
function onlyWhere({ needed, value, otherwise }: { needed: Node<'float'>; value: Node<'float'>; otherwise: number }) {
  return Fn(() => {
    const found = float(otherwise).toVar()
    If(needed.toVar().greaterThan(0), () => {
      found.assign(value)
    })
    return found
  })()
}

/** Gaps between the crystals at the edges of a white twig, once it is a few pixels wide */
function findFringe({ across, wide, needles }: Record<'across' | 'wide' | 'needles', Node<'float'>>) {
  const crystal = sin(positionWorld.mul(hoar.grain).floor().mod(61).dot(vec3(12.99, 78.23, 37.72))).mul(43758.55).fract()
  const gap = smoothstep(0.35, 1, across.abs()).sub(crystal.mul(0.8)).mul(2.5).clamp()
  return gap.mul(smoothstep(3, 9, wide)).mul(needles).oneMinus()
}

/** Which edge of the ribbon a corner lies on, -1 or 1; it shares a number with the tone */
function readSide() {
  return step(0.5, attribute<'vec4'>('color', 'vec4').z).mul(2).sub(1)
}

/** Real width and the width over which it is spread, metres */
function readWidths() {
  const packed = attribute<'vec4'>('color', 'vec4').xy
  return packed.mul(packed).mul(widestRibbon)
}

function findFineColour({ habit, barkColour }: TreeSpecies) {
  return habit?.colour ?? barkColour
}

/** Colour of ribbons that stand for wood too thick for a twig */
function findThickColour({ habit, upperBark, barkMarks, barkColour }: TreeSpecies) {
  return upperBark ?? (barkMarks > 0 && habit ? habit.colour : habit?.bark ?? barkColour)
}

/** Colour of the species that a tree belongs to */
function pickColour(find: (species: TreeSpecies) => string): Node<'vec3'> {
  const colours = Object.values(treeSpecies).map((species) => new Vector3().setFromColor(new Color(find(species))))
  return uniformArray<'vec3'>(colours, 'vec3').element(int(attribute<'vec4'>('place', 'vec4').w).div(levelCount))
}

/** Detail levels overlap and blend into each other, so none pops up */
function shareShown() {
  const tree = attribute<'vec4'>('place', 'vec4')
  const bands = uniformArray<'vec4'>(treeBands.vectors.slice(0, levelCount), 'vec4')
  const band = bands.element(int(tree.w).mod(levelCount)).toVar()
  const distance = tree.xyz.sub(cameraPosition).length()
  const come = distance.sub(band.x).div(band.y.sub(band.x)).clamp()
  const go = distance.sub(band.z).div(band.w.sub(band.z)).clamp()
  const share = come.mul(float(1).sub(go))
  if (!hasPictures()) return share
  return share.mul(findPictureShare({ place: tree.xyz, species: int(tree.w).div(levelCount) }).oneMinus())
}
