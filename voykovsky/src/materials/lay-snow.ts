import type { Node } from 'three/webgpu'
import { cameraPosition, cos, float, If, int, max, min, mix, mod, positionWorld, select, sin, smoothstep, step, texture, vec2, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { addPrints } from '../prints/add-prints'
import { trailTile } from '../weather/add-footprints'
import { readSoil } from '../weather/read-soil'
import { findRoadClear } from './find-road-clear'
import { findRoadCover } from './find-road-cover'
import { findRoadWear } from './find-road-wear'
import { findSaltFilm, saltColour } from './find-salt-film'
import { findSnowGrime } from './find-snow-grime'
import { findTramSnow } from './find-tram-snow'
import { freezeSnowPools } from './freeze-snow-pools'
import type { Variable } from './variable'
import { snowLook, snowTileWidth } from './snow-look'
import { poolOnSnow } from './pool-on-snow'
import { findGrains, readSlush, slushLevel } from './read-slush'
import { readWithoutRepeat } from './read-without-repeat'
import { snowWater, snowWaterMirrors, standingWater } from './standing-water'
import { whereSeen } from './where-seen'

interface SnowyGround {
  /** Metres on the map */
  at: Node<'vec2'>
  ground: { colour: Variable<'vec3'>; relief: Variable<'vec3'>; rough: Variable<'float'>; gloss: Variable<'float'> }
  shares: { asphalt: Node<'float'>; paving: Node<'float'>; lawn: Node<'float'> }
  /** Metres from the middle of the two nearest tram tracks; left out at the feet of banks, which begin beside the strip of the trams */
  besideTracks?: Node<'vec3'>
  /** 0 in joints, 1 on stones */
  height: Node<'float'>
  byKerb: Node<'float'>
  /** 0 in yards, about 1 on streets, 2 on the avenue */
  busy: Node<'float'>
  /** See find-traffic.ts */
  traffic: Node<'float'>
  environment: Environment
  /** 0 under a roof */
  open: Node<'float'>
  /** The picture of drifts */
  broad: Node<'vec4'>
  /** Ways of cars, see weather/way-map.ts */
  ways: Node<'vec3'>
  /** For the feet of banks, which lay frozen pools over all of their snow themselves */
  withoutIcePools?: boolean
}

/** Metres of the picture of the waves that wind makes: a few long ridges across it */
const waveTile: [number, number] = [8.5, 15]
/** Lonely walkers on lawns: metres between their ways, and beside the middle up to which steps are read */
const trail = { apart: 31, half: 0.27 }
/** Colours of half melted snow full of soot, and of soil in it */
const [slushColour, soilColour] = [vec3(0.3, 0.288, 0.268), vec3(0.2, 0.173, 0.14)]
/** The same slush without dirt, and grit and soot that lie on snow */
const [clearColour, gritColour] = [vec3(0.42, 0.435, 0.45), vec3(0.235, 0.226, 0.21)]
/** Water full of soot between lumps of slush, single grains of dirt, and how steep the lumps are */
const [murkColour, grainColour, lumpy] = [vec3(0.14, 0.134, 0.124), vec3(0.05, 0.046, 0.041), 0.95]
/** Share of light that water in trodden snow mirrors: less than a puddle, as it is murky and thin */
const thawMirrors = 0.6
/** How much dirtier the gutter of a cleared road is */
const gutter = 0.4

/** Share of their lean and of their shade that drifts lose under lamps, which stand so low that every wave would throw a stripe */
const calmed = { lean: 0.65, shade: 0.6 }
/** Slush that froze again, on its ridges and in its hollows */
const [refrozenColour, glassColour] = [vec3(0.33, 0.345, 0.36), vec3(0.13, 0.138, 0.146)]

/** Lays snow over finished ground by changing its four values, and returns its share. The ground and the feet of banks both call it, so that no seam shows between them */
export function laySnow({ at, ground, shares, besideTracks, height, byKerb, busy, traffic, environment, open, broad, ways, withoutIcePools = false }: SnowyGround) {
  const { snowCover, snowDepth, streetSnow, slush, ice, wetness, mud, lamps, snowGrime, snowDirt } = environment.uniforms
  const { colour, relief, rough, gloss } = ground
  const road = shares.asphalt.mul(smoothstep(0.35, 0.8, busy)).toVar()
  const walked = max(shares.paving, shares.asphalt.sub(road)).toVar()
  const yard = smoothstep(0, 0.5, ways.x.max(ways.y).max(ways.z)).mul(shares.asphalt).mul(road.oneMinus()).toVar()
  const clear = findRoadClear({ busy, environment })
  const wheels = findRoadWear({ at, clear, ways: ways.mul(step(0.01, max(road, yard))), environment })
  // people keep to pavements, paths and yards, but not to the foot of the bank beside a road; one of the two tiles is read
  const trodden = walked.sub(shares.asphalt.mul(smoothstep(0.1, 0.6, byKerb.add(broad.a.sub(0.5).mul(0.7))))).toVar()
  const isTrodden = trodden.greaterThan(0.5).toVar()
  // both tiles fade out where they meet, so that no line shows there
  const own = smoothstep(0, 0.3, trodden.sub(0.5).abs()).toVar()
  const turned = turnToTrail(at).toVar()
  const fine = readWithoutRepeat({ environment, uv: select(isTrodden, turned, at.div(snowTileWidth)), layer: select(isTrodden, int(1), int(0)) }).toVar()
  // drifts of 23 metres make the depth uneven; feet press it down
  const depth = snowDepth.mul(open).mul(broad.r.mul(0.9).add(0.55)).mul(mix(float(1), float(0.5), walked)).toVar()
  const tram = besideTracks ? findTramSnow({ besideTracks, broad, fine, environment }) : { strip: float(0), most: float(0), bare: float(0) }
  depth.assign(mix(depth, min(depth, tram.most), tram.strip))
  // grass is taller than stones, which are taller than their joints
  // wind sweeps a thin layer off smooth ice
  const swept = standingWater.mul(ice).mul(broad.a.mul(0.032))
  const rise = mix(height.mul(0.012).add(fine.r.mul(0.016)), fine.r.mul(0.045), shares.lawn).add(swept)
  const laid = smoothstep(-0.004, 0.014, depth.sub(rise))
  const cover = findRoadCover({ wear: wheels.wear, depth: streetSnow, busy, clear, byKerb, fine, broad, environment })
  const share = mix(laid, cover.bare.oneMinus().mul(open), road).mul(tram.bare.oneMinus()).mul(snowCover).toVar()
  const thawed = max(cover.bare.mul(road), tram.bare).toVar()
  whereSeen(thawed, () => {
    // the salted asphalt in the tracks is wet even in frost, and so are the grooves of rails
    const wet = thawed.mul(snowCover).mul(open).mul(wetness.oneMinus())
    colour.mulAssign(wet.mul(-0.42).add(1))
    colour.assign(mix(colour, saltColour, findSaltFilm({ clear, wear: wheels.wear, broad, fine }).mul(road).mul(wet)))
    rough.assign(mix(rough, float(0.42), wet))
  })
  snowWater.assign(0)
  snowWaterMirrors.assign(thawMirrors)
  whereSeen(share, () => {
    const pressed = max(max(walked.mul(0.75), road), tram.strip.mul(0.85)).toVar()
    // wind leaves low waves across its way where nobody walks
    const waves = texture(environment.cover.tile, at.div(vec2(...waveTile))).depth(int(0)).bias(float(2.5)).toVar()
    // the deeper the snow, the deeper feet and wheels sink into it; from afar their prints run together
    const sunk = smoothstep(0.02, 0.35, depth).mul(1.1).add(0.6).toVar()
    const print = sunk.mul(mix(float(0.5), float(1), smoothstep(24, 5, positionWorld.sub(cameraPosition).length()))).mul(smoothstep(0.2, 0.6, broad.r).mul(0.55).add(0.45)).mul(1.7).toVar()
    const soaked = max(cover.slushy.mul(road), yard.mul(wheels.wear.clamp()).mul(0.4)).toVar()
    const slope = fine.gb.sub(0.5).mul(select(isTrodden, print.mul(yard.mul(wheels.wear.add(0.4).clamp()).mul(-0.6).add(1)), mix(float(0.9), float(0.75), road))).mul(own).toVar()
    slope.addAssign(broad.gb.sub(0.5).mul(mix(float(0.8), float(0.35), pressed)))
    slope.addAssign(waves.gb.sub(0.5).mul(vec2(2, 1.2)).mul(pressed.oneMinus()))
    slope.addAssign(wheels.slope.mul(max(road, yard)).mul(sunk))
    const melting = slush.mul(pressed.mul(0.7).add(0.15)).toVar()
    // slush that froze again keeps its ruts, hard and steep
    const hardened = max(melting, soaked.mul(0.7)).mul(ice).clamp().toVar()
    slope.mulAssign(hardened.mul(0.6).add(1))
    const shade = select(isTrodden, fine.r.mul(1.7).sub(0.38).mul(sunk).add(sunk.oneMinus().mul(0.55)), fine.r.mul(0.3).add(fine.a.mul(0.15)).add(waves.r.mul(0.3)).add(broad.r.mul(0.25))).toVar()
    shade.assign(mix(float(0.5), shade, own))
    // lamps shine from the side and would turn steep drifts black
    slope.divAssign(slope.dot(slope).mul(1.6).add(1).sqrt())
    const lamplit = lamps.clamp().mul(pressed.oneMinus()).mul(select(isTrodden, float(0), float(1))).toVar()
    slope.mulAssign(lamplit.mul(-calmed.lean).add(1))
    shade.assign(mix(shade, float(0.6), lamplit.mul(calmed.shade)))
    const stepped = float(0).toVar()
    whereSeen(shares.lawn.sub(0.5).max(0), () => addTrail({ turned, sunk, slope, shade, stepped, environment }))
    // thawing snow turns to a soft grey mush of wet ice, darker where water stands in it
    const crumbly = smoothstep(0.02, 0.45, max(melting, soaked)).mul(ice.mul(0.6).oneMinus()).toVar()
    const crumbled = vec4(slushLevel, 0.5, 0.5, 0).toVar()
    whereSeen(max(crumbly, max(mud.mul(snowDirt), snowGrime)), () => { crumbled.assign(readSlush({ environment, at })) })
    const high = crumbled.x
    slope.addAssign(crumbled.yz.sub(0.5).mul(lumpy).mul(crumbly.mul(0.85).add(snowGrime.mul(0.15))))
    shade.assign(mix(shade, shade.mul(0.75).add(high.mul(0.25)), crumbly))
    // it ends in a ragged wet rim
    const above = share.add(high.sub(slushLevel).mul(0.16)).add(fine.a.sub(0.5).mul(0.2)).toVar()
    share.assign(mix(share, smoothstep(0.24, 0.72, above), crumbly))
    /** It is thin at its rims, where the wet ground darkens it */
    const thick = mix(float(1), smoothstep(0.4, 0.85, above), crumbly).toVar()
    // real steps
    const left = float(1).toVar()
    addPrints({ at, soft: mix(float(0.7), float(1), shares.lawn).mul(mix(float(1), float(0.4), max(road, tram.strip))).mul(standingWater.mul(ice).oneMinus()), thin: smoothstep(0.045, 0.012, depth).mul(shares.lawn.oneMinus()), painted: select(isTrodden, own, float(0)), slope, shade, stepped, left, environment })
    // what drips from cars and what tyres throw turns the whole lane grey, in streaks along it
    const driven = road.mul(wheels.under.mul(0.42).add(0.3))
    const dirt = max(driven, max(walked.mul(0.14), max(yard.mul(0.3), tram.strip.mul(0.42)))).mul(broad.a.mul(0.7).add(0.65)).add(road.mul(byKerb).mul(clear.mul(gutter).add(0.1)))
    const look = snowLook({ environment, shade, slope, dirt, pressed: max(select(isTrodden, own, float(0)), max(stepped, tram.strip)) })
    const tone = mix(look.colour, mix(clearColour, slushColour, snowDirt).mul(fine.a.mul(0.5).add(0.75)), soaked.mul(0.8)).toVar()
    const gritty = float(0).toVar()
    whereSeen(max(mud.mul(snowDirt), snowGrime), () => {
      const earth = readSoil({ environment, at }).toVar()
      // wheels carry soil along the road, boots from the lawn beside the path; nobody carries any onto snow on a lawn
      // in patches, or a whole pavement turns evenly beige
      const patchy = smoothstep(0.62, 0.38, broad.r.mul(0.5).add(waves.r.mul(0.3)).add(broad.a.mul(0.2)).add(fine.a.sub(0.5).mul(0.15))).mul(1.05).add(0.15)
      const soil = earth.x.mul(shares.lawn.oneMinus()).mul(1.5).add(soaked.mul(0.45)).mul(fine.a.mul(0.9).add(0.5)).mul(mud).mul(snowDirt).mul(patchy).clamp()
      // dirt sinks into the hollows and leaves the lumps paler
      const sunken = mix(smoothstep(0.95, 0.3, high).mul(0.9).add(0.5), float(0.95), crumbly.mul(0.7)).toVar()
      tone.assign(mix(tone, soilColour, soil.mul(0.75).mul(sunken).min(0.95)))
      whereSeen(snowGrime, () => {
        const grime = findSnowGrime({ environment, shares: { lawn: shares.lawn, walked, driven: max(max(road, yard), tram.strip.mul(0.7)) }, traffic, soil: earth, broad, waves, fine, shade }).toVar()
        tone.assign(mix(tone, mix(gritColour, soilColour, grime.y.mul(0.7)), grime.x.mul(sunken).min(0.95)))
        const grains = findGrains({ marks: crumbled.w, dirt: grime.x.mul(1.5) })
        tone.assign(mix(tone, grainColour, grains.mul(0.35)))
        gritty.assign(grime.x)
      })
    })
    const trampled = max(walked, yard).mul(own).toVar()
    // water soaks it from below in patches some steps wide, not between single lumps
    const murky = smoothstep(0.52, 0.34, broad.a.mul(0.45).add(waves.r.mul(0.35)).add(high.mul(0.2))).mul(crumbly).toVar()
    tone.assign(mix(tone.mul(mix(float(1), high.mul(0.24).add(0.8), crumbly)), murkColour, murky.mul(snowDirt.mul(0.25).add(0.3))))
    tone.assign(mix(mix(tone, murkColour, 0.6), tone, thick))
    colour.assign(mix(colour, tone.mul(melting.mul(0.32).oneMinus()).mul(left), share))
    // grit is dull, and wet snow without it shines
    const shine = max(melting, soaked.mul(0.6)).mul(mix(float(1), float(1.35), ice)).min(1.2).mul(gritty.mul(-1.2).add(1).max(0.1))
    const grain = mix(float(0.9), float(0.56), shine).toVar()
    grain.assign(mix(grain, float(0.34), murky.mul(0.7)))
    const sheen = max(gritty, crumbly.mul(0.6)).mul(-0.35).add(0.5).toVar()
    If(ice.greaterThan(0), () => {
      // water gathered in the hollows and froze to glass, the ridges are grey and crumbly
      const glassy = smoothstep(0.55, 0.3, shade).mul(hardened).toVar()
      colour.assign(mix(colour, mix(refrozenColour, glassColour, glassy), hardened.mul(share).mul(0.6)))
      grain.assign(mix(mix(grain, float(0.6), hardened), float(0.28), glassy))
      sheen.assign(mix(sheen, float(0.7), glassy))
    })
    rough.assign(mix(rough, grain, share))
    gloss.assign(mix(gloss, sheen, share))
    relief.assign(mix(relief, look.relief, min(share.mul(1.3), 1)))
    poolOnSnow({ ground, share, trampled: max(trampled, road.mul(0.8)), shade, broad, waves, environment })
    if (!withoutIcePools) freezeSnowPools({ at, ground, share: smoothstep(0.35, 0.75, share).mul(road.oneMinus()).mul(tram.strip.oneMinus()), walked, broad, environment })
  })
  return share
}

/** Place in the tile of trodden snow, whose tracks run along the streets */
function turnToTrail(at: Node<'vec2'>) {
  const [c, s] = [cos(trailTile.turn), sin(trailTile.turn)]
  return vec2(at.x.mul(c).add(at.y.mul(s)), at.y.mul(c).sub(at.x.mul(s))).div(trailTile.width)
}

/** Steps of single people across lawns, left and right in turn, which bend a little; one more texture read, close to them only */
function addTrail({ turned, sunk, slope, shade, stepped, environment }: { turned: Node<'vec2'>; sunk: Node<'float'>; slope: Variable<'vec2'>; shade: Variable<'float'>; stepped: Variable<'float'>; environment: Environment }) {
  // a way bends so gently that the soles on it keep their shape
  const along = turned.x.mul(trailTile.width).toVar()
  const bend = sin(along.mul(0.11)).mul(1.1).add(sin(along.mul(0.27).add(2)).mul(0.35))
  const aside = mod(turned.y.mul(trailTile.width).add(bend), trail.apart).sub(trail.apart / 2).toVar()
  const near = smoothstep(trail.half, trail.half - 0.07, aside.abs()).toVar()
  whereSeen(near, () => {
    const steps = texture(environment.cover.tile, vec2(turned.x, aside.div(trailTile.width).add(trailTile.lonely))).depth(int(1)).bias(float(1)).toVar()
    slope.addAssign(steps.gb.sub(0.5).mul(near).mul(sunk).mul(1.6))
    shade.assign(mix(shade, steps.r.mul(1.7).sub(0.38).min(shade), near))
    stepped.assign(near)
  })
}
