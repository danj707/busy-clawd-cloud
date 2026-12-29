# busy-clawd-cloud

Clawd, an animated buddy who works, snacks and sips coffee under your real sky and weather while Claude runs tools. He stands just above the message box and acts out what Claude is doing: thinking, running a command, editing a file, reading, browsing, writing a reply, compacting, and a mini Clawd for each subagent. Your colours, fonts and panels stay exactly as they are.

## Install

```
/plugin install busy-clawd-cloud --marketplace danj707/busy-clawd-cloud
```

Then set your city (below). With nothing set he still works: the sky follows your computer's clock (New York time in a cloud session), with no weather.

## Set your city

Open `/config`, find **busy-clawd-cloud**, and fill in:

| Setting | What to put |
|---|---|
| **Your city** | Such as `Denver` or `Boston`. Looked up once on Open-Meteo. |
| **Latitude / Longitude** (optional) | Instead of a city, such as `39.74` and `-104.99`. Both set wins over the city. |
| **Time zone** (optional) | Such as `America/Chicago`. Empty: your city's zone, else your computer's clock. |
| **Temperature units** | `F` or `C` (only read out to screen readers; nothing is written on the scene). |

Each teammate sets their own; nothing about anyone's location ships in the plugin.

## What you'll see

- **The real sky:** night, dawn, day, golden hour and dusk by your local hour, the sun or moon crossing it, stars after dark.
- **The real weather** from [Open-Meteo](https://open-meteo.com) (free, no key), at most every 15 minutes: clouds by cover, drifting with the wind; rain, drizzle, snow, fog and thunder flashes. No network? Just the time of day.
- **Work:** a desk lamp that switches on after dark; a prop for each kind of tool (typing fast for edits, a scroll for reads, a magnifying glass for searches, a hammer for commands); confetti when tests pass or a long job finishes; a sweat drop when a command fails.
- **Breaks** between jobs, drawn from a shuffled bag so none repeats back to back: coffee from the machine, chips, a donut, watering the plant, spinning in his chair, looking out the window (an umbrella in the rain, catching a snowflake), a paper ball at the bin (sometimes a miss), a little dance after a job well done, a late-night pizza. Mornings favour coffee, afternoons snacks, nights yawns.

This is a fork of [busy-clawd](https://github.com/samyin999/busy-clawd) by samyin999 (MIT). The original draws beside the message box, a spot the app only has in local Code-tab sessions. This fork draws him in the band above the message box, which the app shows in **cloud sessions** too, and on every surface.

> Fan-made. Not made, endorsed or supported by Anthropic. Clawd and the Claude logo belong to Anthropic.

## Where he shows

| Surface | What you see |
|---|---|
| Claude desktop app, local session | The full animation (a `Client` surface module, 30 frames a second), right-aligned in a 4-row strip above the message box, with up to five minis as the width allows |
| Claude desktop app, **cloud session** | The same animation drawn by the hooks module as a moving picture (`Svg`, about 5 pictures a second, same pace), because the app loads no surface module from a cloud session. It fills the band: the sky across its whole width, him as tall as the band allows (five rows when there is room), fewer minis in a narrow band. Its clock stops once his breaks are over, about five minutes after the work |
| Mobile apps, VS Code | A still picture of what he is doing now under the sky, redrawn when that changes (these surfaces cannot run his animation) |
| Terminal | One quiet line while Claude works (`☂ ▐▛▜▌ running a command`, the weather icon in the sky's colour), nothing when idle |

A desktop that cannot load his surface module anywhere else gets the moving picture too, for the rest of the session. He steps aside while a survey holds the band, when you fold the band away (`[-]`), and when there is not room for him. Reduced motion keeps him still: the `Client` reads the setting, and the moving picture carries the still and shows it under `prefers-reduced-motion`.

## Privacy

He sees **what kind** of thing Claude is doing, never what you or Claude write. He opens no files and has no dependencies. Two exceptions, both small: the weather request sends only your coordinates, rounded to about a kilometre, to Open-Meteo (and your city name once, to look it up), and only when you've set a city or coordinates; and a finished shell command is checked for the word "test" (never stored or sent) so a passing test run gets confetti. What he keeps is in the session's own state: what he is doing now, and the last weather.

## Working on him

```
claude plugin validate .
claude plugin test .
```

`hooks/register.tsx` follows the session and places him in the band; `hooks/film.ts` runs the moving picture for cloud sessions; `hooks/drawing.ts` draws one frame for both it and the `Client` (`hooks/clawd.tsx`); `hooks/still.ts` draws the still picture and the words. `hooks/sky.ts` draws the sky, `hooks/weather.ts` fetches the weather, `hooks/backdrop.ts` fits the picture to the band, `hooks/moments.ts` picks his breaks and work props, `hooks/props.ts` draws the props, and the breaks themselves are at the end of `hooks/idles.ts`.

## Licence

The code is [MIT](LICENSE) (see also [NOTICE](NOTICE)). That doesn't cover the Clawd character or the Claude logo, which are Anthropic's.
