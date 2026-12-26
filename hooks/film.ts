import type { Doing } from '../types'
import { step } from './clicks'
import { draw } from './drawing'
import { begin, FRAME_MS, FRAMES_PER_TICK, hear, isMoving, move, tick } from './motion'
import type { Live } from './motion'
import { deliver } from './post'
import { HEIGHT, HELPER_WIDTH, WIDTH } from './scenes'
import type { Part } from './scenes'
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

const picture = (film: Film): void => {
  const parts = draw(film.live, film.room, false)
  const key = JSON.stringify(parts)
  if (key === film.key) return
  film.key = key
  film.svg = filmSvg(parts, stillParts(film.live.doing, film.room), film.room)
}

/** Him from where he is now, already in place, as he is when first drawn. */
export const startFilm = (doing: Doing, room: number): Film => {
  const film: Film = { live: begin(doing), room, heard: JSON.stringify(doing), frames: 0, svg: '', key: '', quiet: 0 }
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

/** The band is another width now: how many helpers fit changed. True when the picture changed with it. */
export const roomFilm = (film: Film, room: number): boolean => {
  if (room === film.room) return false
  film.room = room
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
  for (let i = 0; i < FRAMES_PER_STEP; i++) {
    film.frames = (film.frames + 1) % FRAMES_PER_TICK
    // With nothing going on he does not start passing the time, so the picture can come to rest.
    if (film.frames === 0) tick(live, busy)
    deliver(live, room, false)
    move(live, room, false)
    step(live, false)
  }
  const key = film.key
  picture(film)
  const isNew = film.key !== key
  film.quiet = busy ? 0 : film.quiet + 1
  const isSettled = !isMoving(live) && live.lids.shut === 0
  const isGoingOn = busy || (!isSettled && film.quiet < MOST_QUIET_STEPS)

  return { isNew, isGoingOn }
}
