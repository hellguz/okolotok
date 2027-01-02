import { Color } from 'three/webgpu'
import type { LampPiece } from './landmark'
import type { LandmarkJob } from './landmark-job'

/** Glass of a lantern that shines at night and lights its surroundings */
export function addLanternLight({ job: { layers, face, entrances }, piece: { at: [u, y, d], size: [width, tall, deep], height, colour } }: { job: LandmarkJob; piece: LampPiece }) {
  const light = new Color(colour)
  face.box({ builder: layers.entranceLamp, min: [u - width / 2, y - tall / 2, d - deep / 2], max: [u + width / 2, y + tall / 2, d + deep / 2], colour: light, hasBack: true })
  const { x, y: level, z } = face.point(u, y, d + 0.3)
  entrances.push({ x, y: level, z, height, colour: light })
}
