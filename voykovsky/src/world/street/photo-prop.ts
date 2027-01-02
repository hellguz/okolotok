import type { Point2 } from '../area'

/** x, height above the ground at that spot, z */
export type WorldSpot = [number, number, number]

/** Post, chimney or lamp post: pairs of height and radius; lean is how far its top is off its foot, head the colour of a round lamp on it */
export interface MastProp { kind: 'mast'; at: Point2; profile: Point2[]; sides: number; angle?: number; colour: string; lean?: Point2; head?: string }

/** Block standing on the ground or base metres above it; size holds width, height and depth, angle turns its front, rim is the colour of its upper edge */
export interface BoxProp { kind: 'box'; at: Point2; angle: number; size: WorldSpot; base?: number; colour: string; layer?: 'metal' | 'plaster' | 'stone'; rim?: string }

/** Bars between any two spots */
export interface BarsProp { kind: 'bars'; lines: [WorldSpot, WorldSpot][]; size: number; colour: string }

/** Rounded strip across a road that slows cars down */
export interface HumpProp { kind: 'hump'; from: Point2; to: Point2; width: number; height: number; colour: string }

/** Worn road paint: a strip of squares, every second one bare when it is chequered; worn is the share that has gone */
export interface MarkProp { kind: 'mark'; from: Point2; to: Point2; rows: number; square: number; colour: string; worn: number; isChequered?: boolean }

/** Fence of upright bars between two spots: post is the thickness and pitch the distance of its thick posts, rails hold the heights of the level bars */
export interface FenceProp { kind: 'fence'; from: Point2; to: Point2; height: number; post: number; pitch: number; bar: number; gap: number; rails: number[]; colour: string }

/** Object beside a street that is measured in a solved photo (data/reference/photo-props.json) */
export type PhotoProp = MastProp | BoxProp | BarsProp | HumpProp | MarkProp | FenceProp
