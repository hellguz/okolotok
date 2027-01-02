/** Free stretches of a long list, from which pieces are taken and to which they come back */
export class RoomList {
  private readonly free: { start: number; end: number }[]

  constructor(size: number) {
    this.free = [{ start: 0, end: size }]
  }

  /** The start of a free piece, or undefined where none is long enough */
  take(size: number) {
    const fitting = this.free.filter(({ start, end }) => end - start >= size)
    if (fitting.length === 0) return undefined
    const tightest = fitting.reduce((best, room) => (room.end - room.start < best.end - best.start ? room : best))
    const { start } = tightest
    tightest.start += size
    if (tightest.start === tightest.end) this.free.splice(this.free.indexOf(tightest), 1)
    return start
  }

  give({ start, size }: { start: number; size: number }) {
    if (size === 0) return
    const end = start + size
    const before = this.free.find((room) => room.end === start)
    const after = this.free.find((room) => room.start === end)
    if (before && after) {
      before.end = after.end
      this.free.splice(this.free.indexOf(after), 1)
    } else if (before) before.end = end
    else if (after) after.start = start
    else this.free.push({ start, end })
  }
}
