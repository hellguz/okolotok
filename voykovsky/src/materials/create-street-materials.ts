import { DoubleSide, MeshPhysicalNodeMaterial, MeshStandardNodeMaterial } from 'three/webgpu'
import { attribute, cameraViewMatrix, float, fract, fwidth, max, mix, mx_cell_noise_float, mx_noise_float, mx_worley_noise_float, normalWorldGeometry, positionWorld, smoothstep, step, uv, vec3 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { markThin } from '../rendering/mark-thin'
import { createFountainWater } from './create-fountain-water'
import { createPlatformPavingMaterial } from './create-platform-paving-material'
import { createRoadGrain } from './create-road-grain'
import { createWaveTileMaterial } from './create-wave-tile-material'
import { createStreetSignMaterial } from './create-street-sign-material'
import { rimeColour } from './find-rime'
import { findTreeSnow, whiten } from './find-tree-snow'
import { linePixel } from './line-pixel'
import { createBallastMaterial } from './create-ballast-material'
import type { TextureSet } from './load-textures'
import type { TrackMap } from './create-track-map'
import type { DeckRoad } from './find-deck-road'
import type { GroundArrays } from './load-ground-arrays'
import { placeGroundScan } from './place-ground-scan'
import { sampleGroundLayer } from './sample-ground-layer'
import { surfaceScans } from './surface-scans'
import { snowCapUv } from '../world/street/add-hedges'

const vertexColour = attribute<'vec3'>('color', 'vec3')
/** Metres between the wires of a mesh fence, and half their width */
const meshPitch = 0.06
const wireHalf = 0.0025
const stonesPerMetre = 23
/** Most that hoar frost whitens a hedge */
const mostRime = 0.85

/** Materials that only objects along the streets use, all tinted by the vertex colour */
export function createStreetMaterials({ ballast, arrays, tracks, deckRoad, platformTurn, environment }: { /** Direction of the platforms of a railway in radians */ platformTurn: number; /** Scan of the crushed stone under rails, where the place has one */ ballast?: TextureSet; arrays: GroundArrays; tracks: TrackMap[]; deckRoad: DeckRoad | undefined; environment: Environment }) {
  return {
    deck: createDeck({ arrays, tracks, deckRoad }),
    waveTile: createWaveTileMaterial(),
    platformPaving: createPlatformPavingMaterial({ arrays, turn: platformTurn }),
    gravel: ballast ? createBallastMaterial({ set: ballast, tracks }) : createGravel(tracks),
    clearGlass: new MeshPhysicalNodeMaterial({ vertexColors: true, transparent: true, opacity: 0.3, roughness: 0.08, side: DoubleSide, depthWrite: false }),
    darkGlass: new MeshPhysicalNodeMaterial({ vertexColors: true, roughness: 0.07, ior: 1.75, side: DoubleSide }),
    wire: createWire(),
    hedge: createHedge(environment),
    parasol: createParasol(environment),
    glow: createGlow(environment),
    sign: createStreetSignMaterial(),
    ...createFountainWater(environment),
  }
}

/** Asphalt on the bridges, which the ground mask cannot reach */
function createDeck({ arrays, tracks, deckRoad }: { arrays: GroundArrays; tracks: TrackMap[]; deckRoad: DeckRoad | undefined }) {
  const material = new MeshStandardNodeMaterial()
  material.userData.tracks = tracks
  material.userData.road = deckRoad
  surfaceScans.set(material, () => [{ map: arrays.colour, st: placeGroundScan({ name: 'asphalt' }) }])
  const road = sampleGroundLayer({ arrays, name: 'asphalt' })
  const at = positionWorld.xz
  const { tone: grain } = createRoadGrain({ arrays, at, large: mx_noise_float(at.mul(0.045)), medium: mx_noise_float(at.mul(0.4)), freshness: float(1) })
  material.colorNode = vertexColour.mul(road.detail.mul(0.8).add(0.2)).mul(grain)
  material.roughnessNode = road.rough.max(0.9)
  material.normalNode = cameraViewMatrix.transformDirection(road.relief.mul(vec3(0.5, 1, 0.5)).normalize())
  return material
}

/** Crushed stone between sleepers: single stones up close, an even grey from afar */
function createGravel(tracks: TrackMap[]) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.95 })
  material.userData.tracks = tracks
  const at = positionWorld.xz.mul(stonesPerMetre)
  const nearness = smoothstep(1.2, 0.3, max(fwidth(at.x), fwidth(at.y)))
  const gap = smoothstep(0.75, 0.3, mx_worley_noise_float(at))
  const stone = gap.mul(0.45).add(0.62).mul(mx_cell_noise_float(at.mul(0.8)).mul(0.3).add(0.85))
  const dirt = mx_noise_float(positionWorld.xz.mul(0.7)).mul(0.06).add(0.97)
  material.colorNode = vertexColour.mul(mix(float(0.86), stone, nearness)).mul(dirt)
  return material
}

/** Woven wire: single wires up close and an even veil from afar; uv is in metres */
function createWire() {
  const material = new MeshStandardNodeMaterial({ transparent: true, side: DoubleSide, depthWrite: false, roughness: 0.6 })
  const edge = fract(uv().div(meshPitch)).sub(0.5).abs().sub(0.5).abs().mul(meshPitch)
  const blur = fwidth(uv()).mul(linePixel).max(0.0005)
  const reach = max(smoothstep(blur.x.add(wireHalf), wireHalf, edge.x).mul(float(wireHalf).div(max(blur.x, wireHalf))), smoothstep(blur.y.add(wireHalf), wireHalf, edge.y).mul(float(wireHalf).div(max(blur.y, wireHalf))))
  const veil = smoothstep(0.01, 0.04, max(blur.x, blur.y)).mul(0.22)
  material.colorNode = vertexColour
  const opacity = max(reach, veil)
  material.opacityNode = opacity
  // from afar a fence is a veil, and what is behind it matters more
  material.mrtNode = markThin({ opacity, least: 0.3 })
  return material
}

/** Hedge leaves are the green parts with uv from 0 to 0.1; without leaves only the dry brown ones stay. The caps of snow have the uv of snowCapUv */
function createHedge(environment: Environment) {
  const { uniforms } = environment
  const material = new MeshStandardNodeMaterial({ roughness: 0.85, side: DoubleSide })
  const leaves = mx_noise_float(positionWorld.mul(28)).mul(0.6).add(mx_noise_float(positionWorld.mul(9)).mul(0.5))
  const corner = uv()
  const isLeaf = step(0, corner.x).mul(step(corner.x, 0.101)).mul(step(0, corner.y)).mul(step(corner.y, 0.101)).mul(step(vertexColour.r, vertexColour.g))
  // the shades of green open one after the other
  material.alphaTest = 0.5
  const isBare = isLeaf.mul(step(uniforms.leaves, fract(vertexColour.r.mul(37)).mul(0.9).add(0.05)))
  const isCap = step(corner.x, snowCapUv + 1).mul(step(0.99, vertexColour.g))
  const snow = config.weather.hasSnow ? findTreeSnow({ environment }) : float(0)
  // caps shrink from their rim, where v is 0
  const isMelted = isCap.mul(step(corner.y.add(leaves.mul(0.35)), snow.mul(-1.55).add(1.5)))
  const isThere = max(isBare, isMelted).oneMinus()
  material.opacityNode = isThere
  // shadow maps do not read opacityNode
  material.maskShadowNode = isThere.greaterThan(0.5)
  const dusted = smoothstep(0.35, 0.6, normalWorldGeometry.y.abs().add(leaves.mul(0.3))).mul(snow).mul(isLeaf)
  const green = vertexColour.mul(leaves.mul(0.9).add(0.95).max(0.15))
  // crystals grow all round leaves and twigs, most on top
  const rime = config.weather.hasSnow ? uniforms.frost.mul(leaves.mul(0.4).add(normalWorldGeometry.y.mul(0.2)).add(0.7).clamp()).mul(mostRime) : float(0)
  material.colorNode = mix(mix(green, rimeColour, rime), whiten(leaves.mul(0.5).add(0.7).clamp()), max(dusted, isCap))
  return material
}

/** Cloth of parasols: with u above 1 it is open and there in the season of fountains, the folded one with u of 0 only outside of it */
function createParasol({ uniforms: { fountains } }: Environment) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.9, side: DoubleSide, alphaTest: 0.5 })
  const isSeason = step(0.5, fountains)
  const isThere = mix(isSeason.oneMinus(), isSeason, step(1, uv().x))
  material.colorNode = vertexColour
  material.opacityNode = isThere
  // shadow maps do not read opacityNode
  material.maskShadowNode = isThere.greaterThan(0.5)
  return material
}

/** Lit signs and advertising */
function createGlow({ uniforms: { signs } }: Environment) {
  const material = new MeshStandardNodeMaterial({ roughness: 0.4, side: DoubleSide })
  material.colorNode = vertexColour.mul(0.8)
  material.emissiveNode = vertexColour.mul(signs).mul(0.35)
  return material
}
