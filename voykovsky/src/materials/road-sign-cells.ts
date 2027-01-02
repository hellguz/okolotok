/** Columns and rows of the shared texture of road signs */
export const roadSignGrid = { columns: 4, rows: 16 }

/** Cell of every road sign and of the grey backs */
export const roadSignCells = { crossing: 0, bus: 1, 'no-stopping': 2, 'no-entry': 3, 'give-way': 4, 'speed-60': 5, 'speed-80': 6, 'round-back': 7, 'triangle-back': 8, 'bump-ahead': 9, 'living-zone-end': 10, 'warning-back': 11, 'square-back': 12, parking: 13, 'parallel-parking': 14,
  'pedestrian-zone': 15, 'pedestrian-zone-end': 16, footpath: 17, 'shared-path': 18, 'no-vehicles': 19, 'limited-stopping': 20, 'zone-30': 21, 'one-way': 22, 'german-crossing': 23, 'german-stop': 24, 'priority-road': 25, stop: 26, 'calm-zone': 27, 'bikes-free': 28, 'deliveries-free': 29, 'half-back': 30, 'diamond-back': 31, 'german-parking': 13,
  'no-stopping-left': 32, 'no-stopping-right': 33, 'no-stopping-both': 34, 'limited-stopping-left': 35, 'limited-stopping-right': 36, 'limited-stopping-both': 37, 'speed-30': 38, 'speed-20': 39, 'taxi-stand': 40, 'dead-end': 41, 'calm-zone-end': 42, 'straight-only': 43, 'right-only': 44, 'keep-right': 45, 'straight-or-right': 46, 'bus-lane': 47, 'cycle-track': 48, 'signals-ahead': 49, 'pedestrians-warning': 50, 'cycles-free': 51, 'fire-access': 52, 'monday-morning': 53, 'ticket-only': 54, 'residents': 55, 'half-hour': 56, 'taxi-free': 57, 'one-way-ahead': 58, 'pedestrian-area': 59, 'paid-parking': 60, 'tow-away': 61 }

export type RoadSignCell = keyof typeof roadSignCells
