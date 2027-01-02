import { Data3DTexture, DataUtils, HalfFloatType, LinearFilter, MathUtils, NodeMaterial, QuadMesh, RedFormat, RenderTarget, RepeatWrapping, RGBAFormat, RGFormat, UnsignedByteType, Vector2, Vector3, type Node, type PixelFormat, type TextureDataType, type TextureNode, type WebGPURenderer } from 'three/webgpu'
import { exp, float, Fn, fract, If, Loop, luminance, mix, screenCoordinate, smoothstep, texture, texture3D, uniform, uniformTexture, uv, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import { betweenMarks } from '../environment/between-marks'
import type { Environment } from '../environment/environment'
import { passAir } from '../environment/pass-air'
import { createLowSky } from './create-low-sky'
import { skyTable } from './sky-table'

/** Longest way through the clouds that is followed, in metres */
const longestPath = 7000
/** Light lost per metre in the thick of a cloud */
const thickness = 0.03
/** Spreads more of the picture over the low sky, where the clouds are small */
const lowSky = 0.6

type Density = (spot: Node<'vec3'>) => Node<'float'>

/** Share of the cover in the emptiest and the fullest regions of the sky: far apart, or clouds of one size would be strewn evenly like popcorn */
const regions = [-1.7, 4.9]
/** Metres of air after which clouds have mostly sunk into the haze */
const hazeDepth = 14000
/** Pixels of the small picture that only reflections use */
const mirrored = 1024
/** Share of the sun that stands in for the places without clouds, and how much cloud outweighs it */
const usual = { reached: 0.6, weight: 0.004 }
/** Red of the sunlight above the clouds from which it is worth finding out how far it gets into them */
const leastSun = 0.012
/** Turns of the three sizes of lumps against each other in radians, or the pattern of the noise would repeat across the sky */
const turns = [0.6, 1.9, 2.6]
/** Thin clouds of ice: kilometres above the ground and from the middle of the earth to it, and degrees of sun between the three places on the way across the sky for which their light is worked out */
const cirrus = { height: 9, earth: 6371, apart: 3 }
/** Share of a low sun that comes through where a closed cover is thin */
const thinCover = 0.65
/** Largest light from around that the picture of the shape can hold */
const mostAround = 2

/**
 * The whole sky as one picture, so it costs one texture read per pixel: air, glow of the city, thin high clouds and cumulus below them.
 * Their shape only changes with the weather and how far the sun gets into them only slowly, so both are kept; colours and glow come on top in one cheap pass.
 */
export class CloudDome {
  private renderer: WebGPURenderer
  private environment: Environment
  /** Light from around on the low clouds, what they let through, how much the high ones hide and how high up in the low ones the light comes from; piece by piece and still with grain */
  private marched: RenderTarget
  private shape: RenderTarget
  private marchedShade: RenderTarget
  private noShade: RenderTarget
  /** The sky, and the one that the reflections being made show */
  private shown: RenderTarget
  private mirrored: RenderTarget
  private marcher: QuadMesh
  private shader: QuadMesh
  private softener: QuadMesh
  private composer: QuadMesh
  private grain: TextureNode<'vec4'>
  /** Width and height by which the softener looks aside */
  private pixel = uniform(new Vector2())
  private shades: TextureNode<'vec4'>[]
  private share = uniform(0)
  private cover = uniform(0)
  private density = uniform(0)
  private ambient = uniform(new Vector3())
  private sunLight = uniform(new Vector3())
  /** Light of the even layer that closes the gaps of an overcast sky, and how closed it is */
  private layer = uniform(new Vector3())
  private closed = uniform(0)
  /** Place of the sun in the table of clear skies, how pure its colours are and what the settings make of its light */
  private sunPlace = uniform(0)
  private purity = uniform(1)
  private lowSky: ReturnType<typeof createLowSky>
  /** Logarithms of the sunlight on high clouds, from the side of the sky away from the sun to the side of the sun, and their light from the sky */
  private onCirrus = [0, 1, 2].map(() => uniform(new Vector3()))
  private aroundCirrus = uniform(new Vector3())
  /** 1 while the sun is high, 0 when it is low and leaves the hearts of the clouds dark; and 1 when it lights them from below */
  private high = uniform(1)
  private fromBelow = uniform(0)
  private noise: Data3DTexture
  private densityAt: Density
  /** Steps through the clouds that marcher and shader were made for */
  private steps = config.clouds.steps

  /** noise comes from createCloudNoise and clearSkies from createSkyTable */
  constructor({ renderer, environment, noise, clearSkies }: { renderer: WebGPURenderer; environment: Environment; noise: Uint8Array<ArrayBuffer>; clearSkies: Float32Array }) {
    this.renderer = renderer
    this.environment = environment
    this.lowSky = createLowSky(environment)
    const { picture } = config.clouds
    this.marched = createPicture({ width: picture, format: RGBAFormat, type: UnsignedByteType })
    this.shape = createPicture({ width: picture, format: RGBAFormat, type: UnsignedByteType })
    this.marchedShade = this.createShade()
    this.noShade = createPicture({ width: 4, format: RGFormat, type: UnsignedByteType })
    this.shown = createPicture({ width: picture, format: RGBAFormat, type: HalfFloatType })
    this.mirrored = createPicture({ width: Math.min(mirrored, picture), format: RGBAFormat, type: HalfFloatType })
    this.grain = texture(this.marched.texture)
    // plain texture nodes that start with the same picture would stay one for ever
    this.shades = [uniformTexture(this.noShade.texture), uniformTexture(this.noShade.texture)]
    this.noise = createNoiseTexture(noise)
    this.densityAt = this.createDensity(this.noise)
    this.marcher = createQuad(this.collectShape({ densityAt: this.densityAt, noise: this.noise }))
    this.shader = createQuad(this.collectSun(this.densityAt))
    this.softener = createQuad(this.soften())
    this.composer = createQuad(this.compose(createSkyTexture(clearSkies)))
  }

  /** Light of the sky in a direction, and how much of it is cloud; isMirrored takes the small picture for reflections */
  towards(direction: Node<'vec3'>, { isMirrored = false } = {}) {
    const turn = direction.z.atan(direction.x).div(Math.PI * 2).add(0.5)
    const height = direction.y.max(0).asin().div(Math.PI / 2).pow(lowSky)
    return texture((isMirrored ? this.mirrored : this.shown).texture, vec2(turn, height)).level(float(0))
  }

  /** Works out the shape of the clouds for the weather, a piece per step */
  *march(): Generator<void> {
    this.followSteps()
    fit({ picture: this.marched, width: config.clouds.picture })
    yield* this.drawPieces({ quad: this.marcher, target: this.marched, pieces: config.change.cloudPieces })
    // only now, so that the sky shows the shape before until the new one is whole
    fit({ picture: this.shape, width: config.clouds.picture })
    this.softenInto({ from: this.marched, to: this.shape })
  }

  /** Works out how far the sun gets into the clouds, a piece per step; undefined while there is none. The caller disposes the picture */
  *shade(): Generator<void, RenderTarget | undefined> {
    if (this.environment.sunAboveClouds.r < leastSun) return undefined
    this.followSteps()
    fit({ picture: this.marchedShade, width: config.clouds.picture / 2 })
    yield* this.drawPieces({ quad: this.shader, target: this.marchedShade, pieces: config.change.shadePieces })
    const shade = this.createShade()
    this.softenInto({ from: this.marchedShade, to: shade })
    return shade
  }

  /** Lights the clouds for the environment, between two shades that belong to a sun before and after it */
  light({ shades, share, isMirrored }: { shades: (RenderTarget | undefined)[]; share: number; isMirrored: boolean }) {
    const known = shades.find((shade) => shade) ?? this.noShade
    for (const [i, node] of this.shades.entries()) node.value = (shades[i] ?? known).texture
    this.share.value = share
    this.follow()
    this.followSky(isMirrored)
    const { picture } = config.clouds
    if (isMirrored) fit({ picture: this.mirrored, width: Math.min(mirrored, picture) })
    else fit({ picture: this.shown, width: picture })
    this.draw({ quad: this.composer, target: isMirrored ? this.mirrored : this.shown })
  }

  /** The detail part of the sky can change config.clouds.steps while the page runs; the loops are then written anew */
  private followSteps() {
    if (this.steps === config.clouds.steps) return
    this.steps = config.clouds.steps
    for (const material of [this.marcher.material, this.shader.material].flat()) material.dispose()
    this.marcher.material = createMaterial(this.collectShape({ densityAt: this.densityAt, noise: this.noise }))
    this.shader.material = createMaterial(this.collectSun(this.densityAt))
  }

  private createShade() {
    return createPicture({ width: config.clouds.picture / 2, format: RGFormat, type: UnsignedByteType })
  }

  private *drawPieces({ quad, target, pieces }: { quad: QuadMesh; target: RenderTarget; pieces: number }): Generator<void> {
    const width = Math.ceil(target.width / pieces)
    for (let i = 0; i < pieces; i++) {
      this.follow()
      target.scissor.set(i * width, 0, Math.min(width, target.width - i * width), target.height)
      target.scissorTest = true
      this.draw({ quad, target, keepsRest: i > 0 })
      yield
    }
  }

  private softenInto({ from, to }: { from: RenderTarget; to: RenderTarget }) {
    this.grain.value = from.texture
    this.pixel.value.set(config.clouds.blur / from.width, config.clouds.blur / from.height)
    this.draw({ quad: this.softener, target: to })
  }

  private follow() {
    const { environment } = this
    const { settings, sunAboveClouds, sunDirection } = environment
    // perspective stacks clouds up, so an even scale looks fuller than its numbers
    this.cover.value = settings.cloudCover ** 1.6
    this.density.value = settings.cloudDensity
    this.sunLight.value.setFromColor(sunAboveClouds).multiplyScalar(config.clouds.brightness)
    const sunny = sunAboveClouds.g * (0.3 + 0.7 * Math.max(sunDirection.y, 0))
    this.closed.value = environment.overcast
    // under a low sun the gaps are as light as the clouds around them, or they would look cut out
    this.layer.value.setFromColor(sunAboveClouds).multiplyScalar(MathUtils.lerp(thinCover, 0.3 + 0.7 * Math.max(sunDirection.y, 0), MathUtils.smoothstep(environment.elevation, 14, 40)))
    const { elevation } = environment
    const { surroundings, dusk, lowSun } = config.clouds
    const fromSky = betweenMarks({ marks: config.sky.lift, at: elevation }) * settings.skyStrength
    this.high.value = MathUtils.smoothstep(elevation, 4, 14)
    this.fromBelow.value = 1 - MathUtils.smoothstep(elevation, -1, 3)
    this.sunLight.value.multiply(new Vector3(1, 1, 1).lerp(new Vector3().fromArray(passAir({ marks: lowSun, elevation })), 1 - environment.overcast))
    this.ambient.value.fromArray(surroundings).multiplyScalar(sunny * MathUtils.smoothstep(elevation, -1, 8))
      .addScaledVector(new Vector3().fromArray(dusk), fromSky * (1 - this.high.value)).add(new Vector3().fromArray(config.night.clouds))
    this.aroundCirrus.value.fromArray(dusk).multiplyScalar(fromSky * 0.9)
    const full = config.sun.aboveAir * settings.sunStrength
    for (const [i, light] of this.onCirrus.entries()) {
      const passed = passAir({ marks: config.sun.low.cirrus, elevation: elevation + (i - 1) * cirrus.apart })
      light.value.fromArray(passed.map((share) => Math.log(Math.max(share * full, 1e-6))))
    }
  }

  /** The sky that sends light is paler than the one in the picture, as light scattered more than once makes it */
  private followSky(isMirrored: boolean) {
    const { elevation, uniforms } = this.environment
    if (isMirrored) {
      const { x, y, z } = this.sunLight.value
      const grey = x * 0.2126 + y * 0.7152 + z * 0.0722
      this.sunLight.value.lerp(new Vector3(grey, grey, grey), (1 - config.clouds.lightPurity) * (1 - this.high.value))
    }
    this.lowSky.follow({ environment: this.environment, isMirrored })
    const { purity, lightPurity, duskLightPurity } = config.sky
    const [from, to] = config.sun.byDay
    this.sunPlace.value = (skyTable.placeOf(elevation) * (skyTable.suns - 1) + 0.5) / skyTable.suns
    this.purity.value = MathUtils.lerp(isMirrored ? duskLightPurity : 1, (isMirrored ? lightPurity : purity) * uniforms.skyPurity.value, MathUtils.smoothstep(elevation, from, to))
  }

  private draw({ quad, target, keepsRest = false }: { quad: QuadMesh; target: RenderTarget; keepsRest?: boolean }) {
    const { renderer } = this
    const [previous, toneMapping, autoClear] = [renderer.getRenderTarget(), renderer.toneMapping, renderer.autoClear]
    renderer.autoClear = !keepsRest
    renderer.setRenderTarget(target)
    quad.render(renderer)
    renderer.setRenderTarget(previous)
    renderer.toneMapping = toneMapping
    renderer.autoClear = autoClear
  }

  /** Mean of nine neighbours, the middle ones counting most */
  private soften() {
    const { grain, pixel } = this
    const steps = [-1, 0, 1]
    return steps.flatMap((x) => steps.map((y) => grain.sample(uv().add(pixel.mul(vec2(x, y)))).level(float(0)).mul((2 - Math.abs(x)) * (2 - Math.abs(y)) / 16)))
      .reduce<Node<'vec4'>>((sum, part) => sum.add(part), vec4(0))
  }

  private createDensity(noise: Data3DTexture) {
    const { base, top, size, masses, lumps: [large, middle, small], fray: frayed } = config.clouds
    const { cover } = this
    const read = (spot: Node<'vec3'>, metres: number) => texture3D(noise, spot.div(metres)).level(float(0)).r
    return Fn(([spot]: [Node<'vec3'>]) => {
      const height = spot.y.sub(base).div(top - base).clamp()
      const region = read(vec3(spot.x, 900, spot.z), size * 5)
      const share = cover.mul(mix(float(regions[0]), float(regions[1]), region)).clamp()
      // flat below, round and narrowing above
      const profile = smoothstep(0, 0.07, height).mul(height.oneMinus().pow(0.55))
      // wider than tall, with lumps of every size
      const flat = spot.mul(vec3(0.7, 1.35, 0.7))
      const near = smoothstep(14000, 4000, spot.length())
      const [first, second, third] = [turnAside({ spot: flat, angle: turns[0] }), turnAside({ spot: flat, angle: turns[1] }).add(431), turnAside({ spot, angle: turns[2] }).add(97)]
      const lumps = read(first, masses).mul(large).add(mix(float(0.5), read(second, size / 3.1), near).mul(middle)).add(mix(float(0.5), read(third, size / 11), near).mul(small))
      // a closed cover has no gaps
      const closed = smoothstep(0.9, 1, cover).mul(0.45)
      const body = lumps.add(closed).sub(share.mul(profile).oneMinus()).div(share.mul(profile).max(0.05))
      // thin at the rim, so that edges fray instead of being cut out; what is finer than a pixel of the dome would turn into grain
      const fray = mix(float(0.5), read(spot.add(211), size / 23), near)
      return body.sub(fray.mul(frayed).mul(body.oneMinus().max(0))).clamp().mul(1.1).min(1).pow(2)
    })
  }

  /** Light from around that the low clouds send here, the share of the sky that they leave free, the share that high ones hide, and the mean height in the low ones */
  private collectShape({ densityAt, noise }: { densityAt: Density; noise: Data3DTexture }) {
    const [atFoot, atTop] = config.clouds.ambient
    return Fn(() => {
      const light = float(0).toVar()
      const heights = float(0).toVar()
      const free = this.walkThrough({
        densityAt,
        visit: ({ height, taken }) => {
          light.addAssign(mix(float(atFoot), float(atTop), height).mul(taken))
          heights.addAssign(height.mul(taken))
        },
      })
      return vec4(light.div(mostAround), free, this.findCirrus(noise), heights.div(free.oneMinus().max(0.001)))
    })()
  }

  /** How much of the sky the thin clouds of ice hide: long fibres in a few wide fields, drawn out by the wind and bent a little */
  private findCirrus(noise: Data3DTexture) {
    const read = ({ along, depth, across, size }: { along: Node<'float'>; depth: number; across: Node<'float'>; size: number }) => texture3D(noise, vec3(along, depth, across).div(size)).level(float(0)).r
    const direction = findDirection().toVar()
    const away = findCirrusWay(direction).toVar()
    const [x, z] = [direction.x.mul(away).add(13), direction.z.mul(away).add(5)]
    const along = x.mul(Math.cos(0.5)).sub(z.mul(Math.sin(0.5))).toVar()
    const straight = x.mul(Math.sin(0.5)).add(z.mul(Math.cos(0.5))).toVar()
    const across = straight.add(read({ along: along.mul(0.35), depth: 20, across: straight.mul(0.35), size: 64 }).sub(0.5).mul(6.5)).toVar()
    const field = read({ along: along.mul(0.8).add(40), depth: 7, across, size: 110 })
    const wide = read({ along: along.mul(0.1), depth: 11, across: across.mul(0.8), size: 13 }).add(read({ along: along.mul(0.1).add(5), depth: 15, across: across.mul(0.8).add(4), size: 13 })).mul(0.5).toVar()
    const bent = across.add(wide.mul(2.2)).toVar()
    const middle = mix(float(0.5), read({ along: along.mul(0.055), depth: 33, across: bent, size: 4.3 }), exp(away.div(-80)))
    const fine = mix(float(0.5), read({ along: along.mul(0.03), depth: 50, across: bent, size: 1.35 }), exp(away.div(-45)))
    const fibres = wide.mul(0.5).add(middle.mul(0.32)).add(fine.mul(0.18))
    const { cover } = this
    const amount = mix(float(0.45), float(1), smoothstep(0, 0.2, cover)).mul(smoothstep(0.95, 0.4, cover))
    return smoothstep(0.35, 1, field.mul(0.75).add(wide.mul(0.35))).mul(mix(float(0.25), float(1), fibres.sub(0.3).mul(2).clamp())).mul(amount).mul(0.7).mul(exp(away.div(-160)))
  }

  /** Share of the sun that the clouds send here, and the share of the sky that they hide */
  private collectSun(densityAt: Density) {
    const { light: paths } = config.clouds
    const sun = vec3(this.environment.uniforms.sunDirection)
    return Fn(() => {
      const light = float(0).toVar()
      const free = this.walkThrough({
        densityAt,
        visit: ({ spot, taken }) => {
          const shadow = densityAt(spot.add(sun.mul(50))).mul(80).add(densityAt(spot.add(sun.mul(160))).mul(150)).add(densityAt(spot.add(sun.mul(360))).mul(250)).mul(thickness).toVar()
          light.addAssign(paths.reduce<Node<'float'>>((sum, [share, loss]) => sum.add(exp(shadow.mul(-loss)).mul(share)), float(0)).mul(taken))
        },
      })
      return vec4(light, free.oneMinus(), 0, 1)
    })()
  }

  /** Walks through the clouds behind a pixel, calls visit where there is one with the share of the light it sends here, and returns what is left free */
  private walkThrough({ densityAt, visit }: { densityAt: Density; visit: (cloud: { spot: Node<'vec3'>; height: Node<'float'>; taken: Node<'float'> }) => void }) {
    const { base, top, steps } = config.clouds
    const direction = findDirection().toVar()
    const slope = direction.y.max(0.02).toVar()
    const start = float(base).div(slope).toVar()
    const step = float(top - base).div(slope).min(longestPath).div(steps).toVar()
    const free = float(1).toVar()
    // neighbours start at evenly spread places, so that softening the picture cancels the grain
    const jitter = fract(fract(screenCoordinate.x.mul(0.06711056).add(screenCoordinate.y.mul(0.00583715))).mul(52.9829189))
    Loop(steps, ({ i }) => {
      const spot = direction.mul(start.add(step.mul(float(i).add(jitter)))).toVar()
      const here = densityAt(spot).toVar()
      // most of the sky is empty and needs no light
      If(here.greaterThan(0.001), () => {
        const kept = exp(here.mul(step).mul(thickness).mul(this.density.mul(4)).negate()).toVar()
        visit({ spot, height: spot.y.sub(base).div(top - base).clamp(), taken: free.mul(kept.oneMinus()) })
        free.mulAssign(kept)
      })
    })
    return free
  }

  /** Puts air, shape, shade and the colours of the hour together, from the farthest to the nearest */
  private compose(clearSkies: Data3DTexture) {
    const { cover: [atHorizon, overhead], base } = config.clouds
    const { ambient, sunLight, layer, closed, share, high, fromBelow } = this
    const sun = vec3(this.environment.uniforms.sunDirection)
    return Fn(() => {
      const direction = findDirection().toVar()
      const start = float(base).div(direction.y.max(0.02))
      const shape = texture(this.shape.texture, uv()).level(float(0)).toVar()
      const [around, free] = [shape.r.mul(mostAround), shape.g]
      const [before, after] = this.shades.map((node) => node.sample(uv()).level(float(0)))
      const shade = mix(before, after, share).toVar()
      const even = shade.r.add(usual.reached * usual.weight).div(shade.g.add(usual.weight)).toVar()
      // a low sun comes from the side: it lights the rims and leaves the hearts dark
      const isLow = high.oneMinus().mul(closed.oneMinus()).toVar()
      const reached = mix(even, even.sub(0.2).max(0).div(0.8).pow(1.6).mul(1.25).add(0.015), isLow)
      const facing = direction.dot(sun).toVar()
      // forward glow for silver linings, and an even part for all light scattered many times
      const phase = float(0.75).div(float(1.5625).sub(facing.mul(1.5)).max(0.05).pow(1.5)).min(3).mul(0.3).add(0.8)
      // the last light comes from under the clouds
      const below = shape.a.oneMinus().mul(0.5).mul(fromBelow).add(1)
      const light = sunLight.mul(reached).mul(phase).mul(below).mul(0.42).mul(free.oneMinus()).add(ambient.mul(around).mul(mix(float(1), shape.a.mul(1.3).add(0.55), isLow)))
      // far clouds sink into the haze
      const near = mix(exp(start.div(-hazeDepth)), float(1), closed)
      const behind = layer.mul(mix(float(atHorizon), float(overhead), direction.y)).add(ambient.mul(closed)).mul(free).mul(closed)
      const hidden = free.mul(closed.oneMinus()).oneMinus().mul(near).toVar()
      const veil = shape.b.mul(0.8).toVar()
      const far = this.findAir({ direction, clearSkies }).mul(veil.oneMinus()).add(this.lightCirrus({ direction, facing }).mul(shape.b))
      return vec4(far.mul(hidden.oneMinus()).add(light.add(behind).mul(near)), veil.oneMinus().mul(hidden.oneMinus()).oneMinus())
    })()
  }

  /** The cloudless sky and the glow of the city in it */
  private findAir({ direction, clearSkies }: { direction: Node<'vec3'>; clearSkies: Data3DTexture }) {
    const { skyStrength, sunHeading } = this.environment.uniforms
    const { zenith, horizon } = config.night
    const turn = direction.xz.normalize().dot(vec2(sunHeading)).clamp(-1, 1).acos().div(Math.PI).sqrt()
    const rise = uv().y.pow(1 / lowSky).sqrt()
    const place = vec3(toTexel({ place: turn, count: skyTable.turns }), toTexel({ place: rise, count: skyTable.rises }), this.sunPlace)
    const clear = texture3D(clearSkies, place).level(float(0)).rgb.toVar()
    const cityGlow = mix(uniform(new Vector3().fromArray(zenith)), uniform(new Vector3().fromArray(horizon)), smoothstep(0.45, 0, direction.y))
    return this.lowSky.apply({ clear: mix(vec3(luminance(clear)), clear, this.purity).max(0).mul(skyStrength).toVar(), direction }).add(cityGlow)
  }

  /** Light of high clouds: those on the side of the sun still see it when the others have lost it */
  private lightCirrus({ direction, facing }: { direction: Node<'vec3'>; facing: Node<'float'> }) {
    const [away, here, towards] = this.onCirrus
    const { sunHeading } = this.environment.uniforms
    // a degree of the earth is 111 kilometres long
    const ahead = findCirrusWay(direction).mul(direction.xz.dot(vec2(sunHeading))).div(111 * cirrus.apart).clamp(-1, 1).toVar()
    const sunlight = exp(mix(here, ahead.lessThan(0).select(away, towards), ahead.abs()))
    const phase = float(0.6).div(float(1.64).sub(facing.mul(1.6)).max(0.03).pow(1.2)).min(3).mul(0.5).add(0.55)
    return sunlight.mul(phase).mul(0.115).add(this.aroundCirrus)
  }
}

/** Kilometres to the high clouds in a direction, over the curve of the earth */
function findCirrusWay(direction: Node<'vec3'>) {
  const { height, earth } = cirrus
  const rise = direction.y.mul(earth).toVar()
  return rise.mul(rise).add(2 * earth * height + height * height).sqrt().sub(rise)
}

function turnAside({ spot, angle }: { spot: Node<'vec3'>; angle: number }) {
  const [along, aside] = [Math.cos(angle), Math.sin(angle)]
  return vec3(spot.x.mul(along).sub(spot.z.mul(aside)), spot.y, spot.x.mul(aside).add(spot.z.mul(along)))
}

/** From 0 to 1 between the middles of the first and the last pixel */
function toTexel({ place, count }: { place: Node<'float'>; count: number }) {
  return place.mul(count - 1).add(0.5).div(count)
}

/** Direction that a pixel of the dome stands for */
function findDirection() {
  const turn = uv().x.sub(0.5).mul(Math.PI * 2)
  const up = uv().y.pow(1 / lowSky).mul(Math.PI / 2)
  return vec3(turn.cos().mul(up.cos()), up.sin(), turn.sin().mul(up.cos()))
}

function createQuad(picture: Node<'vec4'>) {
  return new QuadMesh(createMaterial(picture))
}

function createMaterial(picture: Node<'vec4'>) {
  const material = new NodeMaterial()
  material.fragmentNode = picture
  return material
}

/** Gives a picture of the dome another width if the config asks for one; it is empty until it is drawn again */
function fit({ picture, width }: { picture: RenderTarget; width: number }) {
  if (picture.width !== width) picture.setSize(width, width / 4)
}

/** A picture of the whole dome, four times as wide as high */
function createPicture({ width, format, type }: { width: number; format: PixelFormat; type: TextureDataType }) {
  const picture = new RenderTarget(width, width / 4, { format, type, depthBuffer: false })
  picture.texture.wrapS = RepeatWrapping
  return picture
}

function createNoiseTexture(noise: Uint8Array<ArrayBuffer>) {
  const side = Math.cbrt(noise.length)
  const map = new Data3DTexture(noise, side, side, side)
  map.format = RedFormat
  map.type = UnsignedByteType
  map.wrapS = map.wrapT = map.wrapR = RepeatWrapping
  map.minFilter = map.magFilter = LinearFilter
  map.unpackAlignment = 1
  map.needsUpdate = true
  return map
}

/** The table of clear skies as a texture; half numbers are the most that every chip can read smoothly */
function createSkyTexture(colours: Float32Array) {
  const { turns: width, rises, suns } = skyTable
  const pixels = new Uint16Array((colours.length / 3) * 4)
  for (let i = 0, at = 0; i < colours.length; i += 3, at += 4) {
    for (let c = 0; c < 3; c++) pixels[at + c] = DataUtils.toHalfFloat(colours[i + c])
  }
  const map = new Data3DTexture(pixels, width, rises, suns)
  map.format = RGBAFormat
  map.type = HalfFloatType
  map.minFilter = map.magFilter = LinearFilter
  map.needsUpdate = true
  return map
}
