/** The kinds of work he does himself. */
export type OwnWork = 'command' | 'reply' | 'code' | 'read' | 'web'
/** What his screen can show: his own work, how his agents are getting on while he has none, or that he can't get through. */
export type ScreenAct = OwnWork | 'team' | 'stuck'
/** What Clawd is acting out. He ponders on his feet before the work starts, and thinks at his computer after that.
 * Interrupted there, he pauses where he is; `lost` is the same after he never got through. Out of usage, he is `spent`. */
export type Act = 'idle' | 'ponder' | 'think' | 'pause' | 'lost' | 'spent' | 'compact' | 'done' | ScreenAct
/** How an agent ended that didn't finish: something went wrong, or it was stopped. */
export type Cut = 'failed' | 'stopped'
/** The commands he left running in the background, as one: still going, or how the last of them ended. */
export type Shell = 'running' | 'completed' | Cut
/** A message: to the agent of his own that has this number, or else a letter to or from another session. */
export type Mail = { id: number; way: 'out' | 'in'; to?: number }
/**
 * What he is doing, the last work he did himself (which is what he thinks over), which of the five computers he has
 * for this response, and a number for each agent now working for him, oldest first. `born` counts every agent so far,
 * so no two ever share a number. `cut` has the latest agents that didn't finish, and `shell` is there once a command has
 * run in the background. `isCompacted` says whether the last compaction worked, and `mail` has the latest messages,
 * oldest first. An older version may have left them out.
 */
/** The prop he works with for the tool now running: typing fast, a scroll, a magnifying glass or a hammer. */
export type WorkProp = 'type' | 'scroll' | 'magnify' | 'hammer'
/** A short burst over the picture: confetti for a passing test or a long job done, a sweat drop for a failed command. `n` makes each one news. */
export type Flair = { kind: 'confetti' | 'sweat'; n: number }
export type Doing = {
  act: Act
  task: OwnWork | null
  computer: number
  helpers: readonly number[]
  born: number
  cut?: readonly { id: number; how: Cut }[]
  shell?: Shell
  isCompacted?: boolean
  mail?: readonly Mail[]
  prop?: WorkProp
  flair?: Flair
}

/** Where the weather is for: looked up from the city setting (`query` is what it answers), coordinates, or the default. */
export type Place = { lat: number; lon: number; name: string; tz?: string; query: string; isDefault: boolean }
/** The current conditions as fetched, and when (ms since the epoch). */
export type Conditions = { code: number; tempC: number; isDay: boolean; cover: number; precip: number; wind: number; at: number; offset?: number; tz?: string }
/** The sky's cache: the place, its last weather, and when a fetch or a lookup was last tried, so a failure isn't retried at once. */
/** The sky as drawn now: the local hour, part of the day, weather, and the words for it (alt text only, never drawn). */
export type SkyView = {
  hour: number
  phase: 'night' | 'dawn' | 'day' | 'golden' | 'dusk'
  kind: 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'storm'
  cover: number
  wind: number
  label: string
}
export type SkyState = { place?: Place; weather?: Conditions; tried?: number; geoTried?: { query: string; at: number } }

/**
 * Which try at drawing him this is, and whether he is away because the last one failed. `isFilm` once a desktop could not
 * load his surface module: from then on the hooks module draws him as a moving picture there.
 */
export type Stage = { take: number; isOff: boolean; isFilm?: boolean }
/** Counts the pictures of his moving picture. */
export type Reel = { n: number }

declare module 'claude-code' {
  interface PluginState {
    'busy-clawd-cloud': { crew: Doing; stage: Stage; reel: Reel; sky: SkyState; view: { sky: SkyView | null } }
  }
}
