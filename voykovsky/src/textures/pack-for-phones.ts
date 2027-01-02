import { laterPictures, type LaterPicture } from './later-pictures'
import { packLaterPictures } from './pack-later-pictures'
import { packing } from './packing'

/** Adds a picture to those that are packed later, but only for chips with the blocks of phones: computers have the memory to keep it in plain pixels, which look a little better. isLate is for pictures that are drawn after the opening, when nobody may be packing any more */
export async function packForPhones({ picture, isLate = false }: { picture: LaterPicture; isLate?: boolean }) {
  const { colour, numbers } = await packing
  if (picture.kind === 'coverage' ? numbers !== 'eac' : colour !== 'astc') return
  laterPictures.push(picture)
  // the last loop may have ended just before this one was added
  while (isLate && laterPictures.length > 0) await packLaterPictures({ wait: 0 })
}
