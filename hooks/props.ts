import type { WorkProp } from '../types'
import { BLUE, GOLD, GRAY, GREEN, HAND, INK, LINE, MINT, PALE, PAPER, r, RED, times } from './pixels'

/**
 * What he works with, drawn small in the free corner above and to the left of his head while a tool runs, and the bursts
 * that go over the picture: confetti, or a sweat drop. All in his own pixels, from his own left edge.
 */

/** Where the prop sits: in the gap at his left, clear of every one of his five computers (their screens are all to his right) and low enough to stay in the band. */
const X = -12
const Y = 12

const wave = (t: number, period: number): number => Math.sin((t / period) * Math.PI * 2)

export const workProp = (prop: WorkProp, t: number, isStill = false): void => {
  const time = isStill ? 6 : t
  if (prop === 'type') {
    // Letters fly off the keys, and speed lines.
    times(3, i => {
      const u = (time * 1.5 + i * 4) % 12
      r(X + 3 + i * 4, Y + 12 - u, 3, 3, u < 8 ? PAPER : PALE)
      r(X + 4 + i * 4, Y + 13 - u, 1, 1, INK)
    })
    times(3, i => r(X - 1, Y + 3 + i * 3, 2 + ((Math.floor(time) + i) % 2), 0.5, LINE))
  } else if (prop === 'scroll') {
    // A scroll, its lines running past as he reads.
    r(X + 1, Y + 1, 12, 10, PAPER)
    r(X, Y, 14, 1.5, HAND)
    r(X, Y + 10.5, 14, 1.5, HAND)
    times(4, i => r(X + 3, Y + 2.5 + ((i * 2 + time * 0.4) % 8), i % 2 === 0 ? 8 : 6, 0.5, LINE))
  } else if (prop === 'magnify') {
    // A magnifying glass going over things.
    const x = X + 3 + Math.round(wave(time, 16) * 3)
    const y = Y + 2 + Math.round(wave(time + 4, 16) * 2)
    r(x, y, 6, 1, GRAY)
    r(x, y + 5, 6, 1, GRAY)
    r(x - 1, y + 1, 1, 4, GRAY)
    r(x + 6, y + 1, 1, 4, GRAY)
    r(x, y + 1, 6, 4, '#d8ecfa')
    r(x + 1, y + 1, 1, 1, PAPER)
    r(x + 6, y + 6, 2, 2, HAND)
    r(x + 8, y + 8, 2, 2, HAND)
  } else {
    // A hammer, knocking in a nail: up, and down with a spark.
    const isDown = Math.floor(time / 3) % 2 === 1
    r(X + 9, Y + 9, 1, 3, GRAY)
    r(X + 7, Y + 12, 6, 1, LINE)
    if (isDown) {
      r(X + 1, Y + 7, 8, 1.5, HAND)
      r(X + 8, Y + 5, 3, 4, GRAY)
      r(X + 12, Y + 6, 1, 1, GOLD)
      r(X + 6, Y + 6, 1, 1, GOLD)
    } else {
      r(X + 1, Y + 6, 7, 1.5, HAND)
      r(X + 6, Y + 1, 3, 4, GRAY)
    }
  }
}

const CONFETTI = [GOLD, GREEN, RED, BLUE, MINT, PALE, '#ee8fb4'] as const

/** Confetti over the whole picture `width` wide, or a sweat drop and a little cloud for a command that failed. `t` from 0 to 30. */
export const flairParts = (kind: 'confetti' | 'sweat', t: number, width: number): void => {
  if (kind === 'confetti') {
    times(20, i => {
      const x = ((i * 37) % 97) / 97 * width + wave(t + i * 3, 9) * 2
      const y = -4 + t * (1.2 + (i % 4) * 0.35) - (i % 5) * 3
      if (y > -2 && y < 48) r(x, y, i % 3 === 0 ? 2 : 1.5, 1, CONFETTI[i % CONFETTI.length] ?? GOLD)
    })
    return
  }
  // A drop runs down beside his head, under a small grey cloud.
  const y = 22 + Math.min(8, t * 0.5)
  r(38, y, 2, 2.5, BLUE)
  r(38.5, y - 1, 1, 1, BLUE)
  r(X + 1, Y + 2, 11, 4, '#9aa3ad')
  r(X + 3, Y, 6, 3, '#9aa3ad')
  if (Math.floor(t / 2) % 3 === 0) r(X + 6, Y + 6, 1, 3, GOLD)
}
