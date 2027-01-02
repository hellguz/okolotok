import { Vector3, type Color, type Node } from 'three/webgpu'
import { cameraPosition, exp, float, Fn, If, mix, positionWorld, select, sin, smoothstep, time, uniform, vec3 } from 'three/tsl'
import type { Environment } from '../environment/environment'

/** Height at which mist is as dense as the density says, which is how much it hides per metre; every further thinning metres up it is 2.7 times thinner, and in the hollows below it is thicker */
const layer = { foot: 3, thinning: 5, density: 0.034 }
/** Metres of hazy air above the mist that hide the sky near the horizon, and the flattest look into it as a slope */
const upperAir = { depth: 35, flattest: 0.02 }
/** Where the lawns of the district are, as waves of [turns per metre along x, along z, height, start], fitted to the soil map blurred to 20 m; this costs no texture. Mean is the share of lawns; bare is added to it, contrast sharpens the patches and least is how dense mist is over streets */
const lawns = { mean: 0.68, bare: -0.34, contrast: 1.7, least: 0.12, waves: [[0.0075, -0.005, 0.155, -1.9], [0.0275, -0.01, 0.08, 3.028], [0.015, -0.005, 0.075, 0.285], [0.0025, 0.02, 0.062, -1.16], [0.0075, 0.0125, 0.054, -2.56], [0.0225, -0.0125, 0.056, 1.206]] }
/** Parts of the way through the layer to a surface at which the mist is looked up, and how high the layer reaches in metres */
const taps = [0.4, 0.95]
const layerTop = 11
/** How much denser the layer looks from the air, where the eye sees it whole, and the metres above it over which that comes */
const fromAbove = { gain: 1.4, over: 35 }
/** Sunlight that mist sends to the eye, close to the sun and in the wider half of the sky around it; from and to are the metres within which it grows, as houses and trees shade the mist nearby */
const scatter = { near: 0.11, far: 0.006, from: 5, to: 90 }

/** Drops send on light of every colour alike, so mist is paler and cooler than the horizon: its tint, how little it takes of the hue of the sky, the share of sunlight on it, and how much of the horizon it hides */
const pale = { tint: [0.95, 1, 1.04], hue: 0.35, sun: 0.26, share: 0.75 }

/** Mist that lies low on lawns and in hollows and glows towards the sun: its colour, the share of light that comes through it to a surface, how much it hides of the sky, and the sunlight in it. horizon is the colour of haze without mist, and follow() takes the mean light of the sky. Without mist nothing of this is worked out */
export function createGroundMist({ environment, horizon }: { environment: Environment; horizon: Node<'vec3'> }) {
  const { mist, weatherHaze, sunDirection, sunLight } = environment.uniforms
  const light = uniform(new Vector3())
  const eye = cameraPosition.y.sub(layer.foot).div(layer.thinning)
  const share = Fn(() => {
    const clear = float(1).toVar()
    If(mist.greaterThan(0), () => {
      const way = positionWorld.sub(cameraPosition).toVar()
      const rise = way.y.div(layer.thinning).toVar()
      const steep = select(rise.abs().lessThan(0.001), float(0.001), rise).toVar()
      const mean = exp(eye.negate()).sub(exp(eye.add(steep).negate())).div(steep)
      // from the air most of the way lies above the mist
      const start = way.y.lessThan(-0.01).select(cameraPosition.y.sub(layerTop).max(0).div(way.y.negate().max(0.01)), float(0)).min(0.95).toVar()
      const thick = taps.map((part) => findThickness(cameraPosition.add(way.mul(mix(start, float(1), part))))).reduce((sum, one) => sum.add(one)).div(taps.length).mul(smoothstep(0, fromAbove.over, cameraPosition.y.sub(layerTop)).mul(fromAbove.gain).add(1))
      clear.assign(exp(mean.mul(way.length()).mul(thick).mul(mist).mul(-layer.density)))
    })
    return clear
  })()
  const overSky = Fn(() => {
    const hidden = float(0).toVar()
    If(mist.greaterThan(0), () => {
      const slope = positionWorld.sub(cameraPosition).normalize().y.max(upperAir.flattest)
      const depth = exp(eye.negate()).mul(layer.thinning * layer.density).add(weatherHaze.mul(upperAir.depth))
      hidden.assign(exp(depth.mul(mist).div(slope).negate()).oneMinus())
    })
    return hidden
  })()
  const glow = Fn(() => {
    const sent = vec3(0).toVar()
    If(mist.greaterThan(0), () => {
      const way = positionWorld.sub(cameraPosition).toVar()
      const towards = way.normalize().dot(sunDirection).max(0).toVar()
      const open = smoothstep(scatter.from, scatter.to, way.length())
      sent.assign(sunLight.mul(towards.pow(12).mul(scatter.near).add(towards.pow(2).mul(scatter.far))).mul(open).mul(mist))
    })
    return sent
  })()
  return { colour: mix(horizon, light, mist.mul(pale.share)), share, overSky, glow, follow: (sky: Color) => followLight({ environment, light: light.value, sky }) }
}

/** Density of mist at a place next to the mean: more over lawns, and slowly drifting swathes */
function findThickness(place: Node<'vec3'>) {
  const lawn = lawns.waves.reduce<Node<'float'>>((sum, [x, z, height, start]) => sum.add(sin(place.x.mul(x).add(place.z.mul(z)).add(start + Math.PI / 2)).mul(height)), float(lawns.mean))
  const swathes = sin(place.x.mul(0.11).add(sin(place.z.mul(0.07)).mul(1.5)).add(time.mul(0.03))).mul(sin(place.z.mul(0.13).sub(place.x.mul(0.05)))).mul(0.45).add(1)
  return lawn.add(lawns.bare).mul(lawns.contrast).max(lawns.least).mul(swathes)
}

/** Light that mist sends on evenly: that of the sky and a little of the sun */
function followLight({ environment: { sunLight, sunDirection }, light, sky }: { environment: Environment; light: Vector3; sky: Color }) {
  const [fromSky, fromSun] = [sky, sunLight].map(({ r, g, b }) => r * 0.2126 + g * 0.7152 + b * 0.0722)
  const bright = fromSky + fromSun * (Math.max(sunDirection.y, 0) + 0.1) * pale.sun
  light.setFromColor(sky).multiplyScalar(bright / Math.max(fromSky, 1e-6)).lerp(new Vector3().fromArray(pale.tint).multiplyScalar(bright), 1 - pale.hue)
}
