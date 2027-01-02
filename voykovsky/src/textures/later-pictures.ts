import type { Texture } from 'three/webgpu'

/** A picture that starts as plain pixels, so that the start waits for nothing, and is packed once the place has opened (pack-later-pictures.ts): a sheet that the page drew and never draws again, such as signs, adverts and bills, one picture of a scanned surface with its file and its pixels across, or a data texture with one number per pixel that says how much is covered */
export type LaterPicture = { map: Texture; kind: 'sheet' } | { map: Texture; kind: 'color' | 'normal' | 'rough'; file: Blob; side: number } | { map: Texture; kind: 'coverage' }

/** What waits to be packed. Whoever makes such a picture anew, for another detail, adds it again; one that has been disposed of meanwhile is skipped */
export const laterPictures: LaterPicture[] = []
