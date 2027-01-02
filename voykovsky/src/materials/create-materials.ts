import place from 'place-data'
import type { Texture } from 'three/webgpu'
import { attribute, cameraPosition, luminance, mix, positionWorld, smoothstep } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { glassEnds } from '../rendering/create-lamp-halos'
import { createBackdropCrownMaterial } from './create-backdrop-crown-material'
import { createBackdropGroundMaterial } from './create-backdrop-ground-material'
import { createBackdropMaterial } from './create-backdrop-material'
import { createCourtMaterial } from './create-court-material'
import { createCurbMaterial } from './create-curb-material'
import { createEntranceLampMaterial } from './create-entrance-lamp-material'
import { createFarRoadMaterial } from './create-far-road-material'
import { createGroundMaterial } from './create-ground-material'
import { createIronMaterial } from './create-iron-material'
import { createLightPoolMaterial } from './create-light-pool-material'
import { createRoadPaintMaterial } from './create-road-paint-material'
import { createStreetMaterials } from './create-street-materials'
import type { DeckRoad } from './find-deck-road'
import { createFarHouseMaterial } from './create-far-house-material'
import type { LandMap } from './create-land-map'
import { createSkylineMaterial } from './create-skyline-material'
import { createStains } from './create-stains'
import type { TrackMap } from './create-track-map'
import { createWallMaterial } from './create-wall-material'
import { createWindowFrameMaterial } from './create-window-frame-material'
import { createWindowGlassMaterial } from './create-window-glass-material'
import type { GroundArrays } from './load-ground-arrays'
import type { PavingPattern } from './load-paving-pattern'
import type { TextureLibrary } from './load-textures'
import { createPlaceMaterials } from './place-surfaces'
import type { Traces } from '../world/traces'

export type Materials = ReturnType<typeof createMaterials>

/** The single place where every reusable material of the scene is made */
export function createMaterials({ textures, arrays, pattern, surfaces, kinds, tracks, deckTracks, deckRoad, platformTurn = 0, halfX, halfZ, land, traces, environment }: { /** Direction of the platforms of a railway in radians */ platformTurn?: number; /** Colours of the ground beyond the area, left out where nothing is known */ land?: LandMap; traces: Traces; environment: Environment; textures: TextureLibrary; arrays: GroundArrays; /** Which paving lies where, left out where the place does not say */ pattern?: PavingPattern; surfaces: Texture; kinds: Texture; tracks: TrackMap; /** Of the tracks on bridges, left out where there are none */ deckTracks?: TrackMap; /** The avenue on its bridge, left out where there is none */ deckRoad?: DeckRoad; halfX: number; halfZ: number }) {
  const stains = createStains(traces)
  return {
    ground: createGroundMaterial({ environment, arrays, pattern, surfaces, kinds, tracks, halfX, halfZ }),
    plaster: createWallMaterial({ environment, set: textures.plaster, size: [2, 2], contrast: 0.8, wear: { strength: 0.7 }, stains }),
    /** Smooth plaster under a coat of paint that is renewed now and then */
    paintedPlaster: createWallMaterial({ environment, set: textures.plaster, size: [2, 2], contrast: 0.4, relief: 0.6, wear: { strength: 0.4 }, stains, dirt: 0.6 }),
    /** Smooth plaster cut into courses, as on the lowest levels of older houses */
    grooved: createWallMaterial({ set: textures.plaster, size: [2, 2], contrast: 0.8, joints: { size: [1.2, 0.41], width: 0.035, stagger: 0.5 }, wear: { strength: 1 }, stains }),
    tile: createWallMaterial({ set: textures.tile, size: [1.5, 1.45], contrast: 0.9, tones: [0.3, 0.145, 0.3], wear: { strength: 1, courses: 1.2 }, stains }),
    /** Smooth ceramic tiles of 60 cm with thin joints; what is glazed holds less dirt */
    largeTile: createWallMaterial({ set: textures.plaster, size: [3, 3], contrast: 0.3, tones: [1.2, 0.6, 0.1], joints: { size: [0.6, 0.6], width: 0.014 }, relief: 0.12, wear: { strength: 0.45 }, stains, dirt: 0.7 }),
    stone: createWallMaterial({ environment, set: textures.stone, size: [2, 1.5], contrast: 1.4, tones: [0.9, 0.5, 0.2], wear: { strength: 1.2 }, stains }),
    plinth: createWallMaterial({ environment, set: textures.plinth, size: [1.8, 1.8], contrast: 0.9, wear: { strength: 1 }, stains }),
    /** Plinth under many coats of dark glossy paint */
    paintedPlinth: createWallMaterial({ set: textures.plaster, size: [1.3, 1.3], contrast: 0.7, relief: 0.8, wear: { strength: 1 }, stains, paint: { roughness: 0.24, chips: 0.06 } }),
    panel: createWallMaterial({ set: textures.panel, size: [2, 2], contrast: 0.8, joints: { size: [3.2, 3], width: 0.13, isContrasting: true, variety: 0.22 }, wear: { strength: 0.8 }, stains }),
    brick: createWallMaterial({ set: textures.brick, size: [1.5, 1.5], contrast: 0.9, tones: [0.25, 0.0625, 0.16], wear: { strength: 1, courses: 1.2 }, stains }),
    /** Glazed hollow blocks of the 1950s with dark joints, one row of short faces after three of long ones */
    ceramic: createWallMaterial({ set: textures.plaster, size: [2, 2], contrast: 0.45, joints: { size: [0.25, 0.14], width: 0.013, stagger: 0.5, headerEvery: 4, depth: 0.72, filled: 0.08, unevenness: 0.8, variety: 0.2 }, relief: 0.4, wear: { strength: 0.6, courses: 1.2 }, stains, dirt: 0.85 }),
    /** The same blocks under old paint, which fills most joints */
    paintedCeramic: createWallMaterial({ set: textures.plaster, size: [2, 2], contrast: 0.45, joints: { size: [0.25, 0.14], width: 0.007, stagger: 0.5, headerEvery: 4, depth: 0.5, filled: 0.45, unevenness: 1, variety: 0.05 }, relief: 0.4, wear: { strength: 0.6 }, stains }),
    /** Long smooth facing tiles straight above each other */
    facing: createWallMaterial({ set: textures.plaster, size: [3, 3], contrast: 0.3, joints: { size: [0.3, 0.12], width: 0.016, depth: 0.75, variety: 0.05 }, relief: 0.15, wear: { strength: 0.5 }, stains, dirt: 0.7 }),
    /** Thick coarse plaster of rusticated ground floors */
    roughPlaster: createWallMaterial({ set: textures.plaster, size: [0.9, 0.9], contrast: 1.3, relief: 2, wear: { strength: 1 }, stains }),
    /** Polished granite slabs */
    granite: createWallMaterial({ set: textures.plinth, size: [0.8, 0.8], contrast: 0.5, relief: 0.1, wear: { strength: 0.25 }, stains, dirt: 0.35, paint: { roughness: 0.2, chips: 0 } }),
    /** Large plaster tiles with fine joints of the 1950s */
    plasterTile: createWallMaterial({ set: textures.plaster, size: [2, 2], contrast: 0.7, joints: { size: [0.6, 0.3], width: 0.012, stagger: 0.5, depth: 0.45, variety: 0.07 }, relief: 0.5, wear: { strength: 0.8 }, stains }),
    /** Large ceramic blocks from several firings */
    mixedCeramic: createWallMaterial({ set: textures.plaster, size: [2, 2], contrast: 0.5, joints: { size: [0.55, 0.3], width: 0.012, stagger: 0.5, depth: 0.5, variety: 0.26 }, relief: 0.4, wear: { strength: 0.7, courses: 1.2 }, stains, dirt: 0.85 }),
    mosaic: createWallMaterial({ set: textures.mosaic, size: [1.6, 1.2], contrast: 0.9, isTurned: true, wear: { strength: 0.7 }, stains, dirt: 0.8 }),
    /** Composite panels of small shopping boxes with dark open joints */
    cassette: createWallMaterial({ environment, set: textures.plaster, size: [3, 3], contrast: 0.25, tones: [1.2, 0.6, 0.04], joints: { size: [1.2, 0.6], width: 0.016, depth: 0.75, variety: 0.04 }, relief: 0.1, wear: { strength: 0.45 }, stains, dirt: 0.7 }),
    curb: createCurbMaterial({ set: textures.curb, isPainted: false, environment }),
    paintedCurb: createCurbMaterial({ set: textures.curb, isPainted: true, environment }),
    bark: createWallMaterial({ set: textures.bark, size: [1, 1], contrast: 1.2 }),
    roof: createWallMaterial({ environment, set: textures.roof, size: [20, 20], contrast: 0.35 }),
    // stretched so that the ribs of the scan stand half a metre apart, like the seams here
    roofMetal: createWallMaterial({ environment, set: textures['roof-metal'], size: [5, 5], contrast: 0.8, metalness: 0.35, isSlippery: true }),
    metal: createWallMaterial({ set: textures.metal, size: [1, 1], contrast: 0.2, metalness: 0.45, relief: 0.4, stains }),
    /** Metal whose near-white parts burn at night */
    lamp: createLamp({ set: textures.metal, environment }),
    /** Panes with a room behind them, see add-window-unit */
    glass: createWindowGlassMaterial({ environment, hasDisplays: place.displays }),
    frame: createWindowFrameMaterial(),
    entranceLamp: createEntranceLampMaterial({ environment }),
    /** Light that entrance lamps throw on wall and ground */
    lightPool: createLightPoolMaterial({ environment }),
    paint: createRoadPaintMaterial({ surfaces, kinds, deckRoad, halfX, halfZ, environment }),
    iron: createIronMaterial({ environment, surfaces, kinds, halfX, halfZ }),
    /** Rubber of sports grounds */
    court: createCourtMaterial(),
    ...createStreetMaterials({ ballast: textures.ofPlace.ballast, arrays, tracks: deckTracks ? [tracks, deckTracks] : [tracks], deckRoad, platformTurn, environment }),
    ...createPlaceMaterials({ textures: textures.ofPlace, stains, environment }),
    backdrop: createBackdropMaterial(environment),
    farRoad: createFarRoadMaterial({ halfX, halfZ, environment }),
    backdropGround: createBackdropGroundMaterial({ halfX, halfZ, land, environment }),
    backdropCrown: createBackdropCrownMaterial(environment),
    /** Far houses beyond the mapped area */
    farHouse: createFarHouseMaterial({ environment }),
    /** Blocks of the large city at the horizon */
    skyline: createSkylineMaterial({ environment }),
  }
}

const vertexColour = attribute<'vec3'>('color', 'vec3')
/** Radiance of the glass of a lamp, many times that of the ground below it, and the share that is seen from the side and from afar, where the halos take over */
const lampGlass = { light: 7, aside: 0.25, far: 0.05 }

/** The glass of the heads is the only near-white part of a lamp; it shines down, in the colour of its light */
function createLamp({ set, environment }: { set: TextureLibrary['metal']; environment: Environment }) {
  const material = createWallMaterial({ set, size: [1, 1], contrast: 0.6, metalness: 0.45 })
  const toGlass = positionWorld.sub(cameraPosition)
  const distance = toGlass.length()
  const fromBelow = mix(lampGlass.aside, 1, smoothstep(0, 0.5, toGlass.y.div(distance)))
  const nearby = mix(1, lampGlass.far, smoothstep(glassEnds.from, glassEnds.to, distance))
  const isGlass = smoothstep(0.6, 0.7, luminance(vertexColour))
  material.emissiveNode = attribute<'vec3'>('lampColour', 'vec3').mul(isGlass).mul(fromBelow).mul(nearby).mul(environment.uniforms.lamps).mul(lampGlass.light)
  return material
}
