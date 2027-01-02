import { MeshStandardNodeMaterial, type Node, type Texture } from 'three/webgpu'
import { attribute, cameraPosition, cameraViewMatrix, cos, float, Fn, int, mat3, max, mix, normalWorldGeometry, positionLocal, positionPrevious, positionWorld, select, sin, smoothstep, texture, varying, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { dullDayLight } from '../materials/dull-day-light'
import { dullSheen } from '../materials/dull-sheen'
import { findTraffic } from '../materials/find-traffic'
import { freezeSnowPools } from '../materials/freeze-snow-pools'
import { laySnow } from '../materials/lay-snow'
import { mirrorScene } from '../materials/mirror-scene'
import { findGrains, readSlush, slushLevel } from '../materials/read-slush'
import { snowLook, snowTileWidth } from '../materials/snow-look'
import { snowWater, snowWaterMirrors } from '../materials/standing-water'
import { whereSeen } from '../materials/where-seen'
import { addPrints } from '../prints/add-prints'
import { isOpen } from './is-open'
import { readShelter } from './read-shelter'
import { readSoil } from './read-soil'

/** Metres up to which heaps are drawn; they sink into the painted snow before that */
export const capReach = { near: 26, far: 38 }
/** Metres that corners rise out of what they lie on; the rest of a shape is kept as a multiple of it */
export const capLift = 0.01
/** Metres from a wall at which snow beside it looks for the sky: the coarse map of shelters holds the wall for a roof */
const clearOfWall = 0.9
/** What shows through thin snow at the foot of a bank: wet, sooty ground */
const sooty = vec3(0.07, 0.067, 0.062)

/** Asphalt that has dried where cars have laid it open */
const dryRoad = vec3(0.13, 0.128, 0.122)

/** Most of the ground that shows where wheels went: a grey film of pressed snow stays on it */
const mostBare = 0.72
/** How dirty a bank is where a film of grit covers all of it, and the most of that film */
const film = { from: 0.1, to: 0.42, most: 0.55 }
/** Colours of the crust on an old bank and of soil in it, metres between two layers of grit, one for every time the plough came */
const [crustColour, soilColour, layers] = [vec3(0.225, 0.212, 0.192), vec3(0.21, 0.182, 0.148), 0.15]
/** How far sides of heaps face up where the picture of the snow, laid from above, begins to stretch into stripes, and where only the one laid from the side is left */
const upright = { from: 0.9, to: 0.62 }
/** How much of its dirt and of its lean a steep side loses at the foot of a bank, so that it goes on from the snow of the ground without an edge */
const settling = { dirt: 0.8, lean: 0.6 }
/** Share of the lean of crumbs that single lamps, which light them from low aside, leave out on heaps */
const calmed = 0.45
/** Old snow is coarse ice full of pits: metres across the picture of its big lumps, how steep these and the small ones are, and how much is left of the smooth waves of fresh snow */
const firn = { wide: 3.7, big: 0.8, small: 1.05, waves: 0.4 }
/** Single grains of dirt on it, and the grey of old ice without any */
const [grainColour, firnColour] = [vec3(0.045, 0.041, 0.036), vec3(0.76, 0.77, 0.785)]
/** How deep the pits look: heights at which they begin and are darkest, and how much light is lost there */
const caves = { from: 0.6, to: 0.3, dark: 0.2 }
/** Metres of height by which the rim of a heap on bare ground is frayed */
const ragged = 0.022
/** Coarse old snow is dull: its roughness, and how much of the mirrored light is left on fresh snow and on it */
const dull = { rough: 0.96, gloss: { fresh: 0.5, old: 0.22 } }
/** Share of the shade of a dull day on thin rounded sheets, on cars and sills, whose sides light still shines through */
const shadeOnThings = 0.1

/** The pictures that tell what the ground is made of, and half the size of the area they show */
export interface GroundMasks { surfaces: Texture; kinds: Texture; halfX: number; halfZ: number }

/** Snow with a real thickness. The feet of heaps on the ground look exactly like the snow of the ground around them, and end where that ends */
export function createCapMaterial({ environment, masks }: { environment: Environment; masks: GroundMasks }) {
  const material = new MeshStandardNodeMaterial()
  const cap = attribute<'vec4'>('cap', 'vec4')
  material.positionNode = Fn(() => {
    const nearby = smoothstep(capReach.far, capReach.near, positionLocal.sub(cameraPosition).length())
    const fromWall = select(cap.w.greaterThan(0), clearOfWall, 0)
    const open = isOpen({ environment, place: positionLocal.add(vec3(cos(cap.w).mul(fromWall), 0.05, sin(cap.w).mul(fromWall))) })
    const height = nearby.mul(capLift).mul(open).toVar()
    // heaps too low to see sink into what they lie on; corner by corner, because a long sill can be half covered
    const place = positionLocal.add(vec3(cap.x, cap.z, cap.y).mul(height)).sub(vec3(0, smoothstep(0.008, 0.002, height).mul(0.02), 0)).toVar()
    positionPrevious.assign(place)
    return place
  })()
  const soil = varying(attribute<'vec3'>('soil', 'vec3'))
  const unrolled = varying(attribute<'vec2'>('unrolled', 'vec2'))
  const lift = varying(cap.z.mul(capLift))
  const look = Fn(() => {
    // on the ground the third value is 1 on a heap and 2 at its foot, on everything else 0
    const isGround = smoothstep(0.4, 0.6, soil.z).toVar()
    // a melted heap dips into the ground before its foot: it has to look like the ground there as well. Steep sides never do, because the ground is painted from above
    const steep = isGround.mul(smoothstep(upright.from, upright.to, normalWorldGeometry.y)).toVar()
    const low = max(soil.z.sub(1).clamp(), smoothstep(0.035, 0.008, lift).mul(isGround)).toVar()
    const foot = low.mul(steep.oneMinus()).toVar()
    const dirt = soil.x.max(0).mul(low.mul(steep).mul(settling.dirt).oneMinus()).toVar()
    const at = unrolled
    const tile = texture(environment.cover.tile, at.div(snowTileWidth)).depth(int(0)).toVar()
    const { slush, snowAge, snowDirt, snowGrime } = environment.uniforms
    const coarse = smoothstep(0.05, 0.6, max(max(snowAge.mul(snowDirt), snowGrime), slush)).mul(isGround).toVar()
    const [small, big] = [vec4(slushLevel, 0.5, 0.5, 0).toVar(), vec4(slushLevel, 0.5, 0.5, 0).toVar()]
    whereSeen(coarse, () => {
      small.assign(readSlush({ environment, at, repeats: true }))
      big.assign(readSlush({ environment, at: at.yx, width: firn.wide }).xzyw)
    })
    const lean = tile.gb.sub(0.5).toVar()
    whereSeen(steep, () => {
      const isAcross = normalWorldGeometry.x.abs().greaterThan(normalWorldGeometry.z.abs())
      const upon = vec2(select(isAcross, positionWorld.z, positionWorld.x), positionWorld.y).toVar()
      const side = texture(environment.cover.tile, upon.div(snowTileWidth)).depth(int(0)).toVar()
      whereSeen(coarse, () => {
        const sides = [readSlush({ environment, at: upon, repeats: true }).toVar(), readSlush({ environment, at: upon, width: firn.wide }).toVar()]
        const [near, wide] = sides.map((one) => {
          const out = select(isAcross, vec2(0, 1), vec2(1, 0)).mul(one.y.sub(0.5)).sub(normalWorldGeometry.xz.mul(one.z.sub(0.5))).add(0.5)
          return vec4(one.x, out, one.w)
        })
        small.assign(mix(small, near, steep))
        big.assign(mix(big, wide, steep))
      })
      // a lump that leans up or down on a steep side leans in or out as well
      const aside = select(isAcross, vec2(0, 1), vec2(1, 0)).mul(side.g.sub(0.5)).sub(normalWorldGeometry.xz.mul(side.b.sub(0.5)))
      lean.assign(mix(lean, aside, steep))
      tile.assign(mix(tile, side, steep))
    })
    // ploughed snow is crumbly
    const crumbs = smoothstep(0, 0.06, soil.x.abs()).mul(0.8).add(0.7).mul(environment.uniforms.lamps.clamp().mul(isGround).mul(-calmed).add(1))
    lean.mulAssign(mix(float(1), float(firn.waves), coarse))
    lean.addAssign(small.yz.sub(0.5).mul(firn.small).add(big.yz.sub(0.5).mul(firn.big)).mul(coarse))
    const pits = small.x.mul(0.45).add(big.x.mul(0.55)).toVar()
    const hollows = soil.y.mul(0.55).add(mix(tile.r, pits, coarse).mul(0.45)).toVar()
    const leant = lean.mul(crumbs).toVar()
    const [stepped, left] = [float(0).toVar(), float(1).toVar()]
    whereSeen(isGround, () => addPrints({ at, soft: isGround.mul(steep.oneMinus()), thin: float(0), painted: float(0), slope: leant, shade: hollows, stepped, left, environment }))
    const heap = snowLook({ environment, shade: mix(hollows, float(1), environment.uniforms.dullDay.mul(isGround.oneMinus()).mul(config.dullSnow.onThings)), slope: leant, dirt: dirt.mul(tile.a.add(0.5)), pressed: stepped })
    heap.colour = heap.colour.mul(left)
    const [colour, relief] = [heap.colour.toVar(), heap.relief.toVar()]
    whereSeen(isGround.mul(dirt).mul(max(max(environment.uniforms.snowAge, environment.uniforms.mud).mul(environment.uniforms.snowDirt), environment.uniforms.snowGrime)), () => { colour.assign(findCrust({ clean: colour, dirt, tile, at, pits, up: mix(normalWorldGeometry.y, relief.y.div(relief.length()), 0.5), marks: small.w, environment })) })
    const [rough, isSolid] = [mix(float(0.88), float(dull.rough), coarse).toVar(), float(1).toVar()]
    whereSeen(isGround.mul(foot), () => {
      const around = readGround({ environment, masks, at })
      // the edge of a low heap is white to its end, not the colour of the wet ground
      const alike = foot.mul(smoothstep(0.35, 0.85, around.share)).toVar()
      colour.assign(mix(colour, around.colour, alike))
      relief.assign(mix(relief, around.relief, alike))
      rough.assign(mix(rough, around.rough, alike))
      // where stones or grass come through, the ground itself has to be seen
      // a heap ends by its height, with a crumbly rim: its likeness to the ground is too coarse and would cut teeth
      const over = lift.sub(around.lying.mul(1.5)).add(tile.a.add(tile.r).sub(1).mul(ragged))
      isSolid.assign(max(smoothstep(0.8, 0.96, around.share), smoothstep(0, 0.02, over)))
    })
    // wheels and shovels: the wet ground in patches between what they pressed
    const bare = smoothstep(0.3, 0.75, soil.x.negate().add(tile.a.sub(0.5).mul(0.55)).add(tile.r.sub(0.5).mul(0.25))).mul(isGround).mul(mostBare).toVar()
    colour.assign(mix(colour, mix(dryRoad, sooty, environment.uniforms.wetness), bare))
    rough.assign(mix(rough, 0.7, bare))
    const raised = normalWorldGeometry.sub(vec3(0, 1, 0)).toVar()
    const settled = raised.mul(low.mul(steep).mul(settling.lean).oneMinus())
    const turned = raised.mul(mix(float(shadeOnThings), float(1), isGround))
    const gloss = mix(float(dull.gloss.fresh), float(dull.gloss.old), coarse).toVar()
    const leaning = relief.add(settled).toVar()
    snowWater.assign(0)
    snowWaterMirrors.assign(0)
    // heaps are higher than the snow around them and hold no water
    const { snowDepth } = environment.uniforms
    const isLow = smoothstep(snowDepth.mul(1.8), snowDepth.mul(1.4), lift).mul(isGround).mul(bare.oneMinus()).toVar()
    whereSeen(isLow.mul(environment.uniforms.ice).mul(environment.uniforms.puddles), () => {
      const { walked, road } = readWalked({ masks, at })
      freezeSnowPools({ at, ground: { colour, relief: leaning, rough, gloss }, share: isLow.mul(road.oneMinus()), walked, broad: texture(environment.cover.tile, at.div(23)).depth(int(0)).toVar(), environment })
    })
    // its length above 1 carries how much is mirrored
    const facing = leaning.normalize().mul(snowWater.mul(snowWaterMirrors).add(1))
    return mat3(colour.mul(dullDayLight({ environment, aside: turned.xz, lost: turned.y.negate() })), facing, vec3(rough, isSolid, gloss))
  })().toVar()
  const finish = look.mul(vec3(0, 0, 1)).toVar()
  material.colorNode = look.mul(vec3(1, 0, 0))
  material.normalNode = cameraViewMatrix.transformDirection(look.mul(vec3(0, 1, 0)))
  material.roughnessNode = finish.x
  material.maskNode = finish.y.greaterThan(0.45)
  dullSheen({ material, gloss: finish.z })
  mirrorScene({ material, share: look.mul(vec3(0, 1, 0)).length().sub(1).clamp(), environment })
  return material
}

/** Old banks beside roads: soot and grit in uneven layers and in every hollow, brown where soil comes with it */
function findCrust({ clean, dirt, tile, at, pits, up, marks, environment }: { /** 1 where it faces the sky */ up: Node<'float'>; /** 0 in the pits of the ice, 1 on its lumps */ pits: Node<'float'>; /** See materials/read-slush.ts */ marks: Node<'float'>; clean: Node<'vec3'>; dirt: Node<'float'>; tile: Node<'vec4'>; at: Node<'vec2'>; environment: Environment }) {
  const { mud, snowDirt, snowGrime } = environment.uniforms
  const aged = max(environment.uniforms.snowAge.mul(snowDirt), snowGrime).toVar()
  const known = dirt.mul(6).clamp()
  // every ploughing throws the snow a little differently, so that layers bend, break off and vary
  const bent = texture(environment.cover.tile, at.div(7)).depth(int(0)).toVar()
  const height = positionWorld.y.add(bent.r.mul(0.5)).add(tile.r.mul(0.07)).add(pits.mul(0.16)).div(layers)
  // one fall left much grit, the next hardly any
  const amount = height.floor().mul(2.4).sin().mul(height.floor().mul(1.1).cos()).mul(0.5).add(0.5)
  const layer = smoothstep(0.2, 0.85, height.fract()).mul(smoothstep(1, 0.85, height.fract())).mul(amount)
  const pitted = smoothstep(0.82, 0.38, pits).toVar()
  const grit = pitted.mul(tile.a.mul(-0.45).add(1.1))
  // most of it lies in soft patches some steps wide, not in every pit, which would look like marble
  const patches = smoothstep(0.3, 0.7, bent.a.mul(0.5).add(bent.r.mul(0.3)).add(tile.r.mul(0.2))).toVar()
  // what falls on a bank stays on its shoulders and in its pits, and is washed off the lumps and steep sides
  const gathers = smoothstep(0.35, 0.9, up).mul(0.55).add(0.55)
  const crust = max(layer.mul(smoothstep(0.35, 0.75, bent.a)).mul(0.4), grit.mul(patches.mul(0.3).add(0.12))).mul(aged).mul(known)
  // grit that was spread through the snow stays on top of what melts
  const covered = smoothstep(film.from, film.to, dirt).mul(aged).mul(patches.mul(0.85).add(0.3)).mul(pitted.mul(0.3).add(0.8)).mul(gathers).mul(film.most).clamp()
  // even the dirtiest bank has paler lumps
  const most = smoothstep(0.72, 0.38, bent.a.mul(0.35).add(pits.mul(0.4)).add(tile.r.mul(0.25))).mul(0.25).add(0.45)
  const icy = mix(clean, clean.mul(firnColour), aged.mul(known).mul(0.7))
  const old = mix(icy, crustColour, max(crust.mul(0.75), covered).min(most)).toVar()
  whereSeen(mud.mul(snowDirt), () => { old.assign(mix(old, soilColour, readSoil({ environment, at }).x.mul(0.9).add(0.35).mul(mud).mul(snowDirt).mul(known).mul(grit.mul(0.2).add(patches.mul(0.35)).add(0.1)).clamp())) })
  const strewn = max(covered.mul(1.25), layer.mul(0.8)).mul(known).add(aged.mul(known).mul(0.15)).toVar()
  // grit gathers in some places and is washed out of others
  const grains = findGrains({ marks, dirt: strewn.mul(smoothstep(0.35, 0.7, bent.a.mul(0.6).add(tile.a.mul(0.4))).mul(1.2)).mul(smoothstep(0.1, 0.45, aged)) })
  const cave = smoothstep(caves.from, caves.to, pits).mul(aged).mul(known).mul(caves.dark)
  return mix(old, grainColour, grains.mul(0.4)).mul(cave.oneMinus())
}

/** Shares of walks and of driven roads below the snow */
function readWalked({ masks: { surfaces, kinds, halfX, halfZ }, at }: { masks: GroundMasks; at: Node<'vec2'> }) {
  const place = at.add(vec2(halfX, halfZ)).div(vec2(halfX * 2, halfZ * 2)).toVar()
  const mask = texture(surfaces, place)
  const asphalt = smoothstep(0.42, 0.58, mask.r).toVar()
  const road = asphalt.mul(smoothstep(0.35, 0.8, texture(kinds, place).r.mul(2))).toVar()
  return { walked: max(smoothstep(0.42, 0.58, mask.g), asphalt.sub(road)).toVar(), road }
}

/** The snow that the ground material lays at this place */
function readGround({ environment, masks: { surfaces, kinds, halfX, halfZ }, at }: { environment: Environment; masks: GroundMasks; at: Node<'vec2'> }) {
  const place = at.add(vec2(halfX, halfZ)).div(vec2(halfX * 2, halfZ * 2)).toVar()
  const mask = texture(surfaces, place).toVar()
  const [asphalt, paving] = [smoothstep(0.42, 0.58, mask.r).toVar(), smoothstep(0.42, 0.58, mask.g).toVar()]
  const byKerb = smoothstep(0.97, 0.6, texture(surfaces, place).level(float(2)).r).toVar()
  const busy = texture(kinds, place).r.mul(2).toVar()
  const found = readShelter({ environment, place: positionWorld }).toVar()
  const open = isOpen({ environment, place: positionWorld, found }).toVar()
  const broad = texture(environment.cover.tile, at.div(23)).depth(int(0)).toVar()
  const ground = { colour: vec3(sooty).toVar(), relief: vec3(0, 1, 0).toVar(), rough: float(0.8).toVar(), gloss: float(0.5).toVar() }
  const share = laySnow({ at, ground, shares: { asphalt, paving, lawn: max(asphalt, paving).oneMinus() }, height: float(0.5), byKerb, busy, traffic: findTraffic({ kinds, place }), environment, open, broad, ways: found.gba, withoutIcePools: true })
  // cars and ploughs leave less on roads
  const lying = mix(environment.uniforms.snowDepth, environment.uniforms.streetSnow.min(environment.uniforms.snowDepth), asphalt.mul(smoothstep(0.35, 0.8, busy)))
  return { ...ground, share, lying }
}
