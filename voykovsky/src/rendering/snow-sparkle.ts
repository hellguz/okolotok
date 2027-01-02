import type { Node, PerspectiveCamera, TextureNode } from 'three/webgpu'
import { exp2, float, floor, Fn, fract, getViewPosition, hash, If, log2, luminance, max, mix, mod, screenSize, smoothstep, step, uniform, uv, vec2, vec3, vec4 } from 'three/tsl'
import type { Environment } from '../environment/environment'
import type { DeckRoad } from '../materials/find-deck-road'
import { readShelter } from '../weather/read-shelter'

/** Pixels between two possible sparks, the share of crystals that do not mirror the sun into the eye, and how bright those are that do: against the sun, and against snow under a lamp */
const spacing = 4
const rare = 0.945
const strength = { sun: 14, lamp: 8 }
/** Flat crystals are prisms: like sun dogs they throw one pure colour into the eye, most of them 22 to 45 degrees beside the sun. Cosines of the angles at which they begin, are most and thin out again; their share there and elsewhere; how bright they are, and how much brighter than the snow around them at least */
const prisms = { from: 0.2, most: 0.72, near: 0.985, share: 0.42, elsewhere: 0.16, underLamps: 0.2, strength: 0.35, outshines: 1.8 }
/** How fast a crystal flares up and goes out as the viewer moves */
const turning = vec3(3.1, 5.7, 4.3)
/** The same for hoar frost, whose crystals are small and stand apart: how far away they still show, and how strong */
const rimy = { farthest: 9, sun: 1.6 }
/** Flare of a crystal that glows fully, and how steeply the glow falls off below: hundreds only prick, a rare one blazes. With even halos the snow looks spotted */
const glints = { full: 2.2, falloff: 2.2 }
/** Metres up to which single crystals show */
const farthest = 64
/** Share of the crystals that is left on snow pressed by feet and wheels, and how much rarer they are where the snow does not lean towards the mirrored sun */
const [pressed, turnedAway] = [0.45, 0.25]
/** Metres that sunlight creeps through snow into the shade, its colour on the way, how much arrives, and how much brighter snow gets towards the sun */
const creep = { reach: 0.1, colour: vec3(1, 0.93, 0.87), share: 0.42, towards: 0.06 }

/** Crystals that flash in the sun and under street lamps. Added to the finished sharp picture, because anti-aliasing would average them away; the idea of cells that keep their size in pixels is from Wang and Bowles, glints on snow. Wet snow has no crystals left */
export function addSnowSparkle({ picture, depth, normal, camera, environment, deckRoad }: { deckRoad: DeckRoad | undefined; picture: Node<'vec4'>; depth: TextureNode; normal: TextureNode; camera: PerspectiveCamera; environment: Environment }) {
  const { snowAge, snowCover, frost, slush, sunLight, sunDirection, lamps } = environment.uniforms
  const toView = uniform(camera.projectionMatrixInverse)
  const toWorld = uniform(camera.matrixWorld)
  const eye = uniform(camera.position)
  const tall = uniform(0).onRenderUpdate(() => 2 * Math.tan((camera.fov * Math.PI) / 360))
  const wide = uniform(0).onRenderUpdate(() => 2 * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect)
  const exposure = uniform(1).onRenderUpdate(({ renderer }) => renderer?.toneMappingExposure ?? 1)
  // pixels of the screen, not of the page: on a phone those are three times as wide
  const pixel = tall.div(screenSize.y)
  return Fn(() => {
    // alpha tells the glow of the picture how much of a pixel is a glint
    const seen = vec4(picture.rgb, 0).toVar()
    const start = luminance(picture.rgb).toVar()
    const sun = luminance(vec3(sunLight)).toVar()
    If(snowCover.greaterThan(0).and(sun.greaterThan(0.4)), () => {
      const surface = normal.sample(uv()).toVar()
      const view = getViewPosition(uv(), depth.sample(uv()).r, toView).toVar()
      const distance = view.length().toVar()
      // share of sunlight that level ground in the open gets, which is small under a low sun
      const direct = sun.mul(max(vec3(sunDirection).y, 0.02)).div(Math.PI)
      const open = direct.div(direct.add(0.5))
      // only snow is this bright for the light it gets
      const isSnow = smoothstep(0.24, 0.38, start.mul(Math.PI).div(sun.mul(max(vec3(sunDirection).y, 0.12)))).mul(smoothstep(0.2, 0.6, surface.a.div(open))).mul(smoothstep(0.15, 0.45, toWorld.mul(vec4(surface.xyz, 0)).y))
      const level = max(vec3(sunDirection).y, 0.12)
      const isLoose = float(0).toVar()
      const brightness = start.mul(Math.PI).div(sun.mul(level)).toVar()
      const isNear = smoothstep(0.1, 0.2, brightness).mul(smoothstep(0.6, 0.85, toWorld.mul(vec4(surface.xyz, 0)).y)).mul(smoothstep(64, 32, distance)).toVar()
      If(isNear.greaterThan(0.01), () => {
        const place = toWorld.mul(vec4(view, 1)).xyz.toVar()
        // asphalt shines through where wheels run
        isLoose.assign(isBesideWays({ environment, place, deckRoad }).select(1, 0))
        const isWhite = isNear.mul(isLoose).toVar()
        const reach = vec2(creep.reach).div(distance.mul(vec2(wide, tall))).min(0.03).toVar()
        const around = [[1, 0.35], [-1, -0.35], [0.4, -0.6], [-0.4, 0.6]].map(([x, y]) => normal.sample(uv().add(reach.mul(vec2(x, y)))).a)
        const light = around.reduce<Node<'float'>>((sum, one) => sum.add(one.mul(0.25)), float(0)).div(open).min(1)
        // the share of sunlight is noisy, the finished picture is not
        const own = smoothstep(0.45, 0.95, brightness)
        const facing = toWorld.mul(vec4(view.normalize(), 0)).xyz.dot(vec3(sunDirection)).max(0).pow(4)
        const arrived = max(light.sub(own), 0).mul(creep.share).add(own.mul(facing).mul(creep.towards))
        seen.assign(vec4(seen.rgb.add(vec3(sunLight).mul(creep.colour).mul(level).div(Math.PI).mul(arrived).mul(isWhite)), seen.a))
      })
      If(isSnow.greaterThan(0.01).and(distance.lessThan(farthest)), () => {
        const place = toWorld.mul(vec4(view, 1)).xyz.toVar()
        const towards = eye.sub(place).normalize().toVar()
        const beside = towards.negate().dot(vec3(sunDirection)).toVar()
        const facing = beside.max(0).pow(3)
        const isPrismatic = smoothstep(prisms.from, prisms.most, beside).mul(smoothstep(1, prisms.near, beside).mul(0.6).add(0.4)).toVar()
        const mirror = towards.add(vec3(sunDirection)).normalize().toVar()
        // crystals lie along the snow, so slopes that lean towards the mirrored sun glitter and the others hardly do
        const leans = smoothstep(0.7, 0.98, toWorld.mul(vec4(surface.xyz, 0)).xyz.dot(mirror)).mul(1 - turnedAway).add(turnedAway)
        const firm = mix(float(pressed), float(1), isLoose)
        // old snow has lost its flat crystals
        const isFresh = snowAge.mul(0.6).oneMinus().mul(isSnow).mul(firm).mul(leans).mul(slush.oneMinus()).mul(smoothstep(farthest, 12, distance)).toVar()
        const spark = findSpark({ place, spread: distance.mul(pixel), mirror, coloured: mix(float(prisms.elsewhere), float(prisms.share), isPrismatic) }).toVar()
        seen.assign(vec4(seen.rgb.add(mix(vec3(sunLight), vec3(sun), 0.6).mul(spark.w).mul(isFresh).mul(facing.mul(1.6).add(0.7)).mul(strength.sun)), glintOf(spark.mul(isFresh))))
        // a colour takes the place of the white around it, or it would only be a paler white
        const most = spark.x.max(spark.y).max(spark.z).toVar()
        const hides = most.mul(isFresh).mul(3).clamp()
        const pure = spark.xyz.div(most.max(0.0001)).mul(0.8).add(0.2).toVar()
        // blue is dark to the eye: every colour has to outshine the snow, or it looks like a speck of dirt
        const lit = max(sun.mul(isPrismatic.add(0.5)).mul(prisms.strength), start.mul(prisms.outshines).div(luminance(pure)))
        seen.assign(vec4(mix(seen.rgb, pure.mul(lit), hides), seen.a))
      })
    })
    If(frost.greaterThan(0.1).and(snowCover.lessThan(0.5)).and(sun.greaterThan(0.4)), () => {
      const surface = normal.sample(uv()).toVar()
      const view = getViewPosition(uv(), depth.sample(uv()).r, toView).toVar()
      const distance = view.length().toVar()
      const level = max(vec3(sunDirection).y, 0.12)
      // half white things in the sun: grass and leaves with rime on them
      const isRimy = smoothstep(0.16, 0.34, start.mul(Math.PI).div(sun.mul(level))).mul(smoothstep(0.5, 0.8, toWorld.mul(vec4(surface.xyz, 0)).y)).mul(surface.a).mul(smoothstep(rimy.farthest, rimy.farthest / 3, distance)).toVar()
      If(isRimy.greaterThan(0.01), () => {
        const place = toWorld.mul(vec4(view, 1)).xyz.toVar()
        const towards = eye.sub(place).normalize().toVar()
        const spark = whiten(findSpark({ place, spread: distance.mul(pixel), mirror: towards.add(vec3(sunDirection)).normalize(), coloured: float(prisms.elsewhere) }).toVar())
        // smooth ice and wet asphalt on roads and in yards are as bright, but have no crystals
        const isLoose = isBesideWays({ environment, place, deckRoad }).select(1, 0)
        seen.assign(vec4(seen.rgb.add(mix(vec3(sunLight), vec3(sun), 0.6).mul(spark).mul(isRimy).mul(isLoose).mul(frost).mul(snowCover.mul(2).oneMinus()).mul(rimy.sun)), glintOf(vec4(spark.mul(isRimy).mul(isLoose), 0)).mul(0.5)))
      })
    })
    // no lamp is known here, so a crystal shines as much as the snow around it is lit
    If(snowCover.greaterThan(0).and(sun.lessThanEqual(0.4)).and(float(lamps).greaterThan(0)), () => {
      const view = getViewPosition(uv(), depth.sample(uv()).r, toView).toVar()
      const distance = view.length().toVar()
      const level = smoothstep(0.7, 0.9, toWorld.mul(vec4(normal.sample(uv()).xyz, 0)).y).mul(smoothstep(farthest, 6, distance)).toVar()
      If(level.greaterThan(0.01), () => {
        const place = toWorld.mul(vec4(view, 1)).xyz.toVar()
        const spark = whiten(findSpark({ place, spread: distance.mul(pixel), mirror: eye.sub(place).normalize(), coloured: float(prisms.underLamps) }).toVar())
        seen.assign(vec4(seen.rgb.mul(spark.mul(level).mul(isBesideWays({ environment, place, deckRoad }).select(1, 0)).mul(float(snowCover)).mul(slush.oneMinus()).mul(strength.lamp).add(1)), glintOf(vec4(spark.mul(level).mul(snowCover).mul(slush.oneMinus()), 0)).mul(smoothstep(0.1, 1, start.mul(exposure))).mul(0.5)))
      })
    })
    return seen
  })()
}

/** How much a crystal glows */
function glintOf(spark: Node<'vec4'>) {
  return max(spark.x, spark.y, spark.z, spark.w).div(glints.full).clamp().pow(glints.falloff)
}

/** White glints and coloured light in one vector, for places where the colours only tint the light around them */
function whiten(spark: Node<'vec4'>) {
  return spark.xyz.add(spark.w)
}

/** Crystals lie still on the ground. From afar only every second one shows, then every fourth, and each set fades into the next. Colours are in xyz, white glints in w; coloured is the share of crystals that act as prisms */
function findSpark({ place, spread, mirror, coloured }: { place: Node<'vec3'>; spread: Node<'float'>; mirror: Node<'vec3'>; coloured: Node<'float'> }) {
  const scale = log2(spread.mul(spacing)).toVar()
  const next = fract(scale)
  const turned = mirror.dot(turning).toVar()
  return sparkOf({ place, size: exp2(floor(scale)), turned, coloured }).mul(next.oneMinus()).add(sparkOf({ place, size: exp2(floor(scale).add(1)), turned, coloured }).mul(next))
}

/** Every crystal faces its own way, so it lights up only from some places. A few are large, and none lies in line with others */
function sparkOf({ place, size, turned, coloured }: { place: Node<'vec3'>; size: Node<'float'>; turned: Node<'float'>; coloured: Node<'float'> }) {
  const at = place.xz.div(size).toVar()
  const cell = floor(at)
  const key = mod(cell.x, 1024).add(mod(cell.y, 1024).mul(1024)).toVar()
  const turn = fract(hash(key).add(turned)).toVar()
  const [aside, down, kind] = [hash(key.add(1048576)).toVar(), hash(key.add(2097152)).toVar(), hash(key.add(3145728)).toVar()]
  const large = fract(aside.mul(17).add(down.mul(31))).pow(4).toVar()
  const bright = large.mul(2.1).add(0.4)
  const flare = smoothstep(rare, 1, turn).pow(3).mul(bright).mul(smoothstep(large.mul(0.1).add(0.2), 0.05, fract(at).sub(vec2(aside, down).mul(0.3).add(0.35)).length())).toVar()
  const isPrism = step(kind, coloured)
  // the rainbow is so wide where it meets the eye that only one colour of it enters, the next one a step further
  const colour = spectrum(fract(turn.sub(rare).div(1 - rare).mul(0.5).add(kind.mul(37))))
  return vec4(colour.mul(flare).mul(isPrism), flare.mul(isPrism.oneMinus()))
}

/** Pure colours from red at 0 over yellow, green and blue to violet at 1 */
function spectrum(at: Node<'float'>) {
  const hue = at.mul(4.7)
  return mod(vec3(hue, hue.add(4), hue.add(2)), 6).sub(3).abs().sub(1).clamp().mul(0.94).add(0.06)
}

/** Whether no car drives over a place: wheels leave no loose snow that could sparkle. The map only knows the street below the bridge of the avenue, where the road counts from edge to edge */
function isBesideWays({ environment, place, deckRoad }: { deckRoad: DeckRoad | undefined; environment: Environment; place: Node<'vec3'> }) {
  const ways = readShelter({ environment, place }).gba.toVar()
  const isBeside = ways.x.max(ways.y).max(ways.z).lessThan(0.02)
  if (!deckRoad) return isBeside
  const across = place.xz.dot(vec2(...deckRoad.across))
  const isOnDeck = place.z.greaterThan(deckRoad.from).and(place.y.greaterThan(deckRoad.above))
  return isOnDeck.select(across.lessThan(deckRoad.edges[0]).or(across.greaterThan(deckRoad.edges[1])), isBeside)
}
