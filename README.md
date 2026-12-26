# busy-clawd-cloud

A small Clawd who stands just above the message box and acts out what Claude is doing: thinking, running a command, editing a file, reading, browsing, writing a reply, compacting, and a mini Clawd for each subagent. Your colours, fonts and panels stay exactly as they are.

This is a fork of [busy-clawd](https://github.com/samyin999/busy-clawd) by samyin999 (MIT). The original draws beside the message box, a spot the app only has in local Code-tab sessions. This fork draws him in the band above the message box, which the app shows in **cloud sessions** too, and on every surface.

> Fan-made. Not made, endorsed or supported by Anthropic. Clawd and the Claude logo belong to Anthropic.

## Install

**Claude app:** Plugins › Add marketplace › `danj707/busy-clawd-cloud`, then add **busy-clawd-cloud**.

**Command line:**

```
claude plugin install busy-clawd-cloud --marketplace danj707/busy-clawd-cloud
```

The repository is private: the account installing it needs read access, or make the repository public.

## Where he shows

| Surface | What you see |
|---|---|
| Claude desktop app (local or cloud session) | The full animation, right-aligned in a 4-row strip above the message box, with up to five minis as the width allows |
| Mobile apps, VS Code | A still picture of what he is doing now, redrawn when that changes (these surfaces cannot run his animation) |
| Terminal | One quiet line while Claude works (`▐▛▜▌ running a command`), nothing when idle |

He steps aside while a survey holds the band, when you fold the band away (`[-]`), and when there is not room for him. Reduced motion keeps him still.

## Privacy

He sees **what kind** of thing Claude is doing, never what you or Claude write. He opens no files, uses no network, has no dependencies, and keeps only what he is doing now, in the session's own state. The full list of what he reads is in the original's README; this fork reads nothing more.

## Working on him

```
claude plugin validate .
claude plugin test .
```

`hooks/register.tsx` follows the session and places him in the band; `hooks/still.ts` draws the still picture and the words; the rest of `hooks/` is the original's animation, unchanged.

## Licence

The code is [MIT](LICENSE) (see also [NOTICE](NOTICE)). That doesn't cover the Clawd character or the Claude logo, which are Anthropic's.
