import { HEIGHT, HELPER_WIDTH, MOST_HELPERS, WIDTH } from './pixels'
import type { Part } from './pixels'
import { isLampTime, lampParts, mix, skyColor, skyParts } from './sky'
import type { SkyNow } from './sky'

/**
 * The backdrop of a whole picture: the sky over everyone, and after dark the lamp beside Clawd's desk. `lamp` is how far it
 * is on, from 0 to 1. Shared by the moving picture, the still and the `Client`.
 */
export const backdropParts = (sky: SkyNow, t: number, room: number, lamp: number, isStill = false, span: Span = spanFor(undefined, room)): Part[] => {
  const { width, shift } = span
  // The lamp stands just left of his corner, behind the prop he works with.
  const lampAt = Math.max(0, shift + room * HELPER_WIDTH - 9)
  const shows = isLampTime(sky)
  const floor = mix(skyColor(sky), '#2e2a26', 0.55)

  return [...skyParts(sky, t, width, HEIGHT, isStill, shows ? lamp : 0, lampAt), [0, HEIGHT - 2, width, 2, floor], ...(shows ? lampParts(lampAt, HEIGHT, lamp) : [])]
}

/**
 * How the picture fills the band on the remote surfaces. The band is about 15 CSS pixels a row; the picture is drawn that
 * tall, over the band's rows, showing his desk row (everything below `TOP`, where only the tops of thoughts and clouds are)
 * as large as that height allows. Sideways there is always more sky than the band is wide, with him at the right, and the
 * picture is `slice`d: a narrow band loses sky at its left, never shrinks him, and nothing is letterboxed.
 */
export const ROW_PX = 15
export const TOP = 10
/** CSS pixels a column of the band is taken to be, to guess how many helpers fit beside him (16/3 of his pixels at 4/3). */
export const PX_PER_COLUMN = (16 / 3) * (4 / 3)
/** The most sky drawn, in his pixels: enough for a band nineteen times wider than tall. */
const MOST_WIDTH = 760

export const heightFor = (rows: number): number => rows * ROW_PX
/** His pixels to a CSS pixel, at a picture `heightPx` tall. */
export const scaleFor = (heightPx: number): number => heightPx / (HEIGHT - TOP)
/** How many helpers fit beside him in a band `columns` wide, drawn `heightPx` tall: fewer in a narrow band, never smaller. */
export const roomInBand = (columns: number, heightPx: number): number => {
  const visible = (columns * PX_PER_COLUMN) / scaleFor(heightPx)

  return Math.max(0, Math.min(MOST_HELPERS, Math.floor((visible - WIDTH - 4) / HELPER_WIDTH)))
}

/** How wide the whole picture is, in his pixels, and how far right his own part (him and his helpers) sits. Without a band: his own part. */
export type Span = { width: number; shift: number; heightPx?: number }
export const spanFor = (columns: number | undefined, room: number, heightPx?: number): Span => {
  const own = WIDTH + room * HELPER_WIDTH
  if (columns === undefined || heightPx === undefined) return { width: own, shift: 0 }
  const width = Math.max(own, MOST_WIDTH)

  return { width, shift: width - own, heightPx }
}

const rectsOf = (parts: readonly Part[], dx = 0): string =>
  parts.map(([x, y, w, h, color]) => `<rect x="${Math.round((x + dx) * 2) / 2}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`).join('')
/** A picture as SVG markup: the backdrop over the whole span and his own part at its right, filling the band's height. */
export const spanSvg = (span: Span, layers: readonly { back: readonly Part[]; him: readonly Part[]; cls?: string }[], style = ''): string => {
  const heightPx = span.heightPx ?? HEIGHT
  const top = span.heightPx === undefined ? 0 : TOP
  const scale = heightPx / (HEIGHT - top)
  const body = layers.map(({ back, him, cls }) => (cls === undefined ? rectsOf(back) + rectsOf(him, span.shift) : `<g class="${cls}">${rectsOf(back)}${rectsOf(him, span.shift)}</g>`)).join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 ${top} ${span.width} ${HEIGHT - top}" width="${Math.round(span.width * scale)}" height="${heightPx}" preserveAspectRatio="xMaxYMax slice" shape-rendering="crispEdges">${style}${body}</svg>`
}

/** How far the lamp should be on: right up while he works after dark, low while he waits, off by day. */
export const lampFor = (sky: SkyNow | undefined, isWorking: boolean): number => (sky === undefined || !isLampTime(sky) ? 0 : isWorking ? 1 : 0.35)
/** One step of the lamp towards where it should be: it comes on over about a second. */
export const towards = (at: number, to: number, by = 0.2): number => (at < to ? Math.min(to, at + by) : Math.max(to, at - by))
