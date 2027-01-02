/** The family of packed blocks that the graphics chip reads for colours with opacity and for one or two numbers per pixel; undefined where such pictures stay plain */
export interface Blocks { colour: 'bc' | 'astc' | undefined; numbers: 'bc' | 'eac' | undefined }

const state: { answer: (blocks: Blocks) => void } = { answer: () => undefined }

/** Which packed blocks pictures go to the graphics chip as, a quarter of the bytes: see find-blocks.ts. Known a while after the start, as the chip takes its time to answer; whoever paints meanwhile waits for it only at the end */
export const packing = new Promise<Blocks>((resolve) => { state.answer = resolve })

/** Called once on the page when the chip has answered, and in every worker when the page passes the answer on */
export function tellPacking(blocks: Blocks) {
  state.answer(blocks)
}
