import { uniform } from 'three/tsl'
import { config } from '../config'

const state: { areWritten: boolean | undefined } = { areWritten: undefined }

/** 1 while the dark corners are on, for programs that write the normals either way */
export const cornersOn = uniform(0).onRenderUpdate(() => (config.picture.hasOcclusion ? 1 : 0))

/** Whether the programs of the scene write the normals that dark corners and water mirrors read: as the corners are when the first material asks, so a start without them stays lean. Switching the corners off on the running page leaves the programs as they are, because every one of them would have to be written again, and cornersOn tells them; switching them on where no program writes normals needs needNormals() and new programs */
export function writesNormals() {
  state.areWritten ??= config.picture.hasOcclusion
  return state.areWritten
}

/** From now on programs are to write the normals; true if that is new, and all of them have to be built again */
export function needNormals() {
  if (writesNormals()) return false
  state.areWritten = true
  return true
}
