/**
 * How a stamp looks, worked out from its seed, so the same stamp always looks
 * the same: shape, ink color, the word on it, a small emblem, and a slight
 * tilt and offset on the page.
 */
export type StampShape = 'circle' | 'oval' | 'rect' | 'octagon'
export type StampEmblem = 'plane' | 'star' | 'ship' | 'mountain' | 'sun'

export interface StampDesign {
  shape: StampShape
  ink: string
  word: string
  emblem: StampEmblem
  doubleBorder: boolean
  /** Degrees, -14 to 14. */
  rotate: number
  /** Offset within its spot on the page, as a fraction of the spot, -0.08 to 0.08. */
  dx: number
  dy: number
  /** Seed for the ink texture. */
  texture: number
}

export const INKS = ['#b3261e', '#1d4e89', '#2e6b3a', '#6b3fa0', '#8a5a2b', '#0f5c63', '#a0335a']
const SHAPES: StampShape[] = ['circle', 'oval', 'rect', 'octagon']
const WORDS = ['ARRIVED', 'ENTRY', 'ADMITTED', 'VISITED', 'WELCOME', 'ARRIVAL']
const EMBLEMS: StampEmblem[] = ['plane', 'star', 'ship', 'mountain', 'sun']

/** mulberry32: a tiny seeded random number generator. */
function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function stampDesign(seed: number): StampDesign {
  const r = random(seed)
  const pick = <T,>(list: T[]) => list[Math.floor(r() * list.length)]!
  return {
    shape: pick(SHAPES),
    ink: pick(INKS),
    word: pick(WORDS),
    emblem: pick(EMBLEMS),
    doubleBorder: r() < 0.5,
    rotate: Math.round((r() * 28 - 14) * 10) / 10,
    dx: Math.round((r() * 0.16 - 0.08) * 1000) / 1000,
    dy: Math.round((r() * 0.16 - 0.08) * 1000) / 1000,
    texture: Math.floor(r() * 1000),
  }
}
