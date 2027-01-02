import { MathUtils, Vector3, type Node } from 'three/webgpu'
import { exp, float, luminance, mix, sin, smoothstep, uniform, vec3 } from 'three/tsl'
import { config } from '../config'
import { betweenMarks } from '../environment/between-marks'
import type { Environment } from '../environment/environment'
import { passAir } from '../environment/pass-air'
import { resolveWeather } from '../weather/resolve-weather'

/** Turns per radian of height and per radian around, start and share of the thin layers of haze above the horizon */
const layers = [{ high: 150, around: 3, start: 0, share: 0.05 }, { high: 67, around: 2, start: 1, share: 0.05 }]
/** Brightness that is given back to the whole sky for what its bright parts lose */
const givenBack = 1.12

/** What a camera makes of the cloudless sky around a low sun: bright parts give way evenly instead of burning out, the light turns from yellow to red towards the sun, pink lies above the horizon opposite it, no green lies between yellow and blue, pale haze fills the last degrees above the ground away from the sun, and a glow surrounds the sun. By day and at night the sky stays as it is */
export function createLowSky({ uniforms: { sunDirection } }: Environment) {
  const marks = { share: uniform(0), knee: uniform(1), warm: uniform(new Vector3(1, 1, 1)), fire: uniform(new Vector3()), fiery: uniform(0), rosy: uniform(0), near: uniform(new Vector3()), wide: uniform(new Vector3()) }
  return {
    follow: ({ environment, isMirrored }: { environment: Environment; isMirrored: boolean }) => followSun({ environment, marks, isMirrored }),
    apply: ({ clear, direction }: { clear: Node<'vec3'>; direction: Node<'vec3'> }) => {
      const { reach, lowest, green, fire, belt, dust, glow } = config.sun.lowSky
      const height = direction.y.max(0).toVar()
      // for small angles the way between two directions is as long as the angle between them
      const away = direction.sub(sunDirection).length().toVar()
      const held = clear.mul(givenBack).div(luminance(clear).div(marks.knee).add(1)).toVar()
      const nearSun = exp(away.div(-reach)).mul(exp(height.div(-lowest)).mul(0.5).add(0.5)).mul(0.85)
      const warm = mix(held, marks.warm.mul(luminance(held)), nearSun).toVar()
      const most = warm.r.mul(warm.r).add(warm.b.mul(warm.b)).div(2).sqrt().mul(green)
      const yellow = vec3(warm.r, warm.g.min(most), warm.b).toVar()
      const burning = exp(away.div(fire.reach).pow(2).negate()).mul(exp(height.div(-fire.height))).mul(marks.fiery)
      const pure = mix(yellow, marks.fire.mul(luminance(yellow)), burning).toVar()
      const [r, g, b] = dust.colour
      // away from the sun thick haze lies pale above the ground
      const haze = mix(vec3(r, g, b), marks.warm, dust.hue).mul(luminance(pure).max(marks.knee.mul(dust.bright)))
      const dusty = mix(pure, haze, exp(height.div(-dust.height)).mul(dust.share).mul(smoothstep(0.7, 1.4, away))).toVar()
      // the last light on the air opposite the sun is pink, above the shadow of the earth
      const pink = belt.colour
      const rosy = exp(height.sub(belt.middle).div(belt.width).pow(2).negate()).mul(smoothstep(0.9, 1.7, away)).mul(marks.rosy)
      const air = mix(dusty, vec3(pink[0], pink[1], pink[2]).mul(luminance(dusty).max(marks.knee.mul(belt.bright))), rosy)
      const around = direction.z.atan(direction.x).toVar()
      const layered = layers.reduce<Node<'float'>>((sum, layer) => sum.add(sin(height.mul(layer.high).add(sin(around.mul(layer.around).add(layer.start)).mul(0.8)).add(layer.start)).mul(layer.share)), float(0))
      const visible = exp(height.div(-0.09)).mul(exp(height.div(-0.01)).oneMinus())
      const light = marks.near.mul(exp(away.div(-glow.size.near))).add(marks.wide.mul(exp(away.div(-glow.size.wide))))
      return mix(clear, air.mul(layered.mul(visible).add(1)).add(light), marks.share)
    },
  }
}

type Marks = Record<'share' | 'knee' | 'fiery' | 'rosy', { value: number }> & Record<'warm' | 'fire' | 'near' | 'wide', { value: Vector3 }>

/** Glow and knee are given in brightnesses of the sky, so they fade with it */
function followSun({ environment: { dimsSky, elevation, overcast, settings }, marks, isMirrored }: { environment: Environment; marks: Marks; isMirrored: boolean }) {
  const { knee, warm, fire, belt, glow } = config.sun.lowSky
  const sky = betweenMarks({ marks: config.sky.lift, at: elevation }) * settings.skyStrength
  const [r, g, b] = passAir({ marks: warm, elevation })
  const { near, wide } = isMirrored ? glow.mirrored : glow.seen
  const shown = betweenMarks({ marks: glow.marks, at: elevation }) * MathUtils.smoothstep(elevation, -4, -1) * (isMirrored ? 1 : betweenMarks({ marks: glow.shown, at: elevation }))
  // mist and fog keep their pale light
  const open = (1 - overcast) * Number(resolveWeather(settings).kind.mist === 0)
  const [red, green, blue] = passAir({ marks: fire.colour, elevation })
  marks.share.value = Math.max(dimsSky, MathUtils.smoothstep(elevation, -6, -1) * (1 - MathUtils.smoothstep(elevation, 9, 14)) * open)
  marks.fiery.value = betweenMarks({ marks: fire.share, at: elevation }) * open
  marks.rosy.value = betweenMarks({ marks: belt.share, at: elevation }) * open
  marks.fire.value.set(red, green, blue).multiplyScalar(betweenMarks({ marks: fire.light, at: elevation }) / (red * 0.2126 + green * 0.7152 + blue * 0.0722))
  marks.knee.value = sky * knee
  marks.warm.value.set(r, g, b).divideScalar(r * 0.2126 + g * 0.7152 + b * 0.0722)
  marks.near.value.set(r, g, b).multiplyScalar(sky * shown * near)
  marks.wide.value.set(r, g, b).multiplyScalar(sky * shown * wide)
}
