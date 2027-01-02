import { Color, DataTexture, LinearFilter, MathUtils } from 'three/webgpu'
import { palettes, type PaletteName } from './palettes'

type Triple = [number, number, number]

const width = 256

/** The five colours of a palette as an even run from dark to light; it holds screen values, so nothing converts them */
export function createPaletteTexture(name: PaletteName) {
  const texture = new DataTexture(new Uint8Array(width * 4), width, 1)
  texture.name = 'Palette'
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  const fill = (next: PaletteName) => {
    const { data } = texture.image
    if (data) paint({ name: next, data })
    texture.needsUpdate = true
  }
  fill(name)
  return { texture, fill }
}

function paint({ name, data }: { name: PaletteName; data: ArrayLike<number> & { [index: number]: number } }) {
  const stops = palettes[name].map(toLab)
  const colour = new Color()
  for (let i = 0; i < width; i++) {
    const at = (i / (width - 1)) * (stops.length - 1)
    const from = Math.min(Math.floor(at), stops.length - 2)
    const [l, a, b] = stops[from].map((value, k) => MathUtils.lerp(value, stops[from + 1][k], at - from))
    // back from Oklab, in which the way between two colours looks even
    const [x, y, z] = [l + 0.3963377774 * a + 0.2158037573 * b, l - 0.1055613458 * a - 0.0638541728 * b, l - 0.0894841775 * a - 1.291485548 * b].map((value) => value ** 3)
    colour.setRGB(...clamped([4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z, -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z, -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z])).convertLinearToSRGB()
    for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.round([colour.r, colour.g, colour.b][k] * 255)
    data[i * 4 + 3] = 255
  }
}

function toLab(hex: string): Triple {
  const { r, g, b } = new Color(hex)
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b)
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b)
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b)
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s]
}

function clamped([r, g, b]: Triple): Triple {
  return [MathUtils.clamp(r, 0, 1), MathUtils.clamp(g, 0, 1), MathUtils.clamp(b, 0, 1)]
}
