import type { MeshPhysicalNodeMaterial, MeshStandardNodeMaterial, Node } from 'three/webgpu'
import { cameraViewMatrix, float, floor, Fn, fract, If, int, materialColor, materialMetalness, materialRoughness, max, mix, mx_noise_float, normalView, positionWorld, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { isOpen } from '../weather/is-open'
import { facingUp } from './facing-up'
import { findCarCover } from './find-car-cover'
import type { DeckRoad } from './find-deck-road'
import { findDeckSnow } from './find-deck-snow'
import { findPaneSnow, type Panes } from './find-pane-snow'
import { findRoofCover } from './find-roof-cover'
import { findRime, rimeColour } from './find-rime'
import { findSweptShare } from './find-swept-share'
import { leavesOnThings } from './leaves-on-things'
import type { TrackMap } from './create-track-map'
import { pollenOnThings } from './pollen-on-things'
import { snowLook, snowTileWidth } from './snow-look'

/** How much darker water makes a surface, and what is left of its roughness */
const soaked = { tone: 0.62, rough: 0.4 }
/** How much darker the wet ground along rails is, and its roughness, as on the ground (materials/lay-snow.ts) */
const [thawedTone, thawedRough] = [0.42, 0.42]
/** Share of the rain that reaches walls */
const wallShare = 0.45
/** Share of snow that ploughs and boots leave on the sides of kerbs */
const dustShare = 0.75
/** How dirty the snow is that boots have trodden down on a platform */
const troddenDirt = 0.8
/** How far the picture of snow moves per metre of height on kerbs, so that it breaks up on their low sides */
const dustSlant = 4
/** How far things have to face up before snow stays: 1 is level; it slides off glass and paint */
const holds = { usual: 0.52, sleek: 0.74 }
/** Most that pollen hides of paint and glass and of other things, and its colour */
const dusty = { sleek: 0.3, usual: 0.05 }
const pollenTone: [number, number, number] = [0.52, 0.46, 0.13]
/** How far things have to face up before frost grows on them: slanting panes of cars turn white too. And how much it hides at most */
const rimed = { usual: { from: 0.25, to: 0.8, most: 0.6 }, sleek: { from: 0.06, to: 0.7, most: 0.8 } }
/** Slope of the crust on things */
const roughness = 0.7

/** Lets snow settle on everything in a material that faces up, and rain wet it; costs one comparison while it is dry and bare */
export function coverSurface({ material, environment }: { material: MeshStandardNodeMaterial | MeshPhysicalNodeMaterial; environment: Environment }) {
  const up = facingUp()
  const cover = createCover({ environment, up, isWetted: material.userData.isWetted === true, dust: material.userData.isDusted === true ? dustShare : 0, least: material.userData.isSleek === true ? holds.sleek : holds.usual }).toVar()
  const [wet, shade] = [floor(cover.y).div(255), fract(cover.y).div(0.99)]
  const lying = findSettled({ material, environment, up, share: cover.x })
  const panes: Panes | undefined = config.weather.hasSnow ? material.userData.panes : undefined
  const tracks: TrackMap[] | undefined = config.weather.hasSnow ? material.userData.tracks : undefined
  const swept = tracks ? findSweptShare({ maps: tracks, environment }) : undefined
  const road: DeckRoad | undefined = config.weather.hasSnow ? material.userData.road : undefined
  const driven = road ? findDeckSnow({ road, environment }) : undefined
  const untrodden = swept ? lying.mul(swept.share).toVar() : lying
  const cleared = driven ? untrodden.mul(driven.share).toVar() : untrodden
  const trodden: number = typeof material.userData.trodden === 'number' ? material.userData.trodden : 0
  const resting = trodden > 0 ? cleared.mul(mix(float(1), smoothstep(0.45, 0.75, shade.mul(0.6).add(mx_noise_float(positionWorld.xz.mul(0.45)).mul(0.35)).add(0.2)), trodden)).toVar() : cleared
  const settled = panes ? max(resting, findPaneSnow({ environment, panes, grain: shade })).toVar() : resting
  // rounded sheets on things have no deep hollows that clouds could darken
  const look = snowLook({ environment, shade: mix(shade, float(1), environment.uniforms.dullDay.mul(config.dullSnow.onThings)), slope: cover.zw, dirt: swept ? swept.dirt : float(trodden * troddenDirt), pressed: trodden > 0 ? float(trodden) : swept?.strip })
  const leaves = config.weather.hasLeaves ? leavesOnThings({ environment, up, soaked: soaked.tone }).toVar() : vec4(0)
  const pollen = config.weather.hasLeaves ? pollenOnThings({ environment, up, most: material.userData.isSleek === true ? dusty.sleek : dusty.usual }).toVar() : float(0)
  const dusted = mix(isVector(material.colorNode) ? vec3(material.colorNode) : vec3(materialColor), vec3(...pollenTone), pollen)
  const colour = mix(dusted, leaves.rgb, leaves.a)
  const rough = mix(isNumber(material.roughnessNode) ? material.roughnessNode : materialRoughness, float(0.75), leaves.a.max(pollen))
  const metal = (isNumber(material.metalnessNode) ? material.metalnessNode : materialMetalness).mul(leaves.a.oneMinus())
  const normal = isVector(material.normalNode) ? vec3(material.normalNode) : normalView
  const thawed = max(swept ? swept.wet : float(0), driven ? driven.wet : float(0))
  const soggy = colour.mul(mix(float(1), float(soaked.tone), wet)).mul(thawed.mul(-thawedTone).add(1))
  const damp = driven ? driven.salted(soggy) : soggy
  const smooth = mix(rough.mul(mix(float(1), float(soaked.rough), wet)).max(0.06), float(thawedRough), thawed)
  if (!config.weather.hasSnow) {
    material.colorNode = material.alphaTest > 0 && isColour(material.colorNode) ? vec4(damp, vec4(material.colorNode).a) : damp
    material.roughnessNode = smooth
    material.metalnessNode = metal
    return
  }
  const rime = createRime({ environment, up, holds: material.userData.isSleek === true ? rimed.sleek : rimed.usual }).toVar()
  const stained = swept ? swept.stain(look.colour) : look.colour
  const covered = mix(mix(damp, rimeColour, thawed.oneMinus().mul(rime)), driven ? driven.stain(stained) : stained, settled)
  // holes cut out of a picture have to stay
  material.colorNode = material.alphaTest > 0 && isColour(material.colorNode) ? vec4(covered, vec4(material.colorNode).a) : covered
  material.roughnessNode = mix(mix(smooth, float(0.8), rime), float(0.85), settled)
  material.metalnessNode = metal.mul(settled.max(rime).oneMinus())
  material.normalNode = mix(normal, cameraViewMatrix.transformDirection(look.relief.normalize()), settled).normalize()
  if ('clearcoatNode' in material && isNumber(material.clearcoatNode)) material.clearcoatNode = material.clearcoatNode.mul(settled.max(leaves.a).max(rime).max(pollen.mul(1.6).min(1)).oneMinus())
}

/** Share of snow, without what has slid off or been cleared */
function findSettled({ material: { userData }, environment, up, share }: { material: MeshStandardNodeMaterial | MeshPhysicalNodeMaterial; environment: Environment; up: Node<'float'>; share: Node<'float'> }) {
  if (!config.weather.hasSnow) return share
  if (isNumber(userData.carTop ?? null)) return share.mul(findCarCover({ environment, top: userData.carTop }))
  return userData.isSlippery === true ? share.mul(findRoofCover({ environment, up })) : share
}

/** Share of snow; share of water in steps of 1 with the shade of the snow behind the point; slope of the snow */
function createCover({ environment, up, isWetted, dust, least }: { environment: Environment; up: Node<'float'>; isWetted: boolean; dust: number; least: number }) {
  const { snowCover, wetness } = environment.uniforms
  return Fn(() => {
    const result = vec4(0).toVar()
    If(snowCover.add(wetness).greaterThan(0), () => {
      const open = isOpen({ environment, place: positionWorld }).toVar()
      const at = positionWorld.xz.add(vec2(positionWorld.y.mul(dust > 0 ? dustSlant : 0.7))).div(snowTileWidth)
      const tile = texture(environment.cover.tile, at).depth(int(0)).toVar()
      const edge = up.add(tile.a.sub(0.5).mul(0.22))
      const deep = smoothstep(0, 0.35, snowCover.mul(1.2).sub(tile.r.mul(0.75)))
      const streaks = tile.r.mul(0.6).add(0.5).mul(wallShare)
      // add-wetness.ts has already wetted the tops of some
      const soaks = float(isWetted ? 0 : 1)
      const water = wetness.mul(open).mul(mix(streaks, soaks, smoothstep(0.1, 0.6, up))).clamp()
      const shade = tile.r.mul(0.65).add(tile.a.mul(0.35)).clamp()
      const top = smoothstep(least, least + 0.22, edge)
      const settled = dust > 0 ? max(top, smoothstep(0.25, 0.7, tile.a.mul(0.6).add(tile.r.mul(0.5))).mul(dust)) : top
      result.assign(vec4(settled.mul(deep).mul(open), floor(water.mul(255)).add(shade.mul(0.99)), tile.gb.sub(0.5).mul(roughness)))
    })
    return result
  })()
}

/** Share of white crystals, densest on what faces the open sky */
function createRime({ environment, up, holds }: { environment: Environment; up: Node<'float'>; holds: { from: number; to: number; most: number } }) {
  return Fn(() => {
    const result = float(0).toVar()
    If(environment.uniforms.frost.greaterThan(0), () => {
      const grain = texture(environment.cover.tile, positionWorld.xz.add(vec2(positionWorld.y.mul(1.3), positionWorld.y.mul(0.45))).div(1.1)).depth(int(0)).toVar()
      const grown = smoothstep(holds.from, holds.to, up.add(grain.a.sub(0.5).mul(0.2))).mul(grain.r.mul(0.35).add(grain.a.mul(0.35)).add(0.55)).mul(holds.most)
      result.assign(grown.mul(findRime({ environment, place: positionWorld, stray: grain.r })).clamp())
    })
    return result
  })()
}

/** The library leaves open what a slot of a material holds */
function isNumber(node: Node | null): node is Node<'float'> {
  return node !== null
}

function isColour(node: Node | null): node is Node<'vec4'> {
  return node !== null
}

function isVector(node: Node | null): node is Node<'vec3'> {
  return node !== null
}
