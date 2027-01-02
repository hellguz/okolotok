import { cameraPosition, float, hash, mix, modelViewProjection, positionWorld, smoothstep, uniform, vec2, vec3, vec4 } from 'three/tsl'
import { BackSide, BoxGeometry, MathUtils, Mesh, NodeMaterial, Vector3, type Node } from 'three/webgpu'
import { config } from '../config'
import { betweenMarks } from '../environment/between-marks'
import type { Environment } from '../environment/environment'
import { passAir } from '../environment/pass-air'
import type { CloudDome } from './cloud-dome'

/** Half the width of the sun in radians, a little more than in nature as the picture shows no glare in the eye, how much larger a low sun is, as it looks to the eye, and how flat the air presses it at the horizon */
const sunSize = 0.0085
const lowSize = 2
const flattened = 0.83
/** How soft the edge of the sun is, as a share of its radius: high up and at the horizon, where the light comes through the most air */
const edge = { high: 0.06, low: 0.42 }
/** Light at the rim of the sun next to that in its middle; a low sun is hardly brighter than the sky, so that a dark rim would show as a ring */
const rimLight = { high: 0.4, low: 0.65 }
/** Places for stars from one side of the sky to the other, how many of them are taken, and the size of a star in radians */
const [starPlaces, takenPlaces, starSize] = [56, 0.07, 0.0011]

/** Later than all that is solid; see-through things have a list of their own that comes after */
const lastOfAll = 20

/** The sky as the dome of clouds shows it, with the sun and the first stars; gain is what snow below adds to clouds and to the glow of the city; update() follows the environment */
export function createSky({ environment, clouds, hasSun, gain = float(1) }: { environment: Environment; clouds: CloudDome; hasSun: boolean; gain?: Node<'float'> }) {
  const direction = positionWorld.sub(cameraPosition).normalize().toVar()
  const seen = clouds.towards(direction, { isMirrored: !hasSun })
  const lights = createLights()
  const plain = seen.rgb.mul(mix(float(1), gain, seen.a.max(environment.uniforms.daylight.oneMinus())))
  const colour = hasSun ? drawLights({ direction, lights, lit: plain, clear: seen.a.oneMinus() }) : plain
  const material = new NodeMaterial()
  material.side = BackSide
  material.depthWrite = false
  material.fog = false
  // as far away as can be; the typings leave out what kind of value this is
  const corner = modelViewProjection as Node<'vec4'>
  material.vertexNode = vec4(corner.xy, corner.w, corner.w)
  material.colorNode = colour
  const mesh = new Mesh(new BoxGeometry(1, 1, 1), material)
  mesh.scale.setScalar(4000)
  // the sky for reflections has an order of its own
  if (hasSun && config.sky.isDrawnLast) mesh.renderOrder = lastOfAll
  return { mesh, colour, update: () => followSun({ environment, lights }) }
}

/** Directions of the sun and of what is above and beside it, its light and that of the stars */
function createLights() {
  return { sun: uniform(new Vector3(0, 1, 0)), above: uniform(new Vector3(1, 0, 0)), beside: uniform(new Vector3(0, 0, 1)), width: uniform(sunSize), height: uniform(sunSize), edge: uniform(edge.high), rim: uniform(rimLight.high), middle: uniform(1 - rimLight.high), sunlight: uniform(new Vector3()), dims: uniform(0), starlight: uniform(0) }
}

type Lights = ReturnType<typeof createLights>

function followSun({ environment, lights }: { environment: Environment; lights: Lights }) {
  const { elevation, settings, sunDirection, dimsSky } = environment
  lights.sun.value.copy(sunDirection)
  lights.beside.value.set(sunDirection.z, 0, -sunDirection.x).normalize()
  lights.above.value.crossVectors(sunDirection, lights.beside.value)
  lights.width.value = sunSize * MathUtils.lerp(lowSize, 1, MathUtils.smoothstep(elevation, 2, 8.2))
  lights.height.value = lights.width.value * MathUtils.lerp(flattened, 1, MathUtils.smoothstep(elevation, 0, 6))
  lights.edge.value = MathUtils.lerp(edge.low, edge.high, MathUtils.smoothstep(elevation, 0, 12))
  lights.rim.value = MathUtils.lerp(rimLight.low, rimLight.high, MathUtils.smoothstep(elevation, 3, 8.2))
  lights.middle.value = 1 - lights.rim.value
  lights.sunlight.value.fromArray(passAir({ marks: config.sun.disc, elevation })).multiplyScalar(settings.sunStrength * betweenMarks({ marks: config.sky.lift, at: elevation }) * MathUtils.smoothstep(elevation, -0.8, -0.2))
  lights.dims.value = dimsSky
  lights.starlight.value = config.sky.stars * MathUtils.smoothstep(-elevation, 5, 12)
}

/** Sun and stars where no cloud hides them; a sun on the horizon stands in front of its own glare, or that would wash out its colour */
function drawLights({ direction, lights, lit, clear }: { direction: Node<'vec3'>; lights: Lights; lit: Node<'vec3'>; clear: Node<'float'> }) {
  const { rim, cover } = drawSun({ direction, lights })
  const extra = lights.sunlight.mul(rim).mul(cover).add(drawStars({ direction, lights }))
  return lit.mul(cover.mul(lights.dims).mul(clear).oneMinus()).add(extra.mul(clear))
}

/** Share of the light of the sun at a place on its disc, which is darker towards its rim, and how far the disc covers the place */
function drawSun({ direction, lights: { sun, above, beside, width, height, edge, rim, middle } }: { direction: Node<'vec3'>; lights: Lights }) {
  const out = vec2(direction.dot(beside).div(width), direction.dot(above).div(height)).length()
  const cover = smoothstep(edge.add(1), edge.oneMinus(), out).mul(smoothstep(0, 0.5, direction.dot(sun))).toVar()
  return { rim: out.pow(2).oneMinus().max(0).sqrt().mul(middle).add(rim), cover }
}

/** A few points of light that fade towards the haze above the horizon; the lamps of the city hide the rest */
function drawStars({ direction, lights: { starlight } }: { direction: Node<'vec3'>; lights: Lights }) {
  const place = direction.mul(starPlaces / 2).add(starPlaces).floor().toVar()
  const seed = place.x.add(place.y.mul(131)).add(place.z.mul(17161)).mul(4).toVar()
  const star = place.add(vec3(hash(seed), hash(seed.add(1)), hash(seed.add(2))).mul(0.4).add(0.3)).sub(starPlaces).normalize()
  const size = hash(seed.add(3)).toVar()
  const isTaken = size.lessThan(takenPlaces).select(float(1), float(0))
  const strength = size.div(takenPlaces).pow(5).mul(0.94).add(0.06)
  return smoothstep(starSize * 1.5, starSize * 0.4, direction.sub(star).length()).mul(isTaken).mul(strength).mul(starlight).mul(smoothstep(0.08, 0.5, direction.y))
}
