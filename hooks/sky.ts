import type { Conditions, SkyView } from '../types'
import type { Part } from './pixels'

/**
 * The sky behind him: the real time of day where the person is, and the real weather there when it could be fetched.
 * Everything here is pure, so a test can hand it any hour and any weather. `weather.ts` fetches; this only draws and names.
 */

export type Phase = 'night' | 'dawn' | 'day' | 'golden' | 'dusk'
/** What the weather looks like, from Open-Meteo's WMO code. */
export type Kind = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm'

/** The current conditions, as fetched. `at` is when, in ms since the epoch. */
export type Weather = Conditions

/** Everything the sky needs to be drawn now. `hour` is the local hour with its minutes as a fraction (19.7 = 7:42 pm). */
export type SkyNow = SkyView

/** WMO weather interpretation codes, as Open-Meteo documents them. Anything unknown reads as cloudy. */
export const kindOf = (code: number): Kind => {
  if (code === 0) return 'clear'
  if (code === 1 || code === 2) return 'partly'
  if (code === 3) return 'cloudy'
  if (code === 45 || code === 48) return 'fog'
  if (code >= 51 && code <= 57) return 'drizzle'
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain'
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow'
  if (code >= 95 && code <= 99) return 'storm'

  return 'cloudy'
}
export const isWet = (kind: Kind): boolean => kind === 'drizzle' || kind === 'rain' || kind === 'storm'

/** The part of the day for a local hour (0 to 24). */
export const phaseOf = (hour: number): Phase => {
  const h = ((hour % 24) + 24) % 24
  if (h < 5) return 'night'
  if (h < 7.5) return 'dawn'
  if (h < 16.5) return 'day'
  if (h < 18.5) return 'golden'
  if (h < 20) return 'dusk'

  return 'night'
}

/** The local hour at `ms` in a time zone, or failing that at a fixed UTC offset in seconds, or failing both in New York's winter. */
export const localHour = (ms: number, tz?: string, offset?: number): number => {
  if (tz !== undefined && tz !== '') {
    try {
      const parts = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour: 'numeric', minute: 'numeric', hourCycle: 'h23' }).formatToParts(new Date(ms))
      const h = Number(parts.find(p => p.type === 'hour')?.value)
      const m = Number(parts.find(p => p.type === 'minute')?.value)
      if (Number.isFinite(h) && Number.isFinite(m)) return (h % 24) + m / 60
    } catch {
      // An unknown zone, or no time zone data here: the offset below.
    }
  }
  const at = new Date(ms + (offset ?? -5 * 3600) * 1000)

  return at.getUTCHours() + at.getUTCMinutes() / 60
}

/** "7:42 pm" */
export const clockText = (hour: number): string => {
  const h = Math.floor(hour) % 24
  const m = Math.floor((hour - Math.floor(hour)) * 60 + 1e-6)

  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}
const ICONS: Readonly<Record<Kind, string>> = { clear: '☀', partly: '⛅', cloudy: '☁', fog: '≋', drizzle: '☂', rain: '☂', snow: '❄', storm: '⚡' }
/** The icon for the weather, a moon in place of the sun at night. */
export const iconOf = (kind: Kind, phase: Phase): string => (kind === 'clear' && phase === 'night' ? '☾' : ICONS[kind])
export const tempText = (tempC: number, units: 'F' | 'C'): string => (units === 'C' ? `${Math.round(tempC)}°C` : `${Math.round((tempC * 9) / 5 + 32)}°F`)

/**
 * The sky now: from the local hour, and the weather if there is any fresh enough to trust (an hour). With none, the time
 * of day alone, under a clear sky, and the label is only the time. The label is never drawn: it is the picture's alt text.
 */
export const skyNow = (args: { ms: number; tz?: string | undefined; weather?: Weather | undefined; units?: 'F' | 'C' }): SkyNow => {
  const { ms, weather, units = 'F' } = args
  const fresh = weather !== undefined && ms - weather.at < 60 * 60_000 ? weather : undefined
  const hour = localHour(ms, args.tz ?? fresh?.tz, fresh?.offset)
  const phase = phaseOf(hour)
  const kind = fresh === undefined ? 'clear' : kindOf(fresh.code)
  const time = clockText(hour)
  const label = fresh === undefined ? time : `${iconOf(kind, phase)} ${tempText(fresh.tempC, units)} · ${time}`

  return { hour, phase, kind, cover: fresh?.cover ?? 0, wind: fresh?.wind ?? 0, label }
}

// ---- Drawing ----

/** Top and bottom of the sky for each part of the day. */
const SKIES: Readonly<Record<Phase, readonly [string, string]>> = {
  night: ['#0b1530', '#22305a'],
  dawn: ['#3e4c80', '#f0a27e'],
  day: ['#5ea7e6', '#cfe7fa'],
  golden: ['#6b8fcf', '#f5c37a'],
  dusk: ['#2b2f60', '#c46278'],
}
const hex = (c: string): [number, number, number] => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)) as [number, number, number]
const toHex = (rgb: readonly number[]): string => `#${rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')}`
export const mix = (a: string, b: string, p: number): string => {
  const [x, y] = [hex(a), hex(b)]

  return toHex(x.map((v, i) => v + ((y[i] ?? v) - v) * p))
}
/** The same in grey, for an overcast sky: the more cloud, the greyer. */
const greyed = (c: string, by: number): string => {
  const [r, g, b] = hex(c)
  const l = 0.3 * r + 0.59 * g + 0.11 * b

  return toHex([r, g, b].map(v => v + (l - v) * by))
}
/** A small steady random number for the `i`th star, drop or flake, from 0 to 1. */
export const noise = (i: number, salt = 0): number => {
  const s = Math.sin(i * 127.1 + salt * 311.7) * 43758.5453

  return s - Math.floor(s)
}
const BANDS = 8

/** Whether the lamp beside his desk is on: after dark, or on a dark wet day. */
export const isLampTime = (sky: SkyNow): boolean => sky.phase === 'night' || sky.phase === 'dusk' || (sky.kind === 'storm' && sky.phase !== 'day')

/**
 * The sky as rectangles in his own pixels, over the whole picture `width` × `height`: the gradient in bands, sun or moon
 * where the hour puts it, stars after dark, clouds by cover drifting with the wind, and rain, snow, fog or a flash of
 * thunder. `t` counts tenths of a second; with `isStill` nothing moves. `lamp` (0 to 1) is how far the desk lamp is on.
 */
export const skyParts = (sky: SkyNow, t: number, width: number, height: number, isStill = false, lamp = 0, lampAt = 0): Part[] => {
  const parts: Part[] = []
  const put = (x: number, y: number, w: number, h: number, color: string): void => {
    const left = Math.max(0, Math.round(x * 2) / 2)
    const top = Math.max(0, Math.round(y * 2) / 2)
    const right = Math.min(width, Math.round((x + w) * 2) / 2)
    const bottom = Math.min(height, Math.round((y + h) * 2) / 2)
    if (right > left && bottom > top) parts.push([left, top, right - left, bottom - top, color])
  }
  const time = isStill ? 0 : t
  const grey = sky.kind === 'fog' || sky.kind === 'storm' ? 0.75 : sky.kind === 'cloudy' || isWet(sky.kind) || sky.kind === 'snow' ? 0.55 : (sky.cover / 100) * 0.35
  const [top, bottom] = SKIES[sky.phase]
  const band = height / BANDS
  for (let i = 0; i < BANDS; i++) put(0, i * band, width, band + 0.5, greyed(mix(top, bottom, i / (BANDS - 1)), grey))

  const isDark = sky.phase === 'night' || sky.phase === 'dusk'
  // Stars, where the clouds leave the sky clear enough to see them.
  if (isDark && sky.cover < 70 && !isWet(sky.kind) && sky.kind !== 'snow' && sky.kind !== 'fog') {
    const count = Math.min(70, Math.round((width / 6) * (1 - sky.cover / 100)))
    for (let i = 0; i < count; i++) {
      const x = noise(i, 1) * width
      const y = noise(i, 2) * height * 0.6
      const isBright = isStill || Math.floor(time / 4 + noise(i, 3) * 10) % 7 !== 0
      put(x, y, 0.5, 0.5, isBright ? '#f6f3d6' : '#8d97b8')
    }
  }

  // The sun crosses from 6 am to 7 pm, the moon from 7 pm to 6 am; each is low at the ends and high in the middle.
  const h = sky.hour
  const isSun = h >= 6 && h < 19
  const p = isSun ? (h - 6) / 13 : (((h - 19 + 24) % 24) / 11)
  const cx = 6 + p * (width - 18)
  const cy = height * 0.62 - Math.sin(p * Math.PI) * height * 0.48
  const hidden = sky.cover >= 85 || sky.kind === 'fog' || isWet(sky.kind) || sky.kind === 'snow'
  if (!hidden) {
    if (isSun) {
      const sun = sky.phase === 'golden' || sky.phase === 'dawn' ? '#ffb25e' : '#ffe27a'
      put(cx - 1, cy - 4, 6, 8, sun)
      put(cx - 2, cy - 3, 8, 6, sun)
      put(cx, cy - 2, 3, 2, '#fff4c2')
    } else {
      put(cx - 1, cy - 3, 5, 6, '#eef0f8')
      put(cx - 2, cy - 2, 7, 4, '#eef0f8')
      // Its shadowed side, a crescent.
      put(cx + 1, cy - 3, 3, 5, mix(top, bottom, 0.15))
    }
  }

  // The desk lamp's warm light, before the clouds and the weather so it sits low in the room.
  if (lamp > 0) {
    // Soft rings of warm light around the bulb, stronger near it.
    const alpha = Math.round(lamp * 0x14).toString(16).padStart(2, '0')
    for (let k = 0; k < 4; k++) put(lampAt + 4 - 5 - k * 7, height * 0.36 + k, 10 + k * 14, height, `#ffd27a${alpha}`)
  }

  // Clouds by cover, a puff each, drifting faster in the wind.
  const perScreen = sky.kind === 'fog' ? 0 : Math.min(6, Math.round(sky.cover / 18) + (isWet(sky.kind) || sky.kind === 'snow' ? 2 : 0))
  const clouds = Math.min(24, Math.round((perScreen * width) / 96))
  const speed = 0.04 + Math.min(60, sky.wind) / 160
  const cloudy = isWet(sky.kind) || sky.kind === 'snow' || sky.cover > 70
  const puff = isDark ? (cloudy ? '#5a6278' : '#7c86a3') : cloudy ? '#c4c9d1' : '#f8fbff'
  const shade = isDark ? '#454c62' : cloudy ? '#a7aeb9' : '#dde7f2'
  for (let i = 0; i < clouds; i++) {
    const w = 12 + noise(i, 4) * 10
    const span = width + w + 6
    const x = ((noise(i, 5) * span + time * speed * (0.7 + noise(i, 6) * 0.6)) % span) - w - 3
    const y = 1 + noise(i, 7) * height * 0.28
    put(x, y + 2, w, 3, shade)
    put(x + 1, y + 1, w - 2, 3, puff)
    put(x + w * 0.25, y - 1, w * 0.4, 3, puff)
  }

  // Rain, snow and fog fall in front of the sky but behind him: he is under cover.
  if (isWet(sky.kind)) {
    const count = Math.min(sky.kind === 'drizzle' ? 70 : 150, sky.kind === 'drizzle' ? Math.round(width / 6) : Math.round(width / 3))
    const fall = sky.kind === 'drizzle' ? 1.2 : 2.2
    const drop = isDark ? '#8fa8d8' : '#6f8fc4'
    for (let i = 0; i < count; i++) {
      const x = noise(i, 8) * width - (time * Math.min(40, sky.wind)) / 40
      const y = (noise(i, 9) * height + time * fall) % (height + 4)
      put(((x % width) + width) % width, y - 4, 0.5, sky.kind === 'drizzle' ? 1.5 : 2.5, drop)
    }
  }
  if (sky.kind === 'snow') {
    const count = Math.min(120, Math.round(width / 4))
    for (let i = 0; i < count; i++) {
      const y = (noise(i, 10) * height + time * 0.45) % (height + 2)
      const x = noise(i, 11) * width + Math.sin((time + i * 7) / 9) * 1.5
      put(x, y - 1, 1, 1, '#ffffff')
    }
  }
  if (sky.kind === 'fog') {
    for (let i = 0; i < 4; i++) {
      const x = -10 + ((time * 0.06 + i * 23) % 30)
      put(x, height * (0.3 + i * 0.16), width + 20, 4, '#e3e6ea99')
    }
  }
  if (sky.kind === 'storm' && !isStill) {
    // Now and then a flash, and a bolt.
    const at = time % 47
    if (at < 2) {
      put(0, 0, width, height, '#ffffff66')
      const x = width * (0.3 + noise(Math.floor(time / 47), 12) * 0.5)
      put(x, 0, 1, 6, '#fff7b0')
      put(x - 1, 6, 1, 4, '#fff7b0')
      put(x, 10, 1, 5, '#fff7b0')
    }
  }

  return parts
}

/** The lamp itself, at the picture's left edge: a pole, a shade, and a bulb that lights up. */
export const lampParts = (x: number, height: number, lamp: number): Part[] => {
  const shade = lamp > 0.5 ? '#f2bd4b' : '#7f958a'

  return [
    [x + 1, height - 2, 6, 1.5, '#4a4a4a'],
    [x + 3.5, height * 0.42, 1, height * 0.58 - 2, '#4a4a4a'],
    [x, height * 0.34, 8, 4, shade],
    ...(lamp > 0.5 ? [[x + 2, height * 0.34 + 4, 4, 1.5, '#fff1b8'] as const] : []),
  ]
}

/** A colour that stands for the sky right now, for the terminal's cheap one-row sky. */
export const skyColor = (sky: SkyNow): string => {
  const [top, bottom] = SKIES[sky.phase]

  return mix(top, bottom, 0.5)
}
