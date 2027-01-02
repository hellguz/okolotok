/** Sizes in CSS pixels */
export interface ScreenSize { width: number; height: number; pixelRatio: number; words: { width: number; height: number; font: number } }

/** From the page to the worker; at is in milliseconds since 1970, as page and worker count their own time from different moments */
export type ToWorker =
  | { kind: 'open'; plate: OffscreenCanvas | undefined; words: OffscreenCanvas; size: ScreenSize; seconds: number[]; at: number; isSmall: boolean; isStill: boolean }
  | { kind: 'data'; town: Blob; ground: Blob; white: Blob }
  | { kind: 'size'; size: ScreenSize }
  | { kind: 'files'; arrived: number; asked: number }
  | { kind: 'step'; index: number; at: number }
  | { kind: 'detail'; text: string }
  | { kind: 'drag'; share: number; at: number }
  | { kind: 'drop'; at: number }
  | { kind: 'finish' }
  | { kind: 'close' }

/** From the worker to the page; report comes last and tells how smooth the plate was */
export type FromWorker = { kind: 'painted' } | { kind: 'report'; frames: number; longestGap: number; longestAt: number }
