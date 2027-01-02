import type { Node } from 'three/webgpu'
import { float, mix, positionView, smoothstep, vec2, vec3 } from 'three/tsl'
import type { GroundArrays } from './load-ground-arrays'
import type { GroundNoise } from './read-ground-noise'
import { sampleGroundLayer } from './sample-ground-layer'

const greyStone = vec3(0.158, 0.15, 0.147)
const redStone = vec3(0.196, 0.15, 0.137)
const darkBand = vec3(0.105, 0.1, 0.098)
const paleLichen = vec3(0.235, 0.24, 0.222)
const darkLichen = vec3(0.066, 0.066, 0.06)
const mossColour = vec3(0.05, 0.056, 0.022)
const needleColour = vec3(0.125, 0.085, 0.05)
/** Metres between the two places whose heights give the slope of the stone */
const reach = 0.03

/** Granite that the ice has rounded: grey and red stone with darker bands, cracks, lichen, and moss and needles in its hollows and along its edge; inside is the mask of the hard ground, .5 on the outline */
export function sampleBareRock({ arrays, at, inside, noise }: { arrays: GroundArrays; at: Node<'vec2'>; inside: Node<'float'>; noise: GroundNoise }) {
  const near = smoothstep(45, 12, positionView.length()).toVar()
  const wide = noise(at.mul(0.31).add(7), 0.31).toVar()
  const middle = noise(at.mul(1.3).add(3), 1.3).toVar()
  const small = noise(at.mul(5.3).add(11), 5.3).toVar()
  const grain = sampleGroundLayer({ arrays, name: 'asphalt', turn: 0.4 })
  const bend = vec2(middle, wide).mul(0.22)
  const band = noise(turn(at.add(bend), 0.7).mul(vec2(0.35, 3.1)), 3.1).toVar()
  const cracks = max3(findCrack({ at: at.add(bend), angle: 0.5, pitch: 0.42, noise }), findCrack({ at: at.add(bend), angle: 1.9, pitch: 0.33, noise }), findCrack({ at: at.add(bend.mul(1.6)), angle: 2.7, pitch: 0.9, noise }).mul(0.6)).toVar()
  const rise = (offset: Node<'vec2'>) => noise(at.add(offset).mul(2.1).add(5), 2.1).mul(0.06).add(noise(at.add(offset).mul(6.5), 6.5).mul(0.014))
  const here = rise(vec2(0, 0)).toVar()
  const slope = vec2(rise(vec2(reach, 0)).sub(here), rise(vec2(0, reach)).sub(here)).div(reach).toVar()
  const stone = mix(greyStone, redStone, smoothstep(-0.25, 0.45, wide.add(small.mul(0.25))))
  const banded = mix(stone, darkBand, smoothstep(0.12, 0.5, band).mul(0.5))
  const speckled = banded.mul(grain.detail.mul(0.75).add(0.3)).mul(small.mul(0.16).add(1))
  const pale = smoothstep(0.16, 0.3, small.add(middle.mul(0.35)))
  const dark = smoothstep(0.2, 0.42, noise(at.mul(2.7).add(31), 2.7).sub(small.mul(0.3)))
  const grown = mix(mix(speckled, darkLichen, dark.mul(0.34)), paleLichen.mul(grain.detail.mul(0.4).add(0.6)), pale.mul(0.3))
  const edge = smoothstep(0.95, 0.5, inside)
  const hollow = here.mul(-7).add(cracks.mul(0.34)).add(edge.mul(0.75)).add(small.mul(0.2)).add(wide.mul(0.3)).toVar()
  const moss = smoothstep(0.42, 0.6, hollow).toVar()
  const needles = smoothstep(0.3, 0.46, hollow.add(band.mul(0.2)))
  const split = grown.mul(cracks.mul(0.72).oneMinus())
  const littered = mix(split, needleColour.mul(grain.detail.mul(0.6).add(0.4)), needles.mul(0.75))
  return {
    colour: mix(littered, mossColour.mul(grain.detail.add(0.35)).mul(small.mul(0.5).add(1)), moss),
    relief: vec3(slope.x.negate(), 1, slope.y.negate()).add(grain.relief.mul(vec3(0.5, 0, 0.5)).mul(near)).normalize(),
    rough: mix(float(0.86), 1, moss),
    height: here.mul(4).add(0.5).sub(cracks.mul(0.4)).clamp(),
  }
}

/** Long dark splits where a stretched noise passes through zero; they end where a wider noise is low */
function findCrack({ at, angle, pitch, noise }: { at: Node<'vec2'>; angle: number; pitch: number; noise: GroundNoise }) {
  const along = turn(at, angle).mul(vec2(pitch * 0.16, pitch))
  const ridge = noise(along.add(angle * 17), pitch).abs()
  const isOpen = smoothstep(-0.12, 0.1, noise(at.mul(0.23).add(angle * 9), 0.23))
  return smoothstep(0.03, 0.006, ridge.div(pitch * 1.6)).mul(isOpen)
}

function turn(at: Node<'vec2'>, angle: number) {
  const [cosine, sine] = [Math.cos(angle), Math.sin(angle)]
  return vec2(at.x.mul(cosine).add(at.y.mul(sine)), at.y.mul(cosine).sub(at.x.mul(sine)))
}

function max3(first: Node<'float'>, second: Node<'float'>, third: Node<'float'>) {
  return first.max(second).max(third)
}
