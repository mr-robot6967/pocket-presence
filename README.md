# PocketPresence

[![License: MIT](https://img.shields.io/github/license/mr-robot6967/pocket-presence)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/mr-robot6967/pocket-presence?style=social)](https://github.com/mr-robot6967/pocket-presence/stargazers)
[![Node.js >= 20](https://img.shields.io/badge/node-%3E%3D20-brightgreen)](https://nodejs.org)

Shows friends on Discord which mobile game you're playing, for games that don't
support it themselves. It comes in two parts that work together:

| Part | Where it runs | What it does |
|---|---|---|
| **Bridge** (this folder) | Your computer, next to Discord desktop | Sets and clears your Discord status. Works with any game |
| **[Loadout](app/README.md)** (`app/`) | Your Android phone | Notices Call of Duty: Mobile opening and closing, and keeps your ranks, stats and matches |

**[Download Loadout for Android](https://github.com/mr-robot6967/pocket-presence/releases/latest)** (Android 10 or newer, 64-bit ARM)

Playing something else, or on an iPhone? Use the bridge with Tasker, MacroDroid
or Shortcuts instead. Nothing in the bridge is specific to one game.

<p align="center">
  <img src="docs/images/discord-rich-presence-demo.png" alt="Discord showing 'Playing Call of Duty Mobile — In-Game' with an elapsed timer" width="420">
  <br>
  <em>Real output — CODM opened on a phone with no native Discord integration, no manual toggling.</em>
</p>

## Why this exists

Discord Rich Presence can only be *set* through a local connection to the
Discord **desktop** app — that's a platform limitation, not a bug. Games that
show up on Discord natively (Roblox, most PC titles) do so because the game's
own developer built Discord's SDK into their client, which runs alongside
Discord desktop on the same machine. Mobile-only games with no such
integration have no equivalent path — and no third party can add one without
patching the game client itself, which this project will never do.

**What PocketPresence actually does:** runs a small bridge on a computer that has
Discord desktop open. Your phone tells the bridge "the game just opened" or
"just closed", and the bridge sets or clears your status. On Android, Loadout
does the telling for Call of Duty: Mobile. For other games, or on an iPhone, an
automation app does it. To everyone else on Discord, it looks the same as native
support.

## How it works

```mermaid
sequenceDiagram
    participant Game as Game (your phone)
    participant Auto as Loadout, Tasker or Shortcuts
    participant Bridge as PocketPresence (your PC)
    participant Discord as Discord desktop

    Game->>Auto: App opened
    Auto->>Bridge: POST /start?token=...
    Bridge->>Discord: Set Rich Presence (local RPC)
    Note over Discord: Friends see "Playing Call of Duty: Mobile"

    Game->>Auto: App closed
    Auto->>Bridge: POST /stop?token=...
    Bridge->>Discord: Clear Rich Presence
```

The phone never talks to Discord directly — it only tells your own bridge
"open" or "closed." The bridge is the only thing that ever touches Discord's
local RPC connection, which is why it has to run on a PC with Discord desktop
open.

## Requirements

- A computer that can stay on with **Discord desktop running** — it doesn't
  need to be actively in use, just on.
- [Node.js](https://nodejs.org) 20 or newer on that computer.
- Something on your phone that notices the game:
  - **Call of Duty: Mobile on Android:** [Loadout](app/README.md), from this project.
  - **Other games on Android:** [Tasker](https://play.google.com/store/apps/details?id=net.dinglisch.android.taskerm)
    or [MacroDroid](https://play.google.com/store/apps/details?id=com.arlosoft.macrodroid).
  - **iPhone:** the built-in **Shortcuts** app.
- Optional but recommended: [Tailscale](https://tailscale.com) if you want
  this to work from anywhere, not just your home WiFi (see
  `docs/tailscale.md`).

## Quickstart

```bash
git clone https://github.com/mr-robot6967/pocket-presence.git
cd pocket-presence
npm install
node bin/setup.js
```

The wizard will:

1. Ask for your game's name and your [Discord Application ID](https://discord.com/developers/applications)
   (create a free Discord Application, name it exactly what you want to show
   up in your status). While you're in the developer portal, upload a game
   icon under **Rich Presence → Art Assets** and give it the icon key you
   enter in the wizard — without one, Discord shows a generic placeholder
   instead of your game's actual icon.
2. Generate a random shared secret so only your own phone can trigger it.
3. Live-test the Discord connection right there — you'll know immediately if
   something's wrong, instead of finding out later.
4. Offer to install auto-start for your OS (macOS LaunchAgent, Windows
   Scheduled Task, or Linux systemd `--user` unit) so the bridge comes back
   up automatically after a reboot.
5. Print the link to enter in Loadout, and the exact URLs for an automation app.

Then configure your phone:
- Android, Call of Duty: Mobile: [Loadout](app/README.md)
- Android, other games: `docs/android-tasker.md`
- iOS: `docs/ios-shortcuts.md`
- Reaching the bridge when you're not on the same WiFi (e.g. on cellular
  data): `docs/tailscale.md`

## Checking it's actually working

Before wiring up your phone, confirm the bridge itself is connected to
Discord:

```bash
curl "http://localhost:<PORT>/health?token=<SHARED_SECRET>"
```

Returns `200 ready` once Discord desktop is open and connected, or
`503 not ready` if Discord isn't reachable yet — useful for debugging without
having to open the game every time, and safe to hit repeatedly since it never
changes your presence.

Once that's green, you can manually fire `/start` and `/stop` the same way
(see `config.example.env` for your port and secret) before ever touching
Tasker/MacroDroid/Shortcuts — if a manual `curl` to `/start` shows up on
Discord, the bridge side is fully proven and any remaining issue is on the
phone-automation side.

## Control page

Open `http://<PC-IP>:<PORT>/#<SHARED_SECRET>` on your phone to pick a mode, set
your squad size, or stop. Add it to your home screen to use it like an app.
Modes, squad size and link buttons come from `.env` (see `config.example.env`).

The bridge can't see into the game, so it only shows what your phone sends or
what you picked here.

## Sending more than "playing"

`/start` also takes these, all optional. Send it again to update a running
status; the timer carries on.

| Parameter | Shows |
|---|---|
| `mode` | The mode. If `MODES` is set, it must be one of those |
| `detail` | Text after the mode, such as the map or last result |
| `note` | The second line, such as your rank |
| `squad` | Squad size, up to `SQUAD_MAX`. `0` hides it |

`GET /status` returns what is showing now, as JSON.

[Loadout](app/README.md) sends these by itself. Link it with the same address as
the control page.

## Platform support

| OS | Auto-start mechanism | Status |
|---|---|---|
| macOS | LaunchAgent | Generates the same LaunchAgent configuration verified end-to-end on real hardware |
| Windows | Scheduled Task (`schtasks.exe`) | Implemented against Microsoft's documented syntax; **not yet verified on real Windows hardware** |
| Linux | systemd `--user` unit | Implemented against systemd's documented mechanism; **not yet verified on real Linux hardware** |

If the Windows or Linux installer doesn't work on your machine, please open
an issue with the exact error — that's the fastest way to close the gap.

## Manual run (without auto-start)

```bash
cp config.example.env .env   # then fill in the values, or just use the wizard
npm start
```

## What's in this repository

```
bin/      setup wizard
src/      the bridge
test/     bridge tests          (npm test)
docs/     phone and network guides
app/      Loadout, the Android app, with its own tests and build scripts
```

## What this project deliberately doesn't do

- No tracking multiple games from one running instance — run a second copy
  on a second port if you need that.
- No cloud/headless-Discord hosting option — this is meant to run on a PC
  you already have, on, with Discord open.
- No ADB-based "just works, no extra app" Android detection — it was
  seriously considered, but couldn't be verified to keep working once you
  leave your home WiFi and switch to cellular data, which was a hard
  requirement. Webhook-based detection was chosen instead because it's
  verified to work regardless of network.
- No screen recording and no reading of the game's memory or network traffic.
  Loadout reads only screenshots you take, on your phone.
- No patching or reverse-engineering of any game client to add native
  Discord SDK support — that's a different (and much harder, ToS-risky)
  problem than this project takes on.

## Contributing

Issues and pull requests are welcome — especially real-world reports from
Windows or Linux, since those platform installers are the one thing that
hasn't been verified on real hardware yet (see Platform support above).

If this saved you from manually toggling your Discord status, a star helps
other people in the same situation find it.

## License

MIT — see `LICENSE`.
