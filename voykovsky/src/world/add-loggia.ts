import { Color } from 'three/webgpu'
import { Face } from '../geometry/face'
import { addSkin } from './add-skin'
import { addWindow } from './add-window'
import type { FacadeJob, Finish } from './facade-job'

const recess = 1.7
/** Half the width of a column */
const half = 0.55
const cement = new Color('#b5b1a7')

/** Recess over several levels behind a row of square columns; the windows of the top level are arched */
export function addLoggia({ job, finish, from, to, first, end, columns }: { job: FacadeJob; finish: Finish; from: number; to: number; first: number; end: number; columns: number }) {
  const { layers: { plaster }, face, style, bottom, accent } = job
  const [low, high] = [bottom + first * style.floor, bottom + end * style.floor]
  const back = new Face({ from: face.point(from, 0, -recess), to: face.point(to, 0, -recess) })
  const bay = (to - from) / (columns - 1)
  for (let level = first; level < end; level++) {
    const base = bottom + level * style.floor
    if (level > first) face.box({ builder: plaster, min: [from, base - 0.2, -recess], max: [to, base, -0.75], colour: cement })
    for (let i = 0; i < columns - 1; i++) {
      const middle = (i + 0.5) * bay
      addWindow({ job: { ...job, face: back }, rect: [i * bay, (i + 1) * bay, base, base + style.floor], holes: [[middle - 0.8, middle + 0.8, base + 0.3, base + 2.7]], colour: finish.wall, skin: finish.skin, width: bay, options: { shape: level === end - 1 ? 'arch' : undefined } })
      for (let k = 0; k < 7; k++) face.box({ builder: plaster, min: [from + i * bay + 0.4 + (k * (bay - 0.9)) / 6, base, -1], max: [from + i * bay + 0.5 + (k * (bay - 0.9)) / 6, base + 0.85, -0.9], colour: accent, hasBack: true })
      face.box({ builder: plaster, min: [from + i * bay, base + 0.85, -1.05], max: [from + (i + 1) * bay, base + 0.97, -0.85], colour: accent, hasBack: true })
    }
  }
  for (let i = 0; i < columns; i++) {
    const u = Math.min(Math.max(from + i * bay, from + half), to - half)
    face.box({ builder: plaster, min: [u - half, low, -0.7], max: [u + half, high, 0.4], colour: accent, hasBack: true })
    face.box({ builder: plaster, min: [u - half - 0.12, high - 0.55, -0.7], max: [u + half + 0.12, high - 0.2, 0.52], colour: accent })
    face.box({ builder: plaster, min: [u - half - 0.1, low, -0.7], max: [u + half + 0.1, low + 0.4, 0.48], colour: accent })
  }
  // lining of the recess
  const floor = [face.point(from, low, 0), face.point(to, low, 0), face.point(to, low, -recess), face.point(from, low, -recess)]
  plaster.quad(floor[0], floor[1], floor[2], floor[3], [0, 0, to - from, recess], cement)
  plaster.quad(face.point(from, high, -recess), face.point(to, high, -recess), face.point(to, high, 0), face.point(from, high, 0), [0, 0, to - from, recess], cement)
  const cheeks = [new Face({ from: face.point(from, 0, 0), to: face.point(from, 0, -recess) }), new Face({ from: face.point(to, 0, -recess), to: face.point(to, 0, 0) })]
  for (const cheek of cheeks) addSkin({ job: { ...job, face: cheek }, skin: finish.skin, rect: [0, recess, low, high], colour: finish.wall, width: recess })
}
