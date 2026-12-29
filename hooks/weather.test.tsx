import type { On } from 'claude-code'
import { expect, mock, test } from 'claude-code/testing'

import type { SkyState } from '../types'
import { forecastUrl, FRESH_MS, parseForecast, refresh } from './weather'
import type { Settings } from './weather'

const NONE: Settings = { city: '', latitude: '', longitude: '', timeZone: '', units: 'F' }
const PLACE: Settings = { ...NONE, latitude: '39.739', longitude: '-104.991' }
const T0 = Date.UTC(2026, 11, 29, 17, 0)
const FORECAST = JSON.stringify({ timezone: 'America/New_York', utc_offset_seconds: -18000, current: { weather_code: 61, temperature_2m: 4, is_day: 1, cloud_cover: 88, precipitation: 0.4, wind_speed_10m: 21 } })
const GEO = JSON.stringify({ results: [{ name: 'Boston', latitude: 42.3584, longitude: -71.0598, timezone: 'America/New_York' }] })

const answer = (url: string, mode: 'ok' | 'down' | 'bad') => {
  if (mode === 'down') throw new Error('no network')
  if (mode === 'bad') return { status: 503, ok: false, headers: {}, text: 'busy' }
  return { status: 200, ok: true, headers: {}, text: url.includes('geocoding') ? GEO : FORECAST }
}
/** A fake network beneath the plugin: answers Open-Meteo from memory, records every URL, or fails every request. */
const network = (on: On, mode: 'ok' | 'down' | 'bad' = 'ok'): string[] => {
  const urls: string[] = []
  on('http.fetch', (_, e) => {
    urls.push(e.url)
    return { value: answer(e.url, mode) }
  })
  return urls
}
/** The same handed straight to `refresh`, the fetch it is given standing for `$.http.fetch`. */
const fake = (mode: 'ok' | 'down' | 'bad' = 'ok') => {
  const urls: string[] = []
  const http = {
    fetch: async (url: string) => {
      urls.push(url)
      return answer(url, mode)
    },
  }
  return { urls, $: { http } as never }
}

test('the forecast is read, and anything else reads as no weather', () => {
  const w = parseForecast(FORECAST, T0)
  expect(w).toEqual({ code: 61, tempC: 4, isDay: true, cover: 88, precip: 0.4, wind: 21, at: T0, offset: -18000, tz: 'America/New_York' })
  for (const text of ['', 'not json', '{}', '{"current":{}}', '{"current":{"weather_code":"x"}}']) expect(parseForecast(text, T0)).toBeUndefined()
})

test('with nothing set nothing is fetched: the sky is the time of day alone', async () => {
  const { urls, $ } = fake()
  const next = await refresh($, { weather: parseForecast(FORECAST, T0 - 1) as never }, NONE, T0)
  expect([next.place, next.weather, urls]).toEqual([undefined, undefined, []])
})

test('with coordinates set it sends only those, rounded to about a kilometre', async () => {
  const { urls, $ } = fake()
  const next = await refresh($, {}, PLACE, T0)
  expect(next.weather?.code).toBe(61)
  expect(urls).toEqual([forecastUrl({ lat: 39.739, lon: -104.991 })])
  expect(urls[0]).toMatch(/^https:\/\/api\.open-meteo\.com\/v1\/forecast\?latitude=39\.74&longitude=-104\.99&current=weather_code,temperature_2m,is_day,cloud_cover,precipitation,wind_speed_10m&timezone=auto$/)
})

test('the weather is fetched at most every 15 minutes', async () => {
  const { urls, $ } = fake()
  let state: SkyState = {}
  state = await refresh($, state, PLACE, T0)
  for (const later of [1, 60_000, 5 * 60_000, FRESH_MS - 1]) state = await refresh($, state, PLACE, T0 + later)
  expect(urls.length).toBe(1)
  state = await refresh($, state, PLACE, T0 + FRESH_MS)
  expect(urls.length).toBe(2)
  expect(state.weather?.at).toBe(T0 + FRESH_MS)
})

test('a city is looked up once, then only its coordinates are sent', async () => {
  const { urls, $ } = fake()
  const boston = { ...NONE, city: 'Boston' }
  let state = await refresh($, {}, boston, T0)
  state = await refresh($, state, boston, T0 + FRESH_MS)
  state = await refresh($, state, boston, T0 + 2 * FRESH_MS)
  expect(urls.filter(url => url.includes('geocoding')).length).toBe(1)
  expect(urls.filter(url => url.includes('forecast')).length).toBe(3)
  expect(urls.at(-1)).toContain('latitude=42.36&longitude=-71.06')
  expect([state.place?.name, state.place?.tz]).toEqual(['Boston', 'America/New_York'])
  // Coordinates in the settings skip the lookup, and a new place drops the old place's weather.
  const coords = await refresh($, state, { ...NONE, latitude: '51.5', longitude: '-0.12' }, T0 + 2 * FRESH_MS + 1)
  expect(urls.at(-1)).toContain('latitude=51.5&longitude=-0.12')
  expect(coords.place?.isDefault).toBe(false)
})

for (const mode of ['down', 'bad'] as const)
  test(`when the network is ${mode}, it falls back silently and waits before trying again`, async () => {
    const { urls, $ } = fake(mode)
    let state = await refresh($, {}, PLACE, T0)
    expect([mode, state.weather, state.tried]).toEqual([mode, undefined, T0])
    state = await refresh($, state, PLACE, T0 + 60_000)
    expect([mode, urls.length]).toEqual([mode, 1])
    state = await refresh($, state, PLACE, T0 + FRESH_MS)
    expect([mode, urls.length]).toEqual([mode, 2])
    // A city that can't be looked up is not retried at once either, and the weather waits for it.
    const city = await refresh($, {}, { ...NONE, city: 'Nowhere' }, T0)
    expect(city.geoTried?.query).toBe('nowhere')
    expect((await refresh($, city, { ...NONE, city: 'Nowhere' }, T0 + 1000)).geoTried?.at).toBe(T0)
  })

// The band as a cloud session's desktop draws it, with the sky in it.
const BAND = { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10, bodyColumns: 93, scroll: { offset: 0, bodyRows: 9 }, view: {} }
const engine = (on: On, now = T0) => {
  const clock = mock.clock(on, { now })
  mock.env(on, { CLAUDE_CODE_REMOTE: 'true' })
  on('agent.list', () => ({ value: [] }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  return clock
}
const svgOf = async (ui: { find: (q: object) => Promise<unknown> }) => ((await ui.find({ type: 'Svg' })) as { props?: { source?: string; alt?: string; width?: number; height?: number } } | undefined)?.props

test('with no network at all the band still draws him, under the time of day alone, with no words on screen', { options: { city: 'Springfield' } }, async ($, on) => {
  const clock = engine(on)
  network(on, 'down')
  for (const surface of ['desktop', 'mobile', 'vscode'] as const) {
    const ui = await $.ui.mount({ plugin: 'busy-clawd-cloud', component: 'AbovePrompt', requestId: 'site:above-prompt', props: BAND, surface })
    await clock.advance(1000)
    await ui.redraw(BAND)
    const svg = await svgOf(ui)
    expect([surface, svg?.source?.startsWith('<svg')]).toEqual([surface, true])
    expect([surface, await ui.find({ type: 'Text' })]).toEqual([surface, undefined])
    // 12:00 pm in New York's zone (a cloud session's machine clock is UTC), and no temperature anywhere.
    expect([surface, svg?.alt?.endsWith('· 12:00 pm')]).toEqual([surface, true])
    await ui.unmount()
  }
})

test('with the weather fetched, the scene shows it, the clock moves it on every minute, and the picture fills the band', { options: { latitude: '39.739', longitude: '-104.991', timeZone: 'America/New_York' } }, async ($, on) => {
  const clock = engine(on)
  network(on)
  const ui = await $.ui.mount({ plugin: 'busy-clawd-cloud', component: 'AbovePrompt', requestId: 'site:above-prompt', props: BAND, surface: 'desktop' })
  await clock.advance(1000)
  await ui.redraw(BAND)
  expect((await svgOf(ui))?.alt).toContain('☂ 39°F · 12:00 pm')
  await clock.advance(60_000)
  await ui.redraw(BAND)
  const svg = await svgOf(ui)
  expect(svg?.alt).toContain('☂ 39°F · 12:01 pm')
  expect(await ui.find({ type: 'Text' })).toBeUndefined()
  // The rain is in the picture, which fills the band: five rows tall, no width of its own (so never wider than its slot),
  // sky to spare at the left, him at the right, cut to the band rather than shrunk.
  expect(svg?.source).toContain('#6f8fc4')
  expect([svg?.width, svg?.height]).toEqual([undefined, 75])
  expect(svg?.source).toContain('viewBox="0 10 760 38" width="1500" height="75" preserveAspectRatio="xMaxYMax slice"')
  await ui.unmount()
})
