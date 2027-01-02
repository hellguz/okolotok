import { Color } from 'three/webgpu'
import type { Spot } from './spot'

export type PlaygroundKind = 'slide' | 'swing' | 'carousel' | 'toy-train' | 'bars' | 'spring-rocker' | 'play-house' | 'play-roof' | 'play-column' | 'log-sandbox' | 'play-edging'

const [blue, red, yellow, green] = ['#2f6fa8', '#b8392f', '#d9a72c', '#3f8a55'].map((colour) => new Color(colour))
const steel = new Color('#9a9d9e')
const wood = new Color('#8a6440')
const dark = new Color('#2b3032')
const turquoise = new Color('#3fa39c')
const pale = new Color('#c9ccca')
const sand = new Color('#b9a274')

/** Simple playground equipment; its exact form is a guess, photo 155426238 only shows the park playground from afar */
export function addPlaygroundItem({ spot, kind }: { spot: Spot; kind: PlaygroundKind }) {
  if (kind === 'slide') addSlide(spot)
  if (kind === 'swing') addSwing(spot)
  if (kind === 'carousel') addCarousel(spot)
  if (kind === 'toy-train') addToyTrain(spot)
  if (kind === 'bars') addBars(spot)
  if (kind === 'spring-rocker') addSpringRocker(spot)
  if (kind === 'play-house') addPlayHouse(spot)
  if (kind === 'play-roof') addPlayRoof(spot)
  if (kind === 'play-column') addPlayColumn(spot)
  if (kind === 'log-sandbox') addLogSandbox(spot)
  if (kind === 'play-edging') addPlayEdging(spot)
}

function addSlide(spot: Spot) {
  for (const u of [-0.5, 0.5]) for (const w of [-1.4, -0.4]) spot.box({ material: 'metal', min: [u - 0.05, -0.2, w - 0.05], max: [u + 0.05, 2.3, w + 0.05], colour: wood })
  spot.box({ material: 'metal', min: [-0.55, 1.15, -1.45], max: [0.55, 1.22, -0.35], colour: wood })
  spot.slab({ material: 'metal', outline: [[-0.75, 2.25], [0.75, 2.25], [0, 2.85]], from: -1.55, to: -0.25, colour: green })
  for (const u of [-0.5, 0.5]) spot.box({ material: 'metal', min: [u - 0.02, 1.22, -1.4], max: [u + 0.02, 1.8, -0.4], colour: yellow })
  spot.quad({ material: 'metal', corners: [[-0.3, 0.25, 1.7], [0.3, 0.25, 1.7], [0.3, 1.2, -0.35], [-0.3, 1.2, -0.35]], colour: steel })
  for (const u of [-0.3, 0.3]) spot.quad({ material: 'metal', corners: [[u, 0.25, 1.7], [u, 1.2, -0.35], [u, 1.4, -0.35], [u, 0.45, 1.7]], colour: blue })
  for (let i = 0; i < 4; i++) spot.box({ material: 'metal', min: [-0.4, 0.22 + i * 0.27, -2.1 + i * 0.17], max: [0.4, 0.26 + i * 0.27, -1.95 + i * 0.17], colour: wood })
}

function addSwing(spot: Spot) {
  for (const u of [-1.5, 1.5]) for (const w of [-0.8, 0.8]) spot.tube({ material: 'metal', path: [[u, -0.1, w], [u, 2.2, 0]], radii: [0.04, 0.04], sides: 6, colour: blue })
  spot.box({ material: 'metal', min: [-1.6, 2.17, -0.04], max: [1.6, 2.25, 0.04], colour: blue })
  for (const middle of [-0.7, 0.7]) {
    for (const side of [-0.22, 0.22]) spot.tube({ material: 'metal', path: [[middle + side, 0.5, 0], [middle + side, 2.2, 0]], radii: [0.01, 0.01], sides: 4, colour: steel })
    spot.box({ material: 'metal', min: [middle - 0.25, 0.47, -0.1], max: [middle + 0.25, 0.51, 0.1], colour: red })
  }
}

function addCarousel(spot: Spot) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[0.12, 0.95], [0.18, 0.95], [0.18, 0.01]], sides: 18, colour: wood })
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.05], [0.8, 0.05]], colour: steel })
  for (let i = 0; i < 4; i++) {
    const [u, w] = [Math.cos((i * Math.PI) / 2) * 0.85, Math.sin((i * Math.PI) / 2) * 0.85]
    spot.tube({ material: 'metal', path: [[0, 0.75, 0], [u * 0.85, 0.75, w * 0.85], [u, 0.18, w]], radii: [0.022, 0.022, 0.022], sides: 6, colour: i % 2 === 0 ? red : yellow })
    spot.box({ material: 'metal', min: [u * 0.6 - 0.16, 0.42, w * 0.6 - 0.16], max: [u * 0.6 + 0.16, 0.46, w * 0.6 + 0.16], colour: blue })
  }
}

function addToyTrain(spot: Spot) {
  spot.box({ material: 'metal', min: [-1.4, 0.3, -0.5], max: [0.9, 0.42, 0.5], colour: dark })
  spot.box({ material: 'metal', min: [-1.4, 0.42, -0.5], max: [-0.2, 0.95, 0.5], colour: blue })
  for (const u of [-1.35, -0.25]) for (const w of [-0.45, 0.45]) spot.box({ material: 'metal', min: [u - 0.04, 0.95, w - 0.04], max: [u + 0.04, 1.75, w + 0.04], colour: wood })
  spot.box({ material: 'metal', min: [-1.55, 1.75, -0.62], max: [-0.05, 1.83, 0.62], colour: red })
  spot.tube({ material: 'metal', path: [[-0.2, 0.75, 0], [0.9, 0.75, 0], [0.91, 0.75, 0]], radii: [0.34, 0.34, 0.01], sides: 12, colour: green })
  spot.turned({ material: 'metal', at: [0.6, 0], profile: [[1, 0.09], [1.45, 0.13]], colour: yellow })
  for (const u of [-1.1, -0.4, 0.5]) for (const w of [-0.56, 0.5]) spot.tube({ material: 'metal', path: [[u, 0.25, w], [u, 0.25, w + 0.06]], radii: [0.25, 0.25], sides: 12, colour: dark })
}

function addBars(spot: Spot) {
  for (const [u, height] of [[-1.5, 2.2], [0, 2.2], [1.5, 1.4]]) spot.tube({ material: 'metal', path: [[u, -0.1, 0], [u, height, 0]], radii: [0.045, 0.045], sides: 6, colour: blue })
  spot.tube({ material: 'metal', path: [[-1.5, 2.12, 0], [0, 2.12, 0]], radii: [0.02, 0.02], sides: 6, colour: steel })
  spot.tube({ material: 'metal', path: [[0, 1.32, 0], [1.5, 1.32, 0]], radii: [0.02, 0.02], sides: 6, colour: steel })
}

/** Yellow animal on a coil spring, photo 261750362107198 */
function addSpringRocker(spot: Spot) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.05, 0.13], [0.38, 0.13]], sides: 10, colour: dark })
  for (const w of [-0.13, 0.1]) spot.slab({ material: 'metal', outline: [[-0.42, 0.42], [0.3, 0.38], [0.45, 0.62], [0.42, 0.95], [0.24, 0.98], [0.14, 0.7], [-0.28, 0.66], [-0.48, 0.8]], from: w, to: w + 0.03, colour: yellow })
  spot.box({ material: 'metal', min: [-0.25, 0.6, -0.16], max: [0.12, 0.64, 0.16], colour: red })
  spot.tube({ material: 'metal', path: [[0.22, 0.82, -0.25], [0.22, 0.82, 0.25]], radii: [0.018, 0.018], sides: 6, colour: steel })
}

function addPlayHouse(spot: Spot) {
  for (const u of [-0.8, 0.74]) for (const w of [-0.7, 0.64]) spot.box({ material: 'metal', min: [u, -0.1, w], max: [u + 0.06, 1.35, w + 0.06], colour: yellow })
  spot.box({ material: 'metal', min: [-0.8, 0.05, -0.7], max: [0.8, 0.75, -0.66], colour: red })
  for (const u of [-0.8, 0.76]) spot.box({ material: 'metal', min: [u, 0.05, -0.7], max: [u + 0.04, 0.75, 0.7], colour: red })
  spot.box({ material: 'metal', min: [-0.8, 0.05, 0.66], max: [-0.25, 0.75, 0.7], colour: blue })
  spot.slab({ material: 'metal', outline: [[-0.95, 1.3], [0.95, 1.3], [0, 1.95]], from: -0.8, to: 0.8, colour: red })
}

/** Pointed pale panel above a climbing frame */
function addPlayRoof(spot: Spot) {
  for (const u of [-0.75, 0.69]) for (const w of [-0.6, 0.54]) spot.box({ material: 'metal', min: [u, -0.1, w], max: [u + 0.06, 2.3, w + 0.06], colour: blue })
  spot.box({ material: 'metal', min: [-0.75, 1, -0.6], max: [0.75, 1.06, 0.6], colour: wood })
  spot.slab({ material: 'metal', outline: [[-0.95, 2.2], [0.95, 2.2], [0, 3.1]], from: -0.7, to: 0.7, colour: pale })
}

function addPlayColumn(spot: Spot) {
  spot.turned({ material: 'metal', at: [0, 0], profile: [[-0.1, 0.16], [2.1, 0.16], [2.2, 0.1], [2.24, 0.01]], colour: turquoise })
}

function addLogSandbox(spot: Spot) {
  spot.turned({ material: 'hedge', at: [0, 0], profile: [[0.1, 2.05], [0.14, 0.02]], sides: 20, colour: sand })
  for (let i = 0; i < 44; i++) {
    const [u, w] = [Math.cos((i * Math.PI) / 22) * 2.1, Math.sin((i * Math.PI) / 22) * 2.1]
    spot.turned({ material: 'plaster', at: [u, w], profile: [[-0.1, 0.11], [0.32 + (i % 3) * 0.03, 0.11], [0.33 + (i % 3) * 0.03, 0.01]], sides: 7, colour: wood })
  }
}

/** Low boards around the playground in three colours */
function addPlayEdging(spot: Spot) {
  for (let i = 0; i < 6; i++) spot.box({ material: 'metal', min: [i - 3, -0.05, -0.03], max: [i - 2.04, 0.35, 0.03], colour: [yellow, red, blue][i % 3] })
}
