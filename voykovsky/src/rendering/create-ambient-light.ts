import { Color, MathUtils, StorageBufferAttribute, Vector3, type Node, type NodeBuilder, type Texture } from 'three/webgpu'
import { float, Fn, If, int, mix, normalWorld, pmremTexture, positionWorld, property, smoothstep, storage, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment, EnvironmentSettings } from '../environment/environment'
import { findFoliage } from '../trees/find-foliage'
import { treeSpecies } from '../trees/tree-species'
import type { Area } from '../world/area'
import type { Entrance } from '../world/facade-job'
import type { Traces } from '../world/traces'
import { cornerLights } from './corner-lights'
import { createShelterShade } from './create-shelter-shade'
import { findShortcuts } from './find-shortcuts'
import { measureLightAhead } from './measure-light-ahead'
import type { SnowLight } from './snow-light'
import type { StreetLamps } from './street-lamps'
import { heightSteps, Surroundings, wallDirections } from './surroundings'

/** Buildings stop counting above this height, trees above crownTop */
const roofTop = 30
const crownBase = 3
const crownTop = 17
/** Light from the surroundings that a wide bridge takes away in its middle */
const underBridges = 0.93
/** A surface whose normal rises more than this has no weight for any of the eight wall directions, which only count from 45 degrees on, so its walls come out as the level ground anyway. The relief of the ground tilts its normal a little at nearly every pixel, which the test for exactly level ground does not catch */
const steepFrom = 0.71
/** Light that bare branches take away against leaves */
const bareCover = 0.3

/** What three.js says about the reflection that it asks for: its direction and roughness */
interface DirectionContext {
  getUV: (node: null, builder: NodeBuilder) => Node<'vec3'>
  getTextureLevel: (node: null, builder: NodeBuilder) => Node<'float'>
}

export interface AmbientLight {
  node: Node<'vec3'>
  /** Mean light on what somebody sees, for the sunlight on a surface that faces it and the sky light on open ground */
  lightAhead: (from: { position: Vector3; ahead: Vector3; sun: number; sky: number }) => number
  /** Finds the sunny ground for the sun of the environment, in small steps */
  findSun: () => Generator<void, Float32Array>
  /** Shows the light between two states that findSun() has found */
  showSun: (between: { from: Float32Array; to: Float32Array; share: number }) => void
  /** Thins or fills the crowns for the season; call findSun afterwards */
  followSeason: () => void
  /** Lets ground and walls pass on the light of all lamps; call once when the doors are known */
  spreadLamplight: (entrances: Entrance[]) => void
}

/** All light that comes straight from neither sun nor lamps: open sky, sunlit ground, the houses opposite and lamplight passed on by all of them; the lamps must stand already. skyAbove is the mean light of the sky, findRoads see surroundings.ts */
export function createAmbientLight({ area, surroundings, skyAbove, lamps: streetLamps, traces, environment, snowLight, findRoads }: { area: Area; surroundings: Texture; skyAbove: Color; lamps: StreetLamps; traces: Traces; environment: Environment; snowLight: SnowLight; findRoads: (grid: { columns: number; rows: number }) => Float32Array }): AmbientLight {
  const around = new Surroundings({ area, covers: findCovers(environment.settings), findRoads })
  const { data } = around
  // a buffer, because the ground material already uses all 16 texture slots WebGPU guarantees
  const buffer = new StorageBufferAttribute(data, 4)
  const cells = storage(buffer, 'vec4').toReadOnly()

  const shared = { cells, around, area, skyAbove, traces, environment, snowLight }
  const node = lookAround({ surroundings, ...findAmbient({ ...shared, position: positionWorld, normal: normalWorld }) })
  cornerLights.set(node, ({ position, normal }) => {
    const { sky, snow, rest } = findAmbient({ ...shared, position, normal })
    return pmremTexture(surroundings, normal, float(1)).mul(sky).add(snow.mul(normal.y.mul(-0.5).add(0.5))).add(rest)
  })
  return {
    node,
    lightAhead: (from) => measureLightAhead({ area, around, toSun: environment.sunDirection, ...from }),
    followSeason: () => around.setCovers(findCovers(environment.settings)),
    // a copy, because the sun moves back between the steps
    findSun: () => around.findSun(environment.sunDirection.clone()),
    showSun: (between) => {
      around.showSun(between)
      buffer.needsUpdate = true
    },
    spreadLamplight: (entrances) => {
      around.addLampGlow(streetLamps.measureGround(entrances))
      buffer.needsUpdate = true
    },
  }
}

/** What reaches a place from the sky, from snow and from everything else, before the direction that a surface looks in counts for the first two */
function findAmbient({ cells, around: { cell, columns, rows }, area, skyAbove, traces, environment, snowLight, position, normal }: { cells: Node<'vec4'> & { element: (index: Node<'int'>) => Node<'vec4'> }; around: Surroundings; area: Area; skyAbove: Color; traces: Traces; environment: Environment; snowLight: SnowLight; position: Node<'vec3'>; normal: Node<'vec3'> }) {
  // a wall is lit by the space in front of it
  const spot = position.xz.add(normal.xz.mul(5)).add(vec2(area.halfX, area.halfZ)).div(cell).sub(0.5)
  const low = spot.floor()
  const share = spot.sub(low)
  const at = (part: number) => (dx: number, dz: number) => cells.element(int(low.x.add(dx).clamp(0, columns - 1).add(low.y.add(dz).clamp(0, rows - 1).mul(columns))).mul(4).add(part))
  const [wallsA, wallsB, bridge] = [1, 2, 3].map((part) => blend({ corners: cornersOf(at(part)), share }))
  const corners = cornersOf(at(0)).map((corner) => corner.toVar())
  const place = blend({ corners: corners.map((corner) => vec4(corner.rg, corner.b.floor().div(heightSteps.perMetre).add(heightSteps.from), corner.a)), share }).toVar()
  const parts = vec4(share.x.oneMinus(), share.x, share.x.oneMinus(), share.x).mul(vec4(share.y.oneMinus(), share.y.oneMinus(), share.y, share.y))
  const road = vec4(corners[0].b, corners[1].b, corners[2].b, corners[3].b).fract().dot(parts).div(heightSteps.mostRoad)

  const height = position.y.sub(place.b)
  const flatness = normal.y.abs()
  const weights = wallDirections.map(([x, z]) => normal.xz.dot(vec2(x, z)).sub(Math.SQRT1_2 * 0.999).max(0))
  const [weightsA, weightsB] = [vec4(weights[0], weights[1], weights[2], weights[3]), vec4(weights[4], weights[5], weights[6], weights[7])]
  const total = weightsA.dot(vec4(1)).add(weightsB.dot(vec4(1)))
  // slopes too flat for a wall direction fall back to the openness of level ground
  const wall = wallsA.dot(weightsA).add(wallsB.dot(weightsB)).add(place.r.mul(0.001)).div(total.add(0.001))
  const open = mix(besideWalls({ wall, level: place.r, flatness }), float(1), smoothstep(0, roofTop, height)).toVar()
  const underTrees = mix(place.g, float(1), smoothstep(crownBase, crownTop, height))

  const belowBridge = bridge.g.mul(smoothstep(bridge.r.sub(1.1), bridge.r.sub(0.2), position.y).oneMinus())
  const pastBridge = belowBridge.mul(underBridges).oneMinus()

  const { ground, facades, sunnyFacades, shadedFacades, again } = config.bounce
  const wallColour = new Color(facades)
  const { sunLight, sunDirection, sunHeading, lamps } = environment.uniforms
  const onGround = sunLight.mul(sunDirection.y.max(0)).div(Math.PI)
  const onWalls = sunLight.mul(sunDirection.xz.length()).div(Math.PI)
  // walls facing away from the sun look at the sunny sides of other houses
  const awayFromSun = normal.xz.dot(vec2(sunHeading)).mul(-0.5).add(0.5)
  const fromFacades = onWalls.mul(uniform(wallColour)).mul(sunnyFacades * again).mul(awayFromSun.mul(0.8).add(0.2)).mul(open.oneMinus())
  const fromGround = onGround.mul(uniform(new Color(ground))).mul(again).mul(place.a).mul(normal.y.mul(-0.5).add(0.5))
  // snow sends up the light of sun and sky; the picture of the sky below holds bare ground, and fromGround as well
  const { open: onLawns, road: onRoads, skyOnThings: skyGain } = snowLight.uniforms
  const { colour, walls, lamps: lampsOnSnow, lampsOnLevel, open: [fresh] } = config.snowLight
  const snowShare = mix(onLawns, onRoads, road).toVar()
  const onSnow = uniform(skyAbove).mul(skyGain).mul(place.r).mul(place.g).add(onGround.mul(again).mul(place.a))
  const fromSnow = onSnow.mul(uniform(new Color(colour))).mul(snowShare)
  // where houses hide the sky, their shaded walls still send some of its light on, in their own colour, and more of it above snow
  const fromSky = skyGain.mul(mix(uniform(wallColour.clone().multiplyScalar(shadedFacades / wallColour.g)).mul(onLawns.mul(walls).add(1)), vec3(1), open))
  const leaves = mix(mix(vec3(1), uniform(new Color(config.leafTint)), environment.uniforms.leaves), vec3(1), underTrees).mul(underTrees)
  // the ground is what the lamps light, so walls get most of it low down and surfaces that look up the least
  const lampGlow = vec3(bridge.b, bridge.b.mul(0.45).add(bridge.a.mul(0.55)), bridge.a)
  const rise = height.max(0).div(config.lampBounce.height)
  const fromLamps = lampGlow.mul(snowShare.mul(mix(float(lampsOnSnow - 1), float(lampsOnLevel - 1), normal.y.max(0)).div(fresh)).add(1)).mul(normal.y.mul(-0.45).add(0.95)).div(rise.mul(rise).add(1))
  // the glow above the city, which narrow yards see less of
  const fromCity = uniform(new Vector3().fromArray(config.night.city)).mul(skyGain).mul(normal.y.mul(0.35).add(0.75)).mul(open.mul(0.6).add(0.4))
  // canopies and balconies hide the sky; the ground under them is lit from the side at least
  const shade = shadeOfShelters({ traces, open, position, normal }).toVar()
  // but they hide nothing of the snow below from what looks down
  const pastShelters = mix(float(1), shade, normal.y.mul(0.5).add(0.5))
  // shade on snow is blue in sunshine; walls keep their colour, and so does what clouds or lamps light
  const blue = snowShare.mul(normal.y.max(0)).mul(environment.uniforms.dullDay.max(lamps).clamp().oneMinus())
  const shadeOfSnow = config.weather.hasSnow ? mix(vec3(1), vec3(...config.snowLight.shade), blue).toVar() : vec3(1)
  return {
    sky: fromSky.mul(leaves).mul(shade).mul(pastBridge).mul(shadeOfSnow),
    wholeSky: skyGain.mul(shade).mul(pastBridge),
    snow: fromSnow.mul(pastShelters).mul(pastBridge),
    rest: fromFacades.mul(leaves).add(fromGround.mul(shade.mul(0.5).add(0.5))).mul(shade).mul(shadeOfSnow).add(fromLamps.add(fromCity).mul(lamps)).mul(pastBridge),
  }
}

/** The light from one direction. three.js asks once for dull and once for mirrored light, and only sky and snow differ between the two, so everything else is worked out for the first of them and kept */
function lookAround({ surroundings, sky, wholeSky, snow, rest }: { surroundings: Texture; wholeSky: Node<'float'> } & Record<'sky' | 'snow' | 'rest', Node<'vec3'>>) {
  const kept = { sky: property('vec3', 'ambientSky'), snow: property('vec3', 'ambientSnow'), rest: property('vec3', 'ambientRest') }
  const begun = new WeakSet<NodeBuilder>()
  return Fn((builder) => {
    if (!begun.has(builder)) {
      begun.add(builder)
      kept.sky.assign(sky)
      kept.snow.assign(snow)
      kept.rest.assign(rest)
    }
    const { context } = builder
    const isMirror = config.facades.sky > 0 && findShortcuts(builder).mirrorsSky && hasDirection(context)
    // dull light asks with a roughness of 1, panes with one close to 0
    const seen = isMirror ? mix(kept.sky, vec3(wholeSky), smoothstep(0.7, 0.4, context.getTextureLevel(null, builder)).mul(config.facades.sky)) : kept.sky
    return pmremTexture(surroundings).mul(seen).add(kept.snow.mul(viewBelow())).add(kept.rest)
  })()
}

/** Openness of a place for walls and slopes; level ground does without the eight reads that this takes */
function besideWalls({ wall, level, flatness }: Record<'wall' | 'level' | 'flatness', Node<'float'>>) {
  const [beside, besideSteep] = [0.9999, steepFrom].map((levelFrom) => findBeside({ wall, level, flatness, levelFrom }))
  return Fn((builder) => {
    const { skipsWalls, skipsLevelWalls } = findShortcuts(builder)
    return skipsWalls ? level : skipsLevelWalls ? besideSteep : beside
  })()
}

/** Reads the walls only where the surface is less level than levelFrom */
function findBeside({ wall, level, flatness, levelFrom }: Record<'wall' | 'level' | 'flatness', Node<'float'>> & { levelFrom: number }) {
  return Fn(() => {
    // worked out before the branch, because the rest of the light needs it too
    const [open, flat] = [level.toVar(), flatness.toVar()]
    If(flat.lessThan(levelFrom), () => {
      open.assign(mix(wall, level, flat))
    })
    return open
  })()
}

/** Small roofs hardly reach the crowns of trees, so leaves can do without the search for them */
function shadeOfShelters(from: Parameters<typeof createShelterShade>[0]) {
  const shade = createShelterShade(from)
  return Fn((builder) => (findShortcuts(builder).skipsWalls ? float(1) : shade))()
}

function findCovers(settings: EnvironmentSettings) {
  return new Map(Object.entries(treeSpecies).map(([name, species]) => [name, MathUtils.lerp(1, bareCover, findFoliage({ species, settings }).bare)]))
}

/** Share of what a surface sees that lies below the horizon: half for dull walls, all or nothing for mirrors. three.js asks for the light once per kind of reflection, each with a direction of its own */
function viewBelow() {
  return Fn((builder) => {
    const { context } = builder
    if (!hasDirection(context)) return normalWorld.y.mul(-0.5).add(0.5)
    return context.getUV(null, builder).y.mul(mix(float(2.5), float(0.5), context.getTextureLevel(null, builder))).oneMinus().sub(0.5).clamp()
  })()
}

function hasDirection(context: unknown): context is DirectionContext {
  return typeof context === 'object' && context !== null && 'getUV' in context && 'getTextureLevel' in context
}

function cornersOf(at: (dx: number, dz: number) => Node<'vec4'>) {
  return [at(0, 0), at(1, 0), at(0, 1), at(1, 1)]
}

function blend({ corners: [a, b, c, d], share }: { corners: Node<'vec4'>[]; share: Node<'vec2'> }) {
  return mix(mix(a, b, share.x), mix(c, d, share.x), share.y)
}
