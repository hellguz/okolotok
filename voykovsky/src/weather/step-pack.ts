import { findDepth } from './find-depth'
import type { SnowLayer, SnowPack } from './snow-pack'
import type { SnowPlace } from './snow-places'

/** What the weather does in one step of time */
export interface PackWeather {
  /** Up to 1 */
  hours: number
  temperature: number
  wind: number
  /** Millimetres of water in an hour */
  snow: number
  rain: number
  openSky: number
}

/** Share of what melts on flat snow that melts on a heap of it */
const heaped = 0.4
const mostLayers = 4
/** Layers thinner than this are gone, in millimetres of water */
const least = 0.05
/** Share of a layer that can be liquid before water runs through it */
const holds = 0.1
/** kg/m³ that dry and soaked snow settle towards, share of the way per day, how much slower for each degree below zero, and millimetres of load that double it */
const settling = { dry: 350, wet: 480, perDay: 0.16, cold: 0.09, wetFaster: 6, load: 120 }
/** Snow that is new enough to take more of the same */
const fresh = { old: 0.12, crust: 0.1 }

/** Changes the lying snow by one step of weather; gives the millimetres of water that ran out of it and that people cleared away */
export function stepPack({ pack, place, weather }: { pack: SnowPack; place: SnowPlace; weather: PackWeather }) {
  const { hours, temperature, wind, openSky } = weather
  const rain = weather.rain * hours
  const { layers } = pack
  const blown = Math.max(wind - 5, 0) * 0.12 * place.drift * hours
  const loose = isLoose(layers.at(-1)) && temperature < 0
  const fallen = weather.snow * place.catches * hours
  // wind moves what falls first, then what lies loose
  const gained = fallen + (loose || fallen > 0 ? Math.max(blown, -fallen) : 0)
  if (gained > 0) addSnow({ layers, water: gained, density: Math.max(50, 109 + 6 * Math.min(temperature, 0) + 26 * Math.sqrt(wind)) })
  if (loose && blown < -fallen) takeFromTop({ layers, water: -blown - fallen })
  const warm = Math.max(temperature, 0)
  const melting = ((4 * warm) / 24 + 0.0125 * weather.rain * warm + openSky * 0.012 * Math.max(temperature + 3, 0)) * (1 + openSky * 0.3) * place.warmth * hours
  const ran = soak({ layers, melting, rain })
  if (temperature < 0) freeze({ layers, temperature, hours })
  settle({ layers, temperature, pressed: place.pressed, hours })
  slide({ pack, place, temperature })
  pack.slid = Math.max(pack.slid - melting * heaped, 0)
  const cleared = clear({ pack, place, isSnowing: weather.snow > 0, hours })
  while (layers.length > 0 && layers[layers.length - 1].water < least) layers.pop()
  return { ran, cleared }
}

function isLoose(layer: SnowLayer | undefined) {
  return layer !== undefined && layer.crust < 0.3 && layer.liquid < layer.water * 0.02
}

/** New snow joins the layer on top while that is still new, otherwise it lies on it as a layer of its own */
function addSnow({ layers, water, density }: { layers: SnowLayer[]; water: number; density: number }) {
  const top = layers.at(-1)
  const added: SnowLayer = { water, liquid: 0, density, crust: 0, old: 0 }
  if (top && top.old < fresh.old && top.crust < fresh.crust && top.liquid < top.water * 0.03) join(top, added)
  else layers.push(added)
  if (layers.length <= mostLayers) return
  // the two most alike below the top become one
  let [closest, at] = [Infinity, 0]
  for (let i = 0; i < layers.length - 2; i++) {
    const away = Math.abs(layers[i].crust - layers[i + 1].crust) + Math.abs(layers[i].density - layers[i + 1].density) / 300
    if (away < closest) [closest, at] = [away, i]
  }
  join(layers[at], layers[at + 1])
  layers.splice(at + 1, 1)
}

function join(into: SnowLayer, from: SnowLayer) {
  const water = into.water + from.water
  const share = from.water / water
  into.density = water / (into.water / into.density + from.water / from.density)
  into.crust += (from.crust - into.crust) * share
  into.old += (from.old - into.old) * share
  into.liquid += from.liquid
  into.water = water
}

function takeFromTop({ layers, water }: { layers: SnowLayer[]; water: number }) {
  let rest = water
  while (rest > 0 && layers.length > 0) {
    const top = layers[layers.length - 1]
    const taken = Math.min(rest, top.water)
    top.liquid *= 1 - taken / top.water
    top.water -= taken
    rest -= taken
    if (top.water < least) layers.pop()
  }
}

/** Rain and melted snow sink from layer to layer; each keeps what it can hold. Gives what comes out below */
function soak({ layers, melting, rain }: { layers: SnowLayer[]; melting: number; rain: number }) {
  if (layers.length === 0) return rain
  let [rest, sinking] = [melting, rain]
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i]
    const melted = Math.min(rest, layer.water - layer.liquid)
    rest -= melted
    layer.liquid += melted + sinking
    layer.water += sinking
    const kept = Math.min(layer.liquid, (layer.water - layer.liquid) * holds)
    sinking = layer.liquid - kept
    layer.liquid = kept
    layer.water -= sinking
    if (layer.water < least) {
      sinking += layer.water
      layers.splice(i, 1)
    }
  }
  return sinking
}

/** Frost works its way down; what was wet becomes a crust */
function freeze({ layers, temperature, hours }: { layers: SnowLayer[]; temperature: number; hours: number }) {
  let above = 0
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i]
    if (layer.liquid > 0) {
      const frozen = Math.min(layer.liquid, (-temperature * 0.12 * hours) / (1 + above / 0.05))
      layer.liquid -= frozen
      layer.crust = Math.min(layer.crust + frozen / (layer.water * holds * 0.8), 1)
      layer.density = Math.min(layer.density + (frozen / layer.water) * 400, 600)
    }
    above += layer.water / layer.density
  }
}

/** Snow settles under its own weight, faster when it is wet, and grows old; a thaw makes it old at once and breaks its crust */
function settle({ layers, temperature, pressed, hours }: { layers: SnowLayer[]; temperature: number; pressed: number; hours: number }) {
  let load = 0
  for (let i = layers.length - 1; i >= 0; i--) {
    const layer = layers[i]
    const wet = Math.min(layer.liquid / (layer.water * holds), 1)
    load += layer.water / 2
    const goal = Math.max(settling.dry + (settling.wet - settling.dry) * wet, pressed)
    const pace = (settling.perDay / 24) * hours * Math.exp(settling.cold * Math.min(temperature, 0)) * (1 + load / settling.load) * (1 + (settling.wetFaster - 1) * wet)
    if (layer.density < goal) layer.density += (goal - layer.density) * Math.max(1 - Math.exp(-pace), pressed > 0 ? 0.3 * hours : 0)
    load += layer.water / 2
    layer.old += wet > 0.1 ? Math.max(0.9 - layer.old, 0) * 0.12 * wet * hours : Math.max(0.7 - layer.old, 0) * 0.002 * hours
    layer.crust *= 1 - wet * 0.15 * hours
  }
}

/** Too much snow slides or tips off, sooner on a crust, for new snow holds badly on it; from narrow tops dry snow only crumbles */
function slide({ pack, place, temperature }: { pack: SnowPack; place: SnowPlace; temperature: number }) {
  const { layers } = pack
  const { dry, wet, left, crumbles } = place.holds
  if (dry === Infinity || layers.length === 0) return
  let [water, liquid] = [0, 0]
  for (const layer of layers) {
    water += layer.water
    liquid += layer.liquid
  }
  const wetness = temperature > 0 ? Math.min(liquid / (water * holds), 1) : 0
  const lies = findDepth(pack)
  const below = layers.at(-2)
  const slips = below && below.crust > 0.4 ? 0.7 : 1
  const limit = (dry + (wet - dry) * wetness) * slips
  if (lies <= limit) return
  const rest = Math.max(limit * crumbles * (1 - wetness), left)
  const before = water
  while (layers.length > 0 && findDepth(pack) > rest + 1e-6) {
    const top = layers[layers.length - 1]
    const excess = (findDepth(pack) - rest) * top.density
    takeFromTop({ layers, water: Math.min(excess, top.water) })
  }
  let after = 0
  for (const layer of layers) after += layer.water
  pack.slid += before - after
}

function clear({ pack, place, isSnowing, hours }: { pack: SnowPack; place: SnowPlace; isSnowing: boolean; hours: number }) {
  if (!place.cleared) return 0
  const { from, left } = place.cleared
  const depth = findDepth(pack)
  if (depth <= left || (isSnowing && depth < from)) return 0
  // a plough in heavy snow leaves more behind than one that comes afterwards
  const share = isSnowing ? 0.8 : 1 - Math.exp((-3 * hours) / place.cleared.hours)
  let water = 0
  for (const layer of pack.layers) water += layer.water
  const taken = water * share * (1 - left / depth)
  takeFromTop({ layers: pack.layers, water: taken })
  return taken
}
