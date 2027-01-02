/** Numbers in a typed array that grows as needed; adding to it is much faster than to a plain array */
export class NumberList<T extends Float32Array | Uint32Array> {
  length = 0
  values: T
  private create: (size: number) => T

  constructor(create: (size: number) => T) {
    this.create = create
    this.values = create(64)
  }

  /** Makes room for more numbers and returns the place of the first one */
  extend(count: number) {
    const start = this.length
    this.length += count
    if (this.length <= this.values.length) return start
    const larger = this.create(Math.max(this.length, this.values.length * 2))
    larger.set(this.values)
    this.values = larger
    return start
  }

  /** A copy without the spare room */
  toArray() {
    const exact = this.create(this.length)
    exact.set(this.values.subarray(0, this.length))
    return exact
  }
}
