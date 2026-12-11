# Bounce Original — LG webOS TV port

The nostalgic **Bounce** game from old Nokia phones, made in JavaScript, ported to run as an app on **LG webOS TVs** — with the original Nokia cheat codes.

Forked from [Abdalaman123/Bounce-Original-Game](https://github.com/Abdalaman123/Bounce-Original-Game) (itself based on Rahul's [Bounce Nokia clone](https://bounce-nokia-clone.vercel.app/)).

## What's new in this fork

- **Full-screen on the TV** — the 640×360 game is scaled to fill any screen (1080p / 4K) with sharp, high-resolution canvases.
- **Playable with the TV remote** — every menu (title, level select, pause, level complete/failed) can be navigated with the arrow keys + **OK**, and still works with the **Magic Remote pointer** or a mouse.
- **Back button** — pauses in-game, goes back one step in menus, exits the app from the title screen.
- **Pause menu** — Resume / Restart / Levels.
- **Original Nokia Bounce cheat codes** (see below), including an on-screen keypad for remotes without number buttons.
- Bug fixes: menus no longer stack event listeners / timers each time you open them, click positions are correct at any screen size, and the save data is read safely.

## Controls

| Action | Remote | Keyboard |
| --- | --- | --- |
| Move | ◀ ▶ | ← → |
| Jump | ▲ or **OK** | ↑ / Space / Enter |
| Pause / back | **BACK** | Esc / Backspace / P |
| Menus | arrows + **OK**, or point & click | arrows + Enter, or mouse |

## Cheat codes

These are the debug codes from the original Nokia **Bounce** (2001). Type the digits at any time — on the title screen, the level select or while playing — using the remote's number keys or a keyboard. Entering a code again turns it off.

| Code | Effect |
| --- | --- |
| `787898` | **Invincible ball** — spikes and enemies can't pop it, so you never lose a life |
| `787899` | **Advanced cheats** — unlocks these keys while playing: |
| &nbsp;&nbsp;`1` | go to the previous level |
| &nbsp;&nbsp;`3` | go to the next level |
| &nbsp;&nbsp;`5` | finish the level with full score (3 stars) |
| &nbsp;&nbsp;`#` | fly — anti-gravity for ~10 s (timer bar at the bottom; hold ▼ to sink) |

**No number keys on your remote?** (newer Magic Remotes) Open **CODES** on the title screen and type the code on the on-screen keypad. With advanced cheats on, the colour buttons work as the cheat keys: **RED** = 1, **GREEN** = 3, **YELLOW** = 5, **BLUE** (or `0`) = `#`.

Levels you reach with the `1` / `3` cheats are unlocked in the level select.

## Install on an LG webOS TV

Requires webOS 4.0 or newer (2018+ TVs) — the game uses modern JavaScript (ES2015 classes).

### Option A — Homebrew Channel (rooted TV, recommended)

Add this repository to Homebrew Channel once, then install and update Bounce Original from the TV:

1. Open **Homebrew Channel** → **Settings** and add this URL to the extra repositories:
   ```
   https://raw.githubusercontent.com/kostasntamas/Bounce-Original-WebOS/main/homebrew/apps.json
   ```
2. Go back to the app list, open **Bounce Original** and press **Install** (or **Update** when a new version is published).

You can also download the `.ipk` directly from [`homebrew/packages`](homebrew/packages) and install it with webOS Dev Manager.

### Option B — webOS CLI (Developer Mode or rooted TV)

1. Install the CLI:
   ```
   npm install -g @webos-tools/cli
   ```
2. Build the package from this folder:
   ```
   ares-package .
   ```
   This creates `com.kostasntamas.bounceoriginal_1.0.0_all.ipk`.
3. Register your TV once (Developer Mode app or rooted TV with SSH):
   ```
   ares-setup-device
   ```
4. Install and launch:
   ```
   ares-install --device <tv-name> com.kostasntamas.bounceoriginal_1.0.0_all.ipk
   ares-launch --device <tv-name> com.kostasntamas.bounceoriginal
   ```

The app id is `com.kostasntamas.bounceoriginal`, so it installs alongside any other Bounce app on the TV.

## Play in a browser

Open `index.html`, or serve the folder:

```
npx http-server .
```

## Project structure

```
index.html            entry point + stage styling
appinfo.json          webOS app descriptor
icon.png, largeIcon.png, splash.png   webOS launcher icons / splash
homebrew/             Homebrew Channel repository (apps.json, manifest, latest .ipk)
scripts/release.mjs   builds and publishes a new version: node scripts/release.mjs 1.1.0 "notes"
js/display.js         TV scaling, hi-res canvases, remote key codes, app exit
js/input.js           in-game key state (arrows, OK, space)
js/cheats.js          Nokia cheat codes 787898 / 787899
js/game.js            game state + remote-navigable menus
js/level.js, js/map.js, js/player.js, js/enemy.js, ...   original game logic
assets/               sprites, backgrounds, font
```
