/** Point of the ground or of a car, and metres of snow on it per metre of heaped snow; below 0 it sinks, so that no edge shows. Under eaves sky is the place in front of them whose snow drifts in */
export interface DriftCorner { x: number; y: number; z: number; rise: number; sky?: { x: number; z: number } }

/** What a ridge needs to end in a round heap: metres of each row to the right of its line and above the ground, metres of each section past the place where it begins to end, and how many sections before and after belong to its neighbours */
export interface DriftEnds { asides: number[]; lifts: number[]; past: number[]; before: number; after: number }

/** Heap of snow as rows of corners, every row with the same number; soil is how dirty each row is, and one on the ground runs out into the snow there */
export interface Drift { rows: DriftCorner[][]; soil: number[]; isOnGround?: boolean; ends?: DriftEnds }

/** A heap that is worked out when the walker comes near */
export interface DriftPlan { x: number; z: number; create: () => Drift }
