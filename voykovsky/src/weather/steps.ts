/** Work that pauses after every small piece, so that it can be spread over many pictures */
export type Steps<Result> = Generator<undefined, Result, undefined>
