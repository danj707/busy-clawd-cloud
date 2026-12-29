import { expect, test } from 'claude-code/testing'

import type { Doing } from '../types'
import { actForTool } from './acts'
import { startFilm, stepFilm } from './film'
import { IDLES } from './idles'
import { draw, isTestCommand, newBag, weightOf, workPropFor } from './moments'
import type { Flavour, Mood } from './moments'
import { begin, betweenOf, hear, nextMoment, setMood, stillOf, tick } from './motion'
import { paint } from './pixels'
import { workProp } from './props'
import { frame } from './scenes'

const IDLE: Doing = { act: 'idle', task: null, computer: 0, helpers: [], born: 0 }
const mood = (hour: number, extra: Partial<Mood> = {}): Mood => ({ hour, phase: 'day', kind: 'clear', ...extra })
const flavourOf = (i: number): Flavour => IDLES[i]?.flavour ?? 'other'

test('the bag never gives the same moment twice in a row, and gives every one before any comes round again', () => {
  const bag = newBag(42)
  const picks = Array.from({ length: IDLES.length * 6 }, () => draw(bag, IDLES.length, () => 1))
  picks.forEach((pick, i) => expect([i, pick !== picks[i - 1]]).toEqual([i, true]))
  expect(new Set(picks.slice(0, IDLES.length)).size).toBe(IDLES.length)
  // Even with only two to choose from, never one straight after itself.
  const two = newBag(7)
  const pair = Array.from({ length: 40 }, () => draw(two, 2, () => 1))
  pair.forEach((pick, i) => expect(pick !== pair[i - 1]).toBe(true))
})

test('the bag is seeded: the same seed draws the same moments, another seed others', () => {
  const run = (seed: number) => {
    const bag = newBag(seed)
    return Array.from({ length: 30 }, () => draw(bag, IDLES.length, () => 1))
  }
  expect(run(1234)).toEqual(run(1234))
  expect(JSON.stringify(run(1234)) === JSON.stringify(run(99))).toBe(false)
})

test('mornings favour coffee, afternoons snacks, nights yawns, late nights a pizza box, rain the window, success a dance', () => {
  const count = (m: Mood, flavour: Flavour, rounds = 400) => {
    const bag = newBag(5)
    let n = 0
    for (let i = 0; i < rounds; i++) if (flavourOf(draw(bag, IDLES.length, j => weightOf(flavourOf(j), m))) === flavour) n += 1
    return n
  }
  expect(count(mood(8), 'coffee')).toBeGreaterThan(count(mood(21.5), 'coffee'))
  expect(count(mood(14), 'snack')).toBeGreaterThan(count(mood(9), 'snack'))
  expect(count(mood(22), 'yawn')).toBeGreaterThan(count(mood(14), 'yawn'))
  expect(count(mood(13), 'pizza')).toBe(0)
  expect(count(mood(1), 'pizza')).toBeGreaterThan(0)
  expect(count(mood(13, { kind: 'rain' }), 'window')).toBeGreaterThan(count(mood(13), 'window'))
  expect(weightOf('dance', mood(13, { afterDone: true }))).toBeGreaterThan(weightOf('dance', mood(13)))
  for (const flavour of ['coffee', 'snack', 'yawn', 'stretch', 'window', 'dance', 'pizza', 'plant', 'chair', 'toss'] as const) expect([flavour, IDLES.some(p => p.flavour === flavour)]).toEqual([flavour, true])
})

test('right after a job well done, the dance is the likeliest first moment', () => {
  let dances = 0
  for (let seed = 1; seed <= 60; seed++) {
    const live = begin(IDLE)
    live.bag = newBag(seed)
    live.afterDone = true
    setMood(live, { hour: 13, phase: 'day', kind: 'clear' })
    if (IDLES[nextMoment(live)]?.flavour === 'dance') dances += 1
  }
  expect(dances).toBeGreaterThan(10)
})

test('the new break moments last 2 to 6 seconds', () => {
  for (const name of ['Gets a coffee from the machine', 'Munches some chips', 'Eats a donut', 'Waters the plant', 'Spins in his chair', 'Looks out the window', 'Tosses a paper ball', 'Does a little dance', 'Has a late-night pizza']) {
    const lasts = IDLES.find(p => p.name === name)?.lasts ?? 0
    expect([name, lasts >= 20 && lasts <= 60]).toEqual([name, true])
  }
})

test('each tool gets its work moment', () => {
  const by: [string, string | undefined][] = [
    ['Edit', 'type'],
    ['Write', 'type'],
    ['MultiEdit', 'type'],
    ['NotebookEdit', 'type'],
    ['Read', 'scroll'],
    ['WebFetch', 'scroll'],
    ['Grep', 'magnify'],
    ['Glob', 'magnify'],
    ['WebSearch', 'magnify'],
    ['Bash', 'hammer'],
    ['PowerShell', 'hammer'],
    ['Agent', undefined],
    ['TodoWrite', undefined],
  ]
  for (const [tool, prop] of by) expect([tool, workPropFor(tool)]).toEqual([tool, prop])
  expect([isTestCommand('npm test'), isTestCommand('pytest -q'), isTestCommand('ls -la'), isTestCommand('git status')]).toEqual([true, true, false, false])
})

test('his prop shows while he is at the work it belongs to, moves as he works, and holds still with reduced motion', () => {
  for (const [tool, prop] of [['Edit', 'type'], ['Read', 'scroll'], ['Grep', 'magnify'], ['Bash', 'hammer']] as const) {
    const act = actForTool(tool)
    if (act === undefined || act === 'team') throw new Error(tool)
    const doing = { act, task: act, computer: 0, helpers: [], born: 0, prop } as Doing
    const live = begin(doing)
    for (let i = 0; i < 20; i++) tick(live)
    const at = (t: number, between = betweenOf(live)) => JSON.stringify(frame(live.scene, t, live.computer, live.shown, undefined, 0, undefined, false, between))
    expect([tool, at(20) !== at(20, { ...betweenOf(live), prop: undefined } as never)]).toEqual([tool, true])
    expect([tool, new Set([0, 3, 7, 11, 16].map(t => at(t))).size > 1]).toEqual([tool, true])
    // Held still, the prop is drawn the same at every moment.
    const propAt = (t: number, isStill: boolean) => {
      paint.parts = []
      workProp(prop, t, isStill)
      return JSON.stringify(paint.parts)
    }
    expect([tool, new Set([0, 3, 7, 11, 16].map(t => propAt(t, true))).size]).toEqual([tool, 1])
    expect([tool, new Set([0, 3, 7, 11, 16].map(t => propAt(t, false))).size > 1]).toEqual([tool, true])
    expect([tool, stillOf(live).isPropStill]).toEqual([tool, true])
  }
})

test('with reduced motion each moment is one still pose, kept in the still layer of the moving picture', () => {
  const which = IDLES.findIndex(p => p.name === 'Gets a coffee from the machine')
  const film = startFilm(IDLE, 0)
  const before = film.svg
  film.live.idle = { which, t: 5 }
  stepFilm(film)
  const stillLayer = (svg: string) => svg.slice(svg.indexOf('<g class="s">'))
  const first = stillLayer(film.svg)
  stepFilm(film)
  stepFilm(film)
  // The same pose however far the moment has got: its middle, with the machine up beside him.
  expect(stillLayer(film.svg)).toBe(first)
  expect(first === stillLayer(before)).toBe(false)
  expect(first).toContain('<rect x="64" y="26" width="12" height="22" fill="#4b4f58"/>')
})

test('a failed command brings a sweat drop and a passing test confetti, each for three seconds', () => {
  const doing = { ...IDLE, act: 'command', task: 'command' } as Doing
  const live = begin(doing)
  hear(live, { ...doing, flair: { kind: 'sweat', n: 1 } })
  expect(live.flair?.kind).toBe('sweat')
  const drawn = () => JSON.stringify(frame(live.scene, 5, 0, live.shown, undefined, 0, undefined, false, betweenOf(live)))
  const withSweat = drawn()
  for (let i = 0; i < 30; i++) tick(live)
  expect(live.flair).toBeUndefined()
  expect(withSweat === drawn()).toBe(false)
  // The same news again is no new burst; a new number is.
  hear(live, { ...doing, flair: { kind: 'sweat', n: 1 } })
  expect(live.flair).toBeUndefined()
  hear(live, { ...doing, flair: { kind: 'confetti', n: 2 } })
  expect(live.flair?.kind).toBe('confetti')
})
