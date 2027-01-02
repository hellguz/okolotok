export type VehicleTile = 'side' | 'front' | 'rear' | 'rearBlind' | 'sideBlind' | 'top' | 'bonnet' | 'wheel' | 'plate'

interface TileArea { left: number; bottom: number; width: number; height: number; scale: number; originX: number; originY: number }

export const vehicleAtlasSize = { width: 2048, height: 1904 }

/** Where each projection sits in the texture, in pixels from the top left; scale is pixels per metre and origin the metre value at the left and bottom edge */
export const vehicleTiles: Record<VehicleTile, TileArea> = {
  side: { left: 8, bottom: 944, width: 1980, height: 936, scale: 360, originX: -2.75, originY: 0 },
  front: { left: 8, bottom: 1892, width: 378, height: 936, scale: 360, originX: -0.02, originY: 0 },
  rear: { left: 394, bottom: 1892, width: 378, height: 936, scale: 360, originX: -0.02, originY: 0 },
  rearBlind: { left: 780, bottom: 1892, width: 378, height: 936, scale: 360, originX: -0.02, originY: 0 },
  sideBlind: { left: 1168, bottom: 1186, width: 868, height: 228, scale: 260, originX: -2.75, originY: 1.08 },
  top: { left: 1168, bottom: 1358, width: 868, height: 168, scale: 160, originX: -2.72, originY: -0.02 },
  bonnet: { left: 1556, bottom: 1676, width: 480, height: 314, scale: 300, originX: 1.1, originY: -0.02 },
  wheel: { left: 1168, bottom: 1742, width: 380, height: 380, scale: 188, originX: -1.01, originY: -1.01 },
  plate: { left: 1168, bottom: 1820, width: 324, height: 68, scale: 600, originX: -0.27, originY: -0.0565 },
}

/** Pixels between the four number plates, two beside each other in two rows below the wheel */
export const plateStep = { x: 332, y: 74 }

const swatchNames = ['rubber', 'plastic', 'black', 'chrome', 'rim', 'steel', 'mirror', 'paint', 'red'] as const

export type VehicleSwatch = (typeof swatchNames)[number]

/** Plain colour cells for small parts */
export const vehicleSwatches = swatchNames.map((name, i) => ({ name, left: 1560 + i * 52, top: 1690, size: 46 }))
