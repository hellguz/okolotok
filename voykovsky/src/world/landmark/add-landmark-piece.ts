import { addBall } from './add-ball'
import { addCloth } from './add-cloth'
import { addGarland } from './add-garland'
import { addGlazing } from './add-glazing'
import { addLanternLight } from './add-lantern-light'
import { addLathe } from './add-lathe'
import { addPlane } from './add-plane'
import { addRailing } from './add-railing'
import { addRustic } from './add-rustic'
import { addSkin } from './add-skin'
import { addTiles } from './add-tiles'
import { addLetters } from '../details/add-letters'
import { extrude } from './extrude'
import type { LandmarkPiece } from './landmark'
import type { LandmarkJob } from './landmark-job'
import { pickPaint } from './pick-paint'
import { sweep } from './sweep'

/** Draws one piece of a landmark */
export function addLandmarkPiece({ job, piece }: { job: LandmarkJob; piece: LandmarkPiece }) {
  const { face } = job
  switch (piece.kind) {
    case 'wall': return extrude({ ...pickPaint(job, piece.finish), outline: piece.outline, holes: piece.holes, from: (piece.d ?? 0) - piece.reveal, to: piece.d ?? 0, toPoint: (u, y, d) => face.point(u, y, d), parts: 'front' })
    case 'prism': return extrude({ ...pickPaint(job, piece.finish), outline: piece.outline, holes: piece.holes, from: piece.d[0], to: piece.d[1], toPoint: (u, y, d) => face.point(u, y, d), parts: 'all' })
    case 'slab': return extrude({ ...pickPaint(job, piece.finish), outline: piece.outline.map(([u, d]) => [d, u]), holes: piece.holes?.map((hole) => hole.map(([u, d]) => [d, u])), from: piece.y[0], to: piece.y[1], toPoint: (d, u, y) => face.point(u, y, d), parts: 'all' })
    case 'cornice': return sweep({ ...pickPaint(job, piece.finish), path: piece.path, shape: piece.shape, isClosed: piece.isClosed, isMirrored: true, toPoint: (u, d, y) => face.point(u, y, d) })
    case 'trim': return sweep({ ...pickPaint(job, piece.finish), path: piece.path, shape: piece.shape, isClosed: piece.isClosed, toPoint: (u, y, d) => face.point(u, y, d) })
    case 'box': return face.box({ ...pickPaint(job, piece.finish), min: piece.min, max: piece.max, hasBack: true })
    case 'bar': return pickPaint(job, piece.finish).builder.tube({ path: piece.path.map(([u, y, d]) => face.point(u, y, d)), radii: typeof piece.radius === 'number' ? piece.path.map(() => Number(piece.radius)) : piece.radius, sides: piece.sides ?? 6, colour: pickPaint(job, piece.finish).colour })
    case 'letters': return addLetters({ job, item: { kind: 'letters', text: piece.text, at: [piece.rect[0], piece.rect[1]], y: [piece.rect[2], piece.rect[3]], d: piece.d, colour: piece.colour } })
    case 'rustic': return addRustic({ job, piece })
    case 'turned': return addLathe({ job, piece })
    case 'ball': return addBall({ job, piece })
    case 'skin': return addSkin({ job, piece })
    case 'plane': return addPlane({ job, piece })
    case 'tiles': return addTiles({ job, piece })
    case 'window': return addGlazing({ job, piece })
    case 'railing': return addRailing({ job, piece })
    case 'garland': return addGarland({ job, piece })
    case 'lamp': return addLanternLight({ job, piece })
    case 'flag': return addCloth({ job, piece })
    case 'shelter': return job.traces.addShelter(piece.corners.map(([u, y, d]) => face.point(u, y, d)))
  }
}
