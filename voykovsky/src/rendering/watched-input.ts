/** A uniform, a list of numbers or a texture as a node of three.js holds it */
export interface ValueNode { value: unknown }

interface Matrix { elements: number[] }
interface Colour { r: number; g: number; b: number }
interface Vector { x: number; y: number; z?: number; w?: number }
interface Picture { version: number; isStorageTexture?: boolean; isVideoTexture?: boolean; isExternalTexture?: boolean; isHTMLTexture?: boolean }
interface List { version: number; isBufferAttribute?: boolean }
/** What the renderer keeps of textures and lists of numbers on the chip; each gets a new entry when the chip gets it anew */
export interface Keepers { textures: { get(texture: object): object }; attributes: { get(attribute: object): { generation?: number } } }

/** One value that many materials read: remembers what it was when last looked at, so that a change is found once instead of once per object. Looked at some thousand times per frame, so its functions take their input one by one instead of as an object that would have to be made each time */
export class WatchedInput {
  readonly name: string
  /** The count of all changes at its own last one */
  changedAt = 0
  /** The pass and the count of node calls at the last look: until one of them moves on, nothing can have changed it */
  renderId = -1
  stir = -1
  /** How often it changed, for finding what keeps objects from being skipped */
  changes = 0
  readonly node: ValueNode
  private numbers = new Float64Array(16)
  private count = -1
  /** The value at the last look, and the same once more as the kind it was found to be, so that each kind is read in its own place */
  private last: unknown = undefined
  private vector: Vector | undefined = undefined
  private colour: Colour | undefined = undefined
  private matrix: Matrix | undefined = undefined
  private array: ArrayLike<number> | undefined = undefined
  private texture: Picture | undefined = undefined
  private list: List | undefined = undefined
  private version = -1
  private kept: object | undefined = undefined
  private generation: number | undefined = undefined
  /** The pass in which the renderer was last asked for its entry */
  private askedIn = -1

  constructor({ node, name }: { node: ValueNode; name: string }) {
    this.node = node
    this.name = name
  }

  /** True if the value is another than at the last look; a kind of value that is not known counts as changed every time */
  look(keepers: Keepers, renderId: number) {
    const isSame = this.compare(keepers, renderId)
    if (!isSame) this.changes++
    return !isSame
  }

  private compare(keepers: Keepers, renderId: number) {
    const { value } = this.node
    if (typeof value === 'number') return this.keep1(value)
    if (value !== this.last) this.sort(value)
    const { vector, colour, texture, matrix, list, array } = this
    if (vector) return this.keep4(vector.x, vector.y, vector.z ?? 0, vector.w ?? 0)
    if (texture) return this.keepTexture(texture, keepers.textures, renderId)
    if (colour) return this.keep4(colour.r, colour.g, colour.b, 0)
    if (matrix) return this.keepList(matrix.elements)
    if (list) return this.keepAttribute(list, keepers.attributes, renderId)
    if (array) return this.keepList(array)
    if (typeof value === 'boolean') return this.keep1(Number(value))
    return false
  }

  /** Finds the kind of another value than the last one; what it holds is compared afterwards */
  private sort(value: unknown) {
    this.last = value
    this.vector = this.colour = this.matrix = this.array = this.texture = this.list = undefined
    this.count = -1
    if (typeof value !== 'object' || value === null) return
    if (isPicture(value)) this.texture = value
    else if (isColour(value)) this.colour = value
    else if (isMatrix(value)) this.matrix = value
    else if (isList(value)) this.list = value
    else if (ArrayBuffer.isView(value) && isNumbers(value)) this.array = value
    else if (isVector(value)) this.vector = value
  }

  private keep1(value: number) {
    const { numbers } = this
    const isSame = this.count === 1 && numbers[0] === value
    numbers[0] = value
    this.count = 1
    return isSame
  }

  private keep4(x: number, y: number, z: number, w: number) {
    const { numbers } = this
    const isSame = this.count === 4 && numbers[0] === x && numbers[1] === y && numbers[2] === z && numbers[3] === w
    numbers[0] = x
    numbers[1] = y
    numbers[2] = z
    numbers[3] = w
    this.count = 4
    return isSame
  }

  private keepList(list: ArrayLike<number>) {
    if (list.length > this.numbers.length) this.numbers = new Float64Array(list.length)
    const { numbers } = this
    let isSame = this.count === list.length
    for (let i = 0; i < list.length; i++) {
      if (numbers[i] !== list[i]) isSame = false
      numbers[i] = list[i]
    }
    this.count = list.length
    return isSame
  }

  /** A list that shaders read as a storage buffer: new contents, or one that the chip has to get again */
  private keepAttribute(list: List, attributes: Keepers['attributes'], renderId: number) {
    if (this.count === 0 && this.version === list.version && this.askedIn === renderId) return true
    this.askedIn = renderId
    const kept = attributes.get(list)
    const isSame = this.count === 0 && this.version === list.version && this.kept === kept && this.generation === kept.generation
    this.count = 0
    this.version = list.version
    this.kept = kept
    this.generation = kept.generation
    return isSame
  }

  /** New contents, or a picture that the chip lost and has to get again; another picture was found before */
  private keepTexture(texture: Picture, textures: Keepers['textures'], renderId: number) {
    // three.js makes the smaller versions of such a texture, or fetches the frame of a film, while it looks at the material
    if (texture.isStorageTexture || texture.isVideoTexture || texture.isExternalTexture || texture.isHTMLTexture) return false
    // the chip loses a picture only when it is thrown away, which is found in the next pass at the latest
    if (this.count === 0 && this.version === texture.version && this.askedIn === renderId) return true
    this.askedIn = renderId
    const kept = textures.get(texture)
    const isSame = this.count === 0 && this.version === texture.version && this.kept === kept
    this.count = 0
    this.version = texture.version
    this.kept = kept
    return isSame
  }
}

function isMatrix(value: object): value is Matrix {
  return 'elements' in value && Array.isArray(value.elements)
}

function isNumbers(value: ArrayBufferView): value is Float32Array {
  return !(value instanceof DataView)
}

function isPicture(value: object): value is Picture {
  return 'isTexture' in value && value.isTexture === true && 'version' in value
}

function isList(value: object): value is List {
  return 'isBufferAttribute' in value && value.isBufferAttribute === true && 'version' in value
}

function isColour(value: object): value is Colour {
  return 'isColor' in value && value.isColor === true
}

function isVector(value: object): value is Vector {
  return 'x' in value && 'y' in value
}
