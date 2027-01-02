import { Vector3 } from 'three/webgpu'
import { addTramLetters } from './add-tram-letters'
import { findBone } from './find-bone'
import type { TramKit } from './tram-kit'
import { displayAt, sideDisplay } from './vityaz-shape'
import { VityazShell } from './vityaz-shell'

/** What the displays of the 71-931M say: number above destination in front, both beside the first door, only the number behind */
export function addVityazSign({ kit, sign: { number, destination } }: { kit: TramKit; sign: { number: string; destination: string } }) {
  const { parts, bones } = kit
  const [front, rear] = [displayAt + 0.006, -displayAt - 0.006]
  const [ahead, back] = [new Vector3(0, 0, -1), new Vector3(0, 0, 1)]
  parts.use({ paint: 'frontLetters', bone: findBone({ bones, name: 'rear' }) })
  addTramLetters({ kit, text: number, font: 'sans', middle: new Vector3(rear, 2.48, 0), right: back, height: 0.3 })
  parts.use({ bone: findBone({ bones, name: 'front' }) })
  addTramLetters({ kit, text: number, font: 'sans', middle: new Vector3(front, 2.58, 0), right: ahead, height: 0.23 })
  addTramLetters({ kit, text: destination, font: 'sans', middle: new Vector3(front, 2.325, 0), right: ahead, height: 0.12, widest: 1.26 })
  const middle = new VityazShell(1).place({ side: 1, ...sideDisplay }).position
  parts.use({ paint: 'sideLetters' })
  addTramLetters({ kit, text: `${number} ${destination}`, font: 'sans', middle, right: new Vector3(1, 0, 0), height: 0.13, widest: 0.96 })
}
