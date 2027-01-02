import { MeshPhysicalNodeMaterial, type Node } from 'three/webgpu'
import { abs, attribute, cameraPosition, cross, exp, float, floor, Fn, fract, max, min, mix, mx_noise_float, normalWorldGeometry, positionWorld, reflect, select, smoothstep, step, transformNormalToView, uv, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import type { Shortcuts } from '../rendering/find-shortcuts'
import { onlyWhere } from '../rendering/only-where'
import { createWindowDisplay } from './create-window-display'
import { mirrorHouses } from './mirror-houses'
import { noiseAt } from './noise-at'

type Float = Node<'float'>
type Vec2 = Node<'vec2'>
type Vec3 = Node<'vec3'>

interface Room {
  /** Shop windows have displays of their own, so shelves of household goods hold no bottles */
  hasDisplays: boolean
  isStairs: Float
  isShop: Float
  isOffice: Float
  isBalcony: Float
  isEmpty: Float
  seed: Float
  /** 1 near the camera, 0 where fine patterns would only flicker */
  near: Float
  /** Window size in metres */
  size: Vec2
  /** Room size: width, height, depth */
  span: Vec3
}

/** Part of the daylight that reaches the front of a room and its back wall */
const [daylightFront, daylightBack] = [0.3, 0.07]
const [shopFront, shopBack] = [0.8, 0.55]
/** Largest lean of a pane against its house, in radians */
const steepest = 0.075
/** Roughness of a pane by day, and what a low sun adds to it */
const [clean, glare] = [0.03, 0.19]
/** Light that a pane mirrors head on, and how bright shaded houses are next to the sky */
const [headOn, shadedFront] = [0.096, 0.35]
/** Distance from the glass to the curtains and to the plants */
const [curtainDepth, plantDepth] = [0.16, 0.08]
/** Part of the daylight that reaches a display right behind the glass, together with its own lamps */
const displayLight = 0.85

/**
 * Glass with a room behind it, drawn by following the line of sight into a box, so the room has depth without any geometry.
 * uv is the place on the window in metres from its lower left corner; the colour slot holds window width, window height and room kind plus a random value (see add-glass).
 */
export function createWindowGlassMaterial({ environment, hasDisplays = false }: { environment: Environment; hasDisplays?: boolean }) {
  const material = new MeshPhysicalNodeMaterial({ ior: 1.9 })
  const data = attribute<'vec3'>('color', 'vec3')
  const kind = hasDisplays ? floor(data.z).mod(8) : floor(data.z)
  const seed = fract(data.z)
  const isShop = is(kind, 2)
  const isBalcony = is(kind, 4)
  const isStairs = is(kind, 1)
  const isEmpty = is(kind, 5)
  const size = data.xy
  const line = positionWorld.sub(cameraPosition)
  const distance = line.length()
  const margin = float(0.8).add(isShop.mul(5)).sub(isBalcony.mul(0.75)).sub(isStairs.mul(0.4))
  // tall windows start near the floor
  const sill = select(size.y.greaterThan(2.1), float(0.15), float(0.85)).mul(isShop.mul(-0.6).add(1))
  const depth = float(3.4).add(pick(seed, 5.3).mul(1.6)).add(isShop.mul(3)).sub(isBalcony.mul(3.1)).sub(isStairs.mul(1.2))
  const span = vec3(size.x.add(margin.mul(2)), size.y.add(sill).add(0.4), depth)
  const room: Room = { hasDisplays, isStairs, isShop, isOffice: is(kind, 3), isBalcony, isEmpty, seed, near: smoothstep(70, 25, distance), size, span }

  // axes of the room: panes may lean, rooms do not
  const out = vec3(normalWorldGeometry.x, 0, normalWorldGeometry.z).normalize()
  const right = cross(vec3(0, 1, 0), out)
  const ray = line.div(distance)
  const into = vec3(ray.dot(right), ray.y, ray.dot(out).negate().max(0.02))
  const start = vec3(uv().x.add(margin), uv().y.add(sill), 0)

  const behind = createRoom({ room, start, into })
  const curtains = createCurtains({ room, at: uv().add(into.xy.div(into.z).mul(curtainDepth)) })
  const shown = hasDisplays ? createWindowDisplay({ code: floor(data.z.div(8)), size, into, seed }) : undefined
  // a dressed window has no film
  const veil = shown ? vec4(curtains.xyz, curtains.w.mul(step(8, data.z).oneMinus())) : curtains
  const pots = createPlants({ room, at: uv().add(into.xy.div(into.z).mul(plantDepth)) })
  const plants = shown ? vec4(pots.xyz, pots.w.mul(step(8, data.z).oneMinus())) : pots
  const { litWindows, lowSky } = environment.uniforms
  const isNight = smoothstep(0, 0.03, litWindows)
  // stairwells stay lit all night, homes go to bed
  // nearly every shop is open in the early evening, half of them at eleven
  const open = mix(litWindows.mul(isBalcony.mul(-0.5).add(1)), litWindows.mul(litWindows).mul(8), isShop)
  const share = mix(open, isNight.mul(0.62), isStairs)
  const awake = step(pick(seed, 97.3), min(share, 0.95)).mul(isEmpty.oneMinus())
  // a closed shop keeps a dim night light on
  const isLit = max(awake, isShop.mul(0.07).mul(isNight))
  // night photos: cream, neutral and cool lamps at random, hardly ever violet; shops are neutral or cold white and the brightest, stairwells yellowish or neutral
  const bulb = pick(seed, 23.9)
  const homeLamp = mix(mix(mix(vec3(1.35, 0.8, 0.38), vec3(1.15, 0.94, 0.68), step(0.46, bulb)), vec3(0.88, 1, 1.1), step(0.84, bulb)), vec3(0.95, 0.6, 1.3), step(0.985, bulb))
  const stairLamp = mix(vec3(1.05, 0.72, 0.38), vec3(0.8, 0.86, 0.82), step(0.55, bulb))
  const shopLamp = mix(vec3(1.08, 0.94, 0.74), vec3(0.92, 1, 1.03), step(0.4, bulb)).mul(pick(seed, 41.3).mul(0.35).add(0.85))
  // steady blue light of a television in a room that is dark otherwise
  const isTelevision = step(pick(seed, 103.9), config.windows.televisions).mul(max(isShop, max(isStairs, room.isOffice)).oneMinus())
  const lamp = mix(mix(mix(mix(homeLamp, vec3(0.42, 0.64, 1.2), isTelevision), stairLamp, isStairs), vec3(0.9, 1, 1.03), room.isOffice), shopLamp, isShop)

  // most shops keep their lamps on by day
  const inside = isShop.mul(step(pick(seed, 57.7), 0.8))
  const roomByDay = behind.xyz.mul(mix(mix(float(daylightFront), float(shopFront), inside), mix(float(daylightBack), float(shopBack), inside), smoothstep(0, 0.9, behind.w)))
  const shaded = shown ? mix(roomByDay, shown.xyz.mul(displayLight), shown.w) : roomByDay
  const roomByNight = shown ? mix(behind.xyz.mul(1.7), shown.xyz.mul(1.5), shown.w) : behind.xyz.mul(1.7)
  const day = mix(mix(shaded, veil.xyz.mul(0.62), veil.w), plants.xyz.mul(0.8), plants.w)
  // a floor lamp or television in one room, a full chandelier in the next
  const power = pick(seed, 41.3)
  const [dimmest, brightest] = config.windows.homes
  const bright = mix(mix(mix(float(dimmest), float(brightest), power.mul(power)), float(1), max(isShop, isStairs)), float(0.4), isTelevision)
  // the lamp hangs from the ceiling, so curtains glow most near their top; a television stands low
  const onCurtain = mix(mix(float(0.7), float(1.25), smoothstep(0, 1, uv().y.div(size.y))), float(1), max(isShop, isTelevision))
  const night = mix(mix(roomByNight, veil.xyz.mul(1.3).mul(onCurtain), veil.w), plants.xyz.mul(0.35), plants.w)
  material.colorNode = day
  const glow = night.mul(lamp).mul(isLit.mul(config.windows.roomLight).mul(bright))
  // old panes are never quite flat, the large ones of shops nearly are
  const wave = vec3(uv().y.mul(5.1).add(seed.mul(40)).sin(), uv().x.mul(6.3).add(seed.mul(70)).sin(), 0).mul(mix(float(0.004), float(0.0006), isShop))
  // no two panes hang quite alike, so a low sun flares up in some of them
  const lean = vec2(pick(seed, 19.7), pick(seed, 27.1)).mul(2).sub(1).toVar()
  const tilt = lean.mul(lean.abs()).mul(max(lowSky, config.facades.lean)).mul(steepest)
  const bent = normalWorldGeometry.add(right.mul(wave.x.add(tilt.x))).add(vec3(0, wave.y.add(tilt.y), 0)).normalize()
  material.normalNode = transformNormalToView(bent)
  // soft glare around the picture of a low sun, only where its light arrives
  material.roughnessNode = lowSky.mul(glare).add(clean)
  const direction = reflect(ray, bent).toVar()
  const unhidden = createSurroundings({ direction, environment })
  const { sky, houses } = config.facades
  const shortcuts: Shortcuts = { mirrorsSky: sky > 0 }
  material.userData.shortcuts = shortcuts
  const { cover, light } = mirrorHouses({ direction, out, right, near: room.near, environment })
  const mirrored = ray.dot(bent).abs().oneMinus().clamp().pow(5).mul(1 - headOn).add(headOn)
  material.specularIntensityNode = houses ? mix(unhidden, float(shadedFront), cover.mul(houses)) : unhidden
  material.emissiveNode = houses ? glow.add(light.mul(cover).mul(houses).mul(mirrored)) : glow
  return material
}

function is(kind: Float, value: number) {
  return step(abs(kind.sub(value)), 0.5)
}

/** Repeatable random value of a window */
function pick(seed: Float, factor: number) {
  return fract(seed.mul(factor).add(seed.mul(seed).mul(factor * 3.7)))
}

/** Rectangle from x, y to x, y */
function rectangle(p: Vec2, from: Vec2, to: Vec2) {
  return step(from.x, p.x).mul(step(p.x, to.x)).mul(step(from.y, p.y)).mul(step(p.y, to.y))
}

/** The environment map only knows sky and ground, so trees and houses across the street are guessed: they take the light out of low reflections */
function createSurroundings({ direction, environment }: { direction: Vec3; environment: Environment }) {
  const { leaves: foliage, lowSky, sunDirection } = environment.uniforms
  const flat = max(direction.xz.length(), 0.05)
  const heading = direction.xz.div(flat)
  const opposite = positionWorld.xz.add(heading.mul(28))
  const height = positionWorld.y.add(direction.y.div(flat).mul(28))
  const crowns = noiseAt(vec3(opposite.mul(0.11), 0)).mul(7).add(noiseAt(vec3(opposite.x.add(opposite.y).mul(0.5), height.mul(0.5), 3)).mul(3.5)).add(18)
  const leaves = noiseAt(vec3(opposite.x.sub(opposite.y).mul(0.9), height.mul(0.9), 7)).mul(0.12).add(0.2)
  // bare branches only dim the sky
  const open = mix(mix(float(0.6), leaves, foliage), float(1), smoothstep(-1.2, 1.2, height.sub(crowns)))
  // the real shadows decide whether a low sun reaches the pane
  return mix(open, float(1), exp(direction.sub(sunDirection).length().div(-0.14)).mul(lowSky))
}

/** Colour where the line of sight meets the room, and its depth as a share of the room */
const createRoom = ({ room, start, into }: { room: Room; start: Vec3; into: Vec3 }) => Fn(() => {
  const { hasDisplays, isStairs, isShop, isOffice, isBalcony, isEmpty, seed, near, span } = room
  const sideways = select(into.x.greaterThan(0), span.x.sub(start.x), start.x.negate()).div(select(abs(into.x).lessThan(0.001), float(0.001), into.x))
  const upright = select(into.y.greaterThan(0), span.y.sub(start.y), start.y.negate()).div(select(abs(into.y).lessThan(0.001), float(0.001), into.y))
  const back = span.z.div(into.z)
  const reach = min(min(sideways, upright), back).toVar()
  const hit = start.add(into.mul(reach)).toVar()
  const isBack = step(back, reach.add(0.0001))
  const isLevel = step(upright, reach.add(0.0001)).mul(isBack.oneMinus())
  const isCeiling = isLevel.mul(step(0, into.y))
  const across = mix(hit.z, hit.x, isBack)

  const tone = pick(seed, 7.9)
  const paper = mix(mix(vec3(0.62, 0.52, 0.36), vec3(0.5, 0.56, 0.44), step(0.35, tone)), mix(vec3(0.66, 0.6, 0.52), vec3(0.62, 0.42, 0.34), step(0.88, tone)), step(0.6, tone))
  const stripes = across.mul(21).sin().mul(0.09).mul(step(0.5, pick(seed, 13.1))).mul(near).add(1)
  const flat = paper.mul(stripes)
  // stairwells are painted to shoulder height and white above
  const oil = mix(mix(vec3(0.28, 0.42, 0.38), vec3(0.3, 0.4, 0.52), step(0.5, tone)), vec3(0.72, 0.71, 0.66), step(1.5, hit.y))
  const plain = mix(vec3(0.66, 0.65, 0.62), vec3(0.32, 0.31, 0.3), isEmpty)
  const walls = mix(mix(flat, oil, isStairs), plain, max(max(isShop, isOffice), max(isBalcony, isEmpty))).toVar()

  // doors, wardrobes, bookshelves and pictures stand against the back wall
  const p = hit.xy
  const door = rectangle(p, vec2(0.45, 0), vec2(1.3, 2.05)).mul(step(0.35, pick(seed, 17.7)))
  const shelfAt = span.x.sub(mix(float(1.1), float(1.9), pick(seed, 29.3)))
  const shelf = rectangle(p, vec2(shelfAt, 0), vec2(span.x.sub(0.1), mix(float(1.3), float(2.2), pick(seed, 31.1)))).mul(step(0.3, pick(seed, 37.7)))
  const picture = rectangle(p, vec2(span.x.mul(0.42), 1.45), vec2(span.x.mul(0.42).add(0.65), 1.95)).mul(step(0.55, pick(seed, 43.3)))
  const goods = createGoods({ p, seed, rows: 0.36, near })
  const wood = mix(vec3(0.24, 0.14, 0.08), vec3(0.5, 0.36, 0.22), pick(seed, 47.9))
  const furnished = mix(mix(mix(walls, mix(wood, vec3(0.72, 0.7, 0.66), step(0.6, pick(seed, 53.9))), door), mix(wood, goods, step(0.5, pick(seed, 59.3))), shelf), mix(vec3(0.2, 0.3, 0.36), vec3(0.5, 0.36, 0.2), pick(seed, 61.7)), picture)
  // the inner window and door of a glazed balcony, flights of stairs and shelves of shops
  const inner = rectangle(p, vec2(span.x.mul(0.18), 0.1), vec2(span.x.mul(0.8), 2.2)).mul(0.8)
  const flight = smoothstep(0.32, 0.28, abs(p.y.sub(p.x.mul(0.62)).sub(0.35)))
  const steps = mix(vec3(0.42, 0.41, 0.39), vec3(0.2, 0.2, 0.2), step(0.72, fract(p.x.mul(3.6))).mul(near))
  // each shop sells one kind of goods, in the order of pick-window-seed.ts
  const trade = floor(seed.mul(8))
  const isService = step(abs(trade.sub(6)), 0.5)
  const isCafe = step(abs(trade.sub(4)), 0.5).mul(isShop)
  const isOn = config.windows.skipsUnseen
  // most windows are homes, so only shops pay for shelves, and only where the line of sight ends at them
  const isTrade = isShop.greaterThan(0.5)
  const atBack = isTrade.and(isBack.greaterThan(0.5))
  const wares = onlyWhere({ isOn, condition: atBack.and(isService.lessThan(0.5)), make: () => createWares({ p, seed, trade, near, hasDisplays }) })
  const office = onlyWhere({ isOn, condition: atBack.and(isService.greaterThan(0.5)), make: () => vec4(createServiceWall({ p, span, seed, plain, near }), 1) }).xyz
  const backWall = mix(mix(mix(furnished, plain, max(max(isShop, isOffice), max(isBalcony, isEmpty))), mix(oil, steps, flight), isStairs), mix(mix(plain, vec3(0.05, 0.06, 0.07), inner.mul(isBalcony)), mix(wares.xyz, office, isService), max(wares.w, isService).mul(isShop)), max(isShop, isBalcony))

  const parquet = mix(vec3(0.34, 0.22, 0.13), vec3(0.24, 0.17, 0.11), step(0.5, fract(hit.x.mul(5))).mul(near))
  const tiles = mix(vec3(0.5, 0.49, 0.46), vec3(0.44, 0.43, 0.41), step(0.5, fract(hit.x.mul(1.25))).add(step(0.5, fract(hit.z.mul(1.25)))).mod(2))
  const floors = mix(parquet, tiles, max(max(isShop, isOffice), max(isStairs, isEmpty)))
  const panels = step(0.35, abs(fract(hit.x.div(2.4)).sub(0.5)).add(0.1)).mul(step(abs(fract(hit.z.div(2.4)).sub(0.5)), 0.13)).mul(max(isShop, isOffice))
  const ceiling = vec3(0.74, 0.73, 0.7).add(panels.mul(mix(float(2.2), float(4.5), isShop)))
  // shelves go on along the side walls of a shop
  const sideWares = onlyWhere({ isOn, condition: isTrade.and(isBack.lessThan(0.5)).and(isService.lessThan(0.5)), make: () => createWares({ p: vec2(hit.z.add(start.x.sign().mul(3)), hit.y), seed: fract(seed.add(0.37)), trade, near, hasDisplays }) })
  const painted = mix(walls, createServicePaint({ seed, plain, height: hit.y }), isService.mul(isShop))
  const sides = mix(painted.mul(0.86), sideWares.xyz, sideWares.w.mul(isShop).mul(step(0.9, hit.z)).mul(isService.oneMinus()))
  const surface = mix(mix(sides, backWall, isBack), mix(floors, ceiling, isCeiling), isLevel).toVar()

  // free-standing racks of a shop, or the table and chairs of a home, halfway into the room
  const middle = start.add(into.mul(span.z.mul(0.4).div(into.z)))
  const table = rectangle(vec2(middle.x.sub(span.x.mul(0.5)).abs(), middle.y), vec2(-1, 0.68), vec2(0.6, 0.76)).mul(max(isShop, max(isStairs, max(isBalcony, isEmpty))).oneMinus())
  const inFront = step(span.z.mul(0.4).div(into.z), reach)
  const furniture = onlyWhere({ isOn, condition: isTrade, make: () => createShopFurniture({ start, into, span, reach, seed, trade, near, isService: max(isService, isCafe), hasDisplays }) })
  const filled = mix(mix(surface, furniture.xyz, furniture.w.mul(isShop)), wood, max(table, createCafeTables(middle.xy).mul(isCafe)).mul(inFront))

  // hanging lamp or chandelier
  const hanging = start.add(into.mul(span.z.mul(0.5).div(into.z)))
  const shade = vec2(hanging.x.sub(span.x.mul(0.5)), hanging.y.sub(span.y.sub(0.55)).mul(1.5)).length()
  const cord = step(abs(hanging.x.sub(span.x.mul(0.5))), 0.012).mul(step(span.y.sub(0.55), hanging.y))
  const hasLamp = max(isShop, max(isOffice, max(isBalcony, isEmpty))).oneMinus()
  const lit = mix(filled, vec3(0.2), cord.mul(hasLamp).mul(near))
  const glow = smoothstep(0.22, 0.17, shade).mul(hasLamp)
  // corners are darker, which gives the box its shape
  const corner = smoothstep(-0.1, 0.5, min(min(hit.x, span.x.sub(hit.x)), min(hit.y, span.y.sub(hit.y)))).mul(0.35).add(0.65)
  // some lamps of a shop are off or far away
  const pools = mix(float(1), smoothstep(-0.45, 0.4, mx_noise_float(vec3(hit.xz.mul(0.42), seed.mul(60)))).mul(0.45).add(0.68), isShop)
  const depth = min(reach.mul(into.z), span.z).div(span.z)
  return vec4(mix(lit.mul(corner).mul(pools), vec3(3.2), glow), depth)
})()

/** Coloured lower part of the walls in a hairdresser's, a repair shop or an entrance hall */
function createServicePaint({ seed, plain, height }: { seed: Float; plain: Vec3; height: Float }) {
  const paint = mix(mix(vec3(0.2, 0.34, 0.36), vec3(0.5, 0.36, 0.22), step(0.35, pick(seed, 151.3))), vec3(0.42, 0.16, 0.12), step(0.72, pick(seed, 151.3)))
  return mix(paint, plain, step(1.15, height))
}

/** Back wall of rooms without shelves: painted dado, a dark doorway, mirrors and posters */
function createServiceWall({ p, span, seed, plain, near }: { p: Vec2; span: Vec3; seed: Float; plain: Vec3; near: Float }) {
  const base = createServicePaint({ seed, plain, height: p.y })
  const gate = span.x.mul(mix(float(0.15), float(0.65), pick(seed, 157.7)))
  const doorway = rectangle(p, vec2(gate, 0), vec2(gate.add(1.1), 2.1))
  const frame = rectangle(p, vec2(gate.sub(0.08), 0), vec2(gate.add(1.18), 2.18))
  const cell = floor(p.x.div(0.95))
  const value = fract(cell.mul(0.618034).add(seed.mul(23.1)))
  const poster = step(abs(fract(p.x.div(0.95)).sub(0.5)), 0.32).mul(step(1.25, p.y)).mul(step(p.y, value.mul(0.4).add(1.8))).mul(step(0.35, value))
  const print = mix(vec3(0.22, 0.27, 0.3), value.add(vec3(0, 0.33, 0.67)).mul(6.283).cos().mul(0.2).add(0.42), step(0.6, value))
  const seen = mix(base, print, poster.mul(near.mul(0.5).add(0.5)))
  return mix(mix(seen, vec3(0.36, 0.33, 0.3), frame), vec3(0.06, 0.055, 0.05), doorway)
}

/** Printed film inside a shop window: a colour field with a disc, a bright stripe and lines too small to read */
function createPoster({ at, size, seed, near }: { at: Vec2; size: Vec2; seed: Float; near: Float }) {
  const hue = pick(seed, 163.1)
  const field = mix(mix(vec3(0.42, 0.09, 0.07), vec3(0.08, 0.25, 0.27), step(0.26, hue)), mix(vec3(0.1, 0.15, 0.32), vec3(0.62, 0.55, 0.4), step(0.74, hue)), step(0.5, hue))
  const accent = mix(vec3(0.68, 0.64, 0.56), vec3(0.62, 0.36, 0.1), step(0.6, pick(seed, 167.9)))
  const place = at.div(size)
  const disc = smoothstep(0.51, 0.49, at.sub(size.mul(vec2(mix(float(0.25), float(0.75), pick(seed, 173.3)), 0.42))).length().div(min(size.x, size.y).mul(0.52)))
  const stripe = step(abs(place.y.sub(0.68).add(place.x.mul(0.08))), 0.035)
  const row = floor(at.y.div(0.11))
  const words = step(0.3, fract(at.y.div(0.11))).mul(step(0.2, fract(at.x.mul(7).add(row.mul(0.37))))).mul(step(place.x.sub(0.5).abs(), fract(row.mul(0.618)).mul(0.15).add(0.2))).mul(step(place.y, 0.16)).mul(step(0.05, place.y))
  return mix(mix(mix(field, field.mul(1.5).add(0.04), disc), accent, stripe), accent, words.mul(near))
}

/** Row of tables with a chair on each side, seen from the front */
function createCafeTables(at: Vec2) {
  const place = vec2(fract(at.x.div(1.9)).sub(0.5).mul(1.9).abs(), at.y)
  const top = rectangle(place, vec2(-1, 0.7), vec2(0.36, 0.75))
  const leg = rectangle(place, vec2(-1, 0), vec2(0.035, 0.7))
  const back = rectangle(place, vec2(0.62, 0), vec2(0.67, 0.9))
  const seat = rectangle(place, vec2(0.3, 0.42), vec2(0.67, 0.47))
  return max(max(top, leg), max(back, seat))
}

/** Where the shelves of each trade begin in the range of all kinds of shelves, and how much of it they use */
const [tradeStarts, tradeWidths] = [[0, 0.325, 0.02, 0.805, 0.92, 0.69, 0.92, 0], [0.8, 0.17, 0.28, 0.09, 0.07, 0.1, 0.07, 0.67]]

/** Household goods end before the bottles */
const widthsWithoutBottles = [...tradeWidths.slice(0, 7), 0.31]

/** Shelves of a shop, unit by unit: packets, bottles, big boxes, a lit fridge, hanging clothes or a gap; w is 0 where the wall shows */
function createWares({ p, seed, trade, near, hasDisplays = false }: { p: Vec2; seed: Float; trade: Float; near: Float; hasDisplays?: boolean }) {
  const unit = floor(p.x.div(1.25))
  // food, wine, pharmacy, clothes, cafe without shelves, flowers in lit cabinets, service, household goods
  const [from, width] = [tradeStarts, hasDisplays ? widthsWithoutBottles : tradeWidths].map((values) => values.map((value, i) => step(abs(trade.sub(i)), 0.5).mul(value)).reduce((sum, part) => sum.add(part)))
  const kind = fract(unit.mul(0.618034).add(seed.mul(17.3))).mul(width).add(from)
  const along = fract(p.x.div(1.25)).mul(1.25)
  const isBottles = step(0.32, kind).mul(step(kind, 0.5))
  const isBoxes = step(0.5, kind).mul(step(kind, 0.68))
  const isFridge = step(0.68, kind).mul(step(kind, 0.8))
  const isClothes = step(0.8, kind).mul(step(kind, 0.9))
  const height = mix(float(1.7), float(2.25), fract(kind.mul(9.7)))
  const rise = mix(mix(float(0.27), float(0.33), isBottles.add(isFridge)), float(0.52), isBoxes)
  const row = floor(p.y.div(rise))
  const up = fract(p.y.div(rise))
  const wide = mix(mix(fract(row.mul(0.43).add(kind.mul(5))).mul(0.1).add(0.08), float(0.075), isBottles.add(isFridge)), float(0.36), isBoxes)
  const column = floor(along.div(wide))
  const across = fract(along.div(wide)).sub(0.5)
  // the same product stands several times side by side
  const group = floor(column.div(3).add(fract(row.mul(0.71).add(kind)))).add(row.mul(7)).add(unit.mul(31))
  const value = fract(group.mul(0.754877).add(seed.mul(9.1)))
  const other = fract(value.mul(13.7).add(group.mul(0.319)))
  const strong = value.add(vec3(0, 0.33, 0.67)).mul(6.283).cos().mul(0.13).add(0.33)
  const packet = mix(mix(strong, vec3(0.62, 0.6, 0.55), step(0.55, other)), vec3(0.3, 0.24, 0.18), step(0.86, other))
  const label = step(abs(up.sub(0.36)), 0.11).mul(step(0.4, fract(other.mul(5.3))))
  const wrapped = mix(packet, mix(vec3(0.7, 0.68, 0.62), packet.mul(0.5), step(0.5, other)), label)
  const tall = mix(other.mul(0.42).add(0.36), other.mul(0.12).add(0.68), max(isBottles, max(isFridge, isBoxes)))
  // bottles have necks, everything leaves small gaps, some places are sold out
  const slim = mix(float(0.45), mix(float(0.4), float(0.15), smoothstep(0.42, 0.52, up)), isBottles.add(isFridge))
  const isStocked = step(0.14, fract(value.mul(29.3).add(column.mul(0.07))))
  const stands = step(up, tall).mul(step(abs(across), slim)).mul(isStocked)
  const round = mix(float(1), across.mul(2.4).cos(), isBottles.add(isFridge))
  // deep shelves are dark at the back and under the next board
  const gloom = smoothstep(1.05, 0.3, up).mul(0.75).add(0.3)
  const hollow = mix(vec3(0.075, 0.07, 0.065), vec3(0.62, 0.7, 0.74), isFridge)
  const shelves = mix(mix(hollow, wrapped.mul(round), stands).mul(mix(gloom, float(1.25), isFridge)), vec3(0.56, 0.55, 0.52), step(0.93, up))
  const cloth = floor(along.div(0.07))
  const garment = fract(cloth.mul(0.61803).add(kind.mul(3)))
  const hem = garment.mul(0.35).add(0.45)
  const clothes = mix(vec3(0.16, 0.15, 0.14), mix(vec3(0.13, 0.14, 0.17), vec3(0.5, 0.45, 0.4), garment.mul(garment)).mul(across.mul(3).cos().mul(0.4).add(0.6)), step(hem, p.y).mul(step(p.y, 1.6)))
  const seen = mix(shelves, clothes, isClothes)
  const post = step(along, 0.035)
  const average = mix(mix(vec3(0.24, 0.22, 0.2), vec3(0.5, 0.55, 0.56), isFridge), vec3(0.2, 0.19, 0.18), isClothes)
  return vec4(mix(average, mix(seen, vec3(0.42, 0.41, 0.39), post), near), step(p.y, height).mul(step(kind, 0.9)))
}

/** Rows of shelves with aisles between them, or a counter with a till near the window; w is 0 where neither stands */
const createShopFurniture = ({ start, into, span, reach, seed, trade, near, isService, hasDisplays }: { start: Vec3; into: Vec3; span: Vec3; reach: Float; seed: Float; trade: Float; near: Float; isService: Float; hasDisplays: boolean }) => Fn(() => {
  const pitch = 2.7
  const half = 0.42
  const shift = seed.mul(pitch)
  // ends of the rows
  const front = span.z.mul(0.3)
  const enter = start.add(into.mul(front.div(into.z))).toVar()
  const place = fract(enter.x.add(shift).div(pitch)).mul(pitch).toVar()
  const tall = mix(float(1.35), float(1.75), pick(seed, 119.9))
  const isEnd = step(place, half * 2).mul(step(enter.y, tall)).mul(step(front.div(into.z), reach))
  const end = createWares({ p: vec2(place, enter.y), seed: fract(seed.add(0.61)), trade, near, hasDisplays })
  // their long sides, met on the way along an aisle
  const run = select(into.x.greaterThan(0), float(pitch).sub(place), float(half * 2).sub(place)).div(select(abs(into.x).lessThan(0.001), float(0.001), into.x))
  const along = front.div(into.z).add(run)
  const spot = start.add(into.mul(along)).toVar()
  const isSide = step(half * 2, place).mul(step(spot.y, tall)).mul(step(0, spot.y)).mul(step(spot.z, span.z.mul(0.82))).mul(step(along, reach))
  const side = createWares({ p: vec2(spot.z.add(floor(spot.x.add(shift).div(pitch)).mul(3.75)), spot.y), seed, trade, near, hasDisplays })
  const hasRows = step(0.3, pick(seed, 127.1)).mul(isService.oneMinus())
  const rows = mix(side.xyz.mul(0.8), end.xyz, isEnd)
  // counter with a till
  const till = start.add(into.mul(span.z.mul(0.2).div(into.z)))
  const from = mix(float(1), span.x.sub(3.4), step(0.5, pick(seed, 131.3)))
  const counter = rectangle(till.xy, vec2(from, 0), vec2(from.add(2.1), 0.98))
  const screen = rectangle(till.xy, vec2(from.add(0.5), 1.02), vec2(from.add(0.86), 1.3))
  const top = step(0.93, till.y)
  const panel = mix(mix(vec3(0.5, 0.48, 0.44), vec3(0.34, 0.25, 0.17), step(0.5, pick(seed, 137.7))), vec3(0.2, 0.19, 0.18), top)
  const hasTill = step(0.35, pick(seed, 139.1)).mul(step(span.z.mul(0.2).div(into.z), reach))
  const isCounter = max(counter, screen).mul(hasTill)
  const isRow = max(isEnd, isSide).mul(hasRows)
  return vec4(mix(rows, mix(panel, vec3(0.07, 0.09, 0.11), screen), isCounter), max(isRow, isCounter))
})()

/** Rows of books, boxes and bottles */
function createGoods({ p, seed, rows, near }: { p: Vec2; seed: Float; rows: number; near: Float }) {
  const row = floor(p.y.div(rows))
  const wide = pick(fract(row.mul(0.37).add(seed)), 3.1).mul(0.12).add(0.07)
  const column = floor(p.x.div(wide))
  const value = fract(column.mul(0.754877).add(row.mul(0.569840)).add(seed.mul(9.1)).add(fract(column.mul(row).mul(0.1319))))
  const tall = fract(value.mul(7.3)).mul(0.35).add(0.5)
  const colour = mix(mix(vec3(0.55, 0.16, 0.12), vec3(0.62, 0.58, 0.48), step(0.25, value)), mix(vec3(0.16, 0.28, 0.42), vec3(0.6, 0.45, 0.16), step(0.8, value)), step(0.6, value))
  const goods = mix(vec3(0.12, 0.1, 0.09), colour, step(fract(p.y.div(rows)), tall))
  const board = step(0.92, fract(p.y.div(rows)))
  return mix(vec3(0.32, 0.27, 0.22), mix(goods, vec3(0.5, 0.45, 0.38), board), near)
}

/** Colour and cover of what hangs behind the glass */
function createCurtains({ room: { isStairs, isShop, isOffice, isBalcony, isEmpty, seed, near, size }, at }: { room: Room; at: Vec2 }) {
  const style = pick(seed, 67.3)
  const share = at.x.div(size.x)
  const folds = at.x.mul(34).add(at.x.mul(11).add(seed.mul(30)).sin().mul(2.2)).sin()
  const gathered = mix(float(1), folds.mul(0.16).add(0.86), near)
  const tulle = step(style, 0.5).mul(smoothstep(0.7, 1, folds.mul(near).mul(0.5).add(0.9)).mul(0.25).add(0.5))
  const open = mix(float(0.08), float(0.34), pick(seed, 71.9))
  const hasTwo = step(0.3, pick(seed, 73.1))
  const drape = max(step(share, open), step(open.oneMinus(), share).mul(hasTwo)).mul(step(0.2, style)).mul(step(style, 0.72))
  const hue = pick(seed, 79.7)
  const cloth = mix(mix(vec3(0.62, 0.5, 0.33), vec3(0.42, 0.18, 0.14), step(0.4, hue)), mix(vec3(0.3, 0.4, 0.3), vec3(0.66, 0.62, 0.55), step(0.7, hue)), step(0.55, hue))
  // slats, let down to a different height in every window
  const low = size.y.mul(pick(seed, 83.3)).mul(0.7)
  const slats = mix(float(0.86), step(0.22, fract(at.y.mul(34))), near)
  const blinds = step(low, at.y).mul(slats).mul(max(step(0.78, style).mul(step(style, 0.9)), isOffice.mul(step(0.35, style))))
  // printed film inside a shop window, often only on its lower part
  const filmSize = vec2(size.x, size.y.mul(mix(float(0.4), float(1), step(0.55, pick(seed, 89.3)))))
  const screen = isShop.mul(step(0.93, style)).mul(step(at.y, filmSize.y))
  // pale upright blinds in many offices, banks and clinics on the ground floor, half open
  const upright = isShop.mul(step(abs(floor(seed.mul(8)).sub(6)), 0.5)).mul(step(style, 0.62)).mul(mix(float(0.72), step(0.2, fract(at.x.mul(9))), near)).mul(step(pick(seed, 71.9).mul(0.55), share))
  const isHome = max(max(isStairs, isShop), max(isBalcony.mul(0.6), max(isEmpty, isOffice))).oneMinus()
  const cover = max(max(max(tulle, drape).mul(isHome), blinds.mul(max(isStairs, max(isShop, isEmpty)).oneMinus())), max(screen.mul(0.92), upright.mul(0.9)))
  const fabric = mix(vec3(0.78, 0.77, 0.73), cloth, drape).mul(gathered)
  const shopColour = mix(vec3(0.74, 0.73, 0.68), createPoster({ at, size: filmSize, seed, near }), screen)
  const colour = mix(mix(fabric, vec3(0.76, 0.75, 0.7), step(0.01, blinds).mul(drape.oneMinus())), shopColour, isShop)
  return vec4(colour, cover)
}

/** Pots with leaves on some window sills; in a shop the display stands there */
function createPlants({ room: { isStairs, isShop, isOffice, isBalcony, isEmpty, seed, near }, at }: { room: Room; at: Vec2 }) {
  const cell = floor(at.x.div(0.3))
  const value = fract(cell.mul(0.618).add(seed.mul(13.7)))
  const x = fract(at.x.div(0.3)).sub(0.5).mul(0.3)
  const pot = step(abs(x), at.y.mul(0.25).add(0.05)).mul(step(at.y, 0.13))
  const tall = value.mul(0.28).add(0.08)
  const ragged = mx_noise_float(vec3(at.mul(48), seed.mul(50))).mul(0.075)
  const leaves = step(vec2(x, at.y.sub(tall.mul(0.6).add(0.12)).mul(float(0.11).div(tall))).length().add(ragged), 0.08)
  const has = step(0.62, pick(seed, 97.1)).mul(step(0.45, fract(value.mul(5.7)))).mul(max(max(isStairs.mul(0.4), isShop), max(isOffice, max(isBalcony, isEmpty))).oneMinus())
  const green = mix(vec3(0.05, 0.075, 0.04), vec3(0.12, 0.155, 0.08), fract(value.mul(9.1)))
  const colour = mix(green.mul(ragged.mul(7).add(1)), mix(vec3(0.42, 0.18, 0.1), vec3(0.62, 0.6, 0.56), step(0.6, fract(value.mul(3.3)))), pot)
  return vec4(colour, max(pot, leaves).mul(has).mul(near))
}
