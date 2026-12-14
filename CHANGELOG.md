# Changelog

## 0.5.0 – 2026-12-14

### Added
- **Icon style and home screen editing like CarPlay:** Settings → Home Screen & App Icons → **Icons** shows the home screen with a glass panel (Default, Dark, Clear, with a preview, follows light/dark); **Edit home screen** makes the icons jiggle so they can be dragged. The two are separate. Also **Edit** next to AUTO-DISPLAY in the in-game sidebar.

### Changed
- **No startup image by default:** the display goes straight to the last app. The CorsaPlay or maker logo can be turned on under Settings → Display → Startup screen.
- **Manufacturer startup image works:** many cars show their startup image only on the cluster, the centre display stays empty – CorsaPlay hid itself and showed black. Every display page now reports the image the game shows on its startup page and the CorsaPlay display shows it itself (loaded from the game at runtime). Without one it shows the CorsaPlay logo.
- Icon style "Color" is now called "Default" like CarPlay.
- **Startup screen every time:** it only appeared when the ignition went from off to on while the display was already running. Now it also shows when a session starts with the car already on, and an ignition change during a display reload (after a setting change) is no longer lost.
- **Other cars on the map work again:** the car ID list at the end of the shared memory is packed to 4 bytes (measured in the game: player ID at byte 3940). It was read 4 bytes too late, so no ID matched and the map never showed other cars (multiplayer/AI).
- **Map no longer flashes every 450 m:** a new map section rebuilt everything at once and the game shows new map images only a few frames later. The old map now stays underneath until the new one is drawn.
- **Ambient icon, dark style:** the glyph now uses the purple-to-pink gradient of the light icon's background (like the other dark icons) instead of the chosen light colour.
- **Fuel level was measured against 80 l** for every car (the tank size from the game was ignored): a full 70 l tank showed 88 %, a 100 l tank stayed at 100 % down to 80 l. Affects the fuel bar, ring, trip computer segments, vehicle page, low-fuel warning.
- **Settings no longer mark a car as "set up"** by accident: changing any option used to store the display and area for the current car, so the new-car assistant card vanished and the car stopped following the default area.
- **Calendar:** repeat rules now honour INTERVAL (every 2 weeks), UNTIL, COUNT, BYDAY (e.g. Mon+Wed) and EXDATE (cancelled dates), plus daily and monthly series. The list no longer claims "no more events" when they just didn't fit.
- **Data folder** follows the real Documents folder (also when moved to OneDrive or another drive), the same one the launcher uses.
- **More robust:** trip, track map, map cache and tiles are written safely (no half files after a crash); the music and radio helpers restart or show an error if Windows blocks them instead of hanging on "loading"; failed map tiles are retried; after a game update the map tiles come from the new game files.
- **Touch:** faded page dots show on the first tap instead of being dead or hitting what's below; a small button right next to a bigger row keeps its mouse tolerance; the track map is never dropped on a slow page load.
- **English/imperial:** trip computer chart in mpg with its average line, "Current –" when coasting, hp value for English, the setup grid, wizard, calendar widget, gear "of 6" and more are translated.
- **Touch, more fixes:** in lists a click on the top edge of a row no longer opens the row above it (a direct hit now always wins over the grace margin); hidden page dots no longer catch taps; the mouse wheel next to a skewed display no longer turns pages; while the car's own startup screen shows, taps don't reach the hidden CorsaPlay. Choosing a different display for a car clears its touch calibration (it belonged to the old screen).
- **Display choice kept:** after ESC the pages reload at different speeds; the server now waits for a second check before it picks another display, remembers the one you chose and switches back to it as soon as it is there again.
- **Settings no longer overwrite each other:** pages send their whole settings copy; the server now keeps what it wrote itself in the meantime (recent destinations, automatic display choice).
- **After a page reload** (ESC) the route overview and a running calibration cross come back.
- **Fuel warning** is no longer lost when it falls into the quiet time after loading; it comes a moment later. Startup logo appears even if the icons arrive late. "Startbild" is translated ("Startup screen").
- **Server:** a page that stops reading no longer piles up data in memory; a failed icon save answers with an error instead of hanging.
- **Touch with the mouse, more forgiving:** a click anywhere in the app bar on the left (e.g. in the gap above the app grid) hits the nearest icon there, and clicks just outside the display count as its edge. In the recorded drives these were nearly all of the misses. Calibration now checks itself: four corners that don't form a proper rectangle (wrong order, too small) start over, and a centre click more than a quarter of the display away from the cross is not taken (it once moved the touch area by 289 px).
- **Notifications look like CabPlay again:** a floating glass pill at the bottom center over the app area (55 % wide, see-through with blur and a light edge), also on the dashboard, instead of a flat dark bar inside the map tile.
- **Startup screen:** on ignition the real CorsaPlay logo now shows (as on GitHub and in the installer). Optional (Settings › Display › Startup screen, or ANZEIGE in the in-game bar): "Maker logo" shows the car's own startup screen from the game, like in the real car (CorsaPlay steps aside while the original display shows its start page, 1.5–4 s), or "None".

### Fixed
- **"Tank almost empty" after every ESC:** the game reports 0 l for a moment in the pause menu and while loading. Notifications are now paused in the menu and for 3 s after it (and after a display reloads); the fuel warning only counts in a running session, with a valid reading, held for 5 s while driving, and is remembered across reloads. The same fixes bogus "Damage" banners after ESC.
- **Map flickered when driving fast:** every new map tile rebuilt all tiles. Tiles are now only added and removed.
- **Speed limits:** the direction of each sign now comes from its rotation in the game data (it was guessed from the side of the road, wrong for 9 signs, e.g. back-to-back signs). Signs far off the road that landed next to a real sign for the same direction (they belong to a side road) are dropped. In a recorded drive the limit no longer jumps 50 → 100 at the junction near the Nürburg.
- **CorsaPlay now follows the ignition:** with the ignition off the display is black like the original one, and on starting the car it shows the CorsaPlay logo for a moment, then the last app. The game signals this on the display page (page "off"), which CorsaPlay did not read before. Switching the ignition no longer counts as a page change either.

## 0.4.0 – 2026-12-14

### Changed
- Touch with the mouse: a click just next to a button (up to about 3 units away, e.g. at the edge of the display) now hits the nearest button instead of nothing. When touch is calibrated, the status row on the Start tab starts "Re-center" directly.
- **Setup assistant for new cars:** a car that was never set up shows a card on the Start tab of the in-game bar. Four short steps: display page (with its size), format (whole page or 16:9, 2:1, 8:3, 3:1, 4:3, with the grid), touch calibration (can be skipped) and steering (right-hand drive, drive mode). Can be started again any time under Setup › Assistant.
- **Easier per-car setup:** "Format" presets for the area (16:9, 2:1, 8:3, 3:1, 4:3, centered on the display page; 8:3 gives the Porsche area in one tap), "Copy from" another car (area, display, RHD, mirror, drive mode), and the touch calibration now follows area changes instead of needing a new calibration.
- **Dashboard layout:** stacked (widget above the music) also on wide displays like the Porsche; side by side only from about 32:10, or choose it (Settings › Widgets › Dashboard layout). The map is a bit wider on wide displays, and the music tile shows the cover on top with progress and controls below, like CarPlay.
- **In-game bar on the left (optional):** Settings › Home screen › In-game bar (or BEDIENUNG in the bar itself): right (default) or left; it then opens at the left screen edge.
- **Dashboard widget above the music is selectable:** Vehicle (default), Weather, Calendar, Clock, Fuel, Lap & sectors or Trip computer (Settings › Widgets › Dashboard top). With a navigation destination it always shows the turn hints. Widgets that are too tall are scaled down to fit.
- **Drive mode change per car:** the setting (CorsaPlay page, game display, off) is now saved for the current car, e.g. off for the Porsche whose gauges already show it. The overlay is shorter (1.8 s, game display 2 s).
- **Frame rate (optional):** Settings › Display › Frame rate: Normal (10/s, default), High (30/s) or Maximum (60/s). The server sends the data at the same rate; takes effect right away.
- **Notifications look like CabPlay and CarPlay:** a wide glass pill at the bottom center of the app area (not at the top), sliding in from below, with a large round icon (app icon, cover or colored badge), big bold title and text; actions show an arrow on the right instead of a blue button, tap the banner to run them. Light and dark like the rest.

### Fixed
- In-game bar: selection pills are as wide as their value, and the label stops before the pill instead of running into it.
- Music tile on the dashboard: the cover now always sits on top with title, progress and controls below (like CarPlay), also on wide displays such as the BMW; cover-left only for extremely flat tiles.
- Dashboard widgets (e.g. weather) were cut off in game: the size check now uses the set positions and font sizes, since text has no height yet in the game when it is built.
- **Fuel range and warning:** the range is now computed from the average consumption (this drive, else since reset) like the car's trip computer, not from the game's momentary consumption (which showed 49 km while the gauges said 240 km). On roads the low-fuel banner now only comes when the tank is in reserve (under 12 %, nearly empty under 6 %).
- On the dashboard the notification banner now sits at the bottom of the map tile instead of across map and music. The drive mode row in the in-game bar no longer overlaps its menu.
- Without the game (while it starts, shortly after quitting) the server's stand-in values no longer go into the trip computer and the track map.
- Updates: a queued update no longer installs while the game is still running (menu, loading screen); the installer download gets 15 minutes instead of 15 s; the install script works with umlauts in the Windows user name.
- Websites in a normal browser can no longer connect to CorsaPlay (and e.g. wipe the settings); settings are written safely (temp file, then rename).
- Automatic display choice: only selectable display pages, and it switches back once the configured display shows up.
- Game no longer stutters while the CorsaPlay server is down (the bridge stops waiting 1.5 s per page retry); the launcher no longer stays off for good after three failed starts and can be started again right away when the game restarts during its shutdown; safer ambient light writes during car changes.
- In-game bar: the "Wallpaper" row is visible again under Display; left/right takes effect immediately; icons and English texts for the new rows. Page dots no longer cover the notification banner; a fading banner no longer reacts to taps.
- **Sidebar and touch gone after the pause menu:** after a few game requests without a readable URL (e.g. after switching cars) the DLL stopped reading URLs for good, so the HUD page that the game reloads after ESC no longer got CorsaPlay. Now such requests are only skipped.
- **Cars without display_3** (e.g. Porsche 992 GT3 RS, which only has display.html and display_2.html) stayed empty until you picked the right display in the sidebar. CorsaPlay now picks one by itself when the set display is missing in the car: the largest, and with equal size the highest number. A display you chose that exists in the car is never changed.

## 0.3.1 – 2026-12-14

### Fixed
- **Automatic updates actually install now.** The update was found, downloaded and verified, but the install script never ran: PowerShell started without a console exits at once, and the CorsaPlay.exe job would have ended it anyway. The script now starts via WMI, outside CorsaPlay. An update you tap "Install" on during the game is also installed when CorsaPlay.exe stops the server after the game (it used to be lost). Updating from 0.2.0 or 0.3.0 still needs one manual install of the new version.

## 0.3.0 – 2026-12-14

### New
- **Pit lane on the race track map** (from the game data of every layout); corner hints are hidden while in the pit lane.
- **Settings app** extended with what was only in the sidebar: wallpaper picker with tiles, sidebar position (Home Screen & App Icons), sectors and braking points (Maps → Race track), steering wheel button (General).
- **Starts with AC EVO:** the game (version.dll) starts CorsaPlay when it is not running yet, and CorsaPlay quits completely after the game. Switch "Start with AC EVO" in the CorsaPlay window (on by default).
- **Search in the map apps** like CarPlay, styled like the CabPlay sheet and keyboard.
  - Apple Maps: sheet with Search, Pinned, Recents and types, a place card with Go and a pin star.
  - Google Maps: Search page with tiles, lists and a preview with Start.
  - QWERTZ keyboard with results as you type.
  - Tap the arrival card for Route overview and End route.
  - Colors follow light and dark mode.
- **Dragging:** the dot in the Ambient color field and the R/G/B sliders follow the finger or mouse, also in the game via touch by mouse. The sliders have a capsule knob like CabPlay.
- **Trip computer** app like a real instrument cluster: since start / since reset, average and current consumption, range with fuel gauge, consumption over the last 30 km, distance, driving time, average and top speed. Also as a widget.
- **Weather** app and widget like CabPlay, with the game's weather: air and track temperature, rain, game time, past hours, grip.
- **Notifications** as banners at the top like CarPlay, each type can be switched on or off (lap times, fuel, tyres, pit lane, flags, damage, weather, speed limit, new song).
- **Fuel assistant**: low fuel banner with range and the nearest gas station; tap Route to drive there (Eifel).
- **Drive mode change**: new option "game display" hides CorsaPlay for a few seconds so the car's real display shows the new mode.
- **AUTO zoom button** in Apple Maps and Google Maps; auto zoom now also zooms in before turns.

### Fixed
- **Ambient color picker:** dragging in the color field or on the R/G/B sliders now only moves the dot, knobs, numbers and swatch instead of rebuilding the whole screen about 25 times a second; smoother in the game and in the preview.
- **Race track ideal lines** are read in a background thread (at server start when the cache is missing, and after a game update) instead of inside the telemetry loop; the displays no longer freeze for seconds on the first race track session.
- **Clean stop:** CorsaPlay.exe now asks the server to quit (it saves trip data and the recorded map first) and only forces it after 4 s; previously up to 30 s of trip data were lost after every game session. The demo/preview server no longer writes demo kilometres into the real trip computer.
- **Map:** the destination pin no longer piles up every 2 s while a route is active; the route overview shows "mi" in imperial; no game minimap tiles under the overview after re-zooming; remaining distance stays on the right part of routes that pass the same spot twice; turn info is calculated once per frame instead of three times; the corner search on race tracks only runs when corner hints are on.
- **Touch:** rows scrolled out of view in Settings can no longer be tapped; taps on a banner, the drive-mode screen or the ignition-off screen no longer reach buttons underneath; a drag survives a rebuild of the in-game sidebar.
- **Laps:** the first finished lap is announced too; best sectors are kept per track.
- **Server:** malformed addresses or messages no longer crash it; a damaged settings file is not overwritten when picking a destination; a destination that disappears after a map update ends the route; after the game is closed the server notices it (no more frozen data); the track map is saved on Ctrl+C; large recorded maps are sent less often; state is serialized once per tick.
- **Launcher:** opening the preview or setup during the game keeps CorsaPlay running after the game; a failed process query no longer quits it mid-session; the timer no longer runs inside its own menus. version.dll installs its hooks before starting the launcher.
- Preview grid: edge values no longer show "undefined"; 0 °C shows as 0° instead of "–".
- **Speed limit signs:** the number now fits the sign with space to the red ring (also 100, 120, 130), centered, on Apple, Google, the dashboard and the next-limit preview. Speed limit notification in mph rounded like the sign.
- Radio car sound fell back to plain stereo on devices not running at 48 kHz; the 3D sound now works there too.

### Changed
- **Corner hints** on race tracks are now off by default (Settings → Maps → Race track).
- **Vehicle widget** on the dashboard: removed the page dots on the right; they had no function.
- **Map search button** only appears after a tap on the map (Apple and Google), Google as a round dark button. The text cursor sits right after the letters. The progress line in the arrival card is gone.
- **Places on the map** look like Apple Maps and Google Maps: real symbols (pump, cutlery, bed …) on the category color, Apple as round dots, Google as drop pins; the name next to it in the same color. Labels and places stay upright and readable in 3D.
- **CorsaPlay.exe** has its own window (left-click the icon): status at a glance (server, AC EVO, installed into the game, connected displays, update), big buttons for preview, setup, restart and log, switches for autostart and "only with AC EVO", and "Remove from game". Installing and removing run without a console window and end with a clear message.
- **Vehicle** app rebuilt with five pages: overview, tyres (inner/middle/outer temperature, camber hint, dirt), power (horsepower and torque gauges, boost, exhaust, water and fuel pressure), electronics (brake bias, turbo, differential and driver aid levels) and service (brake pad and disc wear, tread, body).
- **Car sound** for the radio: now a virtual car audio system with door speakers, tweeters, center, rear speakers and bass around the driver's seat (mirrored for right-hand drive).

## 0.2.0 – 2026-12-14

A big update: radio, a settings app, lyrics, a tidier sidebar and many fixes from real in-game testing.

### New
- **Radio**: over 100 stations (Germany, UK, USA, I LOVE RADIO) with song title and cover from the stream. Optional **car sound**: like the car speakers, from the dashboard, louder with speed.
- **Radio on the dashboard**: a playing station shows up on the music card like a song (logo or cover, LIVE, controls). A paused station stays there and resumes with Play.
- **Now Playing** app like in CarPlay: opens whatever is playing (radio or music), otherwise the last used one. Icon in all three styles.
- **Settings app** on the display like on an iPhone: language, units, light and dark, brightness, icons, widgets, map, software update.
- **Music**: lyrics that scroll along (LRCLIB), recently played, shuffle and repeat, tap the progress bar to seek.
- **Status bar like CabPlay**: phone battery (off, shown and slowly draining, or charging with a green bolt, or fuel level) and cellular (dynamic, always 5G, always LTE, off).
- **Music icon**: automatic (Spotify icon while Spotify plays), Apple Music or Spotify.
- **Imperial units**: mph, miles, °F, gallons, psi.
- **Automatic updates**: checks GitHub, verifies the installer (SHA-256) and installs it after you close AC EVO.
- **Ambient**: colors the car's interior LED lighting live (presets, color field, RGB code or from the album art).
- Map: CarPlay-style zoom, 2D/3D and sound buttons, speeding warning tone.

### Changed
- **Sidebar tidied up**: the first tab is now **Start** with Now Playing (music or radio) at the top, then the apps and the status. Settings are split into small groups with a short explanation: General, Display, Home screen, Status bar, Map, Driving aids, Widgets, Radio, Controls.
- App icons are the CabPlay ones in color, dark and clear glass.

### Fixed
- **Icons missing in the game**: the game's display engine doesn't show SVG images, so sidebar icons, map plus/minus/sound, shuffle/repeat and settings icons were invisible. All symbols are now PNGs; the car arrow on the map is drawn from shapes.
- **Calibration**: pressing Esc while re-calibrating left the sidebar and display stuck. Esc, 60 s without a click or closing the sidebar now cancel cleanly, and the server resets the display.
- **Radio**: the cover of the current song was never shown in the radio app; the heart in I LOVE RADIO showed as an empty box in the game.
- **Lyrics**: an app error after skipping a track while the lyrics were open.
- The "car sound" switch always showed off on the display.

## 0.1.0 – 2026-12-13

First public version: dashboard, home screen and widget page like CarPlay; map with Eifel road navigation and race track maps; lap times with sectors; music from your PC; vehicle data; calendar; touch with the mouse; `CorsaPlay.exe` tray app.
