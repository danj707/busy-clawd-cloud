import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import type { Doing } from '../types'
import { BREAK_STEPS, filmSvg, MOST_QUIET_STEPS, startFilm, stepFilm, STEP_MS, tellFilm } from './film'
import { MOST_HELPERS } from './scenes'
import { stillParts, stillSvg } from './still'

const IDLE: Doing = { act: 'idle', task: null, computer: 0, helpers: [], born: 0 }
const CODING: Doing = { act: 'code', task: 'code', computer: 1, helpers: [0, 1], born: 2 }
const rectsOf = (svg: string): string => svg.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')

test('his moving picture moves on as its clock ticks while he works', () => {
  const film = startFilm(IDLE, 2)
  expect(tellFilm(film, CODING)).toBe(true)
  // The same news twice is no news.
  expect(tellFilm(film, CODING)).toBe(false)
  const seen = new Set<string>([film.svg])
  let news = 0
  for (let i = 0; i < 25; i++) {
    const { isNew, isGoingOn } = stepFilm(film)
    expect(isGoingOn).toBe(true)
    if (isNew) news += 1
    seen.add(film.svg)
  }
  // Five seconds of typing are many different pictures, and none too long to send.
  expect(news > 10).toBe(true)
  expect(seen.size > 5).toBe(true)
  expect([...seen].every(svg => svg.length < 131072)).toBe(true)
})

test('his clock stops once the work is over, his breaks are over and he has settled', () => {
  const film = startFilm(CODING, 0)
  for (let i = 0; i < 10; i++) stepFilm(film)
  tellFilm(film, { ...IDLE, task: 'code', computer: 1, born: 2 })
  let steps = 0
  let going = true
  let breaks = 0
  while (going && steps < BREAK_STEPS + MOST_QUIET_STEPS + 5) {
    const wasIdle = film.live.idle !== undefined
    going = stepFilm(film).isGoingOn
    if (!wasIdle && film.live.idle !== undefined) breaks += 1
    steps += 1
  }
  expect(going).toBe(false)
  expect(steps <= BREAK_STEPS + MOST_QUIET_STEPS).toBe(true)
  // Four minutes of little breaks first: several moments, not one.
  expect(breaks).toBeGreaterThan(3)
  // Asked to go on anyway, nothing changes: he is at rest.
  const { svg } = film
  expect(stepFilm(film).isNew || film.svg !== svg).toBe(false)
})

test('with motion turned down the picture shows the still, which matches the still of mobile and VS Code', () => {
  for (const room of [0, MOST_HELPERS]) {
    const film = startFilm(CODING, room)
    stepFilm(film)
    expect(film.svg).toContain('@media (prefers-reduced-motion: reduce){.m{display:none}.s{display:inline}}')
    const still = `<g class="s">${rectsOf(stillSvg(CODING, room))}</g>`
    expect(film.svg).toContain(still)
    // The still layer does not move from one step to the next.
    stepFilm(film)
    expect(film.svg).toContain(still)
    expect(film.svg.length < 131072).toBe(true)
    expect(filmSvg([], stillParts(CODING, room), room)).toContain(still)
  }
})

// The band as a cloud session's desktop app draws it.
const BAND = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 93, scroll: { offset: 0, bodyRows: 9 }, view: {} }
const band = { plugin: 'busy-clawd-cloud', component: 'AbovePrompt', requestId: 'site:above-prompt', props: BAND, surface: 'desktop' } as const
const engine = (on: On, isCloud: boolean) => {
  const clock = mock.clock(on, { now: 1_000_000 })
  mock.env(on, isCloud ? { CLAUDE_CODE_REMOTE: 'true' } : {})
  on('agent.list', () => ({ value: [] }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  return clock
}
const sourceOf = async (ui: { find: (q: object) => Promise<unknown> }): Promise<string | undefined> =>
  ((await ui.find({ type: 'Svg' })) as { props?: { source?: string } } | undefined)?.props?.source

test('in a cloud session the desktop gets his moving picture, never a Client, and it moves while Claude works', async ($, on) => {
  const clock = engine(on, true)
  const ui = await $.ui.mount(band)
  expect(await ui.find({ type: 'Client' })).toBeUndefined()
  const first = await sourceOf(ui)
  expect(first?.startsWith('<svg')).toBe(true)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  const seen = new Set<string>()
  for (let i = 0; i < 10; i++) {
    await clock.advance(STEP_MS)
    seen.add((await sourceOf(ui)) ?? '')
  }
  expect(seen.size > 2).toBe(true)
  await ui.unmount()
})

test('on this computer the desktop keeps his Client', async ($, on) => {
  engine(on, false)
  const ui = await $.ui.mount(band)
  expect((await ui.find({ type: 'Client' })) !== undefined).toBe(true)
  expect(await ui.find({ type: 'Svg' })).toBeUndefined()
  await ui.unmount()
})
