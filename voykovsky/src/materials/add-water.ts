import type { Node } from 'three/webgpu'
import { cameraPosition, float, If, int, max, mix, positionWorld, smoothstep, texture, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { findWater } from '../weather/find-water'
import { readWaterFlow } from '../weather/read-water-map'
import { findCurrent } from './find-current'
import { findIce } from './find-ice'
import { iceLook } from './ice-look'
import { soaked } from './soaked'
import { cornersOn, writesNormals } from '../rendering/scene-normals'
import { mirrorShare, standingWater, waterDepth, waterNormal } from './standing-water'
import type { Variable } from './variable'
import { driedDirt, waterLook } from './water-look'
import { waterWaves } from './water-waves'
import { findGrains, readSlush } from './read-slush'
import { whereSeen } from './where-seen'

interface WetGround {
  /** Metres on the map */
  at: Node<'vec2'>
  ground: { colour: Variable<'vec3'>; relief: Variable<'vec3'>; rough: Variable<'float'>; gloss: Variable<'float'> }
  shares: { asphalt: Node<'float'>; paving: Node<'float'>; soil: Node<'float'>; lawn: Node<'float'>; tram: Node<'float'> }
  /** 0 in joints, 1 on stones and blade tips */
  height: Node<'float'>
  environment: Environment
  /** 0 under a roof */
  open: Node<'float'>
  /** The picture of drifts */
  broad: Node<'vec4'>
  /** 1 in the middle of a wheel track */
  wheels: Node<'float'>
}

/** Shine of water where the picture is not mirrored. It shows the open sky like the wet ground around it; darker water beside houses would end in a hard line */
const plainShine = 0.6
/** Metres by which stones, blades and the grit of asphalt rise into the edge of the water */
const rises = { hard: 0.005, lawn: 0.035, grit: 0.007, dents: 0.013 }
/** Share of the mirrored light that a film of rain on asphalt has and how flat it makes the grain: on high ground, where stones stand out of it, and near a puddle, where it fills the pores */
const film = { mirrors: [0.2, 0.5], flattens: [0.3, 0.65] }
/** Metres above the fullest puddles at which ground dries first, and metres above the water over which pores fill up */
const drying = { high: 0.06, fills: 0.014 }
/** The sheet of rain that runs down asphalt: rain from which on it moves, metres up to which it is seen, the slope of its waves, and how much more light their crests mirror */
const sheet = { from: 0.15, seen: 28, steep: 0.5, mirrors: 2 }
/** Foam and crumbs of leaves and dirt on a stream */
const drifting = { foam: vec3(0.46, 0.43, 0.38), dirt: vec3(0.03, 0.022, 0.013) }
/** Grit on the ground of a puddle */
const silt = vec3(0.035, 0.03, 0.024)
/** Wet lumps of ice full of road dirt that stand in it */
const sherbet = vec3(0.21, 0.207, 0.198)
/** Metres by which the waves of a current move its edge */
const lapping = 0.008
/** Share of light and flatness of a thin glaze of ice, its roughness, and the grey rim where it ends */
const glaze = { mirrors: 0.7, flattens: 0.92, rough: 0.16 }
const glazeRim = vec3(0.17, 0.178, 0.186)

/** Wets the ground, then lets water stand and run on it as the baked map says */
export function addWater(cover: WetGround) {
  const water = pourWater(cover)
  const current = findRunning({ ...cover, streaming: water.streaming })
  soakGround({ ...cover, high: water.high, current })
  const { puddles, flood, rain } = cover.environment.uniforms
  If(puddles.add(flood).add(rain).greaterThan(0), () => paintWater({ ...cover, ...water, current }))
}

/** Waves of streams and, in the rain, of the thin sheet that runs down asphalt, which only a near view shows */
function findRunning({ at, shares, environment, streaming, open }: WetGround & { streaming: Node<'float'> }) {
  const { rain, ice } = environment.uniforms
  const distance = positionWorld.sub(cameraPosition).length().toVar()
  const isStream = streaming.greaterThan(0.02).and(distance.lessThan(45))
  const isSheet = rain.greaterThan(sheet.from).and(shares.asphalt.greaterThan(0.5)).and(open.greaterThan(0.2)).and(distance.lessThan(sheet.seen)).and(ice.lessThan(0.5))
  const current = vec4(0).toVar()
  If(isStream.or(isSheet), () => { current.assign(findCurrent({ environment, at, thin: streaming.lessThanEqual(0.02) })) })
  return current
}

/** Rain darkens the ground and covers asphalt and stone with a film that shines at a flat view. Afterwards high ground dries first and hollows last */
function soakGround({ at, ground: { colour, relief, rough }, shares, height, environment, open, broad, wheels, high, current }: WetGround & { high: Node<'float'>; current: Node<'vec4'> }) {
  const { wetness, rain, ice } = environment.uniforms
  const hard = max(shares.asphalt, shares.paving).toVar()
  const isRaining = rain.mul(4).clamp().toVar()
  const above = high.add(0.01).div(drying.high).add(broad.a.sub(0.5).mul(0.7)).add(height.sub(0.5).mul(0.15)).clamp()
  const lingers = smoothstep(0, 0.4, wetness.mul(1.5).sub(above)).mul(smoothstep(0, 0.12, wetness))
  const wet = mix(lingers, wetness, isRaining).mul(open).toVar()
  const tone = mix(mix(mix(float(soaked.asphalt), float(soaked.paving), shares.paving), float(soaked.soil), shares.soil), float(soaked.lawn), shares.lawn)
  colour.assign(colour.mul(mix(float(1), tone, wet)))
  // when the rain is over, tyres dry their tracks and high stones first
  const dries = wheels.mul(0.4).add(height.mul(0.25)).mul(isRaining.oneMinus())
  const shine = smoothstep(0.35, 1, wet).mul(hard).mul(broad.a.mul(0.5).add(0.6).sub(dries)).clamp().toVar()
  rough.assign(mix(rough, rough.mul(mix(float(0.75), float(0.38), hard)), wet))
  // rain fills more of the pores, the ground close to a puddle all of them, and stones stay out longest
  const filled = smoothstep(-drying.fills, 0, waterDepth).max(rain.mul(0.4)).toVar()
  relief.assign(mix(relief, vec3(0, 1, 0), shine.mul(mix(film.flattens[0], film.flattens[1], filled))))
  mirrorShare.assign(shine.mul(mix(film.mirrors[0], film.mirrors[1], filled)).mul(height.sub(0.5).mul(filled.oneMinus()).mul(-1.2).add(1)))
  const runs = shine.mul(smoothstep(sheet.from, 0.7, rain)).mul(smoothstep(sheet.seen, 10, positionWorld.sub(cameraPosition).length())).mul(shares.asphalt).toVar()
  relief.addAssign(vec3(current.x, 0, current.y).mul(sheet.steep).mul(runs))
  mirrorShare.mulAssign(current.z.mul(sheet.mirrors).mul(runs).add(1))
  If(ice.greaterThan(0), () => glazeGround({ at, ground: { colour, relief, rough }, hard, wet, environment, broad, wheels }))
}

/** Black ice: wet asphalt and stone freeze to a clear glaze in patches, and dry to a dull grey between them */
function glazeGround({ at, ground: { colour, relief, rough }, hard, wet, environment, broad, wheels }: Pick<WetGround, 'at' | 'environment' | 'broad' | 'wheels'> & { ground: Omit<WetGround['ground'], 'gloss'>; hard: Node<'float'>; wet: Node<'float'> }) {
  const { ice } = environment.uniforms
  const patch = texture(environment.cover.tile, at.div(5.3)).depth(int(0)).toVar()
  // the wetter it was, the more of the ground is glazed; tyres wear it off
  const chance = broad.a.mul(0.55).add(patch.r.mul(0.45)).sub(wheels.mul(0.1)).toVar()
  const least = mix(float(0.62), float(0.3), smoothstep(0.1, 0.9, wet)).toVar()
  const damp = smoothstep(0.02, 0.15, wet).mul(hard).mul(ice).toVar()
  const share = smoothstep(least, least.add(0.07), chance).mul(damp).toVar()
  const rim = smoothstep(least.sub(0.07), least, chance).mul(smoothstep(least.add(0.06), least, chance)).mul(damp)
  mirrorShare.mulAssign(damp.mul(-0.7).add(1))
  colour.assign(mix(colour.mul(share.mul(-0.38).add(1)), glazeRim, rim.mul(patch.a.mul(0.35).add(0.03))))
  rough.assign(mix(rough, float(glaze.rough), share))
  relief.assign(mix(relief, vec3(0, 1, 0), share.mul(glaze.flattens)))
  mirrorShare.assign(mix(mirrorShare, float(glaze.mirrors), share))
}

/** Finds the water of a place and notes it for everything that changes it */
function pourWater({ at, shares, height, environment, open }: WetGround) {
  const { flood } = environment.uniforms
  const isHard = max(shares.asphalt, shares.paving)
  const { depth, streaming, high } = findWater({ environment, at, isRoad: shares.asphalt })
  // grit and stones break the shoreline into small bays, without which it would be a drawn line
  const bed = texture(environment.cover.tile, at.div(1.9)).depth(int(0)).toVar()
  const dents = texture(environment.cover.tile, at.yx.div(7.1)).depth(int(0)).r.sub(0.5).mul(rises.dents)
  const grit = bed.r.sub(0.5).mul(rises.grit).add(dents).add(height.sub(0.5).mul(rises.hard))
  const blades = height.mul(rises.lawn).add(0.004)
  waterDepth.assign(depth.sub(mix(blades, grit, isHard)))
  // a flood also runs under cars
  const reaches = max(open, smoothstep(0, 0.03, flood)).mul(shares.tram.mul(-0.7).add(1))
  standingWater.assign(smoothstep(-0.0015, 0.003, waterDepth).mul(reaches))
  waterNormal.assign(vec3(0, 1, 0))
  return { streaming, reaches: reaches.toVar(), high, bed: bed.yz.sub(0.5).mul(2).toVar() }
}

/** Everything seen of the water: its dark and dirty rim, the ground through it and what it mirrors */
function paintWater({ at, ground, shares, environment, streaming, reaches, bed, current }: WetGround & { current: Node<'vec4'>; streaming: Node<'float'>; reaches: Node<'float'>; bed: Node<'vec2'> }) {
  const { mud, rain, ice, slush, snowCover } = environment.uniforms
  const { colour, relief, rough, gloss } = ground
  const isNear = smoothstep(-0.03, -0.012, waterDepth).mul(reaches).toVar()
  whereSeen(isNear, () => {
    const flow = readWaterFlow({ environment, at }).toVar()
    const dirt = flow.z.mul(mud).toVar()
    // soil drinks first and darkens, and dirt dries where the water stood before
    const dries = smoothstep(-0.018, -0.004, waterDepth).mul(smoothstep(0.003, -0.005, waterDepth)).mul(rain.mul(5).clamp().oneMinus())
    colour.assign(mix(colour.mul(smoothstep(-0.02, 0, waterDepth).mul(isNear).mul(-0.25).add(1)), driedDirt.mul(0.8), dries.mul(dirt).mul(0.4)))
    whereSeen(standingWater, () => {
      const waves = waterWaves({ at, environment, way: flow.xy, streaming, depth: waterDepth, bed, current, street: shares.asphalt }).toVar()
      // crests lap over the edge of a stream and troughs bare it
      standingWater.assign(smoothstep(-0.0015, 0.003, waterDepth.add(waves.z.mul(streaming).mul(lapping))).mul(reaches))
      const frozen = vec4(0).toVar()
      If(ice.greaterThan(0), () => {
        frozen.assign(findIce({ environment, at, depth: waterDepth }))
        // no wave, ring or current is left on ice
        waves.assign(mix(waves, vec4(frozen.zw, vec2(0)), frozen.x))
      })
      waterNormal.assign(vec3(waves.x, 1, waves.y).normalize())
      // at its shore the brown begins softly
      // grit lies on the ground of a puddle, and in a thaw lumps of ice stand in it
      const crumbled = readSlush({ environment, at }).toVar()
      colour.assign(mix(colour, silt, findGrains({ marks: crumbled.w, dirt: dirt.mul(0.6) }).mul(0.4)))
      const cloudy = dirt.mul(smoothstep(0, 0.012, waterDepth)).mul(waves.z.mul(streaming).mul(1.6).add(1)).clamp()
      const look = iceLook({ colour: waterLook({ colour, depth: waterDepth, dirt: cloudy }).toVar(), frozen: frozen.x, white: frozen.y })
      const seen = look.colour.toVar()
      const foam = waves.w.mul(streaming).clamp().toVar()
      const crumbs = waves.w.mul(streaming.min(0.5)).mul(-2.4).clamp().toVar()
      seen.assign(mix(mix(seen, drifting.foam, foam.mul(0.75)), drifting.dirt, crumbs.mul(0.9)))
      rough.assign(mix(rough, look.rough, standingWater))
      relief.assign(mix(relief, waterNormal, standingWater))
      whereSeen(snowCover.mul(slush), () => {
        const high = crumbled.x
        const lump = smoothstep(0, 0.42, high.sub(waterDepth.mul(22)).sub(0.42)).mul(smoothstep(0.026, 0, waterDepth)).mul(standingWater).mul(snowCover).mul(slush).toVar()
        const lean = crumbled.yz.sub(0.5).mul(1.4).toVar()
        seen.assign(mix(seen, sherbet.mul(high.mul(0.9).add(0.2)), lump.mul(0.7)))
        relief.assign(mix(relief, vec3(lean.x, 1, lean.y).normalize(), lump))
        rough.assign(mix(rough, 0.3, lump))
        foam.assign(max(foam, lump))
      })
      if (config.water.hasMirror && writesNormals()) {
        // without the dark corners nothing mirrors, and the water shines as plainly as in programs that were built without them
        gloss.assign(mix(gloss, mix(float(plainShine), float(0.8), cornersOn), standingWater))
        mirrorShare.assign(mix(mirrorShare, look.mirrors.mul(foam.max(crumbs).mul(-0.8).add(1)), standingWater))
      } else {
        gloss.assign(mix(gloss, float(plainShine), standingWater))
      }
      colour.assign(mix(colour, seen, standingWater))
    })
  })
}
