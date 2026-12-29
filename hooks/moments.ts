import type { WorkProp } from '../types'
import type { Kind, Phase } from './sky'
import { isWet } from './sky'

/**
 * Which little moment comes next. A shuffled bag, seeded so a test can follow it: every moment is drawn once before any
 * comes round again, the one just done never comes straight back, and each draw is weighted by the time of day and the
 * weather (coffee in the morning, snacks in the afternoon, yawns at night, a pizza box late at night, the window when it
 * rains or snows, a dance right after a job well done).
 */

/** A small fast random number source, the same every time for the same seed. */
export const rngOf = (seed: number): (() => number) => {
  let a = seed >>> 0

  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)

    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export type Bag = { seed: number; left: number[]; last?: number }
export const newBag = (seed: number): Bag => ({ seed: seed >>> 0, left: [] })

/** What a draw weighs things by: the local hour, the weather, and whether the work just went well. */
export type Mood = { hour: number; phase: Phase; kind: Kind; afterDone?: boolean }
export const MORNING = (h: number): boolean => h >= 5 && h < 11
export const AFTERNOON = (h: number): boolean => h >= 12 && h < 17.5
export const NIGHT = (h: number): boolean => h >= 21 || h < 5
export const LATE_NIGHT = (h: number): boolean => h >= 23 || h < 4

/**
 * Draws the next of `count` moments. The bag is filled with as many of each as `weight(i)` says (0 leaves it out), refills
 * once empty, and the one drawn last is never drawn next, unless it is the only one there is.
 */
export const draw = (bag: Bag, count: number, weight: (i: number) => number): number => {
  const next = rngOf(bag.seed)
  bag.seed = (bag.seed * 1664525 + 1013904223) >>> 0
  const usable = (list: readonly number[]): number[] => list.filter(i => i !== bag.last && weight(i) > 0)
  let pool = usable(bag.left)
  if (pool.length === 0) {
    // A fresh bag: as many of each as it weighs now (a weight of 2.5 is two, or three half the time).
    bag.left = []
    for (let i = 0; i < count; i++) {
      const w = weight(i)
      const copies = Math.floor(w) + (next() < w - Math.floor(w) ? 1 : 0)
      for (let c = 0; c < copies; c++) bag.left.push(i)
    }
    pool = usable(bag.left)
  }
  if (pool.length === 0) pool = Array.from({ length: count }, (_, i) => i).filter(i => i !== bag.last && weight(i) > 0)
  if (pool.length === 0) pool = Array.from({ length: count }, (_, i) => i).filter(i => i !== bag.last)
  if (pool.length === 0) pool = [0]
  const picked = pool[Math.floor(next() * pool.length)] ?? pool[0] ?? 0
  const at = bag.left.indexOf(picked)
  if (at >= 0) bag.left.splice(at, 1)
  bag.last = picked

  return picked
}

/** The kinds of moment, which the weights go by. Every pastime in `idles.ts` has one. */
export type Flavour = 'coffee' | 'snack' | 'yawn' | 'stretch' | 'window' | 'dance' | 'pizza' | 'plant' | 'chair' | 'toss' | 'other'

/** How much more or less likely a moment is now. */
export const weightOf = (flavour: Flavour, mood: Mood): number => {
  const h = mood.hour
  switch (flavour) {
    case 'coffee':
      return MORNING(h) ? 4 : NIGHT(h) ? 0.5 : 1
    case 'snack':
      return AFTERNOON(h) ? 4 : 1
    case 'yawn':
      return NIGHT(h) ? 4 : MORNING(h) && h < 7 ? 2 : 0.6
    case 'pizza':
      return LATE_NIGHT(h) ? 2 : 0
    case 'window':
      return isWet(mood.kind) || mood.kind === 'snow' ? 4 : 1
    case 'dance':
      return mood.afterDone === true ? 12 : 0.5
    default:
      return 1
  }
}

/**
 * The prop he works with for a tool, by its name alone: typing fast for edits and writes, a scroll for reading, a magnifying
 * glass for searching, a hammer for commands. `undefined` for tools with nothing of their own to show.
 */
export const workPropFor = (tool: string): WorkProp | undefined => {
  if (/^(Edit|MultiEdit|Write|NotebookEdit)$|(write|edit|create)_file/.test(tool)) return 'type'
  if (/^(Grep|Glob|ToolSearch|WebSearch)$|search|find|query/i.test(tool)) return 'magnify'
  if (/^(Read|WebFetch|LSP)$|(?<![a-z])(read|fetch|view|get)/.test(tool)) return 'scroll'
  if (/^(Bash|PowerShell|Monitor|KillShell)$|terminal/.test(tool)) return 'hammer'

  return undefined
}

/** A command that runs tests, by its first words: worth a celebration when it passes. Only matched, never kept. */
export const isTestCommand = (command: string): boolean => /\b(test|tests|jest|vitest|pytest|mocha|spec|rspec|go test|cargo test|npm t)\b/.test(command.slice(0, 200))
