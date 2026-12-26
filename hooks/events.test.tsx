import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'
import type { Engine } from 'claude-code/testing'

import type { Act, Doing } from '../types'
import { actForTool } from './acts'

// What he makes of odd orders and odd moments: things that end late, twice, between responses or without a word.

const ended = { reason: 'answer', answer: 'Hello', durationMs: 1, isAborted: false } as const
const settle = async (): Promise<void> => {
  for (let i = 0; i < 400; i++) await Promise.resolve()
}
type Piece = { kind: string; [key: string]: unknown }
const WRITES: Piece = { kind: 'text', index: 1, text: 'Hello' }
type Listed = { id: string; status: string }

const session = ($: Engine, on: On) => {
  const seen: Doing[] = []
  let now = 1_000_000
  const waits = new Set<{ at: number; ring: () => void }>()
  let list: () => Promise<Listed[]> = async () => []
  let answers: () => Promise<object> = async () => ({ result: {} })
  let pieces: readonly Piece[] = []
  let clockIsSlow: Promise<void> | undefined
  on('clock.now', async () => {
    await clockIsSlow
    return { value: now }
  })
  on('clock.after', async (_, e) => {
    await new Promise<void>(ring => waits.add({ at: now + e.ms, ring }))
    return { value: undefined } as never
  })
  on('state.get', { key: 'crew' }, () => ({ value: { value: seen.at(-1), version: seen.length } }))
  on('state.set', { key: 'crew' }, (_, e) => {
    seen.push(e.value as Doing)
    return { value: { isSet: true, version: seen.length } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.usage', () => ({ value: { startedAt: 0, context: {}, rateLimits: [] } }) as never)
  on('agent.list', async () => ({ value: await list() }) as never)
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', (_, e) => ({ text: e.answer }))
  on('tool.call', () => answers() as never)
  on('classic.Stop', () => ({}))
  on('turn.step', async function* (_, e) {
    for (const piece of pieces) yield piece as never
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: null, usage: null } as const
  })

  return {
    seen,
    last: () => seen.at(-1),
    act: (): Act | undefined => seen.at(-1)?.act,
    lists: (by: typeof list) => void (list = by),
    answer: (by: typeof answers) => void (answers = by),
    slowClock: (until: Promise<void> | undefined) => void (clockIsSlow = until),
    pass: async (ms: number): Promise<void> => {
      const until = now + ms
      for (;;) {
        const [next] = [...waits].filter(({ at }) => at <= until).sort((a, b) => a.at - b.at)
        if (next === undefined) break
        now = next.at
        waits.delete(next)
        next.ring()
        await settle()
      }
      now = until
      await settle()
    },
    submit: async (kind: string, text = 'hi', turnId?: string): Promise<void> => {
      await $.prompt.submit({ text, origin: { kind }, ...(turnId !== undefined && { turnId }) } as never)
      await settle()
    },
    starts: async (turnId: string, agentId?: string): Promise<void> => {
      await $.turn.start({ text: '', turnId, ...(agentId !== undefined && { agentId }) })
      await settle()
    },
    steps: async (turnId: string, ...now: Piece[]): Promise<void> => {
      pieces = now
      for await (const piece of $.turn.step({ turnId, index: 0, model: 'm', messageCount: 1 })) void piece
      await settle()
    },
    ends: async (turnId: string, reason: 'answer' | 'aborted' | 'error' = 'answer', agentId?: string): Promise<void> => {
      await $.turn.complete({ turnId, ...ended, reason, isAborted: reason === 'aborted', ...(agentId !== undefined && { agentId }) })
      await settle()
    },
    runs: async (tool: string, result: object = {}): Promise<void> => {
      answers = async () => ({ result })
      await $.tool.call({ tool, command: 'x' } as never)
      await settle()
    },
    stops: async (...tasks: { id: string; type: string; status: string }[]): Promise<void> => {
      await $.classic.Stop({ stop_hook_active: false, background_tasks: tasks.map(task => ({ ...task, description: '' })) } as Parameters<typeof $.classic.Stop>[0])
      await settle()
    },
  }
}
const report = (id: string, status: string): string =>
  `<task-notification>\n<task-id>${id}</task-id>\n<tool-use-id>toolu_1</tool-use-id>\n<output-file>C:\\x\\${id}.output</output-file>\n<status>${status}</status>\n<summary>Background command "ls" ended</summary>\n</task-notification>`

test('a command that ends while he writes his last words still gets its tick or its cross', async ($, on) => {
  const { submit, starts, runs, steps, stops, ends, last, seen, pass } = session($, on)
  const got: unknown[] = []
  for (const status of ['completed', 'failed'] as const) {
    await submit('sdk')
    await starts(`t1 ${status}`)
    await runs('Bash', { backgroundTaskId: status })
    // It ends during this step: Claude Code queues its note, and no longer lists it at the end of the response.
    await steps(`t1 ${status}`, WRITES)
    await stops()
    await ends(`t1 ${status}`)
    await submit('task-notification', report(status, status))
    await starts(`t2 ${status}`)
    got.push(last()?.shell)
    await ends(`t2 ${status}`)
    await pass(60_000)
  }
  expect([got, seen.some(({ shell }) => shell === 'stopped')]).toEqual([['completed', 'failed'], false])
})

test('a tool that another mod calls between responses does not leave him thinking for good', async ($, on) => {
  const { submit, starts, ends, runs, pass, act, seen } = session($, on)
  await submit('sdk')
  await starts('t1')
  await runs('Read')
  await ends('t1')
  await pass(60_000)
  await runs('Bash')
  await pass(60 * 60_000)
  expect([act(), seen.map(({ act }) => act)]).toEqual(['idle', expect.any(Array)])
})

test('an agent that waits for one of its own is still at work', async ($, on) => {
  const { submit, starts, ends, lists, pass, last } = session($, on)
  await submit('sdk')
  await starts('t1')
  // In the background, and then calls one of its own and waits for it.
  await starts('a', 'a')
  await starts('b', 'b')
  lists(async () => [{ id: 'a', status: 'waiting' }, { id: 'b', status: 'running' }])
  await ends('t1')
  expect([last()?.act, last()?.helpers]).toEqual(['team', [0, 1]])
  // The inner one is done, and the outer one goes on with its turn, which began long ago.
  await ends('b', 'answer', 'b')
  await pass(60_000)
  expect([last()?.act, last()?.helpers]).toEqual(['team', [0]])
  await ends('a', 'answer', 'a')
  expect([last()?.act, last()?.helpers]).toEqual(['idle', []])
})

test('an agent that ends while the list is on its way does not come back', async ($, on) => {
  const { submit, starts, ends, lists, pass, last } = session($, on)
  await submit('sdk')
  await starts('t1')
  await starts('a', 'a')
  let arrive: () => void = () => undefined
  lists(() => new Promise(done => (arrive = () => done([{ id: 'a', status: 'running' }]))))
  await ends('t1')
  await ends('a', 'answer', 'a')
  arrive()
  await settle()
  await pass(60 * 60_000)
  expect([last()?.act, last()?.helpers]).toEqual(['idle', []])
})

test('an agent whose end was heard before the list says so does not come back', async ($, on) => {
  const { submit, starts, ends, lists, pass, last } = session($, on)
  await submit('sdk')
  await starts('t1')
  await starts('a', 'a')
  // Its report is still being looked over, say, so it is listed as before.
  lists(async () => [{ id: 'a', status: 'running' }])
  await ends('a', 'aborted', 'a')
  await ends('t1', 'aborted')
  await pass(60 * 60_000)
  expect([last()?.act, last()?.helpers]).toEqual(['pause', []])
})

test('an agent woken while the list is on its way stays', async ($, on) => {
  const { submit, starts, ends, lists, last } = session($, on)
  await submit('sdk')
  await starts('t1')
  await starts('a', 'a')
  await ends('a', 'answer', 'a')
  let arrive: () => void = () => undefined
  lists(() => new Promise(done => (arrive = () => done([{ id: 'a', status: 'completed' }]))))
  await ends('t1')
  await starts('a2', 'a')
  arrive()
  await settle()
  expect([last()?.act, last()?.helpers]).toEqual(['team', [0]])
})

test('stopped together with his agents he stays at his desk, whichever end is heard first', async ($, on) => {
  const { submit, starts, ends, pass, last, act } = session($, on)
  await submit('sdk')
  await starts('t1')
  await starts('a', 'a')
  await ends('a', 'aborted', 'a')
  await ends('t1', 'aborted')
  expect(act()).toBe('pause')
  await pass(60_000)
  await submit('sdk')
  await starts('t2')
  await starts('b', 'b')
  await ends('t2', 'aborted')
  await ends('b', 'aborted', 'b')
  expect([act(), last()?.helpers]).toEqual(['pause', []])
})

test('a response that begins before the end of the last has been dealt with is not taken for over', async ($, on) => {
  const { submit, starts, ends, slowClock, act } = session($, on)
  await submit('sdk')
  await starts('t1')
  await starts('a', 'a')
  await ends('a', 'answer', 'a')
  let tick: () => void = () => undefined
  slowClock(new Promise(done => (tick = done)))
  const over = ends('t1')
  await settle()
  await submit('task-notification')
  await starts('t2')
  tick()
  await over
  expect(act()).toBe('think')
})

test('a tool he does not follow shows by its name alone, until Claude goes on', async ($, on) => {
  const { submit, starts, steps, runs, act } = session($, on)
  await submit('sdk')
  await starts('t1')
  for (const [name, shows] of [['WebSearch', 'web'], ['mcp__linear__get_issue', 'read'], ['Read', 'read'], ['Edit', 'code']] as const) {
    await steps('t1', { kind: 'tool', index: 0, id: 'x', name })
    expect([name, act()]).toEqual([name, shows])
    await steps('t1', { kind: 'thinking', index: 0, text: 'x' })
    expect([name, act()]).toEqual([name, 'think'])
  }
  // A command that is over before the search beside it leaves him searching.
  await steps('t1', { kind: 'tool', index: 0, id: 'y', name: 'WebSearch' }, { kind: 'tool', index: 1, id: 'z', name: 'Bash' })
  await runs('Bash')
  expect(act()).toBe('web')
  await steps('t1')
  expect(act()).toBe('think')
})

test('what a tool is called for is not a word inside another word', () => {
  const wrong: [string, Act | undefined][] = [
    ['ThreadsSendMessage', 'reply'], ['mcp__slack__slack_reply_to_thread', 'reply'], ['mcp__sheets__update_spreadsheet', 'command'],
    ['mcp__brave-search__brave_web_search', 'web'], ['mcp__exa__web_search_exa', 'web'], ['mcp__filesystem__write_file', 'code'], ['mcp__filesystem__edit_file', 'code'],
    ['NoReplyNeeded', undefined], ['ExitPlanMode', undefined], ['WrapUp', undefined], ['mcp__ccd_turn__wrap_up', undefined],
    ['mcp__spotify__create_playlist', 'command'], ['mcp__github__create_pull_request_review', 'command'], ['mcp__github__list_comments', 'read'], ['mcp__github__add_issue_comment', 'reply'],
    ['mcp__calendar__list_events', 'read'], ['mcp__drive__getFileMetadata', 'read'], ['ReadMcpResourceTool', 'read'], ['mcp__chrome-devtools__click', 'web'],
  ]
  expect(wrong.map(([tool]) => [tool, actForTool(tool)])).toEqual(wrong)
})
