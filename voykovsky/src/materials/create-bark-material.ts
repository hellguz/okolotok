import { Mesh, MeshStandardNodeMaterial, Vector4, type Node, type NodeFrame } from 'three/webgpu'
import { attribute, cameraViewMatrix, float, Fn, fwidth, If, luminance, max, mix, mx_noise_float, normalMap, normalWorldGeometry, positionGeometry, positionLocal, positionPrevious, positionWorld, smoothstep, texture, uniform, uv, vec2, vec3 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import type { TreeSpecies } from '../trees/tree-species'
import { createPictureSource } from './create-picture-source'
import { rimeColour } from './find-rime'
import { findTreeSnow, whiten } from './find-tree-snow'
import type { TextureSet } from './load-textures'
import { mipBias } from './mip-bias'
import { readScanNormal } from './read-scan-normal'
import { surfaceScans } from './surface-scans'
import { textureScale } from './texture-scale'

/** Where most snow and freezing mist come from */
const windward = vec3(config.trunkSnow.wind[0], 0, config.trunkSnow.wind[1])
const { band, clinging, gaps } = config.trunkSnow
/** How round wood is, one by its radius in metres, where rime begins to like it and where it covers it all around */
const slender = { from: 5, to: 28 }
/** Tufts of rime per metre around a trunk and up it */
const tufts = vec3(52, 38, 52)
/** Blown snow on trunks: how squarely bark faces the wind where it begins and where it is whole, how much its ledges and unevenness fray that, and how much more sticks near the ground, up to a height in metres, and in forks */
const stripe = { from: 0.89, to: 1.1, ledges: 0.55, patches: 0.26, low: 0.05, high: 2.2, fork: 0.4 }
/** Metres of snow on the ground at which single blown patches begin to join to that stripe, and have done so */
const joined = { from: 0.35, to: 0.7 }

/** What differs between species of bark. Every material carries its own in userData.bark and all share the nodes that read it, so that the shader is only written once for all species */
interface Bark { set: TextureSet; /** Brightness of the scan, share of birch marks, most moss, and how much rain darkens it. In a four, so that few values are set for each drawn object */ look: Vector4; /** Strength of the furrows */ relief: number }

/** The first materials of bark, which those of all species are copies of; a forest keeps them while it is planted */
export interface BarkModels { bark?: ReturnType<typeof createModel> }

/** Bark of one species, and what draws it into pictures of whole trees */
export function createBarkMaterial({ set, species: { barkLevel, barkMarks }, environment, models }: { set: TextureSet; species: TreeSpecies; environment: Environment; models: BarkModels }) {
  models.bark ??= createModel({ first: set, environment })
  const { st } = models.bark
  const bark: Bark = { set, look: new Vector4(barkLevel, barkMarks, 0.3 * (1 - barkMarks), 1 - barkMarks * 0.8), relief: 1.9 - barkMarks * 1.5 }
  const [material, picture] = [models.bark.material.clone(), models.bark.picture.clone()]
  material.userData.bark = bark
  picture.userData.bark = bark
  surfaceScans.set(material, () => [{ map: set.color, st }])
  return { material, picture }
}

/** Scanned bark tinted per species; birch gets smooth white bark with dark dashes and a rough black foot. first is the scan of any species */
function createModel({ first, environment }: { first: TextureSet; environment: Environment }) {
  const material = new MeshStandardNodeMaterial()
  const st = uv().div(textureScale.follow({ group: 'bark', size: [1, 1] }))
  const look = uniform(new Vector4()).onObjectUpdate((frame) => readBark(frame).look)
  const scan = readScan({ name: 'color', first, st }).rgb.div(look.x)
  const detail = luminance(scan).pow(1.3).clamp(0.12, 2.4)
  const marks = look.y
  const height = positionGeometry.y
  const base = attribute<'vec4'>('color', 'vec4').rgb.mul(mix(mix(vec3(detail), scan, 0.12), vec3(detail.mul(0.12).add(0.88)), marks))
  const dark = findBirchMarks(marks)
  const { snowCover, wetness, frost } = environment.uniforms
  const moss = smoothstep(1.6, 0, height).mul(look.z).mul(snowCover.mul(-0.8).add(1))
  // rain turns bark nearly black, but runs off the smooth white of birches
  const soaked = mix(float(1), float(0.4), wetness.mul(look.w))
  const bare = mix(mix(base, vec3(0.035, 0.032, 0.03).mul(detail), dark), base.mul(vec3(0.72, 0.92, 0.5)), moss).mul(soaked)
  material.colorNode = bare
  const furrows = normalMap(readScanNormal(readScan({ name: 'normal', first, st })), vec2(uniform(0).onObjectUpdate((frame) => readBark(frame).relief)))
  material.normalNode = furrows
  if (config.weather.hasSnow && config.treeCost.woodHasSnow) {
    const settled = findSettledSnow({ environment, first, detail })
    const snow = config.treeCost.barkBranches ? onlyInSnow({ snow: settled, detail, environment }) : settled
    // near the ground it has the tone of the snow it joins, and its edges are thin and in their own shade
    const joining = smoothstep(clinging + 0.9, 0, height.sub(environment.uniforms.snowDepth))
    const shade = detail.mul(-0.3).add(1).clamp(0.55, 1).mul(joining.mul(-0.46).add(0.94)).mul(smoothstep(0.15, 0.95, snow).mul(0.35).add(0.65))
    material.colorNode = mix(mix(bare, rimeColour, findBarkRime({ frost, detail })), whiten(shade), snow)
    // snow rounds off what it lies on and sees more of the blue sky than the steep bark
    material.normalNode = mix(furrows, cameraViewMatrix.transformDirection(vec3(0, 1, 0)), snow.mul(0.6)).normalize()
  }
  material.roughnessNode = readScan({ name: 'rough', first, st }).r.mul(0.35).add(0.62)
  material.positionNode = stand()
  material.userData.shortcuts = { skipsLamps: config.treeCost.skipsLamps }
  return { material, picture: createPictureSource({ material }), st }
}

/** Reads a scan of the species whose bark is being drawn */
function readScan({ name, first, st }: { name: keyof TextureSet; first: TextureSet; st: Node<'vec2'> }) {
  const scan = texture(first[name], st).bias(mipBias)
  scan.onObjectUpdate((frame) => { scan.value = readBark(frame).set[name] })
  return scan
}

/** Values of the species whose bark is being drawn; asks the mesh for its material, as shadows and the view of all edges draw with one of their own */
function readBark({ object }: NodeFrame): Bark {
  const bark: Bark | undefined = object instanceof Mesh ? object.material.userData.bark : undefined
  if (!bark) throw new Error('A material of bark needs userData.bark')
  return bark
}

/** Dark dashes and scars of birches, whose foot cracks into black furrows when they are old; other trees skip the work */
function findBirchMarks(marks: Node<'float'>) {
  return Fn(() => {
    const dark = float(0).toVar()
    const p = positionGeometry.toVar()
    If(marks.greaterThan(0), () => {
      const lenticels = smoothstep(0.3, 0.45, mx_noise_float(vec3(p.x.mul(9), p.y.mul(42), p.z.mul(9))))
      const scars = smoothstep(0.34, 0.42, mx_noise_float(vec3(p.x.mul(4.5), p.y.mul(11), p.z.mul(4.5)).add(40)))
      const foot = smoothstep(0, 0.5, mx_noise_float(vec3(p.x.mul(16), p.y.mul(2.5), p.z.mul(16))).add(smoothstep(1.5, 0, p.y).mul(0.9)).sub(0.25))
      dark.assign(lenticels.mul(0.55).max(scars.mul(0.95)).max(foot).mul(marks))
    })
    return dark
  })()
}

/** Hoarfrost: a fine uneven bloom on the ridges of the bark, thick to windward and on thin wood, next to nothing on the lee side of a trunk */
function findBarkRime({ frost, detail }: { frost: Node<'float'>; detail: Node<'float'> }) {
  return Fn(() => {
    const rime = float(0).toVar()
    If(frost.greaterThan(0), () => {
      // the normal turns the faster along the surface, the thinner the wood is
      const thin = smoothstep(slender.from, slender.to, fwidth(normalWorldGeometry).length().div(fwidth(positionWorld).length().max(1e-5))).toVar()
      const side = normalWorldGeometry.dot(windward).mul(thin.mul(-0.6).add(1))
      const met = smoothstep(-0.25, 1.1, side.add(normalWorldGeometry.y.mul(0.45)).add(thin.mul(0.7)))
      const at = positionGeometry.mul(tufts).toVar()
      // tufts smaller than a pixel would flicker
      const grain = mx_noise_float(at).mul(smoothstep(1.1, 0.35, fwidth(at).length()))
      const ridges = smoothstep(0.55, 1.6, detail.add(grain.mul(0.7)))
      rime.assign(met.mul(mix(float(0.16), float(1), ridges)).mul(mix(float(0.6), float(0.95), thin)).mul(smoothstep(0.1, 0.8, frost)))
    })
    return rime
  })()
}

/** Snow lies on boughs, is blown onto one narrow stripe of the trunk to windward, which the bark frays broken here and there and wider in forks; loose snow clings to the bark just above the snow on the ground, which hides where the two meet */
function findSettledSnow({ environment, first, detail }: { environment: Environment; first: TextureSet; detail: Node<'float'> }) {
  const { y: height } = positionGeometry
  const patches = mx_noise_float(positionGeometry.mul(vec3(7, 3, 7)))
  const up = normalWorldGeometry.y
  // the roots spread as steeply as a bough, but the wind keeps them clean
  const boughs = smoothstep(0.32, 0.42, up.add(patches.mul(0.12)).add(detail.sub(1).mul(-0.06)).sub(smoothstep(1.1, 0.5, height).mul(0.4)))
  const ledges = readScan({ name: 'normal', first, st: uv() }).y.sub(0.5).mul(1.3).add(detail.oneMinus().mul(0.35))
  const side = normalWorldGeometry.dot(windward)
  const held = smoothstep(stripe.high, 0.2, height).mul(stripe.low).add(up.clamp(0, 0.4).mul(stripe.fork))
  const breaks = height.mul(2.7).add(positionWorld.x).add(positionWorld.z).add(patches.mul(2)).sin().sub(0.6).mul(gaps)
  const single = smoothstep(0.86, 1.08, side.add(ledges.mul(0.7)).add(patches.mul(0.1))).mul(0.8)
  const blown = smoothstep(stripe.from, stripe.to, side.add(ledges.mul(stripe.ledges)).add(patches.mul(stripe.patches)).add(held).add(breaks))
  const { snowCover, snowDepth, wetness } = environment.uniforms
  const above = height.sub(snowDepth.mul(band)).div(snowDepth.min(clinging).add(snowDepth.mul(1.1 - band)).add(0.02))
  // whole where the ground's own snow hides it, then ever fewer crumbs on ledges
  const collar = smoothstep(0, 0.3, above.clamp(0, 2).mul(-1.25).add(0.75).add(ledges.mul(0.9)).add(patches.mul(0.4)).add(side.mul(0.12)))
  // boughs dump their load one by one, but what clings to the trunk stays in one piece
  const join = smoothstep(joined.from, joined.to, snowDepth)
  const loose = max(boughs, single.mul(join.oneMinus())).mul(findTreeSnow({ environment, key: patches.mul(0.8).add(0.5).clamp() }))
  return loose.max(blown.mul(join).mul(findTreeSnow({ environment })).mul(0.85)).max(collar.mul(snowCover).mul(wetness.mul(-0.7).add(1)))
}

/** Bare trees without any snow around skip its noise and its picture; what the bark needs as well is worked out before the branch */
function onlyInSnow({ snow, detail, environment: { uniforms: { branchSnow, snowCover } } }: { snow: Node<'float'>; detail: Node<'float'>; environment: Environment }) {
  return Fn(() => {
    const lying = float(0).toVar()
    detail.toVar()
    normalWorldGeometry.toVar()
    If(branchSnow.add(snowCover).greaterThan(0), () => {
      lying.assign(snow)
    })
    return lying
  })()
}

/** Trees never move, but they change instance slots; keep anti-aliasing from seeing that as motion */
const stand = Fn(() => {
  positionPrevious.assign(positionLocal)
  return positionLocal
})
