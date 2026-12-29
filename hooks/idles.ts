import { BLUE, body, CLAY, ease, edge, eyes, GOLD, GRAY, GREEN, hand, HAND, INK, legs, LINE, paint, PALE, PAPER, pick, r, RED, stub, times, within } from './pixels'
import type { Look } from './pixels'
import type { Flavour } from './moments'
import { isWet } from './sky'

/**
 * Small ways to pass the time. Each is a few quiet seconds, close to him and no taller than his thoughts, and starts and
 * ends with him just standing there. When something comes up, `paint.into` falls from 1 to 0 and he puts it away.
 */
export type Pastime = { name: string; lasts: number; draw: (t: number) => void; flavour?: Flavour }

const PINK = '#ee8fb4'

/** Up over the first moments of a pastime, back down over its last. */
export const during = (t: number, from: number, to: number, soft = 4): number => ease(t, from, from + soft) - ease(t, to - soft, to)
const wave = (t: number, period: number): number => Math.sin((t / period) * Math.PI * 2)
export const isIn = (t: number, from: number, to: number): boolean => t >= from && t < to

type Pose = {
  look?: Look | 'none'
  /** Where he is looking, in pixels off straight ahead. */
  ex?: number
  ey?: number
  /** How high each arm is raised. */
  left?: number
  right?: number
  /** How much he gives, or, below zero, stretches. */
  squash?: number
  /** How far his body leans off his feet, and how far all of him has moved. */
  lean?: number
  dx?: number
  /** How far each foot is off the ground. */
  feet?: readonly [number, number, number, number]
}
export const him = ({ look = 'open', ex = 0, ey = 0, left = 0, right = 0, squash = 0, lean = 0, dx = 0, feet = [0, 0, 0, 0] }: Pose = {}): void => {
  const { into } = paint
  const at = (dx + lean) * into
  const give = Math.round(squash * into)
  ;([2, 6, 16, 20] as const).forEach((q, i) => r(12 + dx * into + q, 43, 2, 5 - Math.round((feet[i] ?? 0) * into), CLAY))
  stub(8 + at, 36 - left * into + give)
  stub(35 + at, 36 - right * into + give)
  body(12 + at, 28 + give, 16 - give)
  if (look !== 'none') eyes(16 + at + ex * into, 32 + give + ey * into, into < 0.5 ? 'open' : look, 14)
}
/** Something he has with him, which goes down behind the message box as he puts it away, or off over the top. */
const thing = (draw: () => void, away = 24): void => {
  const { drop } = paint
  paint.drop += away * (1 - paint.into)
  draw()
  paint.drop = drop
}
export const mug = (x: number, y: number, t: number): void => {
  times(2, i => {
    const u = (t + i * 8) % 16
    // No steam before there is a mug to see.
    if (u < 13 && y < 44) r(x + 1 + i * 2, y - 2 - u / 4, 1, 1, LINE)
  })
  const [left, top] = [Math.round(x), Math.round(y)]
  edge(left, top, 5, 5)
  edge(left + 5, top + 1, 1, 3)
  r(x, y, 5, 5, PAPER)
  r(x, y + 2, 5, 1, RED)
  r(x + 5, y + 1, 1, 3, PAPER)
}
/** Only its head, as it comes and goes. */
const note = (x: number, y: number, isWhole: boolean): void => {
  r(x, y + 4, 3, 2, LINE)
  if (!isWhole) return
  r(x + 2, y, 1, 5, LINE)
  r(x + 3, y, 2, 1, LINE)
}

export const IDLES: readonly Pastime[] = [
  { name: 'Looks around', lasts: 36, draw: t => him({ ex: isIn(t, 3, 13) ? -3 : isIn(t, 17, 30) ? 3 : 0, look: isIn(t, 14, 16) ? 'shut' : 'open' }) },
  { name: 'Looks at the message box', lasts: 30, draw: t => him({ ey: 3 * during(t, 2, 26), look: isIn(t, 13, 15) ? 'shut' : 'open' }) },
  {
    name: 'Yawns',
    lasts: 34,
    flavour: 'yawn',
    draw: t => {
      const open = during(t, 4, 26, 7)
      him({ look: open > 0.25 ? 'shut' : 'open', squash: -1.6 * open, left: 2 * open, right: 2 * open })
      const size = Math.round(open * paint.into * 5)
      r(24 - size / 2, 37 - open * 1.5, size, size, INK)
    },
  },
  {
    name: 'Stretches',
    lasts: 36,
    flavour: 'stretch',
    draw: t => {
      const up = during(t, 3, 30, 8)
      him({ look: up > 0.4 ? 'shut' : 'open', squash: -2.6 * up, left: 9 * up, right: 9 * up, lean: isIn(t, 13, 21) ? wave(t - 13, 8) : 0 })
    },
  },
  { name: 'Taps his foot', lasts: 40, draw: t => him({ feet: [0, 0, 0, isIn(t, 4, 36) && Math.floor(t / 2) % 2 === 1 ? 2 : 0], ex: isIn(t, 12, 28) ? 2 : 0 }) },
  { name: 'Sways', lasts: 48, draw: t => him({ lean: 2 * wave(t, 24), look: isIn(t, 6, 42) ? 'shut' : 'open' }) },
  {
    name: 'Hums a tune',
    lasts: 56,
    draw: t => {
      him({ look: isIn(t, 5, 50) ? 'shut' : 'open', squash: isIn(t, 4, 50) ? Math.max(0, wave(t, 6)) : 0 })
      ;[6, 20, 34].forEach((from, i) => {
        const u = t - from
        if (u > 0 && u < 20 && paint.into > 0.5) note(41 + i * 3 + wave(u, 12), 30 - u * 0.65, u > 1.5 && u < 18.5 && paint.into === 1)
      })
    },
  },
  { name: 'Waves', lasts: 30, draw: t => him({ look: isIn(t, 4, 26) ? 'happy' : 'open', right: 7 * during(t, 2, 27) + (isIn(t, 6, 23) ? 2 * wave(t, 5) : 0) }) },
  {
    name: 'Has a coffee',
    lasts: 80,
    flavour: 'coffee',
    draw: t => {
      const has = during(t, 0, 78, 5)
      const sip = during(t, 18, 34, 6) + during(t, 50, 64, 6)
      him({ look: sip > 0.7 ? 'shut' : 'open', right: sip - has })
      const x = 38 - sip * 14
      const y = 48 - has * 13 - sip
      thing(() => {
        mug(x, y, t)
        hand(x + 5, y + 1)
      })
    },
  },
  {
    name: 'Reads a little book',
    lasts: 100,
    draw: t => {
      const y = 49 - 9 * during(t, 0, 98, 6)
      him({ ey: isIn(t, 2, 96) ? 1 : 0, ex: isIn(t, 2, 96) ? Math.round(wave(t, 26) * 2) : 0 })
      thing(() => {
        r(15, y - 1, 18, 9, RED)
        r(16, y - 1, 7.6, 8, PAPER)
        r(25, y - 1, 8, 8, PAPER)
        times(3, i => {
          r(17, y + 1 + i * 2, 5, 1, LINE)
          r(26, y + 1 + i * 2, pick([5, 4, 5], i), 1, LINE)
        })
        // A page turns, twice.
        ;[34, 68].forEach(from => {
          const u = ease(t, from, from + 7)
          if (u > 0 && u < 1) r(24 + Math.min(0, 8 - u * 16), y - 2, Math.abs(8 - u * 16), 9, PALE)
        })
        hand(12, y + 2)
        hand(32, y + 2)
      })
    },
  },
  {
    name: 'Meets a butterfly',
    lasts: 100,
    draw: t => {
      const come = ease(t, 0, 34)
      const go = ease(t, 66, 98)
      // It comes in over the top, rests on his head, and goes out over the top again.
      const flutter = 2 * (1 - during(t, 30, 70))
      const x = 66 - come * 43 - go * 26 + wave(t, 13) * flutter
      const y = -7 + come * 31 - go * 33 + wave(t, 9) * flutter
      const isResting = come >= 1 && go <= 0 && paint.into === 1
      him({ ex: isIn(t, 1, 97) && x > 34 ? 3 : 0, ey: isIn(t, 1, 97) ? -2 : 0, look: isIn(t, 46, 60) ? 'happy' : 'open' })
      const wing = Math.floor((t + 9 * (1 - paint.into)) / (isResting ? 6 : 1.5)) % 2 === 0 ? 2 : 1
      thing(() => {
        r(x - wing, y, wing, 3, BLUE)
        r(x + 1, y, wing, 3, BLUE)
        r(x, y, 1, 4, PALE)
      }, -30)
    },
  },
  {
    name: 'Sits down for a bit',
    lasts: 96,
    draw: t => {
      const down = Math.round(4 * during(t, 2, 92, 7) * paint.into)
      if (down === 0) return him()
      // His body comes down over his legs, and then his toes poke out.
      legs(12, 44)
      stub(8, 35 + down)
      stub(35, 35 + down)
      body(12, Math.min(31, 28 + down), down === 4 ? 17 : 16)
      if (down === 4) {
        r(14, 46, 5, 2, HAND)
        r(29, 46, 5, 2, HAND)
      }
      eyes(16 + (isIn(t, 30, 50) ? -2 : isIn(t, 58, 74) ? 2 : 0) * paint.into, Math.min(35, 32 + down), 'open', 14)
    },
  },
  {
    name: 'Goes for a little stroll',
    lasts: 84,
    draw: t => {
      const dx = -12 * ease(t, 2, 28) + 12 * ease(t, 48, 74)
      const isWalking = isIn(t, 3, 27) || isIn(t, 49, 73)
      // Called away, he hurries back.
      const step = paint.into < 1 && dx !== 0 ? Math.floor(paint.into * 8) % 2 : isWalking ? Math.floor(t / 2) % 2 : -1
      const up = (side: number): number => (step === side ? 2 : 0)
      him({ dx, ex: isIn(t, 1, 30) ? -3 : isIn(t, 46, 75) ? 3 : 0, feet: [up(0), up(1), up(0), up(1)] })
    },
  },
  {
    name: 'Sneezes',
    lasts: 40,
    draw: t => {
      const breath = ease(t, 3, 17) - ease(t, 17.5, 18.5)
      const burst = ease(t, 17.5, 18.5) - ease(t, 19, 23)
      him({ look: isIn(t, 7, 23) || isIn(t, 28, 30) ? 'shut' : 'open', squash: -1.6 * breath + 3 * burst, lean: -2 * breath + 2 * burst })
      if (isIn(t, 18, 27) && paint.into > 0.5) times(4, i => r(40 + (t - 18) * (1 + i * 0.35), 36 + (i - 1.5) * (t - 17) * 0.4, 1, 1, PALE))
    },
  },
  {
    name: 'Balances on one side',
    lasts: 56,
    draw: t => {
      const up = during(t, 3, 52, 6)
      him({ feet: [3 * up, 3 * up, 0, 0], lean: 2 * up + during(t, 9, 46) * wave(t - 11, 11), left: 3 * up + up * wave(t, 11), right: 3 * up - up * wave(t, 11), ey: up > 0.5 ? 1 : 0 })
    },
  },
  {
    name: 'Bounces a ball',
    lasts: 72,
    draw: t => {
      const p = (t % 9) / 9
      const has = during(t, 0, 72, 4)
      const y = 45 - 13 * 4 * p * (1 - p) * has
      const isAt = isIn(t, 1, 71)
      him({ ex: isAt ? 3 : 0, ey: isAt && y > 38 ? 2 : 0, right: (isIn(p, 0.3, 0.7) ? 1 : -2) * has })
      // It pops up from behind the message box, rolls to him, and goes back the same way.
      thing(() => {
        const at = 3.5 * (1 - during(t, 0, 72, 2))
        r(42 + 14 * (1 - has), y + at, 3, 3, RED)
        r(42 + 14 * (1 - has), y + at, 1, 1, PINK)
      })
    },
  },
  {
    name: 'Watches a sprout grow',
    lasts: 110,
    draw: t => {
      const tall = Math.round(9 * ease(t, 6, 60) * (1 - ease(t, 98, 109)) * paint.into)
      const isAt = isIn(t, 2, 108)
      him({ ex: isAt ? 3 : 0, ey: isIn(t, 10, 60) ? 2 : isAt ? 1 : 0, look: isIn(t, 66, 90) ? 'happy' : 'open' })
      r(46, 48 - tall, 1, tall, GREEN)
      if (tall > 3) r(47, 48 - tall + 2, 2, 1, GREEN)
      if (tall > 5) r(44, 48 - tall + 4, 2, 1, GREEN)
      if (tall > 7) {
        r(45, 47 - tall, 3, 3, GOLD)
        r(46, 48 - tall, 1, 1, HAND)
      }
    },
  },
  {
    name: 'Listens to music',
    lasts: 84,
    draw: t => {
      const on = during(t, 0, 83, 8) * paint.into
      const nod = isIn(t, 9, 74) ? Math.max(0, wave(t - 9, 7)) * 1.4 : 0
      const y = 27 + Math.round(nod * paint.into) + 23 * (1 - on)
      const headphones = (): void => {
        r(12, y - 1, 24, 2, GRAY)
        r(10, y, 2, 4, GRAY)
        r(36, y, 2, 4, GRAY)
        r(9, y + 3, 4, 6, PALE)
        r(35, y + 3, 4, 6, PALE)
      }
      // They come up behind him and go down there again, so they never just appear on his head.
      if (on < 1) headphones()
      him({ look: isIn(t, 7, 77) ? 'shut' : 'open', squash: nod, feet: [0, 0, 0, nod > 0.7 ? 1 : 0] })
      if (on >= 1) headphones()
    },
  },
  {
    name: 'Catches a leaf on his head',
    lasts: 84,
    draw: t => {
      const fall = Math.min(1, t / 36)
      // Called away, he lets it slip off, wherever it had got to.
      const slip = Math.max(ease(t, 58, 72), 1 - paint.into)
      const isDown = fall >= 1
      him({ ey: isIn(t, 1, 34) ? -2 : 0, ex: t < 34 ? Math.round(wave(t, 18) * 2) : isIn(t, 58, 80) ? 3 : 0, lean: isIn(t, 52, 60) ? wave(t, 4) : 0, look: isIn(t, 37, 40) ? 'shut' : 'open' })
      const x = 23 + slip * 18 + (isDown ? 0 : wave(t, 18) * 6 * (1 - slip))
      const high = -3 + fall * 29
      const y = high + slip * slip * (46 - high) + 4 * Math.max(ease(t, 74, 82), ease(slip, 0.9, 1) * (paint.into < 1 ? 1 : 0))
      r(x, y, 4, 2, GOLD)
      r(x + 1, y - 1, 2, 1, GOLD)
    },
  },
  {
    name: 'Hides, then peeks',
    lasts: 60,
    draw: t => {
      // Right down out of sight, then up just far enough to see over the edge.
      const under = (19 * during(t, 2, 56, 6) - 9 * during(t, 14, 46, 6)) * paint.into
      paint.drop += under
      him({ ex: isIn(t, 18, 28) ? -3 : isIn(t, 31, 42) ? 3 : 0, look: isIn(t, 28, 31) ? 'shut' : 'open' })
      paint.drop -= under
    },
  },
  {
    name: 'Scratches his head',
    lasts: 36,
    draw: t => him({ right: 9 * during(t, 2, 32) + (isIn(t, 7, 27) ? 1.5 * wave(t, 3) : 0), ex: isIn(t, 5, 28) ? 2 : 0, ey: isIn(t, 5, 28) ? -2 : 0 }),
  },
  {
    name: 'Turns round',
    lasts: 60,
    draw: t => {
      // His eyes slide round one side, out of sight, and back from the other.
      const slide = (t < 8 ? ease(t, 2, 8) * 7 : t > 46 ? -7 * (1 - ease(t, 46, 53)) : 20) * paint.into
      him({ look: 'none', lean: isIn(t, 14, 40) ? wave(t, 13) : 0 })
      ;[16, 30].forEach(x => {
        const at = x + slide
        if (at >= 13 && at <= 33) r(at, 32, 2, 4, INK)
      })
    },
  },
  {
    name: 'Blows a bubble',
    lasts: 60,
    draw: t => {
      const size = Math.round((1 + 8 * ease(t, 8, 40)) * paint.into)
      const isPopped = t >= 42
      him({ ey: isIn(t, 14, 42) ? 1 : 0, look: isIn(t, 42, 46) || isIn(t, 50, 52) ? 'shut' : 'open' })
      if (isIn(t, 7, 42)) {
        r(24 - size / 2, 40 - size / 2, size, size, PINK)
        if (size > 4) r(24 - size / 2 + 1, 40 - size / 2 + 1, 1, 1, PAPER)
      } else if (isPopped && t < 47) times(4, i => r(23 + pick([-1, 1, -1, 1], i) * (t - 38), 39 + pick([-1, -1, 1, 1], i) * (t - 39) * 0.7, 1, 1, PINK))
    },
  },
  {
    name: 'Sweeps up',
    lasts: 80,
    draw: t => {
      const has = during(t, 0, 78, 6)
      const sweep = isIn(t, 10, 70) ? wave(t, 10) * 3 : 0
      const y = 48 - 21 * has
      const isAt = isIn(t, 2, 76)
      him({ ex: isAt ? 3 : 0, ey: isAt ? 2 : 0, right: has })
      thing(() => {
        r(42 + sweep * 0.4, y, 1, 16, HAND)
        r(40 + sweep, y + 16, 6, 2, GRAY)
        r(39 + sweep, y + 18, 8, 3, GOLD)
        hand(39 + sweep * 0.3, y + 8)
      })
      if (isIn(t, 10, 66) && paint.into > 0.5) times(3, i => r(50 + i * 3 + ((t + i * 5) % 10) * 0.6, 46 - ((t + i * 3) % 10) * 0.3, 1, 1, LINE))
    },
  },
  ...BREAKS(),
]

const BROWN = '#7a4a26'
const STEEL = '#4b4f58'
const CRUMB = '#e0b25a'

/**
 * His break moments: a few seconds each (20 to 60 tenths), all starting and ending with him just standing there, props
 * coming up from behind the message box and going back down there.
 */
function BREAKS(): Pastime[] {
  return [
    {
      name: 'Gets a coffee from the machine',
      lasts: 60,
      flavour: 'coffee',
      draw: t => {
        // The machine comes up beside him; he pours a cup, takes it and sips, steam and all.
        const has = during(t, 0, 60, 6)
        const pours = isIn(t, 12, 28)
        const holds = isIn(t, 28, 57)
        const sip = during(t, 36, 52, 4)
        him({ ex: isIn(t, 4, 12) || isIn(t, 22, 28) ? 3 : 0, right: pours ? 2 : holds ? 1 + sip : 0, look: sip > 0.6 ? 'shut' : 'open' })
        thing(() => {
          const top = 50 - 24 * has
          r(52, top, 12, 22, STEEL)
          r(51, top - 1, 14, 2, '#2f3238')
          r(54, top + 3, 2, 2, pours ? RED : GREEN)
          r(58, top + 3, 4, 2, PALE)
          r(57, top + 8, 3, 2, '#2f3238')
          if (pours) {
            r(58, top + 10, 1, 5, BROWN)
            r(56, top + 15, 5, 5, PAPER)
          }
        })
        if (holds) {
          const x = 38 - sip * 14
          const y = 34 - sip + 16 * ease(t, 52, 57)
          thing(() => {
            mug(x, y, t)
            hand(x + 5, y + 1)
          })
        }
      },
    },
    {
      name: 'Munches some chips',
      lasts: 48,
      flavour: 'snack',
      draw: t => {
        const has = during(t, 0, 48, 5)
        const u = (t - 8) % 10
        const isEating = isIn(t, 8, 40)
        const up = isEating ? during(u, 1, 6, 2) : 0
        const chews = isEating && isIn(u, 6, 10)
        him({ right: 7 * up, squash: chews && Math.floor(t) % 2 === 0 ? 0.6 : 0, look: chews ? 'shut' : 'open' })
        thing(() => {
          const y = 49 - 16 * has
          r(39, y, 7, 10, RED)
          r(39, y + 3, 7, 3, GOLD)
          r(40, y - 1, 5, 1, PALE)
          hand(37, y + 5)
          if (up > 0.6) r(28, 37, 2, 1, GOLD)
        })
        if (chews && paint.into > 0.5)
          times(2, i => {
            const fall = ((u - 6) / 4) * (8 + i * 2)
            r(23 + i * 4, 40 + fall, 1, 1, CRUMB)
          })
      },
    },
    {
      name: 'Eats a donut',
      lasts: 44,
      flavour: 'snack',
      draw: t => {
        const has = during(t, 0, 44, 5)
        const bite = during(t, 10, 18, 3) + during(t, 22, 30, 3) + during(t, 32, 38, 3)
        const bites = (t >= 14 ? 1 : 0) + (t >= 26 ? 1 : 0) + (t >= 35 ? 1 : 0)
        him({ right: has + bite * 5, look: bite > 0.6 ? 'happy' : 'open', squash: bite > 0.8 && Math.floor(t) % 2 === 0 ? 0.6 : 0 })
        thing(() => {
          const x = 38 - bite * 10
          const y = 50 - 16 * has - bite * 2
          // A ring, with a bite more gone each time.
          r(x, y, 7, 2, PINK)
          r(x, y + 2, 2, 3, PINK)
          r(x + 5, y + 2, 2, 3, PINK)
          r(x, y + 5, 7, 2, '#c98a4b')
          if (bites > 0) r(x + 5, y, 2, 2 + bites, HAND)
          r(x + 2, y, 1, 1, PAPER)
          hand(x + 6, y + 3)
        })
        if ((isIn(t, 14, 20) || isIn(t, 26, 32)) && paint.into > 0.5) r(26, 41 + ((t * 2) % 7), 1, 1, CRUMB)
      },
    },
    {
      name: 'Waters the plant',
      lasts: 52,
      flavour: 'plant',
      draw: t => {
        const has = during(t, 0, 52, 6)
        const tilt = during(t, 14, 38, 4)
        const perk = Math.round(ease(t, 26, 36) * 2)
        him({ right: 2 * has + tilt, ex: isIn(t, 16, 36) ? 3 : 0, look: isIn(t, 38, 46) ? 'happy' : 'open' })
        thing(() => {
          const pot = 57 - 16 * has
          r(56, pot, 7, 7, HAND)
          r(55, pot, 9, 2, CLAY)
          r(59, pot - 5 - perk, 1, 5 + perk, GREEN)
          r(56, pot - 4 - perk, 3, 2, GREEN)
          r(60, pot - 6 - perk, 3, 2, GREEN)
          const y = 51 - 19 * has - tilt
          r(40, y, 8, 5, GRAY)
          r(48, y - tilt * 2, 3, 1, GRAY)
          r(42, y - 2, 4, 1, GRAY)
          hand(38, y + 1)
        })
        if (tilt > 0.8 && paint.into > 0.5) times(3, i => r(51 + i, 31 + ((t * 1.5 + i * 3) % 9), 1, 1, BLUE))
      },
    },
    {
      name: 'Spins in his chair',
      lasts: 40,
      flavour: 'chair',
      draw: t => {
        const has = during(t, 0, 40, 6)
        const spin = isIn(t, 8, 32) ? Math.sin(((t - 8) / 6) * Math.PI) : 0
        thing(() => {
          // The chair back turns with him, narrower side-on.
          const w = 30 - Math.round(Math.abs(spin) * 14)
          const y = 48 - 26 * has
          r(24 - w / 2, y, w, 18, '#3f454e')
          r(24 - w / 2 + 2, y + 2, w - 4, 3, '#5c6470')
          r(22, y + 18, 4, 8, '#3f454e')
          r(14, y + 24, 20, 2, '#3f454e')
        }, 30)
        him({ lean: 2 * spin, ex: Math.round(3 * spin), look: isIn(t, 14, 26) ? 'happy' : 'open', left: isIn(t, 10, 30) ? 2 : 0, right: isIn(t, 10, 30) ? 2 : 0 })
        if (isIn(t, 10, 30) && paint.into > 0.5) {
          r(4, 30 + Math.round(spin * 2), 4, 1, LINE)
          r(40, 34 - Math.round(spin * 2), 4, 1, LINE)
        }
      },
    },
    {
      name: 'Looks out the window',
      lasts: 56,
      flavour: 'window',
      draw: t => {
        const has = during(t, 0, 56, 6)
        const kind = paint.weather
        const isRainy = isWet(kind)
        const reacts = during(t, 16, 46, 5)
        const isSnow = kind === 'snow'
        const isNice = kind === 'clear' || kind === 'partly'
        him({
          ex: isIn(t, 4, 15) || isIn(t, 46, 52) ? 3 : 0,
          look: (isNice || isSnow) && reacts > 0.6 ? 'happy' : 'open',
          right: isSnow ? 7 * reacts : isRainy ? 3 * reacts : 0,
          squash: kind === 'storm' && isIn(t, 24, 27) ? -1.5 : 0,
          lean: isNice ? reacts : 0,
        })
        // The window comes up like a blind, a row at a time, and goes down the same way when he is called away.
        const shown = during(t, 0, 56, 12) * paint.into
        const top = 20
        within(44, 40 - 20 * shown, 72, 40, () => {
          const pane = paint.isDark ? '#1b2a52' : isNice ? '#8cc4f2' : '#a9b3bf'
          r(48, top, 24, 20, '#e9e4d8')
          r(50, top + 2, 20, 16, pane)
          r(59.5, top + 2, 1, 16, '#e9e4d8')
          r(50, top + 9.5, 20, 1, '#e9e4d8')
          if (isNice) r(paint.isDark ? 63 : 52, top + 3, 3, 3, paint.isDark ? PAPER : GOLD)
          if (isRainy) times(4, i => r(51 + i * 5, top + 2 + ((t * 1.6 + i * 4) % 14), 0.5, 2, BLUE))
          if (isSnow) times(4, i => r(52 + i * 5, top + 2 + ((t * 0.6 + i * 4) % 15), 1, 1, PAPER))
          if (kind === 'cloudy' || kind === 'fog') r(51, top + 4, 9, 3, PALE)
          if (kind === 'storm' && isIn(t % 20, 0, 2)) r(62, top + 3, 2, 5, GOLD)
        })
        if (isRainy && reacts > 0) {
          // A tiny umbrella opens over him, and folds again when he is called away.
          const open = reacts * paint.into
          const w = Math.round(22 * open)
          if (w > 0) {
            r(37, 34 - Math.round(14 * open), 1, Math.round(14 * open), HAND)
            r(24 - w / 2 + 13, 34 - Math.round(16 * open), w, 2, RED)
            if (w > 4) r(24 - w / 2 + 15, 32.5 - Math.round(16 * open), w - 4, 1.5, RED)
          }
        }
        if (isSnow && isIn(t, 18, 40) && paint.into > 0.5) r(40, Math.min(26, 10 + (t - 18) * 1.2), 1, 1, PAPER)
      },
    },
    {
      name: 'Tosses a paper ball',
      lasts: 44,
      flavour: 'toss',
      draw: t => {
        const has = during(t, 0, 44, 5)
        const isMiss = paint.variant % 3 === 2
        const wind = during(t, 10, 17, 2)
        const flight = ease(t, 16, 26)
        const after = during(t, 27, 41, 3)
        him({
          right: isIn(t, 3, 16) ? 2 + wind * 6 : isMiss ? 6 * after : 5 * after,
          look: after > 0.5 ? (isMiss ? 'shut' : 'happy') : 'open',
          ex: isIn(t, 14, 30) ? 3 : 0,
          ey: isMiss && after > 0.5 ? 1 : 0,
        })
        thing(() => {
          const bin = 48 - 9 * has
          r(68, bin, 9, 9, GRAY)
          r(67, bin, 11, 1.5, STEEL)
        })
        if (t < 16 && t > 3) thing(() => r(38, 33 - wind * 4, 3, 3, PAPER))
        else if (flight > 0 && flight < 1 && paint.into === 1) {
          const [x1, y1] = isMiss ? [80, 44] : [71, 40]
          const x = 40 + (x1 - 40) * flight
          const y = 30 + (y1 - 30) * flight - 14 * 4 * flight * (1 - flight)
          r(x, y, 3, 3, PAPER)
        } else if (isMiss && flight >= 1 && t < 40) {
          const bounce = Math.abs(Math.sin((t - 26) * 0.9)) * 3 * (1 - ease(t, 26, 32))
          thing(() => r(80, 45 - bounce, 3, 3, PAPER))
        }
      },
    },
    {
      name: 'Does a little dance',
      lasts: 40,
      flavour: 'dance',
      draw: t => {
        const on = during(t, 2, 38, 4)
        const beat = wave(t, 8)
        him({
          lean: 2 * beat * on,
          left: on * (2 + 4 * Math.max(0, beat)),
          right: on * (2 + 4 * Math.max(0, -beat)),
          feet: isIn(t, 4, 36) ? (beat > 0 ? [2, 0, 0, 0] : [0, 0, 0, 2]) : [0, 0, 0, 0],
          squash: on * Math.max(0, wave(t, 4)) * 0.8,
          look: isIn(t, 5, 35) ? 'happy' : 'open',
        })
        ;[6, 18].forEach((from, i) => {
          const u = t - from
          if (u > 0 && u < 16 && paint.into > 0.5) note(42 + i * 4 + wave(u, 10), 28 - u * 0.7, u > 1.5 && u < 14.5 && paint.into === 1)
        })
      },
    },
    {
      name: 'Has a late-night pizza',
      lasts: 56,
      flavour: 'pizza',
      draw: t => {
        const has = during(t, 0, 56, 6)
        const lid = during(t, 6, 50, 5)
        const eat = during(t, 16, 44, 4)
        const bite = isIn(t, 18, 42) ? Math.max(0, wave(t - 18, 8)) : 0
        him({ right: eat * (3 + bite * 3), look: bite > 0.7 ? 'happy' : 'open', ex: isIn(t, 4, 14) ? 3 : 0 })
        thing(() => {
          const box = 48 - 6 * has
          r(42, box, 20, 6, '#c9925a')
          r(42, box, 20, 1, BROWN)
          const h = Math.round(lid * 9 * paint.into)
          if (h > 0) r(42, box - h, 20, h, '#d9a66e')
          if (h > 4) r(48, box - h + 2, 8, 1, RED)
          const x = 40 - eat * 12 - bite * 2
          const y = box - eat * 8
          if (eat > 0.1 && paint.into === 1) {
            r(x, y, 6, 2, GOLD)
            r(x + 1, y + 2, 4, 2, GOLD)
            r(x + 2, y + 4, 2, 1.5, GOLD)
            r(x + 2, y + 1, 1, 1, RED)
            r(x, y - 1, 6, 1, '#c98a4b')
            hand(x + 5, y + 1)
          }
          if (isIn(t, 18, 24) && paint.into === 1) r(x + 3, y + 5, 0.5, Math.min(6, box - y - 4), PAPER)
        })
      },
    },
  ]
}
