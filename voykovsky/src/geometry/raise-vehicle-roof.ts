import type { Knot } from './interpolate-knots'
import type { VehicleBody } from './vehicle-body'

/** Share of the extra height by which the raised roof leans back at the front and inwards at the sides */
const lean = { front: 0.42, side: 0.07 }

/** The same body with a higher roof: a plain wall between the upper window edge and the rounded roof edge */
export function raiseVehicleRoof(body: VehicleBody, raise: number): VehicleBody {
  if (raise === 0) return body
  const { top } = body.screen
  const lift = (knots: Knot[], shift: number) => liftKnots({ knots, top, raise, shift })
  return {
    ...body,
    front: lift(body.front, -raise * lean.front),
    rear: lift(body.rear, 0),
    side: lift(body.side, -raise * lean.side),
    frontPlan: body.frontPlan.map((knot) => (knot.y > top ? { ...knot, y: knot.y + raise } : knot)),
    rearPlan: body.rearPlan.map((knot) => (knot.y > top ? { ...knot, y: knot.y + raise } : knot)),
    creases: [...body.creases, top],
    rows: body.rows.flatMap(([y, level]): VehicleBody['rows'] => (y < top ? [[y, level]] : y === top ? [[y, level], [y + raise, level]] : [[y + raise, level]])),
  }
}

function liftKnots({ knots, top, raise, shift }: { knots: Knot[]; top: number; raise: number; shift: number }) {
  return knots.flatMap(([y, value]): Knot[] => {
    if (y < top) return [[y, value]]
    return y === top ? [[y, value], [y + raise, value + shift]] : [[y + raise, value + shift]]
  })
}
