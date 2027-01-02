import { windowDisplays, type WindowDisplay } from './window-display'

/** Order known to the glass material, which draws the room */
const rooms = { home: 0, stairs: 1, shop: 2, office: 3, balcony: 4, empty: 5 }

export type RoomKind = keyof typeof rooms

/** Room, seed and display of a window as one number for the glass material: eights are the display, the rest is the room and its fraction the seed */
export function packRoom({ room, seed, display }: { room: RoomKind; seed: number; display?: WindowDisplay }) {
  const eights = display ? windowDisplays.indexOf(display) + 1 : 0
  return eights * 8 + rooms[room] + 0.02 + seed * 0.96
}
