import { Color, type Vector3 } from 'three/webgpu'
import { addRows } from './add-rows'
import type { SignJob } from './add-wall-sign'
import type { Coat } from './body-builder'

const steel = new Color('#8b8d8e')
const steelCoat: Coat = { colour: steel, surface: 'metal' }
/** Height of the loose flap along the front */
const flap = 0.22
const domeRibs = 10
const domeRows = 6
const [tunnelSteps, tunnelDepth] = [16, 1.2]

/** Fabric on a steel frame: a slope with a scalloped flap, a long tent roof, a quarter dome, a half-round tunnel, or the fascia of a kiosk */
export function addShopAwning(job: SignJob) {
  if (job.sign.shape === 'dome') return addDome(job)
  if (job.sign.shape === 'tunnel') return addTunnel(job)
  if (job.sign.shape === 'kiosk') return addKioskFront(job)
  addSlope({ job, depth: job.sign.shape === 'tent' ? 2 : 1.1 })
}

/** Cloth from the wall down to a bar, sagging a little between its ribs */
function addSlope({ job: { kit: { body }, sign, place: { w, h }, plane }, depth }: { job: SignJob; depth: number }) {
  const colour = new Color(sign.back)
  const [high, low] = [h / 2, -h / 2 + flap]
  const panels = Math.max(Math.round(w / 0.9), 2)
  const steps = 4
  for (let i = 0; i < panels; i++) {
    for (let k = 0; k < steps; k++) {
      const [x0, x1] = [k, k + 1].map((n) => -w / 2 + (w * (i + n / steps)) / panels)
      const [s0, s1] = [k, k + 1].map((n) => Math.sin((n / steps) * Math.PI) * 0.045)
      const shade = colour.clone().multiplyScalar(0.93 + 0.1 * Math.sin((k / steps) * Math.PI + i))
      addCloth({ body, corners: [plane.point(x0, low, depth), plane.point(x1, low, depth), plane.point(x1, (high + low) / 2 - s1, depth / 2), plane.point(x0, (high + low) / 2 - s0, depth / 2)], colour: shade })
      addCloth({ body, corners: [plane.point(x0, (high + low) / 2 - s0, depth / 2), plane.point(x1, (high + low) / 2 - s1, depth / 2), plane.point(x1, high, 0.03), plane.point(x0, high, 0.03)], colour: shade })
      // every scallop of the flap is a shallow arch
      const [f0, f1] = [k, k + 1].map((n) => low - flap * (0.55 + 0.45 * Math.sin((n / steps) * Math.PI)))
      addCloth({ body, corners: [plane.point(x0, f0, depth + 0.02), plane.point(x1, f1, depth + 0.02), plane.point(x1, low, depth), plane.point(x0, low, depth)], colour: shade.clone().multiplyScalar(0.9) })
    }
    const x = -w / 2 + (w * i) / panels
    body.bar({ path: [plane.point(x, high - 0.03, 0.03), plane.point(x, low - 0.03, depth)], radius: 0.012, coat: steelCoat })
  }
  for (const x of [-w / 2, w / 2]) {
    body.triangle([plane.point(x, low, depth), plane.point(x, high, 0.03), plane.point(x, low, 0.03)], { colour, surface: 'cloth' })
    body.triangle([plane.point(x, low, 0.03), plane.point(x, high, 0.03), plane.point(x, low, depth)], { colour, surface: 'cloth' })
    body.bar({ path: [plane.point(x, low - 0.02, 0.02), plane.point(x, low - 0.02, depth)], radius: 0.014, coat: steelCoat })
  }
  body.bar({ path: [plane.point(-w / 2, low - 0.02, depth), plane.point(w / 2, low - 0.02, depth)], radius: 0.018, coat: steelCoat })
}

/** Quarter of a ball, stretched over the door, with a flap at its foot */
function addDome({ kit: { body }, sign, place: { w, h }, plane }: SignJob) {
  const colour = new Color(sign.back)
  const [low, tall, depth] = [-h / 2 + flap, h - flap, Math.min(w / 2, 1)]
  const grid = Array.from({ length: domeRibs + 1 }, (_, i) => Array.from({ length: domeRows + 1 }, (_, k) => {
    const [turn, rise] = [(i / domeRibs) * Math.PI, (k / domeRows) * (Math.PI / 2)]
    return plane.point((-Math.cos(turn) * Math.cos(rise) * w) / 2, low + Math.sin(rise) * tall, 0.02 + Math.sin(turn) * Math.cos(rise) * depth)
  }))
  for (let i = 0; i < domeRibs; i++) {
    const shade = colour.clone().multiplyScalar(i % 2 ? 0.92 : 1.05)
    for (let k = 0; k < domeRows; k++) addCloth({ body, corners: [grid[i][k], grid[i + 1][k], grid[i + 1][k + 1], grid[i][k + 1]], colour: shade })
    const [a, b] = [grid[i][0], grid[i + 1][0]]
    addCloth({ body, corners: [a.clone().addScaledVector(plane.up, -flap), b.clone().addScaledVector(plane.up, -flap), b, a], colour: shade.clone().multiplyScalar(0.88) })
    body.bar({ path: [a, b], radius: 0.012, coat: steelCoat })
  }
}

/** Half-round roof of cloth over a door with a dark front that carries small letters */
function addTunnel({ kit, sign, place: { w, h }, plane, glow }: SignJob) {
  const { body } = kit
  const colour = new Color(sign.back)
  const front: Coat = { colour: new Color('#1b1d1f') }
  const arc = Array.from({ length: tunnelSteps + 1 }, (_, i) => {
    const turn = Math.PI * (1 - i / tunnelSteps)
    return [(Math.cos(turn) * w) / 2, -h / 2 + Math.sin(turn) * h]
  })
  for (let i = 0; i < tunnelSteps; i++) {
    const [[x0, y0], [x1, y1]] = [arc[i], arc[i + 1]]
    addCloth({ body, corners: [plane.point(x0, y0, tunnelDepth), plane.point(x1, y1, tunnelDepth), plane.point(x1, y1, 0.02), plane.point(x0, y0, 0.02)], colour })
    body.triangle([plane.point(0, -h / 2, tunnelDepth), plane.point(x1, y1, tunnelDepth), plane.point(x0, y0, tunnelDepth)], front)
    body.triangle([plane.point(0, -h / 2, tunnelDepth), plane.point(x0, y0, tunnelDepth), plane.point(x1, y1, tunnelDepth)], front)
  }
  body.bar({ path: arc.map(([x, y]) => plane.point(x, y, tunnelDepth)), radius: 0.018, coat: front })
  for (const x of [-w / 2, w / 2]) body.bar({ path: [plane.point(x, -h / 2, 0.02), plane.point(x, -h / 2, tunnelDepth)], radius: 0.018, coat: front })
  addRows({ kit, plane, lines: sign.lines ?? [], size: [w * 0.62, h * 0.5], look: { d: tunnelDepth + 0.01, glow } })
}

/** Dark fascia with a menu strip over the hatch of a takeaway */
function addKioskFront({ kit, sign, place: { w, h }, plane, glow }: SignJob) {
  const coat: Coat = { colour: new Color(sign.back) }
  kit.body.box({ plane, min: [-w / 2, -h / 2, 0], max: [w / 2, h / 2, 0.45], coat, hasBack: false })
  kit.body.box({ plane, min: [-w / 2, -h / 2 - 0.04, 0], max: [w / 2, -h / 2, 0.5], coat: { colour: steel, surface: 'metal' }, hasBack: false })
  addRows({ kit, plane, lines: sign.lines ?? [], size: [w * 0.85, h], look: { d: 0.46, glow, raised: { deep: 0.04 } } })
}

/** Cloth is seen from above and from below */
function addCloth({ body, corners: [a, b, c, d], colour }: { body: SignJob['kit']['body']; corners: [Vector3, Vector3, Vector3, Vector3]; colour: Color }) {
  body.quad([a, b, c, d], { colour, surface: 'cloth' })
  body.quad([b, a, d, c], { colour: colour.clone().multiplyScalar(0.7), surface: 'cloth' })
}
