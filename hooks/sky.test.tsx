import { expect, test } from 'claude-code/testing'

import { backdropParts, lampFor } from './backdrop'
import { HEIGHT, WIDTH } from './pixels'
import { clockText, isLampTime, kindOf, localHour, phaseOf, skyNow, skyParts } from './sky'
import type { Kind, Phase } from './sky'

// 2026-12-29, a winter day: New York is UTC-5.
const ny = (h: number, m = 0): number => Date.UTC(2026, 11, 29, h + 5, m)
const conditions = (code: number, at: number, extra: object = {}) => ({ code, tempC: 3.4, isDay: true, cover: 40, precip: 0, wind: 10, at, ...extra })

test('each part of the day comes at its hour', () => {
  const by: [number, Phase][] = [
    [0, 'night'],
    [3.5, 'night'],
    [5, 'dawn'],
    [7, 'dawn'],
    [8, 'day'],
    [13, 'day'],
    [16.5, 'golden'],
    [18, 'golden'],
    [18.5, 'dusk'],
    [19.9, 'dusk'],
    [20, 'night'],
    [23.9, 'night'],
  ]
  for (const [hour, phase] of by) expect([hour, phaseOf(hour)]).toEqual([hour, phase])
})

test('the local hour follows the time zone, or a fixed offset, or New York', () => {
  expect(Math.round(localHour(ny(19, 42), 'America/New_York') * 1000) / 1000).toBe(19.7)
  expect(Math.round(localHour(ny(19, 42), 'America/Los_Angeles') * 1000) / 1000).toBe(16.7)
  // No zone: the offset the forecast gave; no offset either: New York's winter.
  expect(Math.round(localHour(ny(19, 42), undefined, -6 * 3600) * 1000) / 1000).toBe(18.7)
  expect(Math.round(localHour(ny(19, 42)) * 1000) / 1000).toBe(19.7)
  // A zone that does not exist falls back the same way.
  expect(Math.round(localHour(ny(9), 'Not/AZone', 3600) * 1000) / 1000).toBe(15)
  expect(clockText(19.7)).toBe('7:42 pm')
  expect(clockText(0.25)).toBe('12:15 am')
  expect(clockText(12)).toBe('12:00 pm')
})

test('every WMO weather code maps to what it looks like', () => {
  const by: [number, Kind][] = [
    [0, 'clear'],
    [1, 'partly'],
    [2, 'partly'],
    [3, 'cloudy'],
    [45, 'fog'],
    [48, 'fog'],
    [51, 'drizzle'],
    [55, 'drizzle'],
    [57, 'drizzle'],
    [61, 'rain'],
    [65, 'rain'],
    [67, 'rain'],
    [80, 'rain'],
    [82, 'rain'],
    [71, 'snow'],
    [75, 'snow'],
    [77, 'snow'],
    [85, 'snow'],
    [86, 'snow'],
    [95, 'storm'],
    [96, 'storm'],
    [99, 'storm'],
    [42, 'cloudy'],
  ]
  for (const [code, kind] of by) expect([code, kindOf(code)]).toEqual([code, kind])
})

test('the label shows the weather and the local time; with no weather, only the time', () => {
  const rainy = skyNow({ ms: ny(19, 42), tz: 'America/New_York', weather: conditions(63, ny(19, 30)) })
  expect([rainy.label, rainy.phase, rainy.kind]).toEqual(['☂ 38°F · 7:42 pm', 'dusk', 'rain'])
  expect(skyNow({ ms: ny(19, 42), tz: 'America/New_York', weather: conditions(63, ny(19, 30)), units: 'C' }).label).toBe('☂ 3°C · 7:42 pm')
  const bare = skyNow({ ms: ny(12), tz: 'America/New_York' })
  expect([bare.label, bare.kind, bare.cover]).toEqual(['12:00 pm', 'clear', 0])
  // Weather more than an hour old is not trusted any more.
  expect(skyNow({ ms: ny(12), tz: 'America/New_York', weather: conditions(63, ny(10)) }).kind).toBe('clear')
  // A clear night shows the moon.
  expect(skyNow({ ms: ny(23), tz: 'America/New_York', weather: conditions(0, ny(23)) }).label.startsWith('☾')).toBe(true)
})

test('the sky draws stars at night, the sun by day, rain drops, snow flakes, fog and a flash, all inside the picture', () => {
  const at = (h: number, code: number, cover: number) => skyNow({ ms: ny(h), tz: 'America/New_York', weather: conditions(code, ny(h), { cover }) })
  const colors = (code: number, h: number, cover: number, t = 0) => new Set(skyParts(at(h, code, cover), t, WIDTH, HEIGHT).map(([, , , , c]) => c))
  expect(colors(0, 23, 0).has('#f6f3d6')).toBe(true)
  expect(colors(0, 12, 0).has('#ffe27a')).toBe(true)
  expect(colors(0, 12, 0).has('#f6f3d6')).toBe(false)
  expect(colors(63, 22, 90).has('#8fa8d8')).toBe(true)
  expect(colors(73, 12, 90).has('#ffffff')).toBe(true)
  expect(colors(45, 9, 100).has('#e3e6ea99')).toBe(true)
  expect(colors(95, 23, 95, 0).has('#ffffff66')).toBe(true)
  expect(colors(95, 23, 95, 10).has('#ffffff66')).toBe(false)
  for (const code of [0, 2, 3, 45, 53, 63, 73, 95])
    for (const h of [2, 6, 12, 17, 19, 22])
      for (const t of [0, 37, 500]) {
        const parts = skyParts(at(h, code, 60), t, WIDTH, HEIGHT)
        expect([code, h, t, parts.every(([x, y, w, hh]) => x >= 0 && y >= 0 && x + w <= WIDTH && y + hh <= HEIGHT && w > 0 && hh > 0)]).toEqual([code, h, t, true])
      }
})

test('clouds come with cover and drift faster in the wind; with reduced motion nothing moves', () => {
  const sky = (wind: number, cover: number) => skyNow({ ms: ny(12), tz: 'America/New_York', weather: conditions(2, ny(12), { wind, cover }) })
  const puffs = (cover: number) => skyParts(sky(5, cover), 0, WIDTH, HEIGHT).filter(([, , , , c]) => c === '#f8fbff' || c === '#c4c9d1').length
  expect(puffs(0)).toBe(0)
  expect(puffs(90) > puffs(30)).toBe(true)
  const moved = (wind: number) => {
    const a = skyParts(sky(wind, 60), 0, WIDTH, HEIGHT).find(([, , , , c]) => c === '#f8fbff')
    const b = skyParts(sky(wind, 60), 40, WIDTH, HEIGHT).find(([, , , , c]) => c === '#f8fbff')
    return Math.abs((b?.[0] ?? 0) - (a?.[0] ?? 0))
  }
  expect(moved(50) > moved(0)).toBe(true)
  const still = (t: number) => JSON.stringify(skyParts(sky(50, 60), t, WIDTH, HEIGHT, true))
  expect(still(0)).toBe(still(99))
})

test('the lamp comes on after dark while he works, low while he waits, and never by day', () => {
  const at = (h: number) => skyNow({ ms: ny(h), tz: 'America/New_York' })
  expect([isLampTime(at(22)), isLampTime(at(12))]).toEqual([true, false])
  expect([lampFor(at(22), true), lampFor(at(22), false), lampFor(at(12), true), lampFor(undefined, true)]).toEqual([1, 0.35, 0, 0])
  expect(backdropParts(at(22), 0, 0, 1).some(([, , , , c]) => c === '#fff1b8')).toBe(true)
  expect(backdropParts(at(12), 0, 0, 1).some(([, , , , c]) => c === '#fff1b8')).toBe(false)
})
