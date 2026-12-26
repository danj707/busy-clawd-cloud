import { greet, typing } from './clicks'
import { betweenOf, dropOf, idleOf, stillOf, timeOf } from './motion'
import type { Live } from './motion'
import { frame, JUMP } from './scenes'
import type { Part } from './scenes'

/**
 * One frame of him as he is now: every rectangle, in his own small pixels. Shared by the `Client` (the desktop app on this
 * computer) and the animated picture the hooks module draws where a `Client` cannot run (the desktop app on a cloud session).
 */
export const draw = (live: Live, room: number, isStill: boolean): Part[] => {
  const shown = isStill && live.shown !== undefined ? { act: live.shown.act, t: 18 } : live.shown
  const helpers = isStill ? live.helpers.map(helper => ({ ...helper, age: 60, isBlinking: false, ...(helper.leaving !== undefined && { leaving: helper.cut === undefined ? JUMP : 3 }) })) : typing(live)
  greet(live, isStill)
  const between = isStill ? stillOf(live) : betweenOf(live)

  return frame(live.scene, isStill ? 18 : timeOf(live), live.computer, shown, { helpers, room }, dropOf(live), isStill ? undefined : idleOf(live), !isStill && live.lids.shut > 0, between)
}
