import { StorageBufferAttribute } from 'three/webgpu'
import { storage } from 'three/tsl'
import { boneCount } from './bones'
import { bodyCount } from './wardrobes'

/** For every kind of body who is drawn at each mesh level, and last who casts a shadow: lists of this length, each entry (number of the record, how much of it shows) */
export const listLength = 64
export const listsPerBody = 5
export const listCount = listsPerBody * bodyCount
/** Most people drawn at once, and the groups of four numbers that each of them has */
export const mostRecords = 96
export const recordSize = 12
/** First group of the records and of the lists, which come after them */
export const recordStart = 0
export const listStart = mostRecords * recordSize
/** Groups of one pose: a turn and a shift per bone. Every person has two poses, that of this picture and the one before */
export const poseSize = boneCount * 2

/** The two lists of numbers that all passes read: who is drawn and how, written by the page once per picture, and the bones, written by the graphics chip */
export class CrowdBuffers {
  readonly numbers = new Float32Array((listStart + listLength * listCount) * 4)
  readonly people = new StorageBufferAttribute(this.numbers, 4)
  readonly poses: StorageBufferAttribute

  constructor(capacity: number) {
    this.poses = new StorageBufferAttribute(new Float32Array(capacity * poseSize * 2 * 4), 4)
  }

  get peopleNode() {
    return storage(this.people, 'vec4').toReadOnly()
  }

  /** For drawing */
  get posesNode() {
    return storage(this.poses, 'vec4').toReadOnly()
  }

  /** Sends to the graphics chip what is used: the first records, and the lists of some bodies */
  send({ records, bodies: { first, end } }: { records: number; bodies: { first: number; end: number } }) {
    const perBody = listLength * listsPerBody * 4
    this.people.clearUpdateRanges()
    this.people.addUpdateRange(recordStart * 4, records * recordSize * 4)
    this.people.addUpdateRange(listStart * 4 + first * perBody, (end - first) * perBody)
    this.people.needsUpdate = true
  }
}
