import { Curve } from './curve'
import { TramShell } from './tram-shell'
import { vityazShape } from './vityaz-shape'

const halfWidth = new Curve([[0.1, 1.19], [0.5, 1.235], [0.9, 1.25], [2.45, 1.245], [2.93, 1.205], [3.2, 1.11], [3.38, 1.01], [3.44, 0.93]])
/** How far the nose reaches at each height */
const tip = new Curve([[0.1, 13.5], [0.35, 13.64], [0.7, 13.74], [0.95, 13.75], [1.2, 13.72], [2, 13.53], [2.6, 13.34], [2.95, 13.2], [3.15, 13.02], [3.3, 12.7], [3.38, 12.35], [3.44, 11.9]])

/** Outside of the 71-931M */
export class VityazShell extends TramShell {
  constructor(end: 1 | -1) {
    super(end, { noseStart: vityazShape.noseStart, halfWidth, tip, corner: { ahead: 0.74, across: 0.985, front: 0.74 } })
  }
}
