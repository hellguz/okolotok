import { float, floor, fract, int, mix, mx_noise_float, smoothstep, texture, time, vec2, vec3 } from 'three/tsl'
import { readFluff } from '../litter/read-fluff'
import { readWater } from '../litter/read-water'
import type { GroundCover } from './cover-ground'
import { standingWater } from './standing-water'
import { whereSeen } from './where-seen'

/** Seconds that a picture of wool drifts before it fades into one that starts anew, and metres across it */
const wool = { drifting: 11, width: 1.3 }

/** Poplar fluff in rafts on standing water, and pollen as a yellow film with rims where the water ends. Call after the water, only where one of the two is above 0 */
export function addFloatingSeeds({ at, ground, environment }: GroundCover) {
  const { fluff, pollen } = environment.uniforms
  const { colour, relief, rough, gloss } = ground
  const { tile } = environment.cover
  whereSeen(standingWater.sub(0.04).max(0), () => {
    const { flow } = readWater({ environment, place: at })
    const water = standingWater.toVar()
    const edge = smoothstep(1, 0.55, water).mul(smoothstep(0.04, 0.3, water)).toVar()
    const bend = mx_noise_float(at.mul(0.7)).toVar()
    // the film is torn into streaks that follow the water
    const streaks = smoothstep(0.1, 0.6, mx_noise_float(vec2(at.x.add(bend.mul(1.4)).mul(1.1), at.y.sub(bend).mul(3.2))).add(bend.mul(0.4)))
    const film = pollen.mul(streaks.mul(0.34).add(edge.mul(0.36)).add(0.05)).mul(smoothstep(0.04, 0.2, water)).toVar()
    const caught = fluff.mul(readFluff({ environment, place: at })).mul(smoothstep(-0.1, 0.5, bend).mul(0.32).add(edge.mul(0.4)).add(0.06)).toVar()
    const raft = float(0).toVar()
    for (const start of [0, 0.5]) {
      const beat = time.div(wool.drifting).add(start).toVar()
      const age = fract(beat)
      const shift = flow.mul(age.sub(0.5)).mul(wool.drifting)
      const picture = texture(tile, at.sub(shift).div(wool.width).add(vec2(0.31, 0.73).mul(floor(beat).mod(64)))).depth(int(0))
      const level = caught.mul(-1.1).add(0.86)
      raft.addAssign(smoothstep(level, level.add(0.3), picture.r.mul(0.7).add(picture.a.mul(0.3))).mul(age.mul(2).sub(1).abs().oneMinus()))
    }
    const share = raft.mul(0.9).clamp().mul(smoothstep(0, 0.02, caught)).toVar()
    colour.assign(mix(mix(colour, vec3(0.42, 0.37, 0.1), film), vec3(0.6, 0.59, 0.55), share))
    rough.assign(mix(mix(rough, float(0.5), film), float(0.9), share))
    gloss.assign(mix(mix(gloss, float(0.5), film), float(0.35), share))
    relief.assign(mix(relief, vec3(0, 1, 0), share))
    standingWater.mulAssign(share.max(film.mul(0.6)).oneMinus())
  })
}
