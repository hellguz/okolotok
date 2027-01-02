import type { Node } from 'three/webgpu'
import { Break, If, int, Loop, vec4 } from 'three/tsl'
import { config } from '../config'

/** More than there are lamps, and small enough for two in one number of 24 exact bits, so up to eight lamps cost one reading */
const most = 4096

/** Four numbers for a cell from the lamps that light it, strongest first; 0 stands for none */
export function packLamps(lamps: number[]) {
  if (lamps.length > 8 || lamps.some((lamp) => lamp + 1 >= most)) throw new Error('Too many lamps for the list of a cell')
  return [0, 1, 2, 3].map((k) => (lamps[k] ?? -1) + 1 + ((lamps[k + 4] ?? -1) + 1) * most)
}

export function unpackLamps(numbers: ArrayLike<number>) {
  const list = Array.from(numbers)
  return [...list.map((number) => number % most), ...list.map((number) => Math.floor(number / most))].filter((lamp) => lamp > 0).map((lamp) => lamp - 1)
}

/** Runs shader code for each lamp of a cell and stops after the last */
export function eachLamp({ numbers, run }: { numbers: Node<'vec4'>; run: (lamp: Node<'int'>) => void }) {
  const { perCell, asLoop } = config.lamps
  // the first number is the next lamp; what is left of it, the second lamp in it, queues up behind the others
  const queue = numbers.toVar()
  if (!asLoop) {
    for (let i = 0; i < perCell; i++) {
      const next = takeLamp(queue)
      If(next.greaterThan(0), () => run(next.sub(1).toVar()))
    }
    return
  }
  Loop(perCell, () => {
    const next = takeLamp(queue)
    If(next.equal(0), () => {
      Break()
    })
    run(next.sub(1).toVar())
  })
}

function takeLamp(queue: Node<'vec4'>) {
  const rest = queue.x.div(most).floor().toVar()
  const next = int(queue.x.sub(rest.mul(most))).toVar()
  queue.assign(vec4(queue.yzw, rest))
  return next
}
