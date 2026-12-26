import type { EngineInterface, On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

import { timekeeper } from './motion'
import { register } from './register'

// What happens on a computer so busy that the app gives up on his drawing, and how he keeps that from happening.

type Hook = ($: EngineInterface, e: object, next: (e: object) => unknown) => Promise<unknown>
/** His hooks with just enough of an engine around them to say that a drawing failed, which the test kit can't. */
const alone = () => {
  const hooks = new Map<string, Hook>()
  register(((event: string, ...rest: unknown[]) => void hooks.set(event, rest.at(-1) as Hook)) as unknown as On, {} as never)
  const kept = new Map<string, unknown>()
  let at = 0
  let waits: { due: number; run: () => void }[] = []
  const settle = async (): Promise<void> => {
    for (let i = 0; i < 100; i++) await Promise.resolve()
  }
  const $ = {
    state: {
      get: async ({ key }: { key: string }) => ({ value: kept.get(key), version: kept.has(key) ? 1 : 0 }),
      set: async ({ key }: { key: string }, value: unknown) => {
        kept.set(key, value)
        return { isSet: true, version: 1 }
      },
    },
    clock: {
      now: async () => at,
      after: (ms: number, run: () => void) => {
        const wait = { due: at + ms, run }
        waits.push(wait)
        return { cancel: () => (waits = waits.filter(one => one !== wait)) }
      },
      // His moving picture's clock; this test only asks which drawing he gets.
      every: () => ({ cancel: () => undefined }),
    },
    agent: { list: async () => [] },
    env: { get: async () => undefined },
    ui: { resolve: () => ({ Box: 'Box', Client: 'Client', Svg: 'Svg' }) },
  } as unknown as EngineInterface
  const call = async (event: string, e: object): Promise<unknown> => {
    const done = await hooks.get(event)?.($, e, () => 'nothing of his')
    await settle()
    return done
  }

  return {
    call,
    /** Which try at drawing him is on the page, if he is there at all. */
    shown: async (): Promise<string | undefined> => {
      const tree = await call('ui.render', { surface: 'desktop', component: 'AbovePrompt', props: { bodyColumns: 93, maxRows: 10, hasSurvey: false, isCollapsed: false, isWorking: false } })
      return /"(clawd-\d+)"/.exec(JSON.stringify(tree))?.[1]
    },
    fail: (element: string) => call('ui.fault', { surface: 'desktop', element, phase: 'render', reason: 'did not answer a render within 2000ms' }),
    /** Says that the desktop could not load his surface module at all, as a cloud session's does. */
    unloadable: (element: string) => call('ui.fault', { surface: 'desktop', element, phase: 'load', reason: "the plugin's surface module could not be loaded" }),
    /** What the band holds: his Client, his moving picture, or nothing of his. */
    kind: async (): Promise<string> => {
      const tree = JSON.stringify(await call('ui.render', { surface: 'desktop', component: 'AbovePrompt', props: { bodyColumns: 93, maxRows: 10, hasSurvey: false, isCollapsed: false, isWorking: false } }))
      return tree.includes('"Svg"') ? 'picture' : tree.includes('"Client"') ? 'client' : 'none'
    },
    pass: async (ms: number): Promise<void> => {
      at += ms
      const due = waits.filter(wait => wait.due <= at)
      waits = waits.filter(wait => wait.due > at)
      due.forEach(({ run }) => run())
      await settle()
    },
  }
}

test('when the app gives up on his drawing he steps out, and comes back by himself', async () => {
  const { call, shown, fail, pass } = alone()
  await call('session.start', {})
  expect(await shown()).toBe('clawd-0')
  await fail('clawd-0')
  // Gone at once, and no error left in his place.
  expect(await shown()).toBe(undefined)
  await pass(1400)
  expect(await shown()).toBe(undefined)
  await pass(200)
  // A new name is a new frame, which the app has not given up on.
  expect(await shown()).toBe('clawd-1')
  // Late news of the one before is no reason to go again.
  await fail('clawd-0')
  expect(await shown()).toBe('clawd-1')

  // Each time it goes wrong again he stays away for longer.
  let take = 1
  for (const wait of [4000, 10_000, 30_000, ...Array<number>(11).fill(60_000)]) {
    await fail(`clawd-${take}`)
    // Told twice, he still only counts it once.
    await fail(`clawd-${take}`)
    await pass(wait - 100)
    expect([wait, await shown()]).toEqual([wait, undefined])
    await pass(200)
    take += 1
    expect([wait, await shown()]).toEqual([wait, `clawd-${take}`])
  }

  // Then he waits for the next message, rather than trying for ever.
  await fail(`clawd-${take}`)
  await pass(60 * 60_000)
  expect(await shown()).toBe(undefined)
  await call('turn.start', { turnId: 't1' })
  expect(await shown()).toBe(`clawd-${take + 1}`)

  // After a good while without trouble, the next time counts as the first.
  await pass(4 * 60_000)
  await fail(`clawd-${take + 1}`)
  // A message meanwhile doesn't hurry him.
  await call('turn.start', { turnId: 't2' })
  expect(await shown()).toBe(undefined)
  await pass(1600)
  expect(await shown()).toBe(`clawd-${take + 2}`)

  // Nor does a reload lose him.
  await fail(`clawd-${take + 2}`)
  await call('session.start', {})
  expect(await shown()).toBe(`clawd-${take + 3}`)
})

test('when his ticks come late he asks for no drawing until they have been on time for a while', () => {
  let at = 1000
  const isOnTime = timekeeper(at)
  const run = (times: number, apart: number): boolean[] =>
    Array.from({ length: times }, () => {
      at += apart
      return isOnTime(at)
    })
  // On time, or only a little late, he moves.
  expect(run(60, 33).every(Boolean)).toBe(true)
  expect(run(20, 390).every(Boolean)).toBe(true)
  // Held up for a second and a half, and then everything that piled up at once.
  expect(run(1, 1500)).toEqual([false])
  expect(run(45, 0).some(Boolean)).toBe(false)
  expect(run(18, 33).some(Boolean)).toBe(false)
  // Held up again just before he got going.
  expect(run(1, 900)).toEqual([false])
  expect(run(18, 33).some(Boolean)).toBe(false)
  expect(run(60, 33).every(Boolean)).toBe(true)
})

test('when the desktop cannot load his surface module at all, it gets his moving picture instead, and keeps it', async () => {
  const { call, kind, unloadable, pass } = alone()
  await call('session.start', {})
  expect(await kind()).toBe('client')
  await unloadable('clawd-0')
  // No stepping out and no fault line: the picture is drawn by the hooks module, which needs no surface module.
  expect(await kind()).toBe('picture')
  await pass(120_000)
  expect(await kind()).toBe('picture')
})
