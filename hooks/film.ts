import type { Doing } from '../types'
import { step } from './clicks'
import { draw } from './drawing'
import { backdropParts, lampFor, spanFor, spanSvg, towards } from './backdrop'
import type { Span } from './backdrop'
import { begin, FRAME_MS, FRAMES_PER_TICK, hear, isMoving, move, setMood, stillIdleOf, tick } from './motion'
import type { Live } from './motion'
import { deliver } from './post'
import { HEIGHT, HELPER_WIDTH, WIDTH } from './scenes'
import type { Part } from './scenes'
import type { SkyNow } from './sky'
import { stillParts } from './still'

/**
 * Him as a moving picture the hooks module draws itself, for where the app cannot run his `Client`: the desktop app showing
 * a cloud session loads no surface module from the session's machine. Every so often his clock moves on as many of his own
 * frames as went by, and the band draws the newest one as an `Svg`: fewer pictures a second than the `Client` draws, but at
 * the same pace.
 */

/** How often, in milliseconds, a new picture is drawn while there is anything to show. */
export const STEP_MS = 200
/** His own frames in each of those. */
export const FRAMES_PER_STEP = Math.round(STEP_MS / FRAME_MS)
/** Steps with nothing to do after which he is left as he is, even if he has not quite settled. */
export const MOST_QUIET_STEPS = 150
/** Steps after the work stops in which he still takes little breaks (coffee, a snack, the window) before he rests: four minutes, ending before he would fall asleep. */
export const BREAK_STEPS = 1200

export type Film = {
  live: Live
  room: number
  /** What he was last told, so a picture is only redrawn for news. */
  heard: string
  /** His own frames since the start, to keep his ticks a third of them. */
  frames: number
  /** The picture now, as SVG markup, and the rectangles it was drawn from, as their JSON. */
  svg: string
  key: string
  /** Steps in a row with nothing to do, while he is not busy. */
  quiet: number
  /** The sky behind him, if known; steps so far, which move its clouds and rain; and how far the desk lamp is on. */
  sky?: SkyNow
  steps: number
  lamp: number
  /** How wide the band is, in columns, and how tall the picture is drawn, in CSS pixels, when it fills the band; absent, his own part alone. */
  columns?: number
  heightPx?: number
}

/** Whether there is work going on for him to act out. */
export const isBusy = (doing: Doing): boolean =>
  (doing.act !== 'idle' && doing.act !== 'done') || doing.helpers.length > 0 || doing.shell === 'running'

const rects = (parts: readonly Part[]): string => parts.map(([x, y, w, h, color]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`).join('')

/**
 * One picture: the frame, and beside it the still that reduced motion draws, each shown by the viewer's motion setting, so
 * a viewer who asked for less motion sees a still that only changes with what he is doing.
 */
export const filmSvg = (parts: readonly Part[], still: readonly Part[], room: number): string => {
  const width = WIDTH + room * HELPER_WIDTH
  const style = '<style>.s{display:none}@media (prefers-reduced-motion: reduce){.m{display:none}.s{display:inline}}</style>'

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${HEIGHT}" width="${width}" height="${HEIGHT}" shape-rendering="crispEdges">${style}<g class="m">${rects(parts)}</g><g class="s">${rects(still)}</g></svg>`
}

const STYLE = '<style>.s{display:none}@media (prefers-reduced-motion: reduce){.m{display:none}.s{display:inline}}</style>'
const picture = (film: Film): void => {
  const span: Span = spanFor(film.columns, film.room, film.heightPx)
  const { sky } = film
  const back = sky === undefined ? [] : backdropParts(sky, (film.steps * FRAMES_PER_STEP) / FRAMES_PER_TICK, film.room, film.lamp, false, span)
  const him = draw(film.live, film.room, false)
  const key = JSON.stringify([span, back, him])
  if (key === film.key) return
  film.key = key
  const still = stillParts(film.live.doing, film.room, stillIdleOf(film.live))
  if (sky === undefined && film.columns === undefined) film.svg = filmSvg(him, still, film.room)
  else {
    const stillBack = sky === undefined ? [] : backdropParts(sky, 0, film.room, lampFor(sky, isBusy(film.live.doing)), true, span)
    film.svg = spanSvg(span, [{ back, him, cls: 'm' }, { back: stillBack, him: still, cls: 's' }], STYLE)
  }
}

/** Him from where he is now, already in place, as he is when first drawn. */
export const startFilm = (doing: Doing, room: number, sky?: SkyNow, columns?: number, heightPx?: number): Film => {
  const film: Film = { live: begin(doing), room, heard: JSON.stringify(doing), frames: 0, svg: '', key: '', quiet: 0, steps: 0, lamp: lampFor(sky, isBusy(doing)), ...(sky !== undefined && { sky }), ...(columns !== undefined && { columns }), ...(heightPx !== undefined && { heightPx }) }
  if (sky !== undefined) setMood(film.live, sky)
  picture(film)

  return film
}

/** Tells him what is going on now; true when that is news. */
export const tellFilm = (film: Film, doing: Doing): boolean => {
  const heard = JSON.stringify(doing)
  if (heard === film.heard) return false
  film.heard = heard
  film.quiet = 0
  hear(film.live, doing)
  picture(film)

  return true
}

/** The sky changed: another minute, or new weather. True when the picture changed with it. */
export const skyFilm = (film: Film, sky: SkyNow): boolean => {
  if (JSON.stringify(sky) === JSON.stringify(film.sky)) return false
  film.sky = sky
  setMood(film.live, sky)
  const key = film.key
  picture(film)

  return film.key !== key
}

/** The band is another width now: how many helpers fit changed. True when the picture changed with it. */
export const roomFilm = (film: Film, room: number, columns?: number, heightPx?: number): boolean => {
  if (room === film.room && columns === film.columns && heightPx === film.heightPx) return false
  film.room = room
  if (columns === undefined) delete film.columns
  else film.columns = columns
  if (heightPx === undefined) delete film.heightPx
  else film.heightPx = heightPx
  const key = film.key
  picture(film)

  return film.key !== key
}

/**
 * Moves his clock on one step's worth of frames. Says whether the picture changed, and whether he should go on: busy, or
 * still settling (walking off, a blink half done) for a while after the work stopped.
 */
export const stepFilm = (film: Film): { isNew: boolean; isGoingOn: boolean } => {
  const { live, room } = film
  const busy = isBusy(live.doing)
  // For a while after the work he takes little breaks; after that he does not start anything, so the picture can rest.
  const onBreak = !busy && film.quiet < BREAK_STEPS
  film.steps += 1
  film.lamp = towards(film.lamp, lampFor(film.sky, busy))
  for (let i = 0; i < FRAMES_PER_STEP; i++) {
    film.frames = (film.frames + 1) % FRAMES_PER_TICK
    if (film.frames === 0) tick(live, busy || onBreak)
    deliver(live, room, false)
    move(live, room, false)
    step(live, false)
  }
  const key = film.key
  picture(film)
  const isNew = film.key !== key
  film.quiet = busy ? 0 : film.quiet + 1
  const isSettled = !isMoving(live) && live.lids.shut === 0
  const isGoingOn = busy || onBreak || (!isSettled && film.quiet < BREAK_STEPS + MOST_QUIET_STEPS)

  return { isNew, isGoingOn }
}
