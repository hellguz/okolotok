import { CanvasTexture, MeshStandardNodeMaterial, SRGBColorSpace, type Texture } from 'three/webgpu'
import { attribute, cameraPosition, float, Fn, fract, If, int, interleavedGradientNoise, max, mix, positionLocal, positionWorld, property, screenCoordinate, smoothstep, step, texture, uniform, uv, varying, vec2, vec3, vec4 } from 'three/tsl'
import { config } from '../config'
import type { Environment } from '../environment/environment'
import { ironRoom } from '../world/street/iron-room'
import { laterPictures } from '../textures/later-pictures'
import { mipBias } from './mip-bias'

const cell = 256
const half = cell / 2
const scale = 1.25
const drawers = [drawManhole, drawHatch, drawDrain, drawTactile]
/** Half width of the iron, in shares of its cell without the room around it */
const ironEdge = 0.975
/** Wet ground, grey slush and thin old snow around a warm cover */
const [wetGround, slushColour, thinSnow] = [vec3(0.045, 0.042, 0.038), vec3(0.22, 0.21, 0.195), vec3(0.58, 0.59, 0.61)]

interface IronInput { environment: Environment; surfaces: Texture; kinds: Texture; halfX: number; halfZ: number }

/** Covers in the ground side by side: round manhole, square hatch, drain grate and a yellow tactile plate. In snow only those in streets and the warm ones stay bare, which have a red of 1 as vertex colour */
export function createIronMaterial({ environment, surfaces, kinds, halfX, halfZ }: IronInput) {
  const canvas = document.createElement('canvas')
  canvas.width = cell * scale * drawers.length
  canvas.height = cell * scale
  const context = canvas.getContext('2d')
  if (!context) throw new Error('No 2D canvas for the covers in the ground')
  drawers.forEach((draw, i) => {
    context.save()
    context.scale(scale, scale)
    context.translate(i * cell + half, half)
    // the first two leave room for the melted ring around them
    if (i < 2) context.scale(1 / ironRoom, 1 / ironRoom)
    context.translate(-half, -half)
    draw(context)
    context.restore()
  })
  const map = new CanvasTexture(canvas)
  laterPictures.push({ map, kind: 'sheet' })
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 8
  const material = new MeshStandardNodeMaterial({ roughness: 0.62, metalness: 0.25, alphaTest: 0.5 })
  // the snow on them is worked out here
  material.userData.staysBare = true
  // as in create-shadow-filter.ts: grain that changes with every picture where these are averaged over time
  const pace = config.picture.smoothing === 'temporal' ? 5.588238 : 0
  const shift = uniform(0).onFrameUpdate(({ frameId }) => (frameId % 64) * pace)
  const ring = property('float', 'meltedRing')
  const place = positionWorld.xz.add(vec2(halfX, halfZ)).div(vec2(halfX * 2, halfZ * 2))
  const isStreet = step(0.5, texture(surfaces, place).level(float(0)).r).mul(step(0.2, texture(kinds, place).level(float(0)).r))
  const bare = varying(max(isStreet, attribute<'vec3'>('color', 'vec3').r))
  material.colorNode = Fn(() => {
    const { snowCover } = environment.uniforms
    const iron = texture(map).bias(mipBias).toVar()
    ring.assign(0)
    If(snowCover.greaterThan(0), () => {
      const noise = texture(environment.cover.tile, positionWorld.xz.div(1.3)).depth(int(0)).level(float(0)).r.toVar()
      const number = uv().x.mul(drawers.length).toVar()
      If(bare.lessThan(0.5).or(number.greaterThan(drawers.length - 1)), () => {
        // snow closes over the cold ones in patches
        iron.a.mulAssign(step(smoothstep(0.05, 0.7, snowCover), noise.mul(0.98)))
      }).ElseIf(number.lessThan(2).and(iron.a.lessThan(0.5)), () => {
        const at = vec2(fract(number), uv().y).sub(0.5).mul(2 * ironRoom).abs()
        const outside = number.lessThan(1).select(at.length(), max(at.x, at.y)).sub(ironEdge).max(0)
        const reach = noise.mul(0.5).add(0.06).toVar()
        const away = outside.div(reach).toVar()
        // grains of the picture thin the outer half, and the temporal picture blends them
        const grain = interleavedGradientNoise(screenCoordinate.xy.add(shift))
        ring.assign(step(grain, smoothstep(reach, reach.mul(0.35), outside)).mul(step(0.3, snowCover)))
        iron.assign(vec4(mix(mix(wetGround, slushColour, smoothstep(0.05, 0.45, away)), thinSnow, smoothstep(0.35, 0.9, away)), ring))
      })
    })
    return iron
  })()
  material.roughnessNode = mix(float(0.62), float(0.38), ring)
  // covers lie almost level with the ground, which is less than the depth buffer can tell far away
  material.positionNode = mix(positionLocal, cameraPosition, 0.002)
  return material
}

function drawManhole(context: CanvasRenderingContext2D) {
  fillDisc({ context, radius: 125, colour: '#5d5b57' })
  fillDisc({ context, radius: 108, colour: '#1f1e1d' })
  fillDisc({ context, radius: 103, colour: '#4b4642' })
  context.fillStyle = '#625b54'
  for (let row = -5; row <= 5; row++) {
    for (let column = -5; column <= 5; column++) {
      const [x, y] = [column * 17 + (row % 2) * 8, row * 17]
      if (Math.hypot(x, y) < 88) context.fillRect(half + x - 5, half + y - 5, 10, 10)
    }
  }
  context.fillStyle = '#1a1918'
  for (const x of [-62, 62]) context.fillRect(half + x - 9, half - 5, 18, 10)
}

function drawHatch(context: CanvasRenderingContext2D) {
  context.fillStyle = '#5a5854'
  context.fillRect(4, 4, 248, 248)
  context.fillStyle = '#211f1e'
  context.fillRect(20, 20, 216, 216)
  context.fillStyle = '#4e4a46'
  context.fillRect(24, 24, 208, 208)
  context.strokeStyle = '#66605a'
  context.lineWidth = 4
  for (let i = 0; i < 100; i++) {
    const [x, y] = [36 + (i % 10) * 20, 36 + Math.floor(i / 10) * 20]
    context.beginPath()
    context.moveTo(x - 5, y + (i % 2 ? 5 : -5))
    context.lineTo(x + 5, y + (i % 2 ? -5 : 5))
    context.stroke()
  }
}

/** Grate twice as long as wide, squeezed into the square cell */
function drawDrain(context: CanvasRenderingContext2D) {
  context.fillStyle = '#4c4945'
  context.fillRect(2, 2, 252, 252)
  context.fillStyle = '#0d0d0d'
  for (let i = 0; i < 9; i++) for (const y of [22, 136]) context.fillRect(20 + i * 25, y, 14, 98)
}

function drawTactile(context: CanvasRenderingContext2D) {
  context.fillStyle = '#b8993a'
  context.fillRect(0, 0, cell, cell)
  context.fillStyle = '#8d742c'
  for (const line of [0, 127, 254]) {
    context.fillRect(line, 0, 2, cell)
    context.fillRect(0, line, cell, 2)
  }
  for (let i = 0; i < 64; i++) {
    const [x, y] = [16 + (i % 8) * 32, 16 + Math.floor(i / 8) * 32]
    context.fillStyle = '#8d742c'
    context.beginPath()
    context.arc(x + 2, y + 2, 9, 0, Math.PI * 2)
    context.fill()
    context.fillStyle = '#d2b255'
    context.beginPath()
    context.arc(x, y, 8, 0, Math.PI * 2)
    context.fill()
  }
}

function fillDisc({ context, radius, colour }: { context: CanvasRenderingContext2D; radius: number; colour: string }) {
  context.fillStyle = colour
  context.beginPath()
  context.arc(half, half, radius, 0, Math.PI * 2)
  context.fill()
}
