import { Vector3 } from 'three/webgpu'
import { interpolateKnots, type Knot } from './interpolate-knots'
import type { PlanKnot, VehicleBody } from './vehicle-body'

/** Where a column of the shell runs: from the middle of the tail around one side to the middle of the front; t runs from 0 to 1 inside the zone, or is x on the straight side */
export interface Column { zone: 'tail' | 'tailCorner' | 'sideRear' | 'side' | 'sideFront' | 'frontCorner' | 'front'; t: number }

export type VehicleShape = ReturnType<typeof createVehicleShape>

/** Metres between the upper edge of the windscreen and the last upright column of the side */
const pillar = 0.32
/** Metres below the window sill where a rising waist begins */
const liftStart = 0.45

/** Surface of a body made of horizontal slices: nearly flat sheets with small rounded corners. Shared by the mesh and the painted texture */
export function createVehicleShape(body: VehicleBody) {
  const anchors = { front: valueAt(body.front, body.screen.top) - pillar, rear: body.blind.to }
  // side columns stand upright between the anchors, so that doors and panes end on a column
  return {
    body, anchors,
    /** The bonnet picture starts at a fixed distance before the windscreen */
    bonnetShift: valueAt(body.front, body.screen.foot) - 1.6,
    /** Extra height of a point, already placed by the functions below, because waist and roof are not level */
    liftAt: (x: number, y: number) => liftAt({ body, x, y }),
    pointAt: (column: Column, y: number) => pointAt({ body, anchors, column, y }),
    /** Corner point between the front or rear picture and the side picture */
    seamAt: ({ isFront, y }: { isFront: boolean; y: number }) => pointAt({ body, anchors, column: { zone: isFront ? 'frontCorner' : 'tailCorner', t: 0.5 }, y }),
    sideAt: (x: number, y: number) => sideAt({ body, anchors, x, y }),
  }
}

function pointAt({ body, anchors, column: { zone, t }, y }: { body: VehicleBody; anchors: { front: number; rear: number }; column: Column; y: number }) {
  const isFront = zone === 'front' || zone === 'frontCorner' || zone === 'sideFront'
  const width = valueAt(body.side, y)
  const end = valueAt(isFront ? body.front : body.rear, y)
  const sign = isFront ? -1 : 1
  const { bow, depth, across } = planAt(isFront ? body.frontPlan : body.rearPlan, y)
  const flat = width - across
  const sideEnd = end + sign * (bow + depth)
  if (zone === 'side') return tapered(Math.min(Math.max(t, sideEnd), frontEnd({ body, y })), y, width)
  if (zone === 'sideFront') {
    const start = Math.min(anchors.front, sideEnd)
    return tapered(start + (sideEnd - start) * t, y, width)
  }
  if (zone === 'sideRear') return tapered(sideEnd + (Math.max(anchors.rear, sideEnd) - sideEnd) * t, y, width)
  if (zone === 'front' || zone === 'tail') {
    const z = flat * (isFront ? 1 - t : t)
    return tapered(end + sign * bow * (z / width) ** 2, y, z)
  }
  const angle = (isFront ? 1 - t : t) * (Math.PI / 2)
  const z = flat + across * Math.sin(angle)
  return tapered(end + sign * (bow * (z / width) ** 2 + depth * (1 - Math.cos(angle))), y, z)
}

/** Grows smoothly from the doors to the window sill and from there to the roof */
function liftAt({ body: { lift, blind, screen }, x, y }: { body: VehicleBody; x: number; y: number }) {
  if (!lift || y <= blind.low - liftStart) return 0
  const waist = interpolateKnots(lift.waist, x)
  if (y <= blind.low) return waist * eased((y - blind.low + liftStart) / liftStart)
  return waist + (interpolateKnots(lift.roof, x) - waist) * eased(Math.min((y - blind.low) / (screen.top - blind.low), 1))
}

function eased(t: number) {
  return t * t * (3 - 2 * t)
}

/** x where the straight side meets the front corner */
function frontEnd({ body, y }: { body: VehicleBody; y: number }) {
  const { bow, depth } = planAt(body.frontPlan, y)
  return valueAt(body.front, y) - bow - depth
}

/** The body gets a little narrower towards the front */
function tapered(x: number, y: number, z: number) {
  const t = Math.min(Math.max((x - 0.7) / 1.8, 0), 1)
  return new Vector3(x, y, z * (1 - 0.035 * t * t))
}

/** Side surface point at a given x and height, also around the corners */
function sideAt({ body, anchors, x, y }: { body: VehicleBody; anchors: { front: number; rear: number }; x: number; y: number }) {
  const isFront = x > 0
  const start = pointAt({ body, anchors, column: { zone: isFront ? 'sideFront' : 'sideRear', t: isFront ? 1 : 0 }, y })
  if (isFront ? x <= start.x : x >= start.x) return pointAt({ body, anchors, column: { zone: 'side', t: x }, y })
  let [from, to] = [0, 1]
  for (let i = 0; i < 14; i++) {
    const middle = (from + to) / 2
    if (pointAt({ body, anchors, column: { zone: isFront ? 'frontCorner' : 'tailCorner', t: middle }, y }).x < x) from = middle
    else to = middle
  }
  return pointAt({ body, anchors, column: { zone: isFront ? 'frontCorner' : 'tailCorner', t: (from + to) / 2 }, y })
}

function planAt(knots: PlanKnot[], y: number) {
  const read = (key: 'bow' | 'depth' | 'across') => valueAt(knots.map((knot): Knot => [knot.y, knot[key]]), y)
  return { bow: read('bow'), depth: read('depth'), across: read('across') }
}

/** Straight lines between knots, flat outside of them: sheet metal keeps its edges */
function valueAt(knots: Knot[], at: number) {
  const next = knots.findIndex((knot) => knot[0] >= at)
  if (next === 0) return knots[0][1]
  if (next < 0) return knots[knots.length - 1][1]
  const [[y0, a], [y1, b]] = [knots[next - 1], knots[next]]
  return a + ((b - a) * (at - y0)) / (y1 - y0)
}
