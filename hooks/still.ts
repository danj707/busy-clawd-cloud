import type { Act, Doing } from '../types'
import { begin, dropOf, stillOf } from './motion'
import { frame, HEIGHT, HELPER_WIDTH, WIDTH } from './scenes'
import type { Part } from './scenes'

/**
 * Him as reduced motion draws him, for the surfaces that cannot run his animation (the mobile apps and VS Code, which
 * have no `Client`): everyone already in place, hands off the keys, nothing on its way in or out. Drawn again whenever
 * what he is doing changes, so he still acts it out, one still at a time.
 */
export const stillParts = (doing: Doing, room: number): Part[] => {
  const live = begin(doing)
  const shown = live.shown === undefined ? undefined : { act: live.shown.act, t: 18 }
  const helpers = live.helpers.map(helper => ({ ...helper, age: 60, isBlinking: false }))

  return frame(live.scene, 18, live.computer, shown, { helpers, room }, dropOf(live), undefined, false, stillOf(live))
}

/** The still as one SVG document, in his own small pixels. */
export const stillSvg = (doing: Doing, room: number): string => {
  const width = WIDTH + room * HELPER_WIDTH
  const rects = stillParts(doing, room)
    .map(([x, y, w, h, color]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${color}"/>`)
    .join('')

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${HEIGHT}" width="${width}" height="${HEIGHT}" shape-rendering="crispEdges">${rects}</svg>`
}

/** A few words for what he is doing, for a reader that cannot see him and for the terminal's one line. No content, only the kind. */
const WORDS: Readonly<Record<Act, string>> = {
  idle: 'waiting for you',
  ponder: 'thinking',
  think: 'thinking',
  pause: 'interrupted',
  lost: 'could not get through',
  spent: 'out of usage',
  compact: 'compacting the conversation',
  done: 'finished',
  command: 'running a command',
  reply: 'writing a reply',
  code: 'editing a file',
  read: 'reading',
  web: 'browsing the web',
  team: 'watching his subagents',
  stuck: 'trying to get through',
}

/** What he is doing, and how many subagents stand beside him. */
export const doingWords = ({ act, helpers }: Doing): string => {
  const crew = helpers.length === 0 ? '' : `, ${helpers.length} subagent${helpers.length === 1 ? '' : 's'} beside him`

  return `${WORDS[act]}${crew}`
}
export const wordsFor = (doing: Doing): string => `Clawd: ${doingWords(doing)}`
