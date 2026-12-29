import type { EngineInterface } from 'claude-code'

import type { Place, SkyState } from '../types'
import type { Weather } from './sky'

/**
 * Fetching the weather, from Open-Meteo (no key, no cost). Only the coordinates go out, rounded to about a kilometre, or
 * the city name typed into the setting when it is first looked up. Nothing of the session or the person is sent.
 * Every failure reads as "no weather": the sky then shows the time of day alone.
 */

/** At most one weather request this often, and at most one retry this often after a failure. */
export const FRESH_MS = 15 * 60_000

export type Settings = { city: string; latitude: string; longitude: string; timeZone: string; units: 'F' | 'C' }

const round2 = (n: number): number => Math.round(n * 100) / 100

export const forecastUrl = ({ lat, lon }: Pick<Place, 'lat' | 'lon'>): string =>
  `https://api.open-meteo.com/v1/forecast?latitude=${round2(lat)}&longitude=${round2(lon)}&current=weather_code,temperature_2m,is_day,cloud_cover,precipitation,wind_speed_10m&timezone=auto`
export const geocodeUrl = (city: string): string => `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city.trim())}&count=1&language=en&format=json`

const num = (v: unknown): number | undefined => (typeof v === 'number' && Number.isFinite(v) ? v : typeof v === 'string' && v.trim() !== '' && Number.isFinite(Number(v)) ? Number(v) : undefined)

/** Reads Open-Meteo's forecast answer, or `undefined` for anything that isn't one. */
export const parseForecast = (text: string, at: number): Weather | undefined => {
  try {
    const body = JSON.parse(text) as { current?: Record<string, unknown>; utc_offset_seconds?: unknown; timezone?: unknown }
    const c = body.current
    if (c === undefined || c === null) return undefined
    const code = num(c.weather_code)
    const tempC = num(c.temperature_2m)
    if (code === undefined || tempC === undefined) return undefined
    const offset = num(body.utc_offset_seconds)
    const tz = typeof body.timezone === 'string' ? body.timezone : undefined

    return {
      code,
      tempC,
      isDay: num(c.is_day) !== 0,
      cover: num(c.cloud_cover) ?? 0,
      precip: num(c.precipitation) ?? 0,
      wind: num(c.wind_speed_10m) ?? 0,
      at,
      ...(offset !== undefined && { offset }),
      ...(tz !== undefined && { tz }),
    }
  } catch {
    return undefined
  }
}
/** Reads Open-Meteo's geocoding answer: the first place found. */
export const parseGeocode = (text: string, query: string): Place | undefined => {
  try {
    const first = (JSON.parse(text) as { results?: Record<string, unknown>[] }).results?.[0]
    const lat = num(first?.latitude)
    const lon = num(first?.longitude)
    if (first === undefined || lat === undefined || lon === undefined) return undefined
    const tz = typeof first.timezone === 'string' ? first.timezone : undefined

    return { lat, lon, name: typeof first.name === 'string' ? first.name : query, query, isDefault: false, ...(tz !== undefined && { tz }) }
  } catch {
    return undefined
  }
}

/** Where the settings say, without the network: coordinates if both are set, else `undefined` (a city still to look up, or none). */
export const placeFromSettings = (s: Settings): Place | 'city' | undefined => {
  const lat = num(s.latitude)
  const lon = num(s.longitude)
  if (lat !== undefined && lon !== undefined && Math.abs(lat) <= 90 && Math.abs(lon) <= 180) return { lat, lon, name: `${round2(lat)}, ${round2(lon)}`, query: `${lat},${lon}`, isDefault: false }
  if (s.city.trim() !== '') return 'city'

  return undefined
}
/** The query a stored place answers, so a changed setting is looked up again. */
export const queryOf = (s: Settings): string => {
  const p = placeFromSettings(s)

  return p === 'city' ? s.city.trim().toLowerCase() : p === undefined ? '' : p.query
}

/**
 * Brings the stored sky up to date. With no city or coordinates set, nothing is fetched: the sky is the time of day alone.
 * Otherwise it looks the city up once (kept with the query it answers), then fetches the weather if
 * the last is older than `FRESH_MS` and nothing was tried in that time. Never throws; the state it returns is always one
 * to keep, with `tried` set so a failure is not retried at once.
 */
export async function refresh($: Pick<EngineInterface, 'http'>, state: SkyState, s: Settings, now: number): Promise<SkyState> {
  const query = queryOf(s)
  let next: SkyState = { ...state }
  if (query === '') {
    // Nothing set: no place, no weather, no request.
    delete next.place
    delete next.weather
    delete next.tried
    return next
  }
  if (next.place?.query !== query) {
    const set = placeFromSettings(s)
    if (set === undefined) return next
    if (set !== 'city') next = { ...next, place: set }
    else {
      if (next.geoTried !== undefined && next.geoTried.query === query && now - next.geoTried.at < FRESH_MS) return next
      try {
        const res = await $.http.fetch(geocodeUrl(s.city), { timeoutMs: 10_000 })
        const found = res.ok ? parseGeocode(res.text, query) : undefined
        if (found === undefined) return { ...next, geoTried: { query, at: now } }
        next = { ...next, place: found }
      } catch {
        return { ...next, geoTried: { query, at: now } }
      }
    }
    // A new place: its old weather is someone else's.
    delete next.weather
    delete next.tried
  }
  const isFresh = next.weather !== undefined && now - next.weather.at < FRESH_MS
  const isResting = next.tried !== undefined && now - next.tried < FRESH_MS
  if (isFresh || isResting || next.place === undefined) return next
  next.tried = now
  try {
    const res = await $.http.fetch(forecastUrl(next.place), { timeoutMs: 10_000 })
    const weather = res.ok ? parseForecast(res.text, now) : undefined
    if (weather !== undefined) next.weather = weather
  } catch {
    // No network, a refusal, a timeout: the time of day alone until the next try.
  }

  return next
}
