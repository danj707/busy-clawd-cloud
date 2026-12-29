import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import { roomFor } from './register'
import { HELPER_WIDTH, MOST_HELPERS, PER_COLUMN, WIDTH } from './scenes'
import { stillParts, stillSvg, wordsFor } from './still'

const SURFACES = ['desktop', 'mobile', 'vscode', 'terminal'] as const
type Surface = (typeof SURFACES)[number]
type Band = { hasSurvey: boolean; isCollapsed: boolean; isWorking: boolean; maxRows: number; bodyColumns: number }
const BAND: Band = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 93 }
const band = (surface: Surface, props: Partial<Band> = {}) =>
  ({
    plugin: 'busy-clawd-cloud',
    component: 'AbovePrompt',
    requestId: 'site:above-prompt',
    props: { ...BAND, ...props, scroll: { offset: 0, bodyRows: 9 }, view: {} },
    surface,
  }) as const

const engine = (on: On): void => {
  mock.clock(on, { now: 1_000_000 })
  on('agent.list', () => ({ value: [] }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
}

test('the band holds him on desktop, a still of him on mobile and in VS Code; four rows for the Client, five for a picture when there is room', async ($, on) => {
  engine(on)
  for (const surface of ['desktop', 'mobile', 'vscode'] as const) {
    const ui = await $.ui.mount(band(surface))
    const client = await ui.find({ type: 'Client' })
    const svg = await ui.find({ type: 'Svg' })
    expect([surface, client !== undefined, svg !== undefined]).toEqual([surface, surface === 'desktop', surface !== 'desktop'])
    const tree = (await ui.drawn()) as { props?: { height?: unknown } }
    expect([surface, tree.props?.height]).toEqual([surface, surface === 'desktop' ? 4 : 5])
    await ui.unmount()
    // A band with only four rows gets a picture four rows tall.
    const short = await $.ui.mount(band(surface, { maxRows: 4 }))
    expect([surface, ((await short.drawn()) as { props?: { height?: unknown } }).props?.height]).toEqual([surface, 4])
    await short.unmount()
  }
})

test('the terminal gets one quiet line, and only while there is something to tell', async ($, on) => {
  engine(on)
  const ui = await $.ui.mount(band('terminal'))
  expect(await ui.find({ type: 'Client' })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /waiting/ })).toBeUndefined()
  await $.turn.start({ text: 'hi', turnId: 't1' })
  await ui.redraw({ ...band('terminal', { isWorking: true }).props })
  expect((await ui.find({ type: 'Text', text: /thinking/ }))?.text).toBe('thinking')
  await ui.unmount()
})

test('he steps aside for a survey, a folded band, too few rows or too narrow a band, on every surface', async ($, on) => {
  engine(on)
  await $.turn.start({ text: 'hi', turnId: 't1' })
  for (const surface of SURFACES) {
    for (const props of [{ hasSurvey: true }, { isCollapsed: true }, { maxRows: surface === 'terminal' ? 0 : 3 }, { bodyColumns: 10 }]) {
      const ui = await $.ui.mount(band(surface, { ...props, isWorking: true }))
      expect([surface, props, await ui.keepsBeneath()]).toEqual([surface, props, true])
      await ui.unmount()
    }
  }
})

test('as many helpers stand beside him as the band has room for, five at most', () => {
  const alone = WIDTH / PER_COLUMN
  const each = HELPER_WIDTH / PER_COLUMN
  expect(roomFor(alone + 4)).toBe(0)
  expect(roomFor(alone + 4 + each)).toBe(1)
  expect(roomFor(alone + 4 + 3 * each)).toBe(3)
  expect(roomFor(500)).toBe(MOST_HELPERS)
  expect(roomFor(0)).toBe(0)
})

test('his still shows what he is doing, stays small enough to send, and its words name only the kind of work', () => {
  const doing = { act: 'code', task: 'code', computer: 2, helpers: [0, 1], born: 2 } as const
  for (const room of [0, MOST_HELPERS]) {
    const parts = stillParts(doing, room)
    expect(parts.length > 0).toBe(true)
    expect(parts.every(([x, , w]) => x >= 0 && x + w <= WIDTH + room * HELPER_WIDTH)).toBe(true)
    expect(stillSvg(doing, room).length < 131072).toBe(true)
  }
  expect(wordsFor(doing)).toBe('Clawd: editing a file, 2 subagents beside him')
})
