import type { Node } from 'three/webgpu'
import place from 'place-data'
import { float, int, max, mix, normalWorldGeometry, smoothstep, texture, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import { writesNormals } from '../rendering/scene-normals'
import { findWater } from '../weather/find-water'
import { findIce } from './find-ice'
import { snowWater, snowWaterMirrors } from './standing-water'
import type { Variable } from './variable'
import { whereSeen } from './where-seen'

interface FrozenPool {
  /** Metres on the map */
  at: Node<'vec2'>
  ground: { colour: Variable<'vec3'>; relief: Variable<'vec3'>; rough: Variable<'float'>; gloss: Variable<'float'> }
  /** Share of level snow at this place on which water can stand */
  share: Node<'float'>
  /** 1 where feet have pressed the snow, which holds more water than that of lawns */
  walked: Node<'float'>
  /** The picture of drifts */
  broad: Node<'vec4'>
  environment: Environment
}

/** Metres across the three pictures of hollows that shape the shores, without the 23 metres of the drifts */
const tiles = { bays: 6.7, dents: 1.7 }
/** Height of the snow up to which water stands on lawns and on walks, as a share of its unevenness, and how much a hollow of the ground lowers it */
const level = { lawn: place.ground.lawnPools ?? 0.38, walked: 0.4, hollow: 0.16 }
/** Metres of water for that unevenness */
const steepness = 0.34
/** Metres above the water up to which the snow has drunk of it, and up to which it is mush */
const drinks = { soaked: 0.016, mush: 0.005 }
/** Soaked snow lets light in and turns blue; mush is glassy and grey */
const [soakedTone, mushColour] = [vec3(0.74, 0.825, 0.9), vec3(0.4, 0.5, 0.58)]
/** Meltwater over blue ice, shallow and deep, and over walks, where the dark stone below shows a little */
const [shallowColour, deepColour, walkColour] = [vec3(0.23, 0.32, 0.375), vec3(0.095, 0.145, 0.172), vec3(0.075, 0.113, 0.136)]
/** Clear ice, and the frosted one of rims and cracks */
const [clearIce, whiteIce] = [vec3(0.17, 0.235, 0.28), vec3(0.66, 0.72, 0.775)]
/** Snow that the wind has strewn on the ice */
const dustColour = vec3(0.8, 0.83, 0.87)

/** Meltwater that stood in the hollows of snow when the frost came back: clear in the middle, ice from the rim inwards, and a soaked blue edge. Only snow, puddles and ice together bring it */
export function freezeSnowPools({ at, ground: { colour, relief, rough, gloss }, share, walked, broad, environment }: FrozenPool) {
  const { puddles, ice, snowCover } = environment.uniforms
  const amount = smoothstep(0.1, 0.45, puddles).mul(smoothstep(0, 0.12, ice)).mul(snowCover).toVar()
  whereSeen(amount.mul(share), () => {
    const { tile } = environment.cover
    const bays = texture(tile, at.yx.div(tiles.bays)).depth(int(0)).toVar()
    const dents = texture(tile, at.div(tiles.dents)).depth(int(0)).toVar()
    const { high } = findWater({ environment, at, isRoad: float(1) })
    const hollow = smoothstep(0.03, -0.05, high)
    const bed = broad.r.mul(0.52).add(bays.r.mul(0.36)).add(dents.r.mul(0.12)).sub(hollow.mul(level.hollow))
    const isLevel = smoothstep(0.955, 0.99, normalWorldGeometry.y).mul(amount).mul(share)
    const depth = mix(float(level.lawn), float(level.walked), walked).sub(bed).mul(steepness).sub(isLevel.oneMinus().mul(0.08)).toVar()
    const soaked = smoothstep(-drinks.soaked, 0, depth).toVar()
    whereSeen(soaked, () => {
      colour.mulAssign(mix(vec3(1), soakedTone, soaked))
      const mush = smoothstep(-drinks.mush, 0, depth).toVar()
      colour.assign(mix(colour, mushColour.mul(dents.a.mul(0.5).add(0.75)), mush.mul(0.6)))
      rough.assign(mix(rough, float(0.36), soaked.mul(0.75)))
      // the snow leans down to its water
      const lean = broad.gb.sub(0.5).mul(0.3).add(bays.gb.sub(0.5).mul(0.7))
      relief.addAssign(vec3(lean.x, 0, lean.y).mul(soaked).mul(mush.oneMinus()))
      const water = smoothstep(-0.001, 0.0035, depth).toVar()
      whereSeen(water, () => {
        const frozen = (writesNormals() ? findIce({ environment, at, depth }) : freezePlainly({ ice, depth, bays, dents })).toVar()
        const dust = frozen.x.mul(smoothstep(0.53, 0.68, bays.a.mul(0.78).add(dents.a.mul(0.22)))).mul(0.75).toVar()
        const clear = mix(mix(shallowColour, walkColour.mul(2), walked.mul(0.6)), mix(deepColour, walkColour, walked), smoothstep(0, 0.055, depth)).mul(bays.a.mul(0.35).add(0.82)).toVar()
        const frosted = max(frozen.y, smoothstep(0.014, 0, depth).mul(0.7)).toVar()
        const icy = mix(clear.mul(0.75).add(clearIce.mul(0.35)), whiteIce, frosted.mul(0.8))
        const seen = mix(mix(clear, icy, frozen.x), dustColour, dust)
        colour.assign(mix(colour, seen, water))
        relief.assign(mix(relief, vec3(frozen.z.mul(frozen.x), 1, frozen.w.mul(frozen.x)), water.mul(dust.mul(-0.5).add(1))))
        rough.assign(mix(rough, mix(mix(float(0.06), mix(float(0.13), float(0.42), frosted), frozen.x), float(0.85), dust), water))
        gloss.assign(mix(gloss, float(0.8), water))
        snowWater.assign(water)
        snowWaterMirrors.assign(mix(float(1), mix(float(0.85), float(0.3), frosted), frozen.x).mul(dust.oneMinus()))
      })
    })
  })
}

/** The ice of phones: frozen rims with pale patches, without cracks and bubbles; see find-ice.ts */
function freezePlainly({ ice, depth, bays, dents }: { ice: Node<'float'>; depth: Node<'float'>; bays: Node<'vec4'>; dents: Node<'vec4'> }) {
  const reached = ice.mul(0.085).add(dents.r.sub(0.5).mul(0.012)).add(smoothstep(0.85, 1, ice))
  const white = smoothstep(0.028, 0.004, depth).mul(bays.r.mul(0.5).add(0.3))
  return vec4(smoothstep(reached, reached.sub(0.006), depth), white, bays.gb.sub(0.5).mul(0.06))
}
