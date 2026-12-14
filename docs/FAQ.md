# CorsaPlay FAQ

English · [Deutsch](FAQ.de.md) · [Guide](GUIDE.md) · [Back to the start](../README.md)

### Is CorsaPlay free?
Yes. Free and open source under the MIT license. No account, no ads, no data collection.

### Can I use CorsaPlay online?
**Yes.** CorsaPlay works on multiplayer servers just like in single player, and other drivers show up as dots on the map (Settings → Map → Other cars). It only reads the game's telemetry and draws on the display; it doesn't change the game's content, so it doesn't cause a content or version mismatch with the server. It is still an unofficial mod with a `version.dll` in the game folder, not approved by Kunos: use it at your own risk and check the game's terms of use yourself.

### The game says "Content unavailable or version mismatch" when joining a server. Is that CorsaPlay?
No. That message means the game's content files differ from the server's, usually because another tool changed `content.kspkg` or a game update didn't finish. In Steam: right-click AC EVO → Properties → Installed Files → **Verify integrity of game files**. CorsaPlay can stay installed.

### Does CorsaPlay change my game files?
No. It reads the game's data (for the map, track lines and braking points) only on your PC and never writes to it or passes it on. It adds files next to the game: `version.dll` in the game folder and two scripts plus a font in `Saved Games\ACE\mods\uiresources`. Uninstalling removes them again.

### Nothing appears on the display in the car
1. Is the icon next to the clock there, and does it say "CorsaPlay is running" (or "Waiting for AC EVO" before the game starts)?
2. Icon → **Install into the game …** with AC EVO closed, then start the game again.
3. Does the car have a center display? Some race cars have none.
4. Sidebar (right screen edge) → Car display → **Use CorsaPlay** must be on for this car.
5. Still nothing: icon → **Open log** and `Documents\CorsaPlay\native.log`; open an issue and attach both.

### The sidebar doesn't open
Move the mouse all the way to the right edge of the screen. In some menus the game captures the mouse; in the car (cockpit view) it works. With "Edge handle" on, a small handle at the edge shows where to point.

### Clicks on the display do nothing
The game doesn't pass clicks to the 3D display; CorsaPlay needs a one-time calibration: sidebar → Settings → Mouse touch → **Calibrate** (see the [guide](GUIDE.md#5-touch-with-the-mouse)). After changing the seat position or field of view, use **Re-center**.

### CorsaPlay covers the car's own buttons / doesn't fill the display
Set the area for this car: sidebar → Settings → Screen → **Adjust area**. It's saved per car.

### Navigation only works in the Eifel?
Yes. Road data and destinations exist in the game only for the Eifel free roam. On race tracks you get the track map with corner hints, sector lines and braking points instead.

### The map on a race track shows a line where I went off / through the pits
It shouldn't anymore: on tracks with racing line data CorsaPlay draws only the game's own line. Only on tracks without it does CorsaPlay record the track while you drive; there a clean lap gives the best map. To start over, delete the track's file in `Documents\CorsaPlay\maps`.

### Can Ambient change the car's interior light color?
Yes, live while you drive. CorsaPlay's game layer (`version.dll`) colors the car's LED material directly. It needs a car whose LED lighting can be set in the configurator; the material's name must contain "LED" (tested with the Mercedes-AMG GT 63).

### The interior light doesn't change
Check that CorsaPlay is part of the game (Sidebar → Settings) and look into `Documents\CorsaPlay\native.log` for lines starting with `[licht]`. "0 Ebene(n)" means the car has no LED material CorsaPlay recognizes. After a game update the log may say the game doesn't match; then the lighting stays as it is until CorsaPlay is updated.

### I drive a right-hand drive car, the dock is on the wrong side
Sidebar → Settings → Screen → **Right-hand drive**. It's saved per car and puts the dock on the right.

### Why are the sectors different from the game's?
AC EVO doesn't report sector times to other programs. CorsaPlay measures them itself from your position on the lap, using the track's own timing lines where the game has them. On tracks without those lines it splits the lap into thirds.

### The music isn't shown
CorsaPlay reads what Windows knows is playing (the media controls you also see on the volume pop-up). Spotify, Apple Music, browsers and most players report there. Start the player and play something. Players that don't report to Windows can't be shown.

### The radio is silent / a station doesn't play
The radio plays through your PC's default sound device, not through the game. Check the volume in the Radio app (− / +) and in Windows. If a station shows "Station unreachable", its stream is down; CorsaPlay updates station addresses once a week from the free directory radio-browser.info, so try another station or wait.

### How do updates work?
Every 6 hours CorsaPlay asks GitHub for the latest release. A newer installer is downloaded to your temp folder and only offered if its SHA-256 checksum matches the release's `SHA256SUMS.txt`. In **Settings → General → Software Update** tap **Install after playing**; once AC EVO is closed, CorsaPlay installs silently and restarts. Nothing is installed while you play.

### Does it cost performance?
Very little. The display app draws a few hundred to about 1,300 elements, measured at around 2–3 ms per frame on the map. The local server runs next to the game and only sends small updates (10 per second) to the display.

### What happens after a game update?
CorsaPlay checks every 5 minutes whether it's still installed and repairs that itself. When the game data changes, the map and the track lines are rebuilt. If an update breaks something deeper, the display just shows the game's own screen again; open an issue.

### Windows warns about the setup
The setup isn't code-signed (that costs money every year), so Windows SmartScreen may say "unknown publisher". Click **More info → Run anyway**, or build CorsaPlay yourself from the source code.

### Is CorsaPlay open source?
Yes, under the MIT license. All code is on GitHub, you may use, change and share it. See [CONTRIBUTING](../CONTRIBUTING.md) if you want to help.

### Can I build CorsaPlay myself?
Yes, see [Open source](../README.md#open-source) in the README. You need Visual Studio 2022 with C++, CMake and Node.js.

### How do I remove CorsaPlay completely?
Windows Settings → Apps → CorsaPlay → Uninstall (with AC EVO closed). Then delete `Documents\CorsaPlay` if you don't want to keep your settings and maps.

### How do I check the download?
Each release has a `SHA256SUMS.txt`. In PowerShell: `Get-FileHash .\CorsaPlay-Setup-0.5.0.exe` and compare the hash with the file.

### I found a bug / have an idea
Open an [issue](../../../issues). For bugs, attach `Documents\CorsaPlay\server.log` and `native.log` and say which car and track.
