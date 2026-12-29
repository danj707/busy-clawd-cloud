import type { ClientModule } from 'claude-code'

import type { Doing } from '../types'
import { isGreeting, press, step } from './clicks'
import { backdropParts, lampFor, towards } from './backdrop'
import { draw } from './drawing'
import { begin, FRAME_MS, FRAMES_PER_TICK, hear, isMoving, move, setMood, tick, timekeeper } from './motion'
import type { Live } from './motion'
import { deliver } from './post'
import { HEIGHT, HELPER_WIDTH, PER_COLUMN, PER_ROW, WIDTH } from './scenes'
import type { Part } from './scenes'
import type { SkyNow } from './sky'

type Props = Doing & { room: number; sky?: SkyNow }

/** Each drawn Clawd's own progress, kept beside its surface because a surface's state is read-only; and his sky, its clock and his lamp. */
type Mine = { live: Live; room: number; sky?: SkyNow | undefined; ticks: number; lamp: number }
const lives = new WeakMap<object, Mine>()
const isWorking = ({ act }: Doing): boolean => act !== 'idle' && act !== 'done'
/** The sky behind him, then him. */
const both = (mine: Mine, isStill: boolean): Part[] => {
  const back = mine.sky === undefined ? [] : backdropParts(mine.sky, mine.ticks, mine.room, mine.lamp, isStill)

  return [...back, ...draw(mine.live, mine.room, isStill)]
}

/** What was last drawn, and for how many helpers there was room then. */
type Drawn = { parts: Part[]; room: number }

const Clawd: ClientModule<Props, Drawn> = ({ room, sky, ...doing }, surface) => {
  const { Box } = surface.elements
  let mine = lives.get(surface)

  if (mine === undefined) {
    const fresh: Mine = { live: begin(doing), room, sky, ticks: 0, lamp: lampFor(sky, isWorking(doing)) }
    const { live } = fresh
    if (sky !== undefined) setMood(live, sky)
    mine = fresh
    lives.set(surface, fresh)
    let drawn = ''
    let frames = 0
    const isOnTime = timekeeper(performance.now())
    surface.every(FRAME_MS, () => {
      const isLate = !isOnTime(performance.now())
      frames = (frames + 1) % FRAMES_PER_TICK
      const isStill = surface.isMotionReduced
      // He only passes the time while there is someone to see it, and motion is welcome.
      if (frames === 0) {
        tick(live, surface.isWindowFocused && !isStill)
        fresh.ticks += 1
        fresh.lamp = towards(fresh.lamp, lampFor(fresh.sky, isWorking(live.doing)), 0.07)
      }
      deliver(live, fresh.room, isStill)
      move(live, fresh.room, isStill)
      step(live, isStill)
      if (isLate) return
      // Between ticks there is only something new to draw while someone is on the move. The weather moves on each tick.
      if (frames !== 0 && !isMoving(live) && !isGreeting(live)) return
      const parts = both(fresh, isStill)
      const key = JSON.stringify(parts)

      if (key !== drawn) {
        drawn = key
        surface.setState({ parts, room: fresh.room })
      }
    })
    surface.onPointer(event => press(live, fresh.room, event, () => both(fresh, surface.isMotionReduced)))
  } else {
    hear(mine.live, doing)
    mine.sky = sky
    if (sky !== undefined) setMood(mine.live, sky)
  }

  // A resize moves his own left edge, so what was drawn for the old width is no use.
  mine.room = room
  const parts = surface.state?.room === room ? surface.state.parts : both(mine, surface.isMotionReduced)
  const width = WIDTH + room * HELPER_WIDTH

  return (
    <Box width={width / PER_COLUMN} height={HEIGHT / PER_ROW}>
      {parts.map(([x, y, across, down, color]) => (
        <Box
          position="absolute"
          left={x / PER_COLUMN}
          top={y / PER_ROW}
          width={across / PER_COLUMN}
          height={down / PER_ROW}
          backgroundColor={color}
        />
      ))}
    </Box>
  )
}

export default Clawd
