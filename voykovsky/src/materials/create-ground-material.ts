import place from 'place-data'
import parts from 'place-parts'
import { Color, MathUtils, MeshStandardNodeMaterial, type Node, type NodeBuilder, type Texture } from 'three/webgpu'
import { cameraViewMatrix, float, floor, Fn, fract, fwidth, hash, If, mat3, max, mix, positionView, positionWorld, sign, smoothstep, step, texture, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { findLawnEdge } from '../litter/find-lawn-edge'
import { blendByHeight } from './blend-by-height'
import { createBoulevard, hasBoulevard, nearBoulevard } from './create-boulevard'
import { createDampPatches } from './create-damp-patches'
import { createLawnColour, findLawnPatches } from './create-lawn-colour'
import { createDryDust } from './create-dry-dust'
import { createRoadGrain } from './create-road-grain'
import { createRoadState } from './create-road-state'
import { createSoilEdge } from './create-soil-edge'
import { createTramSlabs } from './create-tram-slabs'
import { dullSheen } from './dull-sheen'
import type { TrackMap } from './create-track-map'
import { findGroundScans } from './find-ground-scans'
import { findScanTurns } from './find-scan-turns'
import { findTraffic } from './find-traffic'
import { groundNoise } from './ground-noise'
import type { GroundArrays } from './load-ground-arrays'
import type { PavingPattern } from './load-paving-pattern'
import { findBesideTracks, locateTrack } from './locate-track'
import { findGrains, readSlush, slushLevel } from './read-slush'
import { mirrorScene } from './mirror-scene'
import { hasBareRock, hasWearMap, pavingEnds, placePaving } from './ground-scans'
import { placeGroundScan } from './place-ground-scan'
import { readGroundNoise, type GroundNoise } from './read-ground-noise'
import { sampleBareRock } from './sample-bare-rock'
import { sampleGroundLayer } from './sample-ground-layer'
import { sampleVaried } from './sample-varied'
import { shuffleStones } from './shuffle-stones'
import { samplePavingPattern } from './sample-paving-pattern'
import { samplePlacePaving } from './sample-place-paving'
import { coverGround } from './cover-ground'
import { mirrorShare } from './standing-water'
import { surfaceScans } from './surface-scans'
import { whereSeen, whereShown, whereUsed } from './where-seen'
import { grassShade } from '../world/grass/grass-shade'
import { readSoil } from '../weather/read-soil'
import type { Shortcuts } from '../rendering/find-shortcuts'

/** Most streets run at this angle to the map grid, and so does the paving */
const streetTurn = place.ground.streetTurn * MathUtils.DEG2RAD
/** Metres between the darker bands in the paving, and half their width */
const bandPitch = vec2(5.4, 7.2)
const bandHalf = vec2(0.45, 0.6)

const { worn } = place.ground
const groundSettings = place.ground
const [yardColour, streetColour, avenueColour] = [config.asphalt.yard.map(c => c * (worn?.yards ?? 1)), config.asphalt.street, config.asphalt.avenue].map(([r, g, b]) => vec3(r * (worn?.tint[0] ?? 1), g * (worn?.tint[1] ?? 1), b * (worn?.tint[2] ?? 1)))
// colours in the photos, brought down to what the sunlit surfaces reflect
/** How much of the pattern of the asphalt shows; above 1 its stones stand out from the tar */
const stoneShare = 0.8 + (worn?.stones ?? 0) * 0.5
/** Repaired rectangles of road: metres along and across */
const patchCell = vec2(9, 3.4)
/** The lanes of the avenue are this wide */
const avenueTurn = place.ground.avenueTurn * MathUtils.DEG2RAD
const laneWidth = 3.4
const greySlabColour = vec3(0.2, 0.2, 0.19)
const slabColour = vec3(0.27, 0.252, 0.23)
const brownPaverColour = vec3(0.15, 0.135, 0.12)
const redPaverColour = vec3(0.27, 0.165, 0.135)
/** Green in the kinds map where asphalt is as laid and paving has warm slabs */
const neutralKind = 0.53
const bandColour = vec3(0.14, 0.132, 0.124)
const earthColour = place.ground.earth ? vec3(...new Color(place.ground.earth).toArray()) : vec3(0.108, 0.094, 0.07)
/** The same soaked and trodden */
const mudColour = vec3(0.03, 0.024, 0.016)
const [rootColour, deadLeafColour] = [place.ground.earth ? earthColour.mul(1.25) : vec3(0.135, 0.112, 0.084), vec3(0.1, 0.064, 0.036)]
/** Without anything special, tram slabs are worn everywhere */
const tramBed = parts.tramBed ?? { west: -1e5, smoothWest: 1e5, smoothNorth: 1e5, platform: { north: 1, south: 0 } }

/** Cells per metre of the noise behind the patches of about 20 and 2.5 metres, as findLawnPatches has them */
const patchPitch = { large: 0.045, medium: 0.4 }

/** Metres between a full and an empty value of the mask, .5 on the edge itself (edge_reach in scripts/bake-area.py) */
const edgeRamp = 0.62
/** Damp on stones lies in specks, see createDampPatches, and darkens them a little less than asphalt */
const pavingDamp = { frays: 1.7, share: 0.4 }
/** Low kerb stones between paths and lawn: their width, colour, and the metres from the viewer over which they fade before the mask blurs them */
const edging = { width: 0.08, colour: vec3(0.23, 0.22, 0.197), near: 18, far: 40 }

/** Asked again whenever the ground is compiled */
const groundShortcuts: Shortcuts = {
  get skipsLevelWalls() {
    return config.groundCost.skipsLevelWalls
  },
  get skipsWalls() {
    return config.groundCost.skipsShelters
  },
  get shadowSamples() {
    return config.groundCost.shadowSamples || undefined
  },
}

/** Slabs across and down the scan of the usual paving */
const slabsPerScan: [number, number] = [3, 6]
/** What config.groundCost.isFlat draws instead of everything */
const flatColour = vec3(0.1, 0.1, 0.095)
/** The light from around that config.groundCost.hidesAmbient puts in place of the worked-out one */
const evenLight = vec3(0.35, 0.4, 0.5)

/** Lawn, asphalt, paving and soil blended by the baked surface mask; kinds tells the avenue from streets and yards (red), worn from oily asphalt and the sorts of paving (green), and tram slabs (blue) */
export function createGroundMaterial({ arrays, pattern, surfaces, kinds, tracks, halfX, halfZ, environment }: { environment: Environment; arrays: GroundArrays; /** Left out where the kinds map says all about the paving */ pattern?: PavingPattern; surfaces: Texture; kinds: Texture; tracks: TrackMap; halfX: number; halfZ: number }) {
  const material = new GroundMaterial()
  surfaceScans.set(material, () => findGroundScans({ arrays, surfaces, kinds, halfX, halfZ, streetTurn }))
  const look = Fn(() => {
    if (config.groundCost.isFlat) return mat3(flatColour, vec3(0, 1, 0), vec3(0.9, 1, 0))
    const p = positionWorld.xz
    const noise = readGroundNoise({ arrays, p })
    // the mask ends at the edge of the mapped area; streets beyond it are drawn by the backdrop
    const beyond = max(p.x.abs().sub(halfX), p.y.abs().sub(halfZ))
    const isMapped = smoothstep(1, 0, beyond).toVar()
    const place = p.add(vec2(halfX, halfZ)).div(vec2(halfX * 2, halfZ * 2)).toVar()
    const mask = texture(surfaces, place).mul(isMapped).toVar()
    const kind = texture(kinds, place).mul(isMapped).toVar()
    const { damp, mud, wetness, snowCover, frost, litter, fluff, pollen } = environment.uniforms
    // meltwater and the leaves of last year gather along the kerbs, which only matter under what the weather lays on the ground
    const [byKerb, byLawn] = [float(0).toVar(), float(0).toVar()]
    whereUsed(damp.add(wetness).add(snowCover).add(frost).add(litter).add(fluff).add(pollen).greaterThan(0), () => {
      byKerb.assign(smoothstep(0.97, 0.6, texture(surfaces, place).level(float(2)).r))
    })
    whereUsed(litter.add(fluff).greaterThan(0), () => {
      byLawn.assign(findLawnEdge({ surfaces, at: place }))
    })
    const edgingShare = (groundSettings.hasNoEdging ? float(0) : createEdging(max(mask.r, mask.g))).toVar()

    // the layers are painted over each other from the lowest to the highest, each only where no other hides it
    const [colour, relief] = [vec3(0).toVar(), vec3(0, 1, 0).toVar()]
    const rough = float(1).toVar()
    /** 0 in joints and pores, 1 on stones and blade tips; tram slabs and the boulevard have no scan of it */
    const height = float(0.5).toVar()
    /** 0 in yards, 1 on streets, 2 on the avenue */
    const busy = kind.r.mul(2).toVar()
    const [soil, isSwitch, isTram] = [float(0).toVar(), float(0).toVar(), float(0).toVar()]
    const tram = { colour: vec3(0).toVar(), relief: vec3(0, 1, 0).toVar(), rough: float(1).toVar() }
    const bed = smoothstep(0.4, 0.6, kind.b).toVar()
    const fromPlatform = float(0).toVar()
    whereSeen(bed, () => {
      const slabs = createTramBed({ arrays, p, tracks, isNeeded: bed.greaterThan(0) })
      const isBed = bed.mul(slabs.cover).toVar()
      // switches lie in asphalt between the rails (photo 1292213524530569)
      isSwitch.assign(isBed.mul(slabs.isCrossed))
      isTram.assign(isBed.sub(isSwitch))
      // the asphalt of the platform reaches up to the uneven row of slabs
      fromPlatform.assign(bed.sub(isBed))
      tram.colour.assign(slabs.colour)
      tram.relief.assign(slabs.relief)
      tram.rough.assign(slabs.rough)
    })

    const path = { inside: float(0).toVar(), beside: float(0).toVar(), near: float(0).toVar(), colour: vec3(0).toVar(), relief: vec3(0, 1, 0).toVar(), earth: vec3(0).toVar(), litter: vec4(0).toVar() }
    if (hasBoulevard) whereSeen(nearBoulevard(p), () => {
      const boulevard = createBoulevard({ arrays, p })
      path.inside.assign(boulevard.inside)
      path.beside.assign(boulevard.beside)
      path.near.assign(boulevard.near)
      path.colour.assign(boulevard.colour)
      path.relief.assign(boulevard.relief)
      path.earth.assign(boulevard.earth)
      path.litter.assign(vec4(boulevard.litter.colour, boulevard.litter.share))
    })

    const asphalt = max(smoothstep(0.42, 0.58, mask.r), max(isSwitch, fromPlatform)).toVar()
    const paving = max(smoothstep(0.42, 0.58, mask.g), path.inside).toVar()
    const besideTram = isTram.oneMinus().toVar()
    const besidePaving = paving.oneMinus().mul(besideTram).toVar()
    const patches = findLawnPatches(p)
    // the blades of the lawn work out the same patches for themselves, so the lawn keeps them; hard ground may read its own
    const readsPatches = config.groundCost.readsNoise && config.groundCost.skipsUnused && arrays.noiseLayer !== undefined
    const [large, medium] = readsPatches ? [noise(p.mul(patchPitch.large), patchPitch.large).toVar(), noise(p.mul(patchPitch.medium), patchPitch.medium).toVar()] : [patches.large.toVar(), patches.medium.toVar()]
    const open = asphalt.oneMinus().mul(besidePaving).toVar()
    // the lawn and its soil are only needed on open ground, and loose soil besides where rain carries it onto hard ground
    const lawn = findLawn({ at: p, environment, patches: readsPatches ? patches : { large, medium }, isMapped, isNeeded: open.greaterThan(0).or(mud.greaterThan(0)) })
    const { loose, bare } = lawn
    const away = positionView.length().toVar()
    // each scan is laid twice in different directions and the two take turns, region by region, which hides the repetition; paving and tram slabs lie one way only
    const found = vec3(0).toVar()
    whereUsed(besidePaving.greaterThan(0), () => { found.assign(findScanTurns(p, noise)) })
    const turns = { share: found.x, regions: found.yz }

    whereSeen(open, () => {
      const moved = texture(surfaces, createSoilEdge({ at: p }).add(vec2(halfX, halfZ)).div(vec2(halfX * 2, halfZ * 2))).mul(isMapped)
      // soil that borders on paving stays soil
      const soilMask = max(moved.b, mask.b.mul(max(moved.r, moved.g)))
      // earth and lawn reach into each other in tongues and islands, but not beside paving
      const ragged = lawn.fine.mul(0.5).mul(smoothstep(0.02, 0.3, max(moved.r, moved.g)).oneMinus())
      soil.assign(max(smoothstep(0.22, 0.88, soilMask.add(ragged)), path.beside))
      whereSeen(soil.oneMinus(), () => {
        const blades = sampleVaried({ arrays, name: 'grass', turns })
        // under standing blades it is dark; further off, where they thin out, tufts of a hand's width and mown lanes go on in their place
        const shaded = mix(float(0.6), float(1), smoothstep(3, 26, away)).mul(grassShade).add(grassShade.oneMinus())
        const tufts = float(0).toVar()
        whereSeen(smoothstep(6, 18, away).mul(smoothstep(90, 45, away)), () => {
          tufts.assign(noise(p.mul(vec2(2.3, 2.9)), 2.9).mul(smoothstep(6, 18, away)).mul(smoothstep(90, 45, away)))
        })
        colour.assign(lawn.colour.mul(blades.detail.mul(0.75).add(0.25)).mul(damp.mul(0.18).oneMinus()).mul(shaded).mul(tufts.mul(0.42).add(1)))
        relief.assign(blades.relief.add(vec3(tufts.mul(0.35), 0, tufts.mul(-0.25))))
        // blades shine one by one, but a lawn as a whole does not
        rough.assign(blades.rough.mul(0.3).add(0.7))
        height.assign(blades.height)
      })
      whereSeen(max(soil, bare), () => {
        const earth = sampleVaried({ arrays, name: 'soil', turns })
        // damp earth is darker, and so is the lawn that lies flat on it
        const wet = damp.mul(0.38).oneMinus()
        const dry = mix(earthColour, path.earth, path.near).mul(wet)
        // rain makes mud of what feet have opened, and of every bed
        const earthTone = mix(mix(dry, mudColour, mud.mul(0.8)).mul(earth.detail), path.litter.xyz, path.litter.w).toVar()
        // patches around trunks are small, unlike beds: roots cross them, and last year's leaves lie between
        const byTrunk = (groundSettings.hasBareVerges ? float(0) : smoothstep(0.7, 0.35, texture(surfaces, place).level(float(4)).b).mul(smoothstep(0.35, 0.8, soil))).toVar()
        const soft = readsPatches ? lawn.medium : medium
        const root = smoothstep(0.05, 0.015, lawn.fine.add(soft.mul(0.4)).abs()).mul(smoothstep(0.35, 0.65, earth.height.add(soft.mul(0.6)))).mul(byTrunk).toVar()
        earthTone.assign(mix(earthTone, deadLeafColour, smoothstep(0.45, 0.62, earth.height).mul(byTrunk).mul(0.65)))
        earthTone.assign(mix(earthTone, rootColour.mul(earth.detail.mul(0.6).add(0.4)), root.mul(0.8)))
        // soil shows between the blades first, and its stones rise through them
        const share = blendByHeight({ share: mix(bare, 1, soil), over: earth.height, under: height }).toVar()
        colour.assign(mix(colour, earthTone, share))
        relief.assign(mix(relief, earth.relief, share))
        height.assign(mix(height, earth.height, share))
        rough.assign(mix(rough, mix(earth.rough, 0.5, mud.mul(0.75)), max(soil, share.mul(mud))))
      })
      // low kerb stones between paths and lawn
      whereSeen(edgingShare, () => {
        const grain = sampleVaried({ arrays, name: 'soil', turns }).detail.mul(0.3).add(0.7)
        colour.assign(mix(colour, edging.colour.mul(grain), edgingShare))
      })
    })

    whereSeen(asphalt.mul(besidePaving), () => {
      const usual = sampleVaried({ arrays, name: 'asphalt', turns })
      const state = hasWearMap ? createRoadState({ arrays, at: p, medium, turns, broken: usual, environment, noise }) : undefined
      const road = state?.road ?? usual
      const roadColour = mix(mix(yardColour, streetColour, busy.min(1)), avenueColour, busy.sub(1).max(0))
      const freshness = busy.sub(1).clamp().toVar()
      // wheels polish two tracks per lane, oil drips between them and dust and damp darken the edge by the kerb
      const traffic = kind.g.sub(neutralKind).mul(0.9).add(1)
      const grain = createRoadGrain({ arrays, at: p, large, medium, freshness: state ? max(freshness, state.sound) : freshness, noise })
      // streets and yards show repairs, the avenue its lanes
      const [repaired, lanes] = [float(1).toVar(), float(1).toVar()]
      whereShown(freshness.oneMinus(), () => {
        repaired.assign(state ? mix(mix(createRepairs(), 1, state.sound.mul(0.8)), 1, isSwitch).mul(state.tone) : mix(createRepairs(), 1, isSwitch))
      })
      whereShown(freshness, () => {
        lanes.assign(createLanes(noise))
      })
      const roadTone = roadColour.mul(road.detail.mul(stoneShare).add(1 - stoneShare).max(0.1)).mul(grain.tone).mul(traffic).mul(mix(repaired, lanes, freshness))
      // cracks and the dark pores of the scan are the lowest places
      const hollows = max(grain.cracks, road.detail.oneMinus().mul(1.2).clamp())
      const patches = createDampPatches({ at: p, damp, hollows, byKerb, isNeeded: asphalt.greaterThan(0) })
      colour.assign(mix(colour, roadTone.mul(patches.tone), asphalt))
      // tyres have worn the stones flat
      relief.assign(mix(relief, road.relief.mul(vec3(0.5, 1, 0.5)), asphalt))
      height.assign(mix(height, road.height, asphalt))
      rough.assign(mix(rough, mix(mix(road.rough.max(0.9), 0.75, patches.damp), 0.42, patches.wet), asphalt))
    })

    whereSeen(paving.mul(besideTram), () => {
      const isPavers = smoothstep(0.6, 0.66, kind.g).toVar()
      const stones = { colour: vec3(0).toVar(), relief: vec3(0).toVar(), rough: float(0).toVar(), height: float(0.5).toVar() }
      const besidePath = path.inside.oneMinus().toVar()
      if (placePaving.length > 0) whereSeen(besidePath, () => {
        const laid = pattern ? samplePavingPattern({ arrays, pattern, patches: { large, medium }, damp, halfX, halfZ, noise }) : samplePlacePaving({ arrays, kind: kind.g, turn: streetTurn, noise })
        stones.colour.assign(laid.colour)
        stones.relief.assign(laid.relief)
        stones.rough.assign(laid.rough)
        stones.height.assign(laid.height)
        if (hasBareRock) whereSeen(step(pavingEnds[2], kind.g), () => {
          const rock = sampleBareRock({ arrays, at: p, inside: mask.g, noise })
          stones.colour.assign(rock.colour)
          stones.relief.assign(rock.relief)
          stones.rough.assign(rock.rough)
          stones.height.assign(rock.height)
        })
      })
      else {
        whereSeen(isPavers.oneMinus().mul(besidePath), () => {
          const laid = shuffleStones({ st: placeGroundScan({ name: 'paving', turn: streetTurn }), cells: vec2(...slabsPerScan), bond: 0.5 })
          const slabs = sampleGroundLayer({ arrays, name: 'paving', turn: streetTurn, laid })
          // the coarse mask, 13 metres per pixel, tells squares from paths, which have no bands
          const isSquare = smoothstep(0.5, 0.75, texture(surfaces, place).level(float(6)).g)
          const warmth = smoothstep(0.15, 0.4, kind.g).toVar()
          stones.colour.assign(mix(mix(greySlabColour, slabColour, warmth), bandColour, createBands().mul(isSquare).mul(warmth).mul(0.8)).mul(slabs.detail))
          stones.relief.assign(slabs.relief)
          stones.rough.assign(slabs.rough)
          stones.height.assign(slabs.height)
        })
        whereSeen(isPavers.mul(besidePath), () => {
          const pavers = sampleGroundLayer({ arrays, name: 'pavers', turn: streetTurn })
          const paverTone = mix(brownPaverColour, redPaverColour, smoothstep(0.82, 0.94, kind.g)).mul(pavers.detail)
          stones.colour.assign(mix(stones.colour, paverTone, isPavers))
          stones.relief.assign(mix(stones.relief, pavers.relief, isPavers))
          stones.rough.assign(mix(stones.rough, pavers.rough, isPavers))
          stones.height.assign(mix(stones.height, pavers.height, isPavers))
        })
      }
      const plainTone = stones.colour.mul(large.mul(0.15).add(medium.mul(0.08)).add(1)).toVar()
      if (pattern) {
        // meltwater of spring stays in the joints of stones as in the cracks of asphalt
        const patches = createDampPatches({ at: p, damp, hollows: stones.height.mul(1.6).oneMinus().clamp(), byKerb, frays: pavingDamp.frays, isNeeded: paving.greaterThan(0) })
        plainTone.mulAssign(mix(1, patches.tone, pavingDamp.share))
        stones.rough.assign(mix(mix(stones.rough, 0.7, patches.damp), 0.42, patches.wet))
      }
      colour.assign(mix(colour, mix(plainTone, path.colour, path.inside), paving))
      relief.assign(mix(relief, mix(stones.relief, path.relief, path.inside), paving))
      rough.assign(mix(rough, mix(stones.rough, 0.95, path.inside), paving))
      height.assign(mix(height, mix(stones.height, 0.5, path.inside), paving))
    })

    // soil that feet, rain and wheels carry onto paving and road: a film that is thickest in joints and at the edge
    const isHard = max(asphalt, paving).mul(besideTram).toVar()
    if (hasWearMap) whereSeen(isHard.mul(isMapped), () => {
      const dust = createDryDust({ environment, at: p, medium, height, noise })
      const film = dust.share.mul(isHard).mul(isMapped).toVar()
      colour.assign(mix(colour, dust.colour, film))
      rough.assign(mix(rough, 0.97, film.mul(damp.oneMinus())))
    })
    const carried = isHard.mul(loose.x).mul(mud).toVar()
    whereSeen(carried, () => {
      const crumbs = readSlush({ environment, at: p }).toVar()
      const amount = carried.add(medium.mul(0.12)).add(lawn.fine.mul(0.12)).sub(height.mul(0.12)).toVar()
      // it dries out in clods and leaves single grains around them
      const film = max(smoothstep(0.2, 0.42, amount.sub(crumbs.x.sub(slushLevel).mul(0.55))).mul(0.82), findGrains({ marks: crumbs.w, dirt: amount.mul(1.7) }).mul(0.75)).toVar()
      colour.assign(mix(colour, mudColour.mul(crumbs.x.mul(1.1).add(0.75)), film))
      relief.addAssign(vec3(crumbs.y.sub(0.5), 0, crumbs.z.sub(0.5)).mul(film).mul(0.8))
      rough.assign(mix(rough, 0.55, film))
    })

    const isLawn = max(max(asphalt, paving), max(soil, isTram)).oneMinus().mul(bare.oneMinus())
    const gloss = mix(mix(float(1), float(config.gloss.paving), paving), float(config.gloss.lawn), isLawn).toVar()
    colour.assign(mix(colour, tram.colour, isTram))
    relief.assign(mix(relief, tram.relief, isTram).normalize())
    rough.assign(mix(rough, tram.rough, isTram))
    const besideTracks = findBesideTracks({ map: tracks, place: p, isNeeded: snowCover.greaterThan(0) })
    // nobody treads or sweeps the snow on a rock hill, and its humps show through a thin layer
    const granite = hasBareRock ? paving.mul(step(pavingEnds[2], kind.g)).toVar() : undefined
    if (granite) height.mulAssign(granite.mul(1.6).add(1))
    coverGround({ at: p, besideTram, ground: { colour, relief, rough, gloss }, shares: { asphalt, paving: granite ? paving.sub(granite) : paving, soil: granite ? soil.add(granite) : soil, lawn: isLawn, tram: isTram }, besideTracks, height, byKerb, byLawn, busy, traffic: findTraffic({ kinds, place }).mul(isMapped), wear: kind.g, environment })
    return mat3(colour, relief.normalize(), vec3(rough, gloss, mirrorShare))
  })().toVar()

  material.normalNode = cameraViewMatrix.transformDirection(look.mul(vec3(0, 1, 0)))
  const finish = look.mul(vec3(0, 0, 1)).toVar()
  material.colorNode = look.mul(vec3(1, 0, 0))
  material.roughnessNode = finish.x
  dullSheen({ material, gloss: finish.y })
  mirrorScene({ material, share: finish.z, environment })
  return material
}

/** Colour, middle and finest patches of the lawn, its share of trodden soil, and the loose soil at a place. With config.groundCost.skipsUnused all of it is 0 where isNeeded is false */
function findLawn({ at, environment, patches, isMapped, isNeeded }: { at: Node<'vec2'>; environment: Environment; patches: { large: Node<'float'>; medium: Node<'float'> }; isMapped: Node<'float'>; isNeeded: Node<'bool'> }) {
  const tone = createLawnColour({ at, environment, patches })
  const soil = readSoil({ environment, at }).mul(isMapped)
  const unevenness = tone.fine.mul(0.22).add(patches.medium.mul(0.12))
  if (!config.groundCost.skipsUnused) {
    const loose = soil.toVar()
    return { colour: tone.colour, fine: tone.fine, medium: patches.medium, bare: max(tone.bare, findWorn({ soil: loose, unevenness }).mul(0.92)).toVar(), loose }
  }
  const found = { colour: vec3(0).toVar(), fine: float(0).toVar(), medium: float(0).toVar(), bare: float(0).toVar(), loose: vec2(0).toVar() }
  If(isNeeded, () => {
    found.loose.assign(soil)
    found.medium.assign(patches.medium)
    found.colour.assign(tone.colour)
    found.fine.assign(tone.fine)
    found.bare.assign(max(tone.bare, findWorn({ soil: found.loose, unevenness }).mul(0.92)))
  })
  return found
}

/** Worn, shaded lawn shows earth, as in the yards here */
function findWorn({ soil, unevenness }: { soil: Node<'vec2'>; unevenness: Node<'float'> }) {
  return smoothstep(0.3, 0.85, soil.y.add(unevenness))
}

/** Share of kerb stone just outside the hard ground, read from the distance that the mask holds */
function createEdging(hard: Node<'float'>) {
  const outside = float(0.5).sub(hard).mul(edgeRamp)
  const soft = max(fwidth(outside).mul(0.7), 0.004)
  const share = smoothstep(soft.negate(), soft, outside).mul(smoothstep(soft.negate(), soft, float(edging.width).sub(outside)))
  return share.mul(smoothstep(edging.far, edging.near, positionView.length()))
}

/** Rows of darker slabs along and across the paving, as on the square by the metro */
function createBands() {
  const at = turnGround(streetTurn)
  const blur = fwidth(at).add(0.01)
  const edge = fract(at.div(bandPitch)).sub(0.5).abs().sub(0.5).abs().mul(bandPitch)
  const across = smoothstep(blur.x.add(bandHalf.x), bandHalf.x.sub(blur.x), edge.x)
  const along = smoothstep(blur.y.add(bandHalf.y), bandHalf.y.sub(blur.y), edge.y)
  return max(across, along)
}

/** Position on the ground in metres along and across a direction */
function turnGround(turn: number) {
  const { x, z } = positionWorld
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)]
  return vec2(x.mul(cos).add(z.mul(sin)), z.mul(cos).sub(x.mul(sin)))
}

/** Newer, darker rectangles where asphalt was opened and closed again */
function createRepairs() {
  // most streets here run across the turned grid, so the patches are long in that direction
  const at = turnGround(streetTurn).yx
  const cell = at.div(patchCell)
  const id = floor(cell.x).add(floor(cell.y).mul(57)).add(9000)
  const edge = fract(cell).sub(0.5).abs().mul(2)
  const reach = vec2(hash(id.add(11)).mul(0.6).add(0.25), hash(id.add(23)).mul(0.4).add(0.45))
  const inside = smoothstep(reach, reach.sub(0.03), edge)
  const isPatch = step(0.86, hash(id)).mul(inside.x).mul(inside.y)
  return mix(float(1), hash(id.add(37)).mul(0.25).add(0.68), isPatch)
}

/** The avenue was resurfaced lane by lane: long strips of slightly different grey, with a dark sealed seam between some of them */
function createLanes(noise: GroundNoise) {
  const at = turnGround(avenueTurn)
  const lane = at.x.div(laneWidth)
  const row = floor(lane)
  const stretch = floor(at.y.div(70).add(hash(row.add(300)).mul(5)))
  const id = row.add(stretch.mul(61)).add(12000)
  const blur = fwidth(at.x).add(0.005)
  // seams drift a little, as a seam poured by hand does
  const off = fract(lane).sub(0.5).abs().sub(0.5).abs().mul(laneWidth).add(noise(at.mul(vec2(0, 0.25)), 0.25).mul(0.03))
  const half = float(0.03)
  const seam = smoothstep(half.add(blur), half.sub(blur).max(0), off.abs()).mul(half.mul(2).div(max(blur, half.mul(2))).min(1)).mul(step(0.35, hash(id.add(17))))
  return hash(id).mul(0.3).add(0.8).mul(seam.mul(0.5).oneMinus())
}

/** Slabs follow the rails, with fewer weeds on the loop beside the avenue, a row of large slabs along the platform there and smooth concrete at the north end of the side street */
function createTramBed({ arrays, p, tracks, isNeeded }: { arrays: GroundArrays; p: Node<'vec2'>; tracks: TrackMap; isNeeded: Node<'bool'> }) {
  const { west, smoothWest, smoothNorth, platform } = tramBed
  const { at, dir, seam, isCrossed, isOutside } = locateTrack({ map: tracks, place: p, isNeeded })
  // the concrete was poured up to an uneven line
  const line = groundNoise(p.mul(0.7)).mul(0.9).add(groundNoise(p.mul(6)).mul(0.12))
  const isSmooth = smoothstep(smoothWest - 0.1, smoothWest + 0.1, p.x.add(line)).mul(smoothstep(smoothNorth - 0.1, smoothNorth + 0.1, p.y.add(line)))
  // the platform lies west of the tracks
  const isWest = step(0.5, dir.y.mul(sign(at.y)))
  const isEdge = isOutside.mul(isWest).mul(step(p.x, west)).mul(step(platform.north, p.y)).mul(step(p.y, platform.south))
  const slabs = createTramSlabs({ arrays, at, dir, seam, isSmooth, isClean: max(step(p.x, west).mul(0.6), isSmooth), isEdge })
  return { ...slabs, isCrossed: isCrossed.mul(isSmooth.oneMinus()) }
}

/** Compiled again when a step of config.groundCost changes, which lets the speed test compare them on a device */
class GroundMaterial extends MeshStandardNodeMaterial {
  constructor() {
    super()
    this.userData.shortcuts = groundShortcuts
  }

  customProgramCacheKey() {
    const { skipsUnused, skipsLevelWalls, readsNoise, shadowSamples, skipsShelters, hidesAmbient, hidesScans, hidesNoise, isFlat } = config.groundCost
    return `${super.customProgramCacheKey()}${[skipsUnused, skipsLevelWalls, readsNoise, shadowSamples, skipsShelters, hidesAmbient, hidesScans, hidesNoise, isFlat].join()}`
  }

  setupEnvironment(builder: NodeBuilder) {
    this.envNode = config.groundCost.hidesAmbient ? evenLight : null
    return super.setupEnvironment(builder)
  }
}
