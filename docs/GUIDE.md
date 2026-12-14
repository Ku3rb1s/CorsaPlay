# CorsaPlay guide

English · [Deutsch](ANLEITUNG.md) · [FAQ](FAQ.md) · [Back to the start](../README.md)

## Contents

1. [Install](#1-install)
2. [First drive](#2-first-drive)
3. [The sidebar](#3-the-sidebar)
4. [Fitting the display of your car](#4-fitting-the-display-of-your-car)
5. [Touch with the mouse](#5-touch-with-the-mouse)
6. [Navigation (Eifel)](#6-navigation-eifel)
7. [Race tracks and lap times](#7-race-tracks-and-lap-times)
8. [Ambient and icon styles](#8-ambient-and-icon-styles)
9. [Music](#9-music)
10. [Calendar](#10-calendar)
11. [Trip computer, weather and notifications](#11-trip-computer-weather-and-notifications)
12. [The CorsaPlay window and the icon next to the clock](#12-the-corsaplay-window-and-the-icon-next-to-the-clock)
13. [Updates and uninstalling](#13-updates-and-uninstalling)

## 1. Install

**You need:** Windows 10 or 11 (64-bit) and Assetto Corsa EVO on Steam. Nothing else: Node.js is included.

1. Close AC EVO.
2. Download `CorsaPlay-Setup-<version>.exe` from the [releases](../../../releases/latest) and run it. No admin rights needed; CorsaPlay goes to `%LOCALAPPDATA%\Programs\CorsaPlay`.
3. Options:
   - **Install CorsaPlay into the game** (recommended): copies `version.dll` into the AC EVO folder and two scripts plus the font into `Saved Games\ACE\mods\uiresources`.
   - **Start with AC EVO** (default): When you start the game, CorsaPlay starts with it and quits completely after the game. Nothing else to do.
   - **Start with Windows**: CorsaPlay waits quietly next to the clock and starts its server as soon as AC EVO runs.
   - **Desktop shortcut**.
4. At the end, tick **Start CorsaPlay now**.

**Without installing:** download `CorsaPlay-<version>.zip`, unpack it to a fixed folder and double-click `CorsaPlay.exe`. On first start it asks whether to install into the game.

The setup finds the game through Steam. If AC EVO is in an unusual place, start `tools\install-test.ps1 -GameDir "D:\Games\Assetto Corsa EVO"` in PowerShell.

## 2. First drive

Start AC EVO and get into a car with a center display, in cockpit view. A short start logo appears on the display, then the dashboard:

![Dashboard](bilder/en/dashboard-dark.png)

- **Left:** the dock with time, signal and your apps. The grid at the bottom opens the home screen. In a right-hand-drive car, switch on sidebar → Settings → **Screen** → **Right-hand drive** (remembered per car) and the dock moves to the right, on the driver's side. Portrait displays have it at the bottom.
- **Dashboard:** map, vehicle tile (gear, speed, fuel, revs) and music.
- **Pages:** swipe from the dashboard to the right for the **widgets**, to the left for the **home screen** with all apps. The dots at the bottom show where you are.

| Home screen | Widgets |
|---|---|
| ![Home](bilder/en/home.png) | ![Widgets](bilder/en/widgets.png) |

**Apps:** Maps, Music, Radio, Now Playing, Vehicle, Laps, Trip computer, Weather, Calendar, Ambient, Display off (dark screen with clock and fuel) and Settings.

**Vehicle** has a switcher at the top with five pages:
- *Overview:* driving (speed, gear, revs, drive mode with TC/ABS/ESC), tyres & brakes (car from above, colored temperature, pressure, brake) and engine & fuel (fuel, range, water, oil, oil pressure, consumption, odometer, damage).
- *Tyres:* inner, middle and outer temperature per wheel with a camber hint (inner 3 to 12 °C hotter = camber OK), camber in degrees, pressure, tread and dirt.
- *Power:* horsepower and torque as round gauges with the peak value, plus boost, exhaust temperature, water and fuel pressure.
- *Electronics:* TC, ABS, ESC, engine map, brake bias, engine braking, turbo and differential lock (power/coast) with their levels; "fixed" means the car has no setting for it.
- *Service:* remaining life of brake pads and discs front/rear, tyre tread and body, with the overall status at the top ("All OK" or "Service due soon").

## 3. The sidebar

Move the mouse to the **right edge of the screen** in the game. The CorsaPlay sidebar slides in over the game (or on the left: Settings › Controls › In-game bar); moving away closes it. A thin handle at the edge shows where it is (can be switched off). Choices open a pull-down menu with a checkmark like on iOS, "Now playing" has large buttons. It has four tabs:

| Start | Nav | Settings |
|---|---|---|
| ![Sidebar: start](bilder/en/hud-car.png) | ![Sidebar: navigation](bilder/en/hud-nav.png) | ![Sidebar: settings](bilder/en/hud-settings.png) |


- **Start:** turn CorsaPlay on or off for this car, “Now Playing” (music or radio) with big buttons at the top, then the apps, Widgets / Dashboard / Apps and the status.
- **Nav:** destinations in the Eifel (see [6](#6-navigation-eifel)).
- **Settings** (in small groups like iOS):
  - *General:* language (English/German, switches immediately), units (km/h · km or mph · miles, also °F, gallons, psi).
  - *Display:* light/dark (by time, by headlights, light, dark), brightness, darker at night, wallpaper.
  - *Home screen:* icons (color, dark, clear), music icon (automatic, Apple Music, Spotify), sidebar.
  - *Status bar:* phone battery and cellular like CabPlay.
  - *Map:* style, color, zoom, 3D, other cars, mirror.
  - *Driving aids:* speeding warning tone, corner hints, sectors & braking points, drive mode change (CorsaPlay page, game display or off: with "game display" CorsaPlay hides briefly when you switch the drive mode and the car's real display shows the mode, like a real car; saved per car, e.g. off for the Porsche whose gauges already show it).
  - *Frame rate:* Settings › Display › Frame rate: Normal (10 fps, default), High (30) or Maximum (60). Higher looks smoother but costs a little performance.
  - *Widgets, radio, controls:* left/right widget, dashboard top (vehicle, weather, calendar, clock, fuel, lap, trip computer; with a destination always the turn hints), in-game bar right/left, car sound, edge handle.
- **Setup** (once per car or PC):
  - *Steering wheel:* the "Display Page Cycle" button switches the CorsaPlay app.
  - *Mouse touch:* see [5](#5-touch-with-the-mouse).
  - *Screen · <car>:* right-hand drive (dock on the right), which display page and which area CorsaPlay uses in this car (see [4](#4-fitting-the-display-of-your-car)).

## 4. Fitting the display of your car

Every car has its own display. CorsaPlay remembers the area **per car**:

1. Sidebar → Settings → **Display** → **Adjust area**.
2. A grid appears on the car display. Adjust left, top, width and height until CorsaPlay fills the screen without covering the car's own buttons.
3. **Apply.** The next time you drive this car, CorsaPlay uses this area again.

Wide displays show map, vehicle and music side by side, portrait displays stack them:

| Ultrawide | Portrait (Mercedes-AMG GT 63) |
|---|---|
| ![Ultrawide](bilder/en/ultrawide.png) | ![Portrait](bilder/en/amg-portrait.png) |

**Ignition:** with the ignition off, CorsaPlay is off too (black like the original display). On starting the car the CorsaPlay logo shows for a moment, then the last app. Under **Settings › Display › Startup screen** you can choose the **maker logo** instead: the car's own startup screen from the game, like in the real car.

**Setting up a new car:** for a car that was never set up, the bar shows a "New car" card on **Start**. **Set up** walks you through display, format (e.g. 8:3, with grid), touch and steering in four steps. Later any time under **Setup › Assistant**. The area can also be set there with **Format** or **Copy from** (another car); the touch calibration follows area changes by itself.

## 5. Touch with the mouse

The game doesn't pass mouse clicks to the 3D display in the car. CorsaPlay works around that: you show it once where the display is, then every click on it works like a tap.

1. Cockpit view, head in your normal position.
2. Sidebar → Settings → **Mouse touch** → **Calibrate**.
3. Click the four blue crosses on the car display one after another, then the cross in the middle (right-click skips the middle).
4. Done. Now:
   - **Click** = tap (apps, dock, buttons, music, tiles).
   - **Drag sideways** = swipe between widgets, dashboard and home screen.
   - **Mouse wheel** over the map = zoom; elsewhere = change page.
   - A white dot shows the pointer, the element under it gets a blue frame (switch off with *Show pointer*).

If you change your seat position, **Re-center** shifts the calibration with one click. The calibration is saved per car.

## 6. Navigation (Eifel)

In free roam in the Eifel CorsaPlay builds a road map from your game files, with speed limits, villages and destinations.

![Navigation](bilder/en/map.png)

- **Set a destination:** sidebar → **Nav** → choose a type (gas stations, meeting points, restaurants, hotels, places, sights …) and a destination. Or set a destination on the game map (M): CorsaPlay takes it over.
- **Nearby gas station** finds the closest one by driving distance.
- **Search right in the map app** like CarPlay:
  - *Apple Maps:* The sheet on the left has **Search**, **Pinned** and **Recents**. **Search** opens the keyboard and the types (gas stations, restaurants, hotels, meeting points, garages, sights, places), sorted by distance. Tap a place to see its type and straight-line distance; the blue **Go** button starts the route, the star pins it. Tap the map to hide the sheet. Like the map buttons, the magnifier at the top left only appears when you tap the map.
  - *Google Maps:* Tap the map for a round search button at the top left; it opens the page with tiles (recent places, pinned, types) and the keyboard. A place shows a preview with a green **Start** button.
  - *Keyboard:* QWERTZ like CabPlay; results appear as you type. "tank" finds all gas stations, for example.
  - *On the way:* tap the arrival card for **Route overview** and **End route**.
  - The sheet follows light and dark mode.
- **Favorites:** the star next to each destination (up to 8). Your last destinations are listed too.
- On the way: turn arrow with distance at the top, arrival time, minutes and kilometers at the bottom with a progress line. **Route overview** shows the whole route.
- **Speed limit** at the top right; optionally a warning tone when you're too fast.

## 7. Race tracks and lap times

On race tracks the map shows the track from the game's own racing line, with your position and the start/finish line. What you drive yourself (pit lane, runs off the track, spins) is not drawn as track. Only on tracks without racing line data does CorsaPlay record the track while you drive.

![Race track map at Spa](bilder/en/track.png)

- **Pit lane** on the race track map: a narrow gray lane next to the track, from the game data of each layout. In the pit lane CorsaPlay hides the corner hints.
- **Corner hints** ("Slight left", "Hairpin right" …) in the map banner and, on the dashboard, in the widget top right. Off by default; turn on in Settings → Maps → Race track.
- **Sectors & brake points** (off by default): sector lines across the track in yellow and the braking points in red.
- At speed the map zooms out so you see more of the track.
- **Map buttons** like CarPlay: with Apple Maps, tap the map to show sound, 2D/3D and zoom (+ / −) on the right for 8 seconds; with Google Maps the black buttons always sit at the bottom right. **AUTO** switches back to automatic zoom (blue = on): by speed, and before a turn the map zooms in like a real navigation system. + / − zoom by hand (for one minute).

**The Laps app:**

![Laps](bilder/en/laps.png)

- Big lap time with delta to your best lap, a progress bar with the sector boundaries.
- **S1, S2, S3:** the running sector is blue and counts up. Finished sectors: **purple** = your best sector, **green** = faster than last lap, **yellow** = slower, **grey** = lap invalid. Below: the gap to your best sector.
- **Ideal (best sectors):** the sum of your three best sectors.

AC EVO doesn't report sector times itself; CorsaPlay measures them from your position on the lap, with the track's own timing lines where the game has them (otherwise thirds). Best sectors only count from valid laps started at the line.

## 8. Ambient and icon styles

**Ambient** (app on the home screen) changes the color of the car's interior LED lighting, live while you drive, like the ambient lighting menu in a real car. The strips switch to the new color in about half a second. Pick a preset, **From cover** (follows the album art of what's playing) or **Custom**; **Off** turns the LEDs off. Until you use the app, the car keeps its color from the configurator. Brightness comes from the configurator. Works on cars whose LED material can be set in the configurator (tested with the Mercedes-AMG GT 63). **Custom** opens a color field (hue left to right, saturation top to bottom) with R/G/B sliders and a field where you can type or paste a code such as `#3FA9FF` or `63, 169, 255`; Enter applies it. CorsaPlay remembers your last custom color.

**Custom color:** Drag the dot in the color field and the R, G, B sliders. The color changes right away and is saved when you let go. In the game this works with touch by mouse: hold the button and drag.

![Ambient](bilder/en/ambient.png)

**Icon styles** (Settings → Appearance → Icons), like CabPlay: **Color**, **Dark** (dark tiles with colored symbols) and **Clear** (glass tiles with white symbols).

**In the Settings app** on the car display you now also find what used to be only in the sidebar:
- **Wallpaper:** all wallpapers as tiles, the chosen one with a blue frame.
- **Home Screen & App Icons:** icons and where the sidebar sits (Automatic, Left, Right, Bottom).
- **Edit home screen** (like CabPlay): the icons jiggle. **Drag** moves an app to another place, **tap** opens "Customize app" with CabPlay's colour swatches (own icon colour, "Default" removes it). With an own colour the icon becomes a gradient tile with a white symbol; in the "Dark" style the symbol takes the colour. **Done** in the bar at the bottom ends it. Start: Settings → Home Screen & App Icons → Edit home screen, or **Edit** next to AUTO-DISPLAY in the in-game sidebar. Applies to all cars.
- **Maps → Race track:** corner hints, sectors and braking points.
- **General → Steering wheel:** whether the "Display Page Cycle" button switches the app.

Only the per-car setup stays in the sidebar: touch by mouse, screen area, right-hand drive and mirroring.

| Dark | Clear |
|---|---|
| ![Dark icons](bilder/en/icons-dark.png) | ![Clear icons](bilder/en/icons-clear.png) |

## 9. Music

CorsaPlay shows what's playing on your PC via Windows: Spotify, Apple Music, YouTube in the browser and most other players. Cover, title, progress, and play/pause, back, next work from the display and the sidebar.

![Music](bilder/en/music.png)

**Lyrics:** tap **Lyrics** at the top right. Cover and controls stay on the left, the lyrics scroll along on the right with the current line in white (like Apple Music). Lyrics come from LRCLIB (lrclib.net, free, no account); not every song has them. The arrow at the top left goes back to the player.

![Lyrics](bilder/en/lyrics.png)

**Recently played:** tap it at the top right: the last 15 songs with cover and time, the current one on top. The list lasts as long as CorsaPlay is running.

**Shuffle, repeat, seek:** the two buttons below the progress bar toggle shuffle and repeat (off → list → song) in the player; highlighted = on. Tapping the progress bar jumps to that spot. This goes through the Windows media controls; if a player can't do something (e.g. shuffle in a browser), the button is faded.

Nothing showing? Start the player and play something; CorsaPlay picks it up within a few seconds.

**Radio:** the **Radio** app plays over 100 stations (Germany, UK, USA, I LOVE RADIO). Tap a station to start it, tap it again to stop. The arrows next to the play button switch to the previous/next station, the volume is below. Title and artist come from the stream, the cover from the iTunes search. Starting the radio pauses Spotify and the like; when music plays again, the radio stops. The sound comes from your PC (Windows default device), not through the game's sound system.

**Car sound:** under Settings → Apps → Radio (or in the sidebar under *Radio*). The radio then sounds like a car audio system: door speakers left and right, tweeters up front, quieter rear speakers and bass, all placed around the driver's seat with cabin reverb (clearest with headphones; mirrored for right-hand drive). It gets louder with speed so it stays above the engine.

**Radio on the dashboard:** while the radio is playing (and no other music), the music card on the dashboard shows the station like Spotify: logo or cover, title, station and LIVE. The buttons skip or stop the station, tapping the card opens the radio.

**Now Playing:** like in CabPlay/CarPlay, this app opens the audio app that is playing (radio or music), otherwise the one used last.

**Music icon:** under Settings → Apps → Music: *Automatic* (Spotify icon while Spotify plays, otherwise Apple Music), *Apple Music* or *Spotify*.

**Phone battery and cellular:** under Settings → Display & Brightness → Status bar, like CabPlay: battery *Off*, *Show* (slowly drains) or *Charging (cable)* (green with a bolt, default), plus *Fuel level*. Cellular *Dynamic*, *Always 5G*, *Always LTE* or *Off*. Just for looks.

![Radio](bilder/en/radio.png)

## 10. Calendar

![Calendar](bilder/en/calendar.png)

The calendar shows today's date, holidays and your own events. For your own events, export an `.ics` file from Google Calendar, Outlook or Apple Calendar and put it into `Documents\CorsaPlay\kalender`. CorsaPlay reads it automatically.

## 11. Trip computer, weather and notifications

**Trip computer** (app on the home screen): like the trip data in a real instrument cluster. Switch between **Since start** (since CorsaPlay started) and **Since reset** (kept across restarts; reset with "Reset" and a second tap). Big average consumption with the **current consumption** (green = better than average, orange = worse) and range with a fuel gauge, below that **consumption over the last 30 km** (one bar per kilometre, orange line = average) plus distance, driving time, average and top speed. Also available as a widget.

**Weather** (app and widget, like CabPlay): sky by weather and game time, place, temperature, high and low, "Hourly" with the past game hours, and the track (air, track temperature, rain, grip). Everything comes from the game; AC EVO has no forecast. CorsaPlay estimates cloud cover from the gap between track and air temperature.

**Notifications**: banners at the bottom center like CarPlay and CabPlay, with a round icon; tap to dismiss or to run the action (arrow on the right). In **Settings › Notifications** (or NOTIFICATIONS in the sidebar) pick what you get: lap times and best lap, fuel assistant, tyre temperature, pit lane (limiter forgotten), flags and last lap, damage, weather (rain, cooling track), new speed limit (Eifel) and new song. The last two are off by default.

**Fuel assistant**: when fuel runs low (Eifel: when the tank is in reserve, under 12 %, race track: under 2 laps) a banner shows the range and, in the Eifel, the nearest gas station. Tap the banner and the navigation takes you there.

## 12. The CorsaPlay window and the icon next to the clock

`CorsaPlay.exe` sits in the notification area next to the Windows clock (maybe under the small arrow).

**Left-click** (or starting CorsaPlay by hand) opens the **CorsaPlay window** at the bottom right:
- At the top, the status at a glance: *Ready* (waiting for AC EVO), *Running in the game* with the number of connected displays, *AC EVO is running – no display connected* with a hint what to do, or red *Server does not start* (click opens the log).
- Below: is AC EVO running, is CorsaPlay installed into the game (otherwise an **Install** button), how many displays in the car are connected, and whether an update is available.
- Big buttons: **Preview**, **Set up display**, **Start / Restart server**, **Log**.
- Switches: **Start with AC EVO**, **Start with Windows**, **Only while AC EVO runs**. If CorsaPlay was started by the game, it quits after the game; not while the window is open or if you started the server by hand.
- At the bottom: **Open folder**, **Remove from game**, **Quit CorsaPlay**.

Closing the window (X or Esc) only hides it; CorsaPlay keeps running next to the clock. Installing and removing run without a black console window and end with a clear message (for example "AC EVO is still running, please close it first").

**Right-click** opens the menu with the same items (preview, setup, log, folder, install or remove, autostart, only with AC EVO, start/restart server, quit).

If the server crashes, CorsaPlay restarts it up to three times and then shows a message; click it for the log.

## 13. Updates and uninstalling

- **Automatic updates:** every 6 hours CorsaPlay checks GitHub for a new version, downloads the installer and verifies it (SHA-256). **Settings → General → Software Update** on the display shows the status. Tap **Install after playing**: as soon as AC EVO is closed, CorsaPlay installs silently and restarts. Your settings stay.
- **Manual update:** run the new setup over the old one.
- **After a game update:** CorsaPlay checks every 5 minutes whether it's still in the game and repairs that itself. The map is rebuilt from the new game files.
- **Uninstall:** Windows Settings → Apps → **CorsaPlay** → Uninstall (with AC EVO closed). This removes CorsaPlay, `version.dll`, the scripts and autostart. Your data in `Documents\CorsaPlay` stays; delete the folder if you don't need it.
