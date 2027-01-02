import type { Node, PerspectiveCamera, TextureNode } from 'three/webgpu'
import { Break, float, Fn, fract, getScreenPosition, getViewPosition, If, interleavedGradientNoise, Loop, max, min, mix, pmremTexture, reflect, screenCoordinate, smoothstep, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import { mirrorStrength } from '../materials/mirror-scene'
import type { Environment } from '../environment/environment'
import { readShelter } from '../weather/read-shelter'
import { shelterBase } from '../weather/shelter-size'
import type { PondMirror } from '../world/water/pond-mirror'
import type { Lighting } from './lighting'

/** Steps along a mirrored ray, then halvings that find the exact place, and metres after which it only looks at the sky */
const march = { steps: 22, halvings: 4, far: 160 }
/** Metres behind a surface within which a ray still hits it, near and per metre of distance */
const thickness = { near: 0.35, share: 0.06 }
/** From this depth on the picture shows the sky */
const skyFrom = 900
/** How far a film of rain on asphalt smears what it mirrors, as a share of the length of the ray: upwards and to the sides */
const smear = { up: 0.35, aside: 0.05 }
/** Most slope of the wet stones in such a film: every ray meets another one, and the average over frames blurs them */
const grain = 0.09
/** What each frame adds to the two slopes of a stone and to the first step of a ray where frames are averaged over time. Three different numbers: with the same one the difference of the slopes stands still and shows as a hatch */
const paces = [0.8191725134, 0.6710436067, 0.5497004779]
/** Metres at which houses that hide the mirrored sky are looked up, and what their shaded walls send on of its light */
const houses = { steps: [6, 16, 36], colour: vec3(0.3, 0.28, 0.24) }

interface Source { colour: TextureNode; depth: TextureNode; normal: TextureNode; light: Node<'float'>; camera: PerspectiveCamera; environment: Environment; lighting: Lighting; /** Pictures of what stands around the ponds */ ponds?: PondMirror[] }
interface Projection { toView: Node<'mat4'>; toScreen: Node<'mat4'> }

/** The drawn scene with what its water mirrors: the alpha that mirror-scene.ts leaves tells how much. Follows the ray through the picture itself, and takes sky and dark house walls where the picture ends */
export function mirrorInWater({ colour, depth, normal, light, camera, environment, lighting, ponds = [] }: Source) {
  const projection = { toView: uniform(camera.projectionMatrixInverse), toScreen: uniform(camera.projectionMatrix) }
  const toWorld = uniform(camera.matrixWorld)
  const fromWorld = uniform(camera.matrixWorldInverse)
  const shifts = paces.map((pace) => uniform(0).onFrameUpdate(({ frameId }) => (config.picture.smoothing === 'temporal' ? (frameId * pace) % 1 : 0)))
  return Fn(() => {
    const drawn = colour.sample(uv()).toVar()
    const seen = drawn.rgb.mul(light).toVar()
    const strength = drawn.a.oneMinus().toVar()
    If(strength.greaterThan(0.004), () => {
      const place = getViewPosition(uv(), depth.sample(uv()).r, projection.toView).toVar()
      const facing = normal.sample(uv()).xyz.normalize().toVar()
      const towards = place.normalize().toVar()
      const up = fromWorld.mul(vec4(0, 1, 0, 0)).xyz.toVar()
      const share = strength.div(mirrorStrength(facing.dot(towards).negate().clamp())).clamp()
      const blur = smoothstep(0.92, 0.55, share).toVar()
      const pixel = screenCoordinate.xy.toVar()
      const [across, along, first] = [pixel, pixel.yx.add(47), pixel.add(19)].map((spot, i) => fract(interleavedGradientNoise(spot).add(shifts[i])))
      const stone = vec2(across, along).mul(2).sub(1).mul(blur).mul(grain).toVar()
      const ahead = up.cross(vec3(1, 0, 0))
      const mirrored = reflect(towards, facing.add(vec3(stone.x, 0, 0)).add(ahead.mul(stone.y)).normalize()).toVar()
      // a wave seen at a flat angle would send the ray into the ground
      const course = mirrored.add(up.mul(max(float(0.015).sub(mirrored.dot(up)), 0))).normalize().toVar()
      const found = followRay({ colour, depth, place, course, up, blur, first, projection }).toVar()
      If(found.a.lessThan(0.99), () => {
        const [from, way] = [toWorld.mul(vec4(place, 1)).xyz.toVar(), toWorld.mul(vec4(course, 0)).xyz.toVar()]
        const around = ponds.reduce<Node<'vec3'>>((other, pond) => mix(other, pond.read({ from, course: way, blur }), pond.covers(from)), lookAround({ from, course: way, blur, environment, lighting }))
        found.assign(vec4(mix(around, found.rgb, found.a), 1))
      })
      // one glaring pixel must not flicker over a whole puddle
      const streaks = texture(lighting.streaks.texture, uv()).rgb.mul(mix(float(0.5), float(1), blur))
      seen.addAssign(min(found.rgb.add(streaks), vec3(60)).mul(strength))
    })
    return vec4(seen, 1)
  })()
}

/** Colour that a ray meets within the picture; alpha is how sure that is */
function followRay({ colour, depth, place, course, up, blur, first, projection }: { colour: TextureNode; depth: TextureNode; place: Node<'vec3'>; course: Node<'vec3'>; up: Node<'vec3'>; blur: Node<'float'>; first: Node<'float'>; projection: Projection }) {
  return Fn(() => {
    // a ray that comes back towards the eye ends before it
    const long = course.z.greaterThan(0.001).select(place.z.negate().sub(0.12).div(course.z.max(0.001)), march.far).min(march.far).toVar()
    const start = getScreenPosition(place, projection.toScreen).toVar()
    const end = getScreenPosition(place.add(course.mul(long)), projection.toScreen).toVar()
    const path = end.sub(start).toVar()
    // only the part of the path inside the picture is worth steps
    const inside = min(toEdge({ from: start.x, by: path.x }), toEdge({ from: start.y, by: path.y })).min(1).toVar()
    const [near, far] = [float(1).div(place.z).toVar(), float(1).div(place.z.add(course.z.mul(long))).toVar()]
    const [before, now] = [float(0).toVar(), float(0).toVar()]
    const isHit = float(0).toVar()
    const noise = first.toVar()
    Loop(march.steps, ({ i }) => {
      const part = float(i).add(noise).add(0.35).div(march.steps + 0.35).min(1)
      now.assign(part.mul(part).mul(0.6).add(part.mul(0.4)).mul(inside))
      const ray = float(1).div(mix(near, far, now)).toVar()
      const behind = readDepth({ depth, at: start.add(path.mul(now)), projection }).sub(ray).toVar()
      const last = float(1).div(mix(near, far, before))
      const thick = ray.sub(last).abs().mul(1.2).add(thickness.near).add(ray.abs().mul(thickness.share))
      If(behind.greaterThan(0.02).and(behind.lessThan(thick)), () => {
        isHit.assign(1)
        Loop(march.halvings, () => {
          const middle = before.add(now).mul(0.5).toVar()
          const isBehind = readDepth({ depth, at: start.add(path.mul(middle)), projection }).greaterThan(float(1).div(mix(near, far, middle)))
          now.assign(isBehind.select(middle, now))
          before.assign(isBehind.select(before, middle))
        })
        Break()
      }).Else(() => { before.assign(now) })
    })
    // without a hit the picture may still show the piece of sky that the ray flies to
    const infinite = getScreenPosition(course.mul(1000), projection.toScreen)
    const isAhead = course.z.lessThan(-0.01)
    const at = isHit.greaterThan(0.5).select(start.add(path.mul(now)), isAhead.select(infinite, vec2(-1))).toVar()
    const isSky = readDepth({ depth, at: at.clamp(0.001, 0.999), projection }).lessThan(-skyFrom).select(1, 0)
    const edges = smoothstep(0, 0.06, at.x).mul(smoothstep(1, 0.94, at.x)).mul(smoothstep(0, 0.08, at.y)).mul(smoothstep(1, 0.96, at.y))
    const sure = edges.mul(max(isHit, isSky)).toVar()
    const result = vec4(0).toVar()
    If(sure.greaterThan(0), () => {
      const upwards = getScreenPosition(place.add(up), projection.toScreen).sub(start).normalize().toVar()
      const reach = at.sub(start).length().mul(blur).toVar()
      const aside = vec2(upwards.y.negate(), upwards.x)
      const sum = [-1, -0.5, 0, 0.5, 1].map((shift, index) => {
        const moved = upwards.mul(noise.sub(0.5).mul(0.5).add(shift).mul(smear.up)).add(aside.mul(((index * 2) % 5 - 2) / 2 * smear.aside))
        return min(colour.sample(at.add(moved.mul(reach)).clamp(0.001, 0.999)).rgb, vec3(60))
      }).reduce<Node<'vec3'>>((all, one) => all.add(one), vec3(0))
      result.assign(vec4(sum.div(5), sure))
    })
    return result
  })()
}

/** Share of a path at which one coordinate leaves the picture */
function toEdge({ from, by }: { from: Node<'float'>; by: Node<'float'> }) {
  return by.greaterThan(0).select(float(1).sub(from), from).div(by.abs().max(0.00001))
}

/** Depth of the drawn scene in the space of the camera, below 0 */
function readDepth({ depth, at, projection }: { depth: TextureNode; at: Node<'vec2'>; projection: Projection }) {
  return getViewPosition(at, depth.sample(at).r, projection.toView).z
}

/** What lies outside the picture: the sky, or a shaded wall where the map of heights has a house in the way */
function lookAround({ from, course, blur, environment, lighting }: { from: Node<'vec3'>; course: Node<'vec3'>; blur: Node<'float'>; environment: Environment; lighting: Lighting }) {
  const start = from.toVar()
  const way = course.toVar()
  const hidden = houses.steps.map((step) => {
    const place = start.add(way.mul(step))
    return smoothstep(-0.3, 1.2, readShelter({ environment, place }).r.sub(shelterBase).sub(place.y))
  }).reduce<Node<'float'>>((most, one) => max(most, one), float(0))
  const around = lighting.reflection.texture
  const sky = pmremTexture(around, way, blur.mul(0.3))
  const walls = pmremTexture(around, vec3(way.x.negate(), 0.35, way.z.negate()).normalize(), float(1)).mul(houses.colour)
  return mix(sky, walls, hidden)
}
