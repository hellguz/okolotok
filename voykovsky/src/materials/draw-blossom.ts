import { MathUtils } from 'three/webgpu'
import type { Blossom } from '../trees/find-blossom'
import type { Flowers } from '../trees/tree-species'

/** Everything in pixels; at is the foot of a cluster of flowers and angle its way out, 0 along +y */
interface Cluster { context: OffscreenCanvasRenderingContext2D; random: () => number; flowers: Flowers; blossom: Blossom; size: number; at: number[]; angle: number }

/** x and y are the middle of a flower, tone its brightness 0-255 */
interface Flower { context: OffscreenCanvasRenderingContext2D; random: () => number; x: number; y: number; size: number; tone: number }

/** Flowers of a cluster against the size of one: length of a cluster of a bird cherry and its stalk, and how far those of an apple tree stand from their middle */
const raceme = { length: 7.5, count: 22, stalk: 0.75 }
const corymb = { reach: 0.85, count: 7 }
/** Share of the flowers of an apple tree that are still buds when all others are open */
const lateBuds = 0.14
/** Blue of petals, between white (low) and the colour of buds (high); red below .45 is the yellow middle */
const petalBlue = { least: 8, spread: 48 }
const budBlue = 235

/** Draws one cluster of flowers. In pictures of leaves with flowers green is not wood but petal, see isBlooming in create-leaf-material.ts */
export function drawBlossom(cluster: Cluster) {
  if (cluster.flowers.kind === 'raceme') drawRaceme(cluster)
  else drawCorymb(cluster)
}

/** A hanging spike of many small flowers, smaller and later towards its tip */
function drawRaceme({ context, random, blossom, size, at, angle }: Cluster) {
  const bend = (random() - 0.5) * 0.9
  const length = raceme.length * size * (0.75 + random() * 0.4)
  for (let i = 0; i < raceme.count; i++) {
    const t = (i + random() * 0.8) / raceme.count
    const way = angle + bend * t
    const side = (i % 2 ? 1 : -1) * raceme.stalk * size * (0.25 + random() * 0.75) * (1 - t * 0.55)
    const [isKept, isOpen] = [random() < blossom.kept, t * 0.8 + random() * 0.2 < blossom.open * 1.05]
    const x = at[0] + Math.sin(way) * length * t + Math.cos(way) * side
    const y = at[1] + Math.cos(way) * length * t - Math.sin(way) * side
    if (!isKept) continue
    const flower = { context, random, x, y, size: size * (1.05 - t * 0.4), tone: 175 + random() * 75 }
    if (isOpen && t < 0.93) drawFlower(flower)
    else drawBud({ ...flower, size: flower.size * 0.42 })
  }
}

/** A handful of wide flowers around one middle with a few buds between them, those at the back in the shade */
function drawCorymb({ context, random, blossom, size, at, angle }: Cluster) {
  const middle = [at[0] + Math.sin(angle) * size * 0.7, at[1] + Math.cos(angle) * size * 0.7]
  const turn = random() * 6
  for (let i = 0; i < corymb.count; i++) {
    const away = i === corymb.count - 1 ? 0.1 : corymb.reach * (0.6 + random() * 0.5)
    const way = turn + i * 2.39996
    const [isKept, isOpen] = [random() < blossom.kept, random() < blossom.open - lateBuds]
    if (!isKept) continue
    const flower = { context, random, x: middle[0] + Math.sin(way) * away * size, y: middle[1] + Math.cos(way) * away * size, size: size * (0.8 + random() * 0.3), tone: 165 + (i / corymb.count) * 45 + random() * 40 }
    if (isOpen) drawFlower(flower)
    else drawBud({ ...flower, size: flower.size * 0.36 })
  }
}

/** Five cupped petals with a yellow middle, turned to any side */
function drawFlower({ context, random, x, y, size, tone }: Flower) {
  const petal = size * 0.3
  context.save()
  context.translate(x, y)
  context.rotate(random() * 6.3)
  context.scale(0.55 + random() * 0.45, 1)
  for (let i = 0; i < 5; i++) {
    const shade = MathUtils.clamp(tone + (random() - 0.5) * 45, 150, 255)
    context.fillStyle = `rgb(${shade} 255 ${petalBlue.least + random() * petalBlue.spread})`
    // a thin shaded rim keeps petals apart that lie over each other
    context.strokeStyle = `rgb(${shade * 0.72} 255 ${petalBlue.least + petalBlue.spread})`
    context.lineWidth = size * 0.025
    context.rotate((Math.PI * 2) / 5)
    context.beginPath()
    context.ellipse(0, size * 0.27, petal * 0.72, petal * 0.86, (random() - 0.5) * 0.4, 0, Math.PI * 2)
    context.fill()
    context.stroke()
  }
  context.fillStyle = 'rgb(105 255 60)'
  context.beginPath()
  context.arc(0, 0, size * 0.085, 0, Math.PI * 2)
  context.fill()
  for (let i = 0; i < 8; i++) {
    const way = (i / 8) * Math.PI * 2 + random() * 0.5
    context.beginPath()
    context.arc(Math.sin(way) * size * 0.16, Math.cos(way) * size * 0.16, size * 0.022, 0, Math.PI * 2)
    context.fill()
  }
  context.restore()
}

/** A closed flower, round and in the colour of buds */
function drawBud({ context, random, x, y, size, tone }: Flower) {
  context.fillStyle = `rgb(${Math.max(tone, 150)} 255 ${budBlue - random() * 40})`
  context.beginPath()
  context.ellipse(x, y, size * 0.42, size * 0.5, random() * 3, 0, Math.PI * 2)
  context.fill()
}
