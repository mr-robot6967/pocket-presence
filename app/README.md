# Loadout

The Android app of [PocketPresence](../README.md), for Call of Duty: Mobile. It shows friends on Discord that you are playing, and keeps your ranks, stats and matches in one place.

**[Download the latest APK](https://github.com/mr-robot6967/pocket-presence/releases/latest)** (Android 10 or newer, 64-bit ARM)

![The Live, Armory, Stats, Setup and Add game screenshots screens](docs/screens.png)

## What it does

- **Discord status by itself.** It appears when the game opens and goes away after you leave.
- **MP and BR kept apart.** Rank, XP to go, season stats, all time stats and guns for each.
- **Match history.** Results, K/D/A, records, and how you do by match type and map.
- **Session recap.** Your last session at a glance, and as a picture you can share.
- **Armory.** Your own characters, guns and skins, added from your screenshots.
- **Matches your game.** The colours follow the game's current icon.

## How it gets your stats

Call of Duty: Mobile has no public way for apps to read your account, so Loadout reads **screenshots you take in the game**. In Setup, turn on "Read my game screenshots", then take one each of:

| Page in the game | What it fills in |
|---|---|
| Main menu | Your name and level |
| Ranked | Your MP or BR rank and XP |
| Ranked, then Data Details | Season stats and guns |
| Your profile, then the arrows under your rank | All time stats |
| Your profile, then History | Matches with K/D/A |
| The end of a match | Result, score and map |

You can also pick older screenshots with "Add game screenshots".

## Privacy

- No screen recording, no accessibility service, no overlay, no account and no ads.
- Screenshots are read on your phone. They are never copied or sent.
- It never asks for your Activision or Discord password, and does not touch the game, its memory or its network traffic.
- If you link Discord, your mode, squad size, last match, and rank or level go to your own computer over your network. That connection is plain HTTP, so use it on a network you trust.

## Install

1. Download the APK on your phone and open it. Android asks you to allow installs from your browser.
2. Open Loadout, go to **Setup**, and allow it to notice the game.
3. Turn on **Show when I play** and **Read my game screenshots**.

**Permissions:** usage access (to notice the game), notifications, photos (only if you turn on screenshot reading), and network access (for the Discord link).

## Discord

Discord only accepts a game status from its desktop app, so this part needs a computer that is on, with Discord open, on the same network. Set up the [PocketPresence bridge](../README.md#quickstart) there. Its setup prints a link to enter in **Setup > Link Discord**:

```
http://<your computer's IP>:<port>/#<your SHARED_SECRET>
```

If your computer's IP keeps changing, use its name instead, such as `http://my-mac.local:39393/#...`. To play away from home Wi-Fi, see [Tailscale](../docs/tailscale.md).

Everything else in Loadout works without it.

## Known limits

- The game has to be in English.
- Your mode, rank and stats change only when you take a screenshot or pick a mode from the notification.
- The page reader was built from one player's screens on one phone, so some pages may be misread on other screen sizes. Please open an issue, and cover player names in any picture you attach.

## Build it yourself

You need Node, pnpm, JDK 17 and the Android SDK.

```sh
cd app
pnpm install
pnpm test
pnpm android     # builds, then installs on a connected phone
```

`app/scripts/release.sh` makes the signed release with your own key.

## Licence

MIT, see [LICENSE](../LICENSE). Loadout is a fan project. It is not made, endorsed or supported by Activision, and Call of Duty is a trademark of Activision.
