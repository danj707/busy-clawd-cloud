# busy-clawd-cloud

A small Clawd who stands just above the message box and acts out what Claude is doing: thinking, running a command, editing a file, reading, browsing, writing a reply, compacting, and a mini Clawd for each subagent. Your colours, fonts and panels stay exactly as they are.

This is a fork of [busy-clawd](https://github.com/samyin999/busy-clawd) by samyin999 (MIT). The original draws beside the message box, a spot the app only has in local Code-tab sessions. This fork draws him in the band above the message box, which the app shows in **cloud sessions** too, and on every surface.

> Fan-made. Not made, endorsed or supported by Anthropic. Clawd and the Claude logo belong to Anthropic.

## Where he shows

| Surface | What you see |
|---|---|
| Claude desktop app, local session | The full animation (a `Client` surface module, 30 frames a second), right-aligned in a 4-row strip above the message box, with up to five minis as the width allows |
| Claude desktop app, **cloud session** | The same animation drawn by the hooks module as a moving picture (`Svg`, about 5 pictures a second, same pace), because the app loads no surface module from a cloud session. Its clock stops once he settles after the work |
| Mobile apps, VS Code | A still picture of what he is doing now, redrawn when that changes (these surfaces cannot run his animation) |
| Terminal | One quiet line while Claude works (`▐▛▜▌ running a command`), nothing when idle |

A desktop that cannot load his surface module anywhere else gets the moving picture too, for the rest of the session. He steps aside while a survey holds the band, when you fold the band away (`[-]`), and when there is not room for him. Reduced motion keeps him still: the `Client` reads the setting, and the moving picture carries the still and shows it under `prefers-reduced-motion`.

## Privacy

He sees **what kind** of thing Claude is doing, never what you or Claude write. He opens no files, uses no network, has no dependencies, and keeps only what he is doing now, in the session's own state. The full list of what he reads is in the original's README; this fork reads nothing more.

## Working on him

```
claude plugin validate .
claude plugin test .
```

`hooks/register.tsx` follows the session and places him in the band; `hooks/film.ts` runs the moving picture for cloud sessions; `hooks/drawing.ts` draws one frame for both it and the `Client` (`hooks/clawd.tsx`); `hooks/still.ts` draws the still picture and the words; the rest of `hooks/` is the original's animation, unchanged.

## Licence

The code is [MIT](LICENSE) (see also [NOTICE](NOTICE)). That doesn't cover the Clawd character or the Claude logo, which are Anthropic's.
