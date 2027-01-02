import { Vector3 } from 'three/webgpu'
import { addTramLetters } from './add-tram-letters'
import { findBone } from './find-bone'
import { sideDisplayDepth, tatraShape } from './tatra-shape'
import { TatraShell } from './tatra-shell'
import type { TramKit } from './tram-kit'

/** What the T3 says about its line: the number on the brow and behind the rear window, both on the paper behind the windscreen and beside the first door */
export function addTatraSign({ kit, sign: { number, destination } }: { kit: TramKit; sign: { number: string; destination: string } }) {
  const { parts, bones } = kit
  const [ahead, back] = [new Vector3(0, 0, -1), new Vector3(0, 0, 1)]
  const [from, to] = tatraShape.windows.right[0]
  const z = new TatraShell(1).place({ side: 1, along: from, y: 2.3 }).position.z - sideDisplayDepth
  parts.use({ paint: 'sideLetters', bone: findBone({ bones, name: 'body' }) })
  addTramLetters({ kit, text: number, font: 'sans', middle: new Vector3(6.705, 2.75, 0), right: ahead, height: 0.165 })
  addTramLetters({ kit, text: number, font: 'sans', middle: new Vector3(-6.745, 1.75, 0.36), right: back, height: 0.16 })
  addTramLetters({ kit, text: `${number} ${destination}`, font: 'sans', middle: new Vector3((from + to) / 2, 2.32, z + 0.004), right: new Vector3(1, 0, 0), height: 0.11, widest: to - from - 0.22 })
  parts.use({ paint: 'seal' })
  addTramLetters({ kit, text: number, font: 'sans', middle: new Vector3(6.715, 1.715, 0.64), right: ahead, height: 0.09 })
  addTramLetters({ kit, text: destination, font: 'sans', middle: new Vector3(6.715, 1.715, 0.3), right: ahead, height: 0.045, widest: 0.44 })
}
