export const paletteNames = ['ember', 'sand', 'riso', 'velvet', 'meadow', 'ink'] as const

export type PaletteName = (typeof paletteNames)[number]

/** Five colours each, from dark to light, for the tones of the picture */
export const palettes: Record<PaletteName, string[]> = {
  ember: ['#0b0c17', '#2b4fe3', '#df4034', '#f79440', '#fdeedb'],
  sand: ['#2a2036', '#7d4c66', '#cf7a5c', '#efb679', '#fdf1dc'],
  riso: ['#12183a', '#2f5fa8', '#e0637a', '#f7c06f', '#fdf4e3'],
  velvet: ['#110d24', '#46338a', '#bd4c86', '#f3a184', '#fdebdb'],
  meadow: ['#0f1a1e', '#1f5a5c', '#5f9c6c', '#dcc877', '#fbf4df'],
  ink: ['#0d0e12', '#3c3f49', '#7e7f84', '#c0bcb3', '#f7f1e6'],
}
