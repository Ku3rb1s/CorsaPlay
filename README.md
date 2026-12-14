<div align="center">

<img src="docs/bilder/icon.png" width="112" alt="CorsaPlay">

# CorsaPlay

**CarPlay for your race car.**<br>
A CarPlay-style screen for the center display in the cockpit of **Assetto Corsa EVO**: map and navigation, lap times with sectors, music, vehicle data and a calendar, right on the display in the car.

[![Version](https://img.shields.io/badge/version-v0.5.0-ff3b30)](../../releases/latest)
![Windows 10/11](https://img.shields.io/badge/Windows-10%20%7C%2011-1f6feb)
![Assetto Corsa EVO](https://img.shields.io/badge/game-Assetto%20Corsa%20EVO-34c759)
[![Open source: MIT](https://img.shields.io/badge/open%20source-MIT-ff9f0a)](LICENSE)
[![GitHub stars](https://img.shields.io/github/stars/Ku3rb1s/CorsaPlay?style=flat&color=ffd60a)](../../stargazers)

### [⬇&nbsp; Download CorsaPlay](../../releases/latest)

English · [Deutsch](README.de.md) · [Guide](docs/GUIDE.md) · [FAQ](docs/FAQ.md) · [Changelog](CHANGELOG.md) · [Contributing](CONTRIBUTING.md)

**Free and open source.** No account, no ads, no telemetry: everything runs on your PC, and every line of code is here.

<img src="docs/bilder/en/dashboard-dark.png" alt="CorsaPlay dashboard: map, vehicle data and music" width="900"><br><sub>The dashboard: map with speed limit, gear, speed and fuel, and what's playing</sub>

</div>

> **Unofficial fan project.** Not affiliated with Kunos Simulazioni, 505 Games or Apple. Works in single player and online (see [FAQ](docs/FAQ.md#can-i-use-corsaplay-online)).

## What you get

🗺️ **Map and navigation**: in free roam (Eifel) a real road map from your game, with turn-by-turn directions, speed limits, gas stations and meeting points as destinations. On race tracks the track map with the racing line, corner hints, sector lines and braking points.

🌐 **Online too**: CorsaPlay also runs on multiplayer servers. Other drivers (and AI cars) show up as dots on the map; turn it on under Settings → Map → Other cars.

⏱️ **Lap times with sectors**: big lap time with delta, progress through the lap and three sector tiles colored like in motorsport: purple for your best, green for faster than last lap, yellow for slower. Plus your ideal lap from your best sectors.

🎵 **Music**: whatever is playing on your PC (Spotify, Apple Music, browser and more) with cover, progress and controls, plus **lyrics** that scroll along like in Apple Music (from LRCLIB), **recently played**, shuffle/repeat and tap-to-seek on the progress bar.

📻 **Radio**: over 100 stations (Germany, UK, USA, I LOVE RADIO) with the song title from the stream and its cover. A playing station shows up on the dashboard like a song, with logo or cover and LIVE, and the **Now Playing** app jumps straight to whatever is playing. Radio and music never play at the same time. Optional **car sound**: like the car speakers, from the dashboard in front of you, and louder with speed.

🚗 **Vehicle**: gear, speed, revs, fuel and range, temperatures, tyres, the drive mode with TC, ABS and ESC. Metric or imperial (mph, miles, °F, gallons).

⚙️ **Settings app**: everything right on the display like on an iPhone, and the same settings neatly grouped in the in-game sidebar: language, units, light and dark, brightness, icons, widgets, map, and software update.

🔄 **Automatic updates**: CorsaPlay checks GitHub for new versions, verifies the installer (SHA-256) and installs it silently after you close AC EVO.

📅 **Calendar**: today's date, holidays and your own events from an `.ics` file.

💡 **Ambient**: changes the color of the car's interior LED lighting live while you drive: presets, color field, RGB code or following the album art.

✨ **Looks like CarPlay**: dock, home screen, dashboard and a widget page to swipe through, light and dark, icons in Default, Dark or Clear style (picked with a preview), apps arranged by dragging, page dots and smooth transitions, a status bar with phone battery (charging or draining) and 5G/LTE, and an Apple Music or Spotify icon of your choice. English and German. The dock moves to the right in right-hand drive cars.

🖱️ **Touch with the mouse**: calibrate once and click straight onto the display in the cockpit. Swipe by dragging, zoom the map with the mouse wheel.

🧩 **Fits every car**: CorsaPlay finds the display of the car you drive and lets you set the area per car; wide, square and portrait displays all work.

## Ready in 3 steps

1. **[Download](../../releases/latest)** `CorsaPlay-Setup-….exe` and run it (close AC EVO first). No admin rights needed.
2. Keep **"Install into the game"** ticked. The setup puts a small `version.dll` into the game folder and two scripts into your mods folder. Your game files themselves are never changed.
3. **Start AC EVO** and get in. CorsaPlay appears on the center display. Move the mouse to the right edge of the screen for the sidebar with all settings.

From then on CorsaPlay sits as an icon next to the clock and starts by itself when AC EVO runs. Full details in the **[guide](docs/GUIDE.md)**.

## In the game

Real screenshots from AC EVO (Mercedes-AMG GT 63, free roam in the Eifel):

![CorsaPlay in the car: dashboard with map and music](docs/bilder/ingame/dashboard.jpg)

| | |
|---|---|
| ![Map in the car](docs/bilder/ingame/map.jpg) | ![Music in the car](docs/bilder/ingame/music.jpg) |
| Map with navigation | Music from your PC |
| ![Vehicle in the car](docs/bilder/ingame/car.jpg) | ![Ambient in the car](docs/bilder/ingame/ambient.jpg) |
| Vehicle data | Ambient lighting |
| ![Widgets in the car](docs/bilder/ingame/widgets.jpg) | ![Display off in the car](docs/bilder/ingame/standby.jpg) |
| Widgets | Display off: clock |

It adapts to each car's display, from wide screens to the small centre display:

| | | |
|---|---|---|
| ![CorsaPlay in a Mercedes](docs/bilder/ingame/car-mercedes.jpg) | ![CorsaPlay in a Porsche 911 GT3 RS](docs/bilder/ingame/car-porsche.jpg) | ![CorsaPlay in a BMW M2](docs/bilder/ingame/car-bmw.jpg) |
| Mercedes A45s | Porsche 911 GT3 RS | BMW M2 |

## Screenshots

| | |
|---|---|
| ![Map with navigation in the Eifel](docs/bilder/en/map.png) | ![Lap times with sectors](docs/bilder/en/laps.png) |
| Navigation in the Eifel with arrival time and progress | Lap times: running sector, best sectors, ideal lap |
| ![Home screen](docs/bilder/en/home.png) | ![Widgets](docs/bilder/en/widgets.png) |
| Home screen with all apps | Widget page left of the dashboard |
| ![Music](docs/bilder/en/music.png) | ![Vehicle](docs/bilder/en/car.png) |
| Music from your PC | Vehicle data and trip computer |
| ![Dashboard light](docs/bilder/en/dashboard-light.png) | ![Calendar](docs/bilder/en/calendar.png) |
| Light mode | Calendar with holidays and your own events |
| ![Radio](docs/bilder/en/radio.png) | ![Settings](docs/bilder/en/settings.png) |
| Radio with over 100 stations | Settings app on the display |
| ![Race track map](docs/bilder/en/track.png) | ![Ambient](docs/bilder/en/ambient.png) |
| Track map from the game's racing line | Interior lighting in your color |
| ![Dark icons](docs/bilder/en/icons-dark.png) | ![Clear icons](docs/bilder/en/icons-clear.png) |
| Dark icons | Clear glass icons |

### The sidebar in the game

Move the mouse to the right edge of the screen: all settings, apps and destinations without leaving the car.

| | | |
|---|---|---|
| ![Sidebar: start](docs/bilder/en/hud-car.png) | ![Sidebar: navigation](docs/bilder/en/hud-nav.png) | ![Sidebar: settings](docs/bilder/en/hud-settings.png) |

<p align="center"><img src="docs/bilder/en/ultrawide.png" alt="CorsaPlay on an ultrawide display" width="900"><br><sub>Wide displays get more room: map, vehicle and music side by side</sub></p>

## Open source

CorsaPlay is **free and open source** under the [MIT license](LICENSE): use it, change it, share it. Everything that runs on your PC is in this repository, nothing is hidden and nothing is sent anywhere:

| Folder | What's inside |
|---|---|
| `app/` | Local server (Node.js): telemetry from AC EVO's shared memory, map and navigation from your game files, music, calendar |
| `client/` | The display app that runs inside the game's UI engine, the sidebar, preview pages |
| `native/` | `version.dll` (loads the display app into the game's pages), the music and radio helpers and `CorsaPlay.exe` (tray launcher), C++ |
| `installer/` | Inno Setup script for `CorsaPlay-Setup.exe` |
| `tools/` | Install scripts, release build, screenshots |

Build it yourself: Visual Studio 2022 (C++ desktop), CMake, Node.js 20+. Then `native\build.ps1`, `cd app && npm install`, `node server.js --demo` and open `http://127.0.0.1:47811/preview.html`. `tools\build-release.ps1` builds the ZIP and, with Inno Setup, the installer. More in the [developer notes](docs/ENTWICKLER.md) (German).

Contributions are welcome: bug reports, car display areas that need fixing, translations, code. See [CONTRIBUTING.md](CONTRIBUTING.md). If you like CorsaPlay, a ⭐ helps others find it.

## Credits

- App icons from [CabPlay](https://github.com/Ku3rb1s/CabPlay). Brand names such as Spotify or Apple Maps only describe what an icon stands for.
- Font: [Inter](https://rsms.me/inter/) by Rasmus Andersson, SIL Open Font License (`client/Inter-OFL.txt`).
- The installer ships [Node.js](https://nodejs.org) (MIT).
- Demo covers, app icon and all code: CorsaPlay contributors, MIT.

Assetto Corsa EVO is a trademark of its owners. CorsaPlay reads game data only on your PC and never distributes it.
