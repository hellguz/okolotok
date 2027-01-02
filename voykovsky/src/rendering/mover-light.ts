import type { Node, StorageBufferNode } from 'three/webgpu'
import { cameraViewMatrix, exp, float, If, int, Loop, mix, normalView, positionWorld, smoothstep, vec3, vec4 } from 'three/tsl'
import { config } from '../config'

/**
 * Numbers of four that describe the lamps of one mover:
 * 0: the middle between its headlamps, and how far they reach;
 * 1: its heading over the ground, how much it climbs per metre in between, and half the gap between the lamps;
 * 2: light of one headlamp in red, green and blue, and that of the tail;
 * 3: metres without a house ahead, in the four directions of beamWays from left to right;
 * 4: the tail, and metres without a house behind it;
 * 5: the direction backwards from the tail over the ground, which is not that of the front while a long tram bends.
 */
export const moverRows = 6
/** Metres to the right per metre ahead */
export const beamWays = [-0.45, -0.15, 0.15, 0.45]
/** Metres that the glow of a tail reaches */
export const tailReach = 7

const tailColour = [1, 0.035, 0.015]
/** Width of the bright middle of a beam and of its faint sides, as metres aside per metre ahead, and their shares */
const lobes = [{ width: 0.13, share: 0.7 }, { width: 0.4, share: 0.3 }]

/** Metres from the middle of a person: half the width of the body and of the head, how soft the edges are, and how near a lit spot may be to belong to that person */
const person = { body: 0.2, head: 0.1, soft: 0.05, self: 0.4 }

interface Shine { lightDirection: Node<'vec3'>; lightColor: Node<'vec3'> }

/** Headlamps of movers with the cut edge of low beams, and the red of their tails, with the shadows of houses and of people. shine adds what comes from one direction */
export function moverLight({ numbers, start, count, people, isThin, shine }: { numbers: StorageBufferNode<'vec4'>; start: number; count: Node<'int'>; people: { start: number; count: Node<'int'> }; isThin: boolean; shine: (light: Shine) => void }) {
  const { reach: most, near } = config.moverLamps
  Loop(count, ({ i }) => {
    const at = int(i).mul(moverRows).add(start).toVar()
    const front = vec4(numbers.element(at)).toVar()
    const way = positionWorld.sub(front.xyz).toVar()
    // most pixels end here
    If(way.dot(way).lessThan(most * most), () => {
      const pose = vec4(numbers.element(at.add(1))).toVar()
      const light = vec4(numbers.element(at.add(2))).toVar()
      const along = way.x.mul(pose.x).add(way.z.mul(pose.z)).toVar()
      const aside = way.z.mul(pose.x).sub(way.x.mul(pose.z)).toVar()
      const colour = vec3(0).toVar()
      If(along.greaterThan(0.05), () => {
        const squared = way.dot(way).toVar()
        const free = vec4(numbers.element(at.add(3))).toVar()
        const turn = aside.div(along).toVar()
        const rise = way.y.sub(pose.y.mul(along)).div(along).toVar()
        const fade = squared.div(front.w.mul(front.w)).oneMinus().max(0).toVar()
        const spread = beam(aside.sub(pose.w).div(along)).add(beam(aside.add(pose.w).div(along)))
        // bright just below the cut, much less at the feet of the car, and a little stray light above
        const upright = smoothstep(0.01, -0.02, rise).mul(0.97).add(0.03).div(rise.min(0).div(0.15).pow2().add(1))
        const open = smoothstep(3, 1.5, along.sub(findFree({ free, turn })))
        colour.assign(light.rgb.mul(spread).mul(upright).mul(open).mul(fade.mul(fade)).div(squared.max(near * near)))
        If(colour.r.greaterThan(0.0005), () => {
          colour.mulAssign(passPeople({ numbers, people, front: front.xyz, way, gap: pose.w }))
        })
      }).ElseIf(light.w.greaterThan(0), () => {
        const tail = vec4(numbers.element(at.add(4))).toVar()
        // from now on seen from the tail
        way.assign(positionWorld.sub(tail.xyz))
        const squared = way.dot(way).toVar()
        If(squared.lessThan(tailReach * tailReach), () => {
          const back = vec4(numbers.element(at.add(5)))
          const behind = way.xz.dot(back.xy).max(0).toVar()
          const fade = squared.div(tailReach * tailReach).oneMinus().toVar()
          colour.assign(vec3(...tailColour).mul(light.w).mul(fade.mul(fade)).mul(smoothstep(1.5, 0.5, behind.sub(tail.w))).mul(behind.div(squared.sqrt().max(0.01))).div(squared.max(0.3)))
        })
      })
      If(colour.r.greaterThan(0.0005), () => {
        const lightDirection = cameraViewMatrix.transformDirection(way.normalize().negate()).toVar()
        If(isThin ? int(1).greaterThan(0) : normalView.dot(lightDirection).greaterThan(0), () => shine({ lightDirection, lightColor: colour }))
      })
    })
  })
}

/** Share of the light of two headlamps that comes past everybody on the way: upright figures with a narrower head, each of the lamps with a shadow of its own */
function passPeople({ numbers, people, front, way, gap }: { numbers: StorageBufferNode<'vec4'>; people: { start: number; count: Node<'int'> }; front: Node<'vec3'>; way: Node<'vec3'>; gap: Node<'float'> }) {
  const free = float(1).toVar()
  const length = way.xz.length().max(0.01).toVar()
  const ahead = way.xz.div(length).toVar()
  Loop(people.count, ({ i }) => {
    const who = vec4(numbers.element(int(i).add(people.start))).toVar()
    const to = who.xz.sub(front.xz).toVar()
    const gone = to.dot(ahead).toVar()
    If(gone.greaterThan(0.3).and(gone.lessThan(length.sub(person.self))), () => {
      const share = gone.div(length).toVar()
      const aside = to.x.mul(ahead.y).sub(to.y.mul(ahead.x)).toVar()
      const height = front.y.add(way.y.mul(share)).sub(who.y).toVar()
      const half = mix(person.body, person.head, smoothstep(who.w.sub(0.36), who.w.sub(0.26), height)).toVar()
      const shift = gap.mul(share.oneMinus()).toVar()
      const hidden = cover({ off: aside.sub(shift), half }).add(cover({ off: aside.add(shift), half })).mul(0.5)
      free.mulAssign(hidden.mul(smoothstep(who.w.add(0.03), who.w.sub(0.03), height)).oneMinus())
    })
  })
  return free
}

function cover({ off, half }: { off: Node<'float'>; half: Node<'float'> }) {
  return smoothstep(half.add(person.soft), half.sub(person.soft), off.abs())
}

function beam(turn: Node<'float'>) {
  const [middle, sides] = lobes.map(({ width, share }) => exp(turn.div(width).pow2().negate()).mul(share))
  return middle.add(sides)
}

/** Between the four measured directions */
function findFree({ free, turn }: { free: Node<'vec4'>; turn: Node<'float'> }) {
  const share = turn.add(0.45).div(0.3).clamp(0, 3).toVar()
  return mix(mix(mix(free.x, free.y, share.min(1)), free.z, share.sub(1).clamp()), free.w, share.sub(2).clamp())
}
