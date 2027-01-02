/** Metres of the grooves that a foot of this length draws into deep snow behind its heel and ahead of its tip; none in snow that it steps over */
export function findDrag({ depth, length }: { depth: number; length: number }) {
  return Math.min(Math.max((depth - 0.05) * 2.2, 0), length * 0.9)
}
