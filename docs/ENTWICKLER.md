# CorsaPlay: Entwickler-Notizen

[Zur Startseite](../README.de.md) · Technischer Hintergrund, Aufbau und Werkzeuge (Stand der Entwicklung, deutsch).

## Server-Schalter und Werkzeuge

- `node server.js --demo`: Demo-Telemetrie statt AC EVO. `--demo-eifel`: Demo-Fahrt durch die Eifel (Navi). `--demo-track spa/layout_gp`: Demo-Auto auf der Ideallinie einer Strecke.
- `--demo-media`: Musik ohne Windows Media Session, drei Demo-Titel mit eigenen Covern (`app/demo/cover-*.png`). `--no-media`: Musik-Helfer nicht starten.
- `--port <n>`, `--config <datei>`: anderer Port, andere Einstellungsdatei (Standard `client/display-config.json`, beim ersten Start aus `display-config.example.json`).
- Vorschau-Parameter der Display-App: `app=dash|home|widgets|map|music|car|laps|cal|ambient|standby`, `theme=light|dark`, `lang=en|de`, `marks=1`, `mapstyle=apple|google`, `icons=color|dark|clear`, `ambient=rrggbb|cover|off`.
- Screenshots: Server mit `--port 47899 --demo --no-media --demo-media --demo-eifel --config <kopie der example-config>` starten, dann `node tools/screenshots.js docs/bilder/de` (Englisch: Umgebungsvariable `LANG_SHOT=en`). Chrome läuft headless mit eigenem, leerem Profil.
- App-Symbol: `tools/icon-draw.js` (Canvas) → `native/launcher/png/*.png` → `node tools/make-icon.js` → `corsaplay.ico`.
- Release: `tools\build-release.ps1 [-NoBuild] [-Iscc <ISCC.exe>]` → `dist/CorsaPlay-<ver>.zip` und `dist/CorsaPlay-Setup-<ver>.exe`.


## Installieren

**Am einfachsten: `CorsaPlay-Setup-<Version>.exe`** von der Release-Seite laden und starten (AC EVO vorher beenden).
Es braucht keine Adminrechte und installiert nach `%LOCALAPPDATA%\Programs\CorsaPlay`, mit Startmenü-Eintrag. Zur Wahl stehen:
**Ins Spiel einbinden** (version.dll in den Spielordner, Skripte in den mods-Ordner; mit Mod-Loader auch dessen Loader-Zeile),
**Mit Windows starten** und eine Desktop-Verknüpfung. Am Ende startet `CorsaPlay.exe`: Symbol rechts unten neben der Uhr,
der Server startet unsichtbar, sobald AC EVO läuft. Rechtsklick aufs Symbol: Vorschau, Einrichtung, Protokoll, Ins Spiel
einbinden, Mit Windows starten, „Server nur, wenn AC EVO läuft“, Beenden. Protokoll: `Dokumente\CorsaPlay\server.log`.
Im Spiel: Maus an den rechten Bildschirmrand → Seitenleiste mit Einstellungen (Sprache, Karte, Touch per Maus …).

Entfernen: Windows-Einstellungen → Apps → **CorsaPlay** → Deinstallieren (bei beendetem Spiel). Das nimmt Programm,
`version.dll`, die Skripte und den Autostart wieder heraus. Die eigenen Daten in `Dokumente\CorsaPlay` bleiben, die
Spieldateien selbst werden nie verändert.

**Ohne Installation (ZIP):** `CorsaPlay-<Version>.zip` an einen festen Ort entpacken und `CorsaPlay.exe` doppelklicken.
Beim ersten Start fragt es, ob CorsaPlay ins Spiel eingebunden werden soll. Alternativ per Skript:
`Install CorsaPlay.cmd` / `Uninstall CorsaPlay.cmd`. Ohne exe geht `Start CorsaPlay server.cmd` mit offenem
Konsolenfenster. Node.js muss in keinem Fall installiert sein (liegt im Paket).

## Für Entwickler

Release-Paket bauen: `tools\build-release.ps1` (baut die DLL, legt `dist\CorsaPlay-<Version>.zip` an: Server mit Paketen, `node.exe`, `bin\version.dll`, `bin\corsaplay-media.exe`, App-Symbole, Installer, `.cmd`-Dateien; ohne eigene Einstellungen). `-NoBuild` nimmt die zuletzt gebaute DLL. Mit Inno Setup (6 oder 7; `-Iscc <Pfad zu ISCC.exe>`, sonst Suche in PATH und den üblichen Ordnern) entsteht zusätzlich `dist\CorsaPlay-Setup-<Version>.exe` aus `installer/CorsaPlay.iss`. Ohne Inno Setup gibt es nur das ZIP. Version: `app/package.json`. Eigene Einstellungen entstehen beim ersten Start aus `client/display-config.example.json`.

AC EVO zeichnet seine Oberfläche mit Gameface (`cohtml`) als HTML-Seiten: Menüs, HUD und die Displays im Auto.
Mod-Loader tauscht Daten mit diesen Seiten über **die Logdatei** (Seite → Hub, mit 4 KB Füllzeilen) und
**Dateien, die die Seite abfragt** (Hub → Seite, Video als Base64-JPEG-Textdateien, bis 700 ms Verzögerung).

Dieser Prototyp gibt den Seiten stattdessen **echte WebSockets** zu einer lokalen App, in beide Richtungen,
ohne Dateien und ohne Abhängigkeit vom Spiel-Build.

```
 AC EVO                                                    App (Node)
┌──────────────────────────────────────────────┐          ┌──────────────────────┐
│ Seite (HUD, Display …)                        │          │ app/server.js        │
│   new WebSocket("ws://127.0.0.1:47811")       │          │  Zustand 60 Hz       │
│        │                                      │          │  Bilder (binär)      │
│ cohtml ▼ IViewListener::OnCreateWebSocket     │          │  Befehle der Seite   │
│        │  (Import des Spiels, umgebogen)      │   TCP    │                      │
│ version.dll ─ BridgeSocket ─ WebSocket-Client ┼─────────►│  ws://127.0.0.1:47811│
└──────────────────────────────────────────────┘          └──────────────────────┘
```

## Warum das funktioniert

* Gameface hat WebSockets eingebaut, überlässt die eigentliche Verbindung aber dem Spiel:
  `IViewListener::OnCreateWebSocket(ISocketListener*, url, protocols, count)` muss ein `IClientSideSocket` liefern.
* **AC EVO implementiert das nicht.** Die exe importiert die leere Standardfassung aus `cohtml.WindowsDesktop.dll`
  (sie liefert `nullptr`, deshalb gibt es im Spiel bisher keine WebSockets).
* `version.dll` (wird vom Spiel aus dem Spielordner geladen) biegt genau diesen **einen Import in der IAT des Spiels**
  um. Gefunden wird er nur über den Symbolnamen, ohne Offsets und ohne Code-Muster. Ein Spiel-Update ändert daran
  nichts, solange cohtml dieselbe Schnittstelle hat. Die cohtml-DLL ist seit März 2025 unverändert.
* Die vtable-Reihenfolge von `IClientSideSocket` und `ISocketListener` stammt aus den Exporten der DLL und der
  Gameface-Doku. Die MSVC-Regel, dass Überladungen umgekehrt abgelegt werden, ist im Maschinencode belegt
  (siehe `native/src/cohtml_abi.h`).

Zum Vergleich mit CabPlay: Dort ersetzt die DLL eine D3D11-Textur. AC EVO läuft auf **D3D12** (dazu Streamline,
DLSS-FG und FSR), da wäre ein Textur-Hook deutlich heikler. Für AC EVO ist der WebSocket-Weg der bessere erste
Schritt: Die Oberfläche bleibt in Gameface, aber die Daten kommen live.

## Aufbau

| Ordner | Was |
|---|---|
| `native/` | `version.dll` (C++20, Winsock, keine Fremdbibliotheken) und `bridge_test.exe` |
| `app/` | `server.js`: WebSocket-Server, liefert auch `client/` per HTTP aus |
| `client/` | `corsaplay-ws.js`: läuft unverändert im Spiel und im Browser; `test.html` für den Browser |
| `tools/` | `install-test.ps1`: ins Spiel bringen und wieder entfernen |

## Bauen und testen (ohne Spiel)

```powershell
cd native; .\build.ps1                     # baut über eine kurze Junction in %TEMP%, falls der Pfad zu lang ist
cd ..\app; npm install; node server.js     # zweites Fenster
& "$env:TEMP\corsaplay-native\build\Release\bridge_test.exe" "<Steam-Bibliothek>\steamapps\common\Assetto Corsa EVO\AssettoCorsaEVO.exe"
```

`bridge_test` spielt die cohtml-Seite mit derselben vtable nach. Es prüft:

* ob der IAT-Eintrag in der echten Spiel-exe gefunden wird
* Verbindung, Sub-Protokoll und `OnOpen`
* Rundlauf und Zustand mit lückenloser Sequenz
* 2 MB binär hin und zurück
* Schließen von beiden Seiten
* dass alle Rückrufe im Thread der Seite ankommen

Ergebnis hier: **alles grün**. Rundlauf etwa 8–30 ms inklusive Takt-Abfrage, 2 MB in etwa 17–30 ms.

Browser: `http://127.0.0.1:47811/test.html`. Dort laufen 60 Nachrichten/s ohne Verlust, der Rundlauf liegt unter 1 ms.
Mit `--frames <ordner> --fps 30` schickt der Server JPEGs binär, angezeigt per Blob-URL.

## Im Spiel testen

```powershell
.\tools\install-test.ps1 -HookLoader   # Spiel vorher beenden
node app\server.js
```

Danach AC EVO starten. Im HUD (und in den Menüs) erscheint unten links die Messtafel. Die native Seite protokolliert
nach `Dokumente\CorsaPlay\native.log`, Einstellungen stehen in `native.ini` daneben.

`-HookLoader` hängt eine Zeile an des Mod-Loaders `mod-loader.js` (Sicherung daneben). Das ist nur fürs Testen: Eigene
Seiten in die Spielpakete zu bringen, also `content.kspkg` zu patchen wie Mod-Loader es tut, ist ein eigener Schritt.

Entfernen: `.\tools\install-test.ps1 -Uninstall`

## Im Spiel bestätigt (13.12.2026)

* Die Umleitung greift: Der IAT-Eintrag zeigte vorher auf cohtml `+0x132150`, die leere Standardfassung.
* `intro.html`, `menu.html`, `singleplayer.html` und `hud.html` verbinden sich jeweils in unter 1 ms (`open=sync`, `deliver=pump`).
* Im HUD kommen **~60 Nachrichten/s, 0 verloren**. Rundlauf Seite → App → Seite: 12 ms im HUD (etwa ein Frame),
  18–33 ms in den Menüs. Zum Vergleich: Mod-Loader braucht bis zu 700 ms.
* Beim Seitenwechsel ruft cohtml `Terminate(1001)`; der Socket wird sauber freigegeben. Die vtable-Reihenfolge
  von `ISocketListener` stimmt also: kein Absturz, kein Hänger.
* Seit dem Fix nach dem ersten Test schickt `Terminate` auch einen Close-Frame (vorher meldete der Server 1006).

Noch offen: Blob-URLs in Gameface (Bilder). Falls das nicht geht, fällt das Skript automatisch auf data-URLs zurück
(siehe Tafel: „Bilder … (Blob)“). Zum Testen den Server mit `--frames <ordner>` starten.

## Telemetrie (Shared Memory)

`app/telemetry/acevo.js` liest `Local\acevo_pmf_physics`, `_graphics` und `_static` direkt aus Node (über `koffi`,
ohne eigenes Kompilieren). Läuft das Spiel, schickt der Server echte Werte mit 60 Hz, sonst Demo-Werte (`--demo` erzwingt sie).

* **Layout:** aus [kerb](https://docs.rs/crate/kerb/latest/source/src/ac_evo/structs.rs) (0.5.0) und
  [acevo-shared-memory](https://docs.rs/crate/acevo-shared-memory/latest/source/README.md) (0.2.0). Beide stimmen
  Feld für Feld überein. Die Offsets rechnet `telemetry/layout.js` nach C-Regeln aus. Ein Selbsttest prüft die
  acht Teilstrukturen gegen ihre festgeschriebenen Größen.
* **Live bestätigt mit AC EVO 0.10.1 (SM 1.0), 13.12.2026:** Tempo, Drehzahl, Gang, G-Kräfte und Sprit stimmen
  zwischen Physics- und Graphics-Seite überein. Die Texte weit hinten in der Graphics-Seite (Auto, Fahrer) werden
  richtig gelesen. Strecke und Version kommen aus der Static-Seite.
* **Rundendaten** (letzte/beste Zeit, Delta, Position) sind in den Daten noch nicht bestätigt, weil bisher nur
  im Free Roam gemessen wurde (dort alles 0). Zum Prüfen beim Hotlap: `node telemetry/laplog.js > laps.log`.
* **Gang:** `gear` (Physics) und `gearInt` (Graphics) zählen wie in AC1: 0 = R, 1 = N, 2 = 1. Gang. Der Server
  liefert `car.gear` schon umgerechnet: −1 = R, 0 = N.
* Ausprobieren: `node telemetry/acevo.js` (Selbsttest und einmal lesen) bzw. `--watch`.

## Musik (Windows Media Session)

`native/media/media_helper.cpp` → `corsaplay-media.exe`: übernommen aus CabPlay (`bridge/media.cpp`), hier als eigener
Prozess. Er schreibt JSON-Zeilen auf stdout und nimmt Befehle auf stdin. `app/media.js` startet ihn und schickt den
Seiten `{t:"media", …}` (Titel, Künstler, Position, Länge, spielt/pausiert) und einmal pro Titel `{t:"art", …}` (Cover).
Befehle der Seite: `{t:"media", cmd:"toggle"|"next"|"previous"|"play"|"pause"}`, im Client `CORSAPLAY_WS_API.media("next")`.
Spotify wird bevorzugt, sonst die aktuelle Sitzung; kein API-Key, kein Premium. Getestet mit der Spotify-App (Titel,
Cover, Titelwechsel). Die Befehle sind noch nicht live getestet.

## Radio (wie CabPlay)

`native/media/radio_player.cpp` → `corsaplay-radio.exe`: spielt einen Stream mit `Windows.Media.Playback.MediaPlayer`
(stdin: `play <url>`, `stop`, `vol <0..1>`, `gain <0..2>`, `car on|off`, `quit`; stdout: `{"t":"radio-player","s":"opening|buffering|playing|stopped|error"}`).
Der CommandManager ist aus, damit der Player nicht in der Windows-Mediensteuerung erscheint (dort bleibt Spotify).
`app/radio.js`: Senderlisten aus CabPlay (`app/main/radio.js`), wöchentlicher Abgleich mit radio-browser.info (Adresse,
Logo als PNG/JPG/WebP in `Dokumente\CorsaPlay\radio\logos`), ICY-Lauftext, Cover über die iTunes-Suche, dreimal neu
verbinden, Lautstärke quadratisch. Radio an → `media.command("pause")`; spielt die Musik, geht das Radio aus.
Nachrichten: `{t:"radio", …}`, `{t:"radio-stations", list}`; Befehle `{t:"radio", cmd:"play"|"stop"|"toggle"|"step"|"vol"}`.

**Klang wie im Auto** (Einstellung `radioCar`): `car on` spielt den Stream statt über den MediaPlayer über einen
`AudioGraph`: `MediaSourceAudioInputNode` → Equalizer (90 Hz und 9 kHz abgesenkt, 2,6 kHz etwas angehoben) und Hall
(12 % nass, 0,35 s) → Mono-`AudioSubmixNode` mit `AudioNodeEmitter` vorne/unten (Raumklang braucht Mono) → Ausgabe.
Öffnen mit 12 s Zeitlimit. `app/radio.js` schickt `gain` aus dem Tempo (bis +45 % bei 180 km/h).

## Musik-Helfer: Zufall, Wiederholen, Springen

`corsaplay-media.exe` meldet zusätzlich `shuffle` (0/1, -1 = kann der Player nicht), `repeat` (0 aus, 1 Titel, 2 Liste, -1) und `seek` (true, wenn der Player Springen erlaubt). Neue Befehle: `shuffle`, `repeat` (aus → Liste → Titel → aus) und `seek <ms>`. Alles über `GlobalSystemMediaTransportControlsSession`, also ohne Spotify-Konto. „Zuletzt gehört“ merkt sich das Display selbst (15 Titel, nur im Speicher).

Screenshots der Seitenleiste: `node tools/hud-shots.js docs/bilder/de de` (bzw. `docs/bilder/en en`), Demo-Server wie bei `tools/screenshots.js`.

## Songtexte (wie CabPlay)

`app/lyrics.js`: beim Titelwechsel LRCLIB (`/api/get` mit Album und Dauer, sonst `/api/search`), drei Versuche,
Cache 100 Titel. Nachricht `{t:"lyrics", key, synced:[[ms, zeile]], plain}` bzw. `loading`/`none`/`instrumental`/`error`;
`key` = `interpret|titel` klein. Mit `--demo-media` eigene Demo-Zeilen. Anzeige: Musik-App → „Songtext“
(`musicLyrics`/`paintLyrics` in der Display-App, aktuelle Zeile 300 ms voraus wie CabPlay).

## Updates

`app/updater.js`: `releases/latest` von Ku3rb1s/CorsaPlay eine Minute nach dem Start und alle 6 Stunden (nicht mit
`--demo` oder `--no-update`). Nur in der Installation (`unins000.exe` daneben) wird `CorsaPlay-Setup-<v>.exe` geladen und
gegen `SHA256SUMS.txt` (sonst den GitHub-Digest) geprüft. `{t:"update", cmd:"install"}` merkt die Installation vor; sie
startet, sobald die Telemetrie nicht mehr `acevo` meldet: PowerShell beendet CorsaPlay aus dem Installationsordner,
startet das Setup mit `/VERYSILENT /SUPPRESSMSGBOXES /NORESTART` und danach `CorsaPlay.exe`. Zum Release gehört deshalb
immer die `SHA256SUMS.txt` aus `tools\build-release.ps1`.

## Ressourcen-Hook (Display-Seiten)

`src/rtti.cpp` findet die vtable von `UiResourceHandler` (abgeleitet von `cohtml::IAsyncResourceHandler`) über MSVC-RTTI
am Klassennamen, ohne Spiel-Offsets (in 0.10.1 bei exe+0x34D5C08). `src/resource_hook.cpp` biegt Platz 1
(`OnResourceRequest`) um. Stufe 1 (im Spiel bestätigt, 13.12.2026): jede neue URL landet einmal in `native.log`;
alle Anfragen kommen über einen UI-Thread. Displays je Auto: `coui://content/cars/<auto>/displays/display[_2|_3].html`,
gemeinsam für alle Autos: `coui://content/cars/common_assets/displays/js/displays.js`.

Stufe 2 (`native.ini resources=inject`, Standard): Wichtig: die Antwort-Schnittstelle im Spiel (Gameface 1.61)
weicht von der Doku 3.3.1 ab. Aus dem Code von `UiResourceHandler::OnResourceRequest` gelesen: `Finish` liegt an
Platz 8 (nicht 9); `GetSpace` an Platz 1 ist im Spiel bestätigt (HTML kommt darüber). JS kommt über einen anderen
Platz (vermutlich vorkompiliert) und wird nicht angefasst. Für die Display-Seiten (`…/displays/*.html`) bekommt das
Spiel einen Stellvertreter der Antwort: er puffert `GetSpace`, legt die Seite bei `Finish` in
`Dokumente\CorsaPlay\dump\` ab, setzt direkt nach `<head>` einen Block ein und gibt alles an die echte Antwort weiter.
Der Block schreibt mit, welche `engine.on`-Ereignisse die Seite abonniert und bekommt (Falle auf `window.engine`),
und lädt `coui://uiresources/js/corsaplay-display.js` (Musik-Karte auf `display_2`, Eingaben ins Protokoll der App).
Alle anderen Plätze gehen unverändert an die echte Antwort; bei unbekannten Liefer-Plätzen wird durchgereicht.
Notbremse: `resources=log` oder `off` in `native.ini`.

## Display-App (live) und Bereich je Auto

`client/corsaplay-display.js` (im Mods-Ordner, vom Spiel bis zum Neustart zwischengespeichert) ist nur das Grundgerüst:
Verbindung, Takt per Timer (Display-Seiten haben kein `requestAnimationFrame`), Mitschrift von `data-mode`/`data-page`
(Display Page Cycle, im Spiel bestätigt: am Tacho gears → gmeter → odometer) und Eingaben (bisher keine: Maus/Touch
erreichen die Displays nicht). Den sichtbaren Teil (`client/display-app.js`) und die Einstellungen
(`client/display-config.json`) liefert der Server live; Änderungen gehen sofort ins Auto.

Bereich je Auto: `http://127.0.0.1:47811/setup.html`. Auto wählen, Bildschirm für CorsaPlay wählen, den blauen Rahmen
auf den freien Teil ziehen (z. B. beim AMG GT 63 ohne Klimaleiste unten). Raster und Rahmen erscheinen dabei live im Auto.
Gespeichert je Auto-Ordner unter `cars` in `display-config.json`.

## Nächste Schritte

* Eigene Display-Seite (CorsaPlay-Oberfläche) und ein Weg, sie ohne fremden Loader zu laden
* Video: binäre JPEG-Frames statt Base64-Textdateien; danach messen, ob Gameface 30–60 fps schafft

## Oberfläche im CabPlay-Stil (Display-App)

- Seitenleiste mit Uhr, Verbindung, Dock (Karte, Spotify/Musik, Fahrzeug, Runden) und Home-Taste (Raster in Apps, Quadrat auf Home).
- Apps: Dashboard (Karte + Fahrzeug- und Musik-Widget), Karte (Vollbild), Musik („Jetzt läuft“, Cover verwischt als
  Hintergrund wie CarPlay), Fahrzeug, Runden, Display aus (Uhr).
- Hintergrund: CabPlay „Blau“ aus `%APPDATA%\CabPlay\wallpapers\blue-light.webp` (Apple-Motiv, wird nicht mitgeliefert;
  einmal nach `Dokumente\CorsaPlay\wallpaper.jpg` umgewandelt), sonst Verlauf.
- Meldungen unten wie CabPlay: Titelwechsel, Runde beendet / neue Bestzeit, Sprit knapp.
- Zündung: Display-Modus `off` = schwarz, beim Einschalten kurz das Startlogo.
- Bedienung bis zur HUD-Leiste: `http://127.0.0.1:47811/preview.html` (Vorschau des Mitteldisplays + Knöpfe, steuert auch das Auto).
- Verwischtes Cover und Grundfarbe rechnet `corsaplay-media.exe` (24x24-PNG, Kastenunschärfe, Sättigung 1,5 wie CabPlay).

## Karte

- Vorläufig: lernt beim Fahren mit (`telemetry/trackmap.js`, `Dokumente\CorsaPlay\maps\<strecke>.json`), Position aus
  `carCoordinates[Index des Spielers]`, Fahrtrichtung aus der Bewegung. `mapMirror: true` je Auto in display-config.json spiegelt.
- Das Spiel hat eigene Kartenkacheln (HUD-Minimap): `coui://uiresources/content/tracks/<strecke>/generated/chart/roads_<stufe>_<x>_<y>.texture`
  (Stufe 0 am feinsten). Der Ressourcen-Hook setzt das Skript jetzt auch in `hud.html` ein; die Display-App schreibt dort
  Ereignisse, Datenmodelle und die Kachel-Elemente der Minimap ins Log, um die Umrechnung Welt → Kachel zu finden.
  `Dokumente\CorsaPlay\pos.log` hält dazu die Position mit Uhrzeit fest (Abgleich mit den Kachel-Anfragen im native.log).

## Display-Formate

Die Oberfläche richtet sich nach dem Seitenverhältnis des eingestellten Bereichs:
- quer (bis ca. 2,4:1): Leiste links wie CabPlay, Dashboard Karte links + zwei Widgets rechts
- sehr breit (32:9-Leisten): Dashboard in drei Spalten, Musik-Widget flach (Cover links), Runden nebeneinander
- hochkant (Höhe > 1,1 × Breite): Leiste unten wie CabPlay „sidebar-bottom“, Einheit nach der Breite, Inhalte gestapelt
Test im Browser: `preview.html` hat Knöpfe für AMG, 16:9, 21:9, 32:9, 4:3, 1:1, 3:4, 9:16
(`?w=..&h=..` = ganze Seite in dem Format als Bereich; im Spiel ohne Wirkung).

## Seitenleiste im Spiel (HUD)

Läuft in `hud.html` (wird vom Resource-Hook mitgeladen). Maus an den rechten Bildschirmrand → Leiste klappt auf
(heller Griff in der Mitte zeigt, wo sie ist). Inhalt im CabPlay-Einstellungsstil:
- Apps fürs Auto-Display (Home, Karte, Musik/Spotify, Fahrzeug, Runden, Dashboard, Display aus)
- Jetzt läuft mit Zurück / Wiedergabe / Weiter
- Einstellungen fürs aktuelle Auto: Bildschirm (Display-Seite), Bereich Links/Oben/Breite/Höhe (±1 %), Ganze Seite,
  Karte spiegeln, Raster zum Einstellen; schreibt `display-config.json`, Displays übernehmen sofort
Vorschau im Browser: `preview.html?hud=1`. Im Spiel prüfen: Log zeigt „HUD-Leiste: Maus erkannt“ und „Eingabe click“.

## Kalender

App „Kalender“ wie CarPlay: Datum oben, heutige Termine als Pillen (nächster hervorgehoben), danach Morgen/Übermorgen.
Quellen, alles lokal: Feiertage in Deutschland und Adventssonntage (berechnet) sowie `.ics`-Dateien in
`Dokumente\CorsaPlay\kalender` (Export aus Google, Outlook oder Apple; einfache Termine, jährlich/wöchentlich).
Neue Dateien erscheinen spätestens nach einer Minute.

## Darstellung hell / dunkel

Wie CabPlay: `theme` in `display-config.json` (oder in der HUD-Leiste unter „Darstellung“):
`auto` = nach Uhrzeit (Spielzeit, dunkel 20–6 Uhr; ohne Spiel die PC-Uhr), `lights` = nach Scheinwerfer
(Abblendlicht an → dunkel), `light`, `dark`. Dunkel: dunkles Glas, weiße Schrift, CabPlay „Blau“ dunkel als Hintergrund,
dunkle Karte. Wechsel passiert live. Vorschau: Knöpfe „Hell“ / „Dunkel“ (`&theme=dark`).

## Fahrprogramm-Einblendung

Wechselt man im Spiel den Fahrmodus (Steuerung „Performance Mode Next/Previous“ bzw. „Performance Mode 1–10“), zeigt das
Auto-Display für 3,5 s eine Vollbild-Seite: Name des Modus (`performanceModeName` aus dem Shared Memory), alle Stufen
(`activePerformanceMode`) und die Fahrhilfen TC/ABS/ESC/MAP. Abschaltbar in der HUD-Leiste („Fahrprogramm einblenden“).
In der Demo wechselt der Modus alle 30 s. Im Spiel noch ungeprüft: ob `activePerformanceMode` bei 0 oder 1 beginnt.

## Karte / Navi

AC EVO liefert im Shared Memory nur die Position, keine Route und keine Ziele. Für die Eifel (Free Roam) liest CorsaPlay
deshalb beim Start die Spieldaten aus `content.kspkg`. Die Datei wird nur gelesen und nie verändert (`app/gamemap.js`):

- `content\tracks\eifel\traffic.roadcache`: das Straßennetz des KI-Verkehrs (1328 Straßen, ca. 375 km). Das Spiel hat je Fahrtrichtung eine eigene Linie. CorsaPlay fasst die Paare zu einer Mittellinie zusammen. Dazu kommen die Kreuzungsverbindungen (Abbiegespuren, je Kreuzung zusammengefasst) und Lückenschlüsse an Straßenenden ohne Anschluss (bis 40 m nach vorn, bis 55 m geradeaus).
- `...\area_1_poi\area_1_poi.scene`: 76 Ziele. Das sind Treffpunkte, Tankstellen, Garagen, Orte, Sehenswertes, Restaurants und Hotels.
- Das Ergebnis liegt zwischengespeichert in `Dokumente\CorsaPlay\maps\eifel-game.json`. Nach einem Spiel-Update
  (andere Größe oder anderes Datum der Paketdatei) wird es neu gebaut, in unter einer Sekunde.

**Kartenbild:** Als Hintergrund dienen die Kacheln der Ingame-Minimap (`generated\chart\background_0_X_Y` mit Wald, Feldern, Wasser und Gebäuden, sowie `roads_0_X_Y` mit allen Straßen inklusive Ortsstraßen, Feldwegen und Nordschleife). Sie sind BC1/BC3-komprimiert und in Seiten gespeichert. Eine Kachel deckt 512 m ab, Bildzeile 0 liegt bei der kleinsten z-Koordinate. Der Server dekodiert sie, färbt sie für Hell und Dunkel wie Apple Karten um und schickt die Kacheln bis 750 m ums Auto als PNG (ca. 60 KB) ans Display. Zwischengespeichert werden sie in `Dokumente\CorsaPlay\maps\tiles`. **Tempolimits aus dem Spiel:** Die Verkehrsschilder stehen in `content\tracks\eifel\road_signs.scene`. Diese Szene steckt in `eifel.scene` als Container bei (793,1 / 6107,9), die Verschiebung wird von dort gelesen. Die Ortsschilder (`type_9\<ort>`) stehen direkt in `eifel.scene`. Ausgewertet werden:
- Zeichen 274 Tempo 60/70/80
- „275-50“: im Spiel ein rot-weißes Tempo-50-Schild (Textur geprüft)
- die Aufhebungen 278 und 282
- Ortsschilder

Ein Schild gilt für die Fahrtrichtung, in der es rechts neben der Straße steht. Es zählt, wenn das Auto in dieser Richtung bis 25 m daran vorbeifährt. Am Ortsschild gilt in Schildrichtung 50 (Ortseingang), in Gegenrichtung 100 (Ortsausgang). Eine Aufhebung setzt im Ort auf 50, sonst auf 100. Der Server schickt `{t:"limit"}`, die Tempoblase zeigt das Limit als Schild und das Tempo rot ab 3 km/h darüber. Außerhalb der Eifel zeigt der Kreis weiter den Gang.

**CorsaPlay aus:** Schalter „CorsaPlay verwenden“ oben in der Seitenleiste (`off` in display-config.json, gilt für alle Autos). Aus heißt: Das Auto-Display zeigt wieder die Original-Anzeige des Spiels, die Seitenleiste bleibt.

Das Karten-Symbol folgt dem Kartenstil: Apple Karten (`a-maps`, `c-/d-amaps`) oder Google Maps (`b-maps`, `c-/d-maps`), Name „Karten“ bzw. „Google Maps“.

**Seitenleiste im Spiel:** drei Reiter wie ein iOS-Segment: Auto-Display (Schalter, Apps, Seiten, Jetzt läuft mit Fortschrittslinie), Navi (Ziel mit Restweg, Minuten und Ankunft, Beenden, Zielliste) und Einstellungen.

**Navi:** Entfernungen werden wie bei CabPlay gerundet (unter 300 m auf 10 m, bis 975 m auf 50 m, dann km mit Komma, ab 10 km ganze km). Unten in der ETA-Karte zeigt eine dünne Linie den gefahrenen Anteil der Route.

**Kalender:** Im Querformat links eine Tageskarte (Wochentag rot, große Uhr, Datum), rechts „Als Nächstes“.

**Tempo oben rechts wie CabPlay:** Apple: mit Tempolimit nur das Schild (weiß, roter Rand), ohne Tempo. Google: dunkle Pille mit Schild, Tempo und km/h. Ohne Limit (Rennstrecke): Pille mit Gang. Zu schnell (mehr als 3 km/h drüber) wird das Tempo orange.

**Nächstes Tempolimit:** Der Server rechnet es aus (`nextlimit`): ab 300 m vor dem Schild bis 15 m davor, nur wenn das Tempo sich ändert. Mit Route nach den Schildern entlang der Route (`signs` in der Routennachricht), ohne Route geradeaus in Fahrtrichtung (höchstens 15 m seitlich, Schild in Fahrtrichtung). Anzeige als kleine Pille unter dem Tempo mit silbernem Schild und Entfernung (auf 50 m gerundet), erscheint mit kurzer Bewegung. Spurempfehlungen gibt es nicht: Die Spieldaten enthalten keine Spuranzahl, nur die Abbiegewege an Kreuzungen.

**Kurvenhinweis auf der Strecke:** Im Dashboard steht er im Widget rechts oben (wie die Route), nicht als Banner in der Karte.

**Kartenfarbe:** eigene Einstellung (Wie Darstellung / Hell / Dunkel), unabhängig von der Darstellung des restlichen Displays.

**Helligkeit:** Regler 30–100 % und „Nachts dunkler“ (wie CabPlay: Spielzeit 20–6 Uhr oder Licht an, zusätzlich 0,28 dunkel bzw. 0,42 bei heller Darstellung). Umgesetzt als schwarze Schicht über dem Display, die Klicks durchlässt; das Spiel-Display selbst wird nicht heller.

**Brücken und Unterführungen:** `findBridges` sucht im Verkehrsnetz (`traffic.roadcache`, mit Höhe) Stellen, an denen sich Straßen von oben kreuzen, aber mehr als 4 m Höhe trennt (Eifel: 4 Stellen). Die Karte zeichnet dort ein Stück der oberen Straße obenauf. Das Navi verbindet die Ebenen nicht (geprüft: Routen gehen über die Auffahrten); der Routenstart nimmt die Straße in Fahrtrichtung, damit an Brücken nicht die andere Ebene gewählt wird.

**Nach Updates (`app/installcheck.js`):** beim Serverstart und alle 5 Minuten:
- eigene Dateien im mods-Ordner fehlen oder veraltet: neu kopieren
- Zeile im Mod-Loader nach einem Loader-Update weg: wieder eintragen (nur wenn vorher mit `-HookLoader` installiert, erkennbar an der Sicherung)
- `version.dll` fehlt oder ist fremd: Hinweis in der Seitenleiste (kopieren nur bei beendetem Spiel mit `install-test.ps1`)

Spieldaten: Ändert sich `content.kspkg` (Spielupdate), wird die Karte neu gelesen; scheitert das, nutzt CorsaPlay die letzte gute Karte und zeigt den Hinweis in der Seitenleiste. Warnungen im Protokoll bei ungewöhnlich wenigen Straßen, Zielen oder Schildern.

**Video-Probe:** Beim Spielstart schreibt das Display ins Protokoll, ob es Video abspielen kann und welche Formate (`Video-Probe: …`), als Grundlage für eine Video-App.

**Start im Spiel:** Kommt der Code, bevor die Display-Seite ihren `<body>` hat, wartet die App kurz und fordert den Code neu an. Fehlen beim Start die Daten (Symbole, Karte, Navi, Tempolimit), weil sie vor der App ankamen, fordert sie sie mit `{t:"display-state"}` neu an. Sonst zeigte das Display Ersatzsymbole und die Rennstrecken-Karte statt der Eifel-Karte.

**Ziel aus der Spielkarte (M):** Die Seitenleiste liest `ModelUIFreeRoamState.navigation` (state `OnRoute`, `destination_name` = POI-Kennung wie in unseren Spieldaten, Route als SVG in Weltkoordinaten). Bei Änderung schickt sie `{t:"game-nav"}`; der Server übernimmt das Ziel (freie Ziele: das vom Auto entfernte Ende der Spiel-Route) und beendet die Route, wenn das Spiel sie beendet.

**3D-Karte im Spiel:** Gameface kennt weder `perspective()` im transform noch die `perspective`-Eigenschaft (die Karte wurde nur gestaucht). Die Perspektive steht deshalb als `matrix3d(…, m34 = -1/Abstand, …)` vor dem `rotateX`.

**Andere Fahrzeuge** (Einstellungen → Karte, standardmäßig aus): aus `carCoordinates`/`_carIds` der Telemetrie (`state.others`), orange Punkte auf der Karte.

**Lenkradtaste** „Display Page Cycle“ wechselt die CorsaPlay-App nur noch, wenn in den Einstellungen „Taste wechselt App“ an ist (sie schaltet im Spiel auch den Tacho um).

**Seitenleiste ohne Flackern:** Beim Neuaufbau bleibt die alte Leiste 120 ms obenauf, bis die neue gezeichnet ist.

**Tempolimit:** Ein Schild gilt ab ~10 m davor (es steht oft 8-10 m neben der Fahrbahn); Anzeige und Vorschau prüfen die Richtung gleich streng (cos >= 0,64), ein Schild mit gleichem Tempo ändert nichts. Wechsel stehen als `[tempo] 70 (Schild bei x,z)` im Protokoll.

**Ziele auf der Karte:** Symbol nach Art im Kreis (Farben je Kartenstil, Google eigene Farben), Namen und Ortsnamen mit Rand in Kartenfarbe.

**Ankunftskarte:** Zeit, „Ankunft“, Minuten und km sind einzelne Elemente nebeneinander, weil Gameface Zeilen mit mehreren `<span>` umbricht.

**Kartenzoom** (Einstellungen → Karte → Zoom): Automatisch (nach Tempo: 30 km/h nah, ab ~130 km/h weit), Nah, Mittel, Weit. Umgesetzt als `scale()` auf der drehenden Kartenebene um das Auto; Schrift und Stecknadel werden gegenskaliert. Der Server schickt Kacheln bis 1100 m um das Auto.

**Routenlinie ab dem Auto:** Die Position wird auf die Route projiziert, gefahrene Abschnitte werden sofort ausgeblendet, der aktuelle Abschnitt beginnt am Auto (statt bis zur nächsten Neuberechnung alle 2 s hinterherzuhängen).

**Wenden:** Zeigt die Route an der Position nach hinten (Kartenansicht, Fahrtrichtung oben, cos < -0,5) und das 1,5 s lang, zeigt das Abbiege-Banner „Wenden · wenn möglich“ mit Wendepfeil.

**Abbiegepfeile:** Linienzüge aus gedrehten Balken mit runden Enden (Bogen statt Knick), Spitze aus Rahmen-Dreieck, automatisch mittig. Wenden über links, Kreisverkehr mit Ring, abgehenden Armen und Weg gegen den Uhrzeigersinn zur Ausfahrt.

**Kreisverkehre:** `findRoundabouts()` sucht Bögen mit festem Radius (8–35 m) um denselben Mittelpunkt. Echt ist ein Kreisel nur, wenn Straßenpunkte mindestens 15 von 24 Sektoren abdecken und mindestens 2 Arme abgehen. Die Route bekommt an der Einfahrt einen Hinweis `roundabout` mit Ausfahrt-Nummer (von rechts gezählt, Rechtsverkehr) und Armwinkeln. Die Eifel hat nur 1 solche Stelle.

**Seitenleiste aufgeräumt:**
- Home ist nicht mehr im App-Raster, es steckt schon in Apps/Dashboard/Widgets.
- Der Abschnitt heißt jetzt „Widgets“, „Fahrmodus zeigen“ steht unter Darstellung.
- Der Bildschirm-Bereich in Prozent (Links/Oben/Breite/Höhe, Ganze Seite, Raster) erscheint erst mit „Bereich anpassen“.

**Symbole Dunkel/Klar:** Auch das Dashboard-Symbol ist jetzt aus CabPlay gerendert (`d-dashboard`, `c-dashboard`). Runden und Kalender gibt es in CabPlay nicht, die bleiben gezeichnet (im Dunkel-Stil mit farbigem Symbol wie CabPlay).

**Hintergründe:** Wie in CabPlays GitHub-Version, ohne Apple-Bilder: Die Farbpaare (Blau, Lavendel, Rosé, Aqua, Grün, Gold, Silber, Mauve) zeichnet das Display als eigenen Verlauf hell/dunkel (Formel `soft()` aus CabPlay), dazu die reinen Verläufe. Der Server lädt und wandelt keine Bilder mehr.

**Leiste unten** wie CarPlay: links Home-Taste und Uhrzeit, in der Mitte die Apps, rechts Empfang und Netz. Das Home-Raster hat höchstens 5 Spalten, steht mittig und hat Abstände von höchstens einer Symbolbreite, also wie bei Leiste links/rechts.

**Griff am Rand** (Einstellungen → Darstellung): Aus heißt unsichtbar, die Leiste öffnet sich aber weiter, wenn die Maus an den Rand kommt.

**Routenübersicht** (Seitenleiste → Navi → Routenübersicht): `{t:"display-ui",cmd:"overview"}`. Der Server schickt die Straßen des ganzen Routen-Ausschnitts (vereinfacht, Punkte ab 25 m Abstand), das Display passt die Route ein, Norden oben, flach, ohne Kacheln, Auto als blauer Punkt, nur Ortsnamen. Endet die Route, endet die Übersicht.

**Kartenkacheln:** Das Display behält höchstens 60, wirft die entfernteste weg und meldet sie mit `{t:"tile-drop"}`, damit der Server sie wieder schickt (vorher Löcher in der Karte).

**Kartenstil** (Seitenleiste): „Apple Karten“ oder „Google Maps“, jeweils hell und dunkel. Die Farben für Kacheln, Route, Positionspfeil und Abbiege-Banner stammen aus CabPlay (`maplayers.js` STYLES und `drawTruck`). Freies Land ist Grundfarbe, nur Wald ist grün, Gebäude haben einen feinen Rand. Die Schalter „Karte leicht 3D“ und „Karte spiegeln“ stehen ebenfalls in der Seitenleiste.

**Abbiegehinweise** (wie CabPlay `01-route.js`): Der Server sucht auf der Route die Knoten, an denen eine andere Straße abgeht. Er fasst Knoten innerhalb von 35 m zusammen und vergleicht die Richtung 45 m vor und nach der Stelle: unter 28° kein Hinweis, bis 55° leicht, bis 130° abbiegen, bis 165° scharf, darüber wenden. Als „Richtung“ dient der erste Ort, an dem die Route innerhalb von 600 m vorbeiführt. Oben in der Karte (Dashboard und Vollbild) zeigt ein Banner Pfeil, Entfernung und Hinweis, bei Apple dunkel, bei Google grün. Ist die Abbiegung weiter als 2 km weg, steht dort „geradeaus“. Folgt die nächste Abbiegung innerhalb von 400 m, erscheint die Lasche „Dann“. Straßennamen hat das Spiel nicht. Im Dashboard (quer) steht der Hinweis wie in CarPlay/CabPlay nicht in der Karte, sondern rechts oben als Navi-Widget anstelle des Fahrzeug-Widgets, solange eine Route aktiv ist. Die Ankunft steht wie in CabPlay in einer eigenen Karte ohne Zielnamen: im Dashboard als Zeile über die ganze Breite, im Vollbild unten links (Apple: drei Spalten, Google: zwei Zeilen).

Das Ziel wählt man in der Ingame-Seitenleiste unter „NAVI · EIFEL“ (Art umschalten, Ziel antippen, „Beenden“).
Der Server rechnet die Route (A*, alle 2 s neu ab der aktuellen Position). Das Display zeigt:

- die Spielstraßen und die blaue Route mit Ziel-Stecknadel
- Orte und Ziele auf der Karte
- unten wie in CarPlay die Ankunftszeit, die Minuten und die Kilometer

**Abbiegehinweise gibt es bewusst nicht.** Ziele abseits des Verkehrsnetzes (z. B. an der Nordschleife) zeigen „Luftlinie“.
Auf Rennstrecken zeigt die Karte sofort den Streckenverlauf aus den Spieldaten (Ideallinie, siehe unten) und lernt beim Fahren dazu. Vorschau ohne Spiel: `node server.js --demo-eifel`.

## Kalender

Mit Ort (LOCATION), Countdown („in 25 Min.“) und 7 Tagen Vorschau.

## Seitenleiste, Hintergrund, Widgets (Einstellungen in der HUD-Leiste)

- **Dock wie CarPlay/CabPlay:** oben die Navi-App, dann Audio, darunter die zwei zuletzt benutzten anderen Apps. Eine neu
  geöffnete App ersetzt die länger nicht benutzte der beiden, Apps behalten ihren Platz.
- **Display Page Cycle:** Die Taste schaltet im Spiel nur die Seiten am Tacho (`display.html`), nicht am Mitteldisplay. Jede Display-Seite meldet deshalb einen Seitenwechsel bei gleichem Fahrmodus an den Server. Der schickt „nächste App“ an CorsaPlay (600 ms entprellt).
- **Dashboard und Widgets** sind Seiten (wie Wischen in CarPlay): „Display Page Cycle“ am Lenkrad bzw. in der HUD-Leiste
  „Apps / Dashboard / Widgets“. Im App-Raster stehen sie nicht mehr.
- **Seitenleiste:** Automatisch (hochkant unten, sonst links), Links, Rechts, Unten (`sidebar` in display-config.json).
- **Hintergrund:** CabPlays Verläufe hell/dunkel (Fluss, Polarlicht, Ozean, Abendrot, Düne, Wald, Graphit, Nacht, Morgen) (`wallpaper`).
- **Widget-Seite:** zwei Glas-Widgets, je wählbar: Uhr, Tank, Runde & Sektoren, Termine, Jetzt läuft (`widgetL`, `widgetR`).
  Sektoren misst CorsaPlay selbst bei 1/3 und 2/3 der Runde (das Spiel liefert keine): lila = beste, grün = schneller als
  die letzte Runde, gelb = langsamer.
- Die HUD-Leiste lässt sich mit dem Mausrad scrollen.
- **Symbole:** Farbig, Dunkel (farbiges Symbol auf Schwarz) oder Klar (Glas), wie CabPlay und unabhängig von Hell/Dunkel
  (`iconStyle`). Vorschau: `preview.html?...&icons=dark`.
- **Widget-Seite** ohne Kästen: die Widgets stehen wie in CarPlay direkt auf dem Hintergrund.


## Neu: Tempolimit, Übersicht, Bordcomputer, Favoriten, Strecken, Setup, Touch

- **Tempolimits:** Schilder bis 70 m neben der Straße werden jetzt auf die nächste Straße gesetzt (vorher fielen sie weg).
  **Warnton bei zu schnell** (Einstellungen → Karte, aus ab Werk): mehr als 5 km/h über dem Limit für 1,5 s → kurzer Ton,
  erst wieder nach dem Abbremsen oder bei einem neuen Limit. Gameface spielt WAV-Daten-URLs, im Spiel bestätigt.
- **Routenübersicht:** Karte zeigt die ganze Route genordet, oben eine Karte mit Ziel, Restzeit, Strecke und Ankunft.
  HUD-Leiste → Navi → „Routenübersicht“.
- **Fahrzeug-App:** Bordcomputer mit Reichweite, Verbrauch Ø (l/100 km), Strecke, Wasser · Öl, Öldruck, Gesamt-km.
- **Leistung:** das Auto-Display schreibt alle 30 s „[leistung] App: Elemente, Malen Ø/Spitze“ ins Protokoll. Gemessen:
  Karte rund 1300 Elemente, Ø 2,6 ms, Spitze 6 ms je Bild.
- **Navi in der HUD-Leiste:** „Tankstelle in der Nähe“ (kürzeste Fahrstrecke unter den 5 nächsten), Favoriten (★ an jedem
  Ziel, bis 8, `navFavs`) und die letzten Ziele (`navRecent`).
- **Andere Strecken:** Straßendaten (traffic.roadcache) und Ziele gibt es im Spiel nur für die Eifel; Straßen-Navi bleibt
  deshalb Eifel. Für alle Rennstrecken liest der Server die Ideallinien (`layouts\*.ideal_line.aisplinedata`, nur lesen)
  und gibt damit die Strecken-Karte vor, solange noch kaum aufgezeichnet ist. Zwischenspeicher:
  `Dokumente\CorsaPlay\maps\ideal-lines.json` (neu bei jedem Spiel-Update).
- **Setup:** `tools\CorsaPlay-Setup.ps1` prüft Node.js, holt die Pakete, bindet CorsaPlay ins Spiel ein (install-test.ps1,
  mit Mod-Loader auch die Loader-Zeile), legt „Start CorsaPlay server.cmd“ an und richtet auf Wunsch den **Autostart** ein
  (Verknüpfung im Autostart-Ordner → `tools\corsaplay-autostart.ps1`: startet den Server, sobald AC EVO läuft, und
  beendet ihn danach; Protokoll `Dokumente\CorsaPlay\server.log`). `-Uninstall` nimmt alles zurück.
- **Update-Prüfung:** alle 5 Min. Einbindung prüfen/reparieren (wie bisher) und neu: ändert sich content.kspkg während
  der Server läuft, werden Karte, Ziele, Schilder und Ideallinien neu gelesen.
- **Touch per Maus:** Maus und Touch erreichen das 3D-Display im Auto nicht, die HUD-Ebene aber schon. Deshalb:
  Einstellungen → „Touch per Maus“ → „Einmessen“ → in Cockpit-Sicht die vier blauen Kreuze im Auto-Display anklicken
  (etwas innen statt der Ecken, die Ecken werden hochgerechnet), dann das Kreuz in der Mitte (Rechtsklick = ohne Mitte).
  „Mitte nachjustieren“ verschiebt eine vorhandene Einmessung mit einem Klick (z. B. nach anderer Sitzposition). Danach rechnet die HUD-Leiste jeden Klick auf das Display über eine
  Projektion in die Stelle auf dem Display um (`{t:"display-ui",cmd:"tap",u,v}`) und das Display löst das getroffene
  Element aus (App-Symbole, Dock, Home, Musik-Tasten; Dashboard-Kacheln → Karte/Fahrzeug/Musik; Widgets → passende App; Abbiege-Banner oder Ankunftskarte → Routenübersicht, Übersichtskarte → zurück; Display aus → Tippen weckt). Seiten wie CabPlay/CarPlay: **Widgets | Dashboard | Apps** mit Seitenpunkten unten (auf Widgets/Dashboard nach 3 s
  ausgeblendet); waagerecht ziehen oder Mausrad blättert zwischen diesen drei, die Seite gleitet herein. Mausrad über
  der Karte zoomt (60 s, dann wieder der eingestellte Zoom). **Eigener Zeiger:** das Spiel blendet den Windows-Zeiger aus,
  deshalb zeigen HUD-Ebene und Auto-Display einen Punkt, und das Ziel unter dem Zeiger bekommt einen blauen Rahmen
  (`{cmd:"hover",u,v}` ~20/s, nach 2,5 s ohne Bewegung weg; abschaltbar: „Zeiger anzeigen“). Gespeichert je Auto (`cars.<auto>.touch`). Gilt für die
  eingemessene Kopfposition; Kopfbewegung verschiebt das Bild etwas. Ab Werk aus.
- **Sprache** (Einstellungen → Darstellung → Sprache: Deutsch/English): Auto-Display und Seitenleiste. Deutsch ist der Grundtext im Code; `tr()` in `display-app.js` übersetzt über die Tabelle `TR_EN` plus feste Muster (Kurven, Runden, Einheiten, Datum, Ortsnamen vom Server). Songtitel und Streckennamen bleiben unberührt. Vorschau ohne Umstellen: `preview.html?lang=en`. Die Einrichtungsseite `setup.html` ist noch deutsch.
- **Kurvenhinweise** (Einstellungen → Karte, ab Werk an): auf Rennstrecken die Hinweise „Leicht links“, „Haarnadel rechts“ usw. im Karten-Banner bzw. in der Dashboard-Kachel. Aus: auf dem Dashboard steht dort die Fahrzeug-Kachel (Gang, km/h, Tank, Drehzahl). Navi-Abbiegehinweise im Freien Fahren (Eifel) bleiben davon unberührt.
- **Runden-App mit Sektoren:** große Rundenzeit mit Delta, Fortschrittsbalken mit den Sektorgrenzen und drei Kacheln S1–S3. Die laufende Kachel ist blau und zählt mit. Fertige Sektoren färben sich wie im Rennsport: lila = bester Sektor, grün = schneller als die letzte Runde, gelb = langsamer, grau = Runde ungültig. Darunter steht der Abstand zum Bestsektor, oben rechts der Bestsektor. In der Liste kommt **Ideal** dazu (Summe der Bestsektoren). Das Spiel liefert keine Sektorzeiten: CorsaPlay misst sie selbst über die Rundenposition. Die Grenzen sind die Zeitlinien der Strecke aus den Spieldaten (sonst 1/3 und 2/3). Bestsektoren zählen nur aus gültigen Runden, die ab Start/Ziel gefahren wurden.
- **Sektoren & Bremspunkte** (Einstellungen → Karte, ab Werk aus): auf Rennstrecken zeichnet die Karte die Zeitlinien
  quer über die Strecke (Start/Ziel weiß, Sektorgrenzen gelb) und die Bremspunkte (rot). Aus den Spieldaten, nur gelesen:
  `containers\timelines*.scene` (je Linie 4 Eckpunkte) und `layouts\<layout>.trackcontrolpoints` (Steuerpunkte der KI,
  Markierung 2 = Bremspunkt; die Bedeutung ist aus der Lage geschlossen, z. B. Spa vor La Source und Bus Stop). Vorhanden:
  Bremspunkte für 37 von 40 Layouts, alle drei Sektorgrenzen für 22. Das Widget „Runde & Sektoren“ misst mit den echten
  Sektorgrenzen, wo es sie gibt (sonst wie bisher bei 1/3 und 2/3 der Runde).
- Strecken-Karte: bei dichten Strecken wird jeder n-te Punkt verbunden statt nach 420 Stücken abzuschneiden (vorher fehlte
  oft die Strecke vor dem Auto).
- Test ohne Spiel: `node server.js --port 47899 --demo --demo-track spa/layout_gp` (Demo-Auto fährt die Ideallinie),
  Vorschau `http://127.0.0.1:47899/preview.html`; die Vorschau verbindet sich mit dem Server, der sie liefert.

### Ambiente, Rechtslenker, Streckenkarte (v0.1.1)

- **Ambiente** (App `ambient`): `display-config.json` → `ambient` (`"#rrggbb"`, `"cover"`, `"off"`; fehlt der Schlüssel, steuert CorsaPlay nichts), global. Das Display selbst leuchtet nicht mehr (`paintAmbient()` leert nur die alten Schichten). „cover“ nimmt die Cover-Farbe (hsl) aus der `art`-Nachricht.
- **Innenbeleuchtung im Auto live** (`native/src/car_light.cpp`, eigene Umsetzung): Die DLL verbindet sich mit `ws://127.0.0.1:47811/carlight` (`native.ini car_light=`, `off` schaltet ab). Der Server (`carLightMsg()`) schickt `{"t":"carlight","on":true,"rgb":[r,g,b]}`, `{"on":false,"off":true}` (LEDs aus) oder `{"on":false}` (Konfigurator-Farbe), bei Verbindung, bei Änderung der Einstellungen und bei neuem Cover.
  - Gefunden wird ohne feste Adressen: vtable von `Material` über RTTI, `CBuffer::Upload` über ein eindeutiges Bytemuster, die Variablen über ihre Namen im Shader. Material: `+0x10` `std::wstring` Pfad (Dateiname enthält „LED“, z. B. `INT_ELEC_LED.material`), `+0x30` Shader, `+0x48` `vector<Var>` (0x28: `+0x10` Typ 5=float/6=float4, `+0x18` Offset, `+0x20` `CBuffer*`). Shader `+0x70` `vector<Desc>` (0x60, `+0` Name), gleiche Reihenfolge.
  - Je Ebene `<Base|Red|Green|Blue>_EmissiveColor` (linear) und `_EmissiveIntensity`; gefärbt werden nur Ebenen, die vom Konfigurator her leuchten. Farbe in die CPU-Kopie des CBuffers schreiben, dann `CBuffer::Upload(cb)` (thread-sicher, Upload-Liste des Spiels mit Sperre). Die Werte vom Konfigurator werden gemerkt.
  - Suche: alle `MEM_PRIVATE`/`PAGE_READWRITE`-Bereiche (ohne WRITECOMBINE: Grafik-Speicher ist extrem langsam zu lesen) nach der Material-vtable, ~0,5 s bei 9 GB. Neu gesucht wird nur, wenn die gefärbten Puffer weg sind (anderes Auto); ohne Fund höchstens jede Minute. Alle Zugriffe in SEH. Die Leuchtstärke zu skalieren zeigte im Spiel keinen sichtbaren Unterschied, deshalb gibt es keine Stärke mehr.
- **Farbfeld:** waagerecht Farbton, senkrecht Sättigung (`hsv2hex`/`hex2hsv`). `tap()`-Handler bekommen die Position im Element (0..1).
- **Rechtslenker:** pro Auto `rhd: true`; ohne festes `sidebar` steht das Dock dann rechts (`SPOS`). Hochkant-Displays behalten die Leiste unten.
- **Streckenkarte:** Gibt es eine passende Ideallinie (`gamemap.idealLines()`, Cache `Dokumente\CorsaPlay\maps\ideal-lines.json`), setzt `trackMap.seed()` die Punkte komplett und `fixed=true`: es wird nichts mehr aufgezeichnet oder gespeichert. Ohne Treffer versucht der Server es alle 10 s erneut und zeichnet so lange auf.
- **Symbole:** `client/icons` (im Paket) zuerst, `Dokumente\CorsaPlay\icons` füllt nur Lücken. Klar-Symbole sind transparente weiße PNGs, die Glas-Kachel und der Glanz (`sheen()`) kommen aus CSS.
- **Sprache in der Leiste:** Ein Wechsel lädt die Seitenleiste neu (`code-only`), sonst blieben die Texte alt.

### Umbenennung evoplay → corsaplay
Skripte `corsaplay-ws.js` / `corsaplay-display.js`, WebSocket `/corsaplay` mit Sub-Protokoll `corsaplay.v1`, Loader-Zeile
`/*CORSAPLAY-WS*/`, Hilfsprogramm `corsaplay-media.exe`, Umgebungsvariable `CORSAPLAY_DATA_DIR`. Übergang: der Server nimmt
weiter `evoplay.v1` an, und solange im Spielordner die alte version.dll liegt, pflegt die Installationsprüfung die Skripte
zusätzlich unter den alten Namen; mit der neuen DLL (`tools\install-test.ps1` bei beendetem Spiel) verschwinden sie.
Der Projektordner heißt noch `evo-play-proto`.

## Zeichen im Spiel als PNG

Gameface (die Oberfläche im Spiel) zeigt **keine SVG-Bilder** (data-URLs), PNG aber schon (im Spiel bestätigt 13.12.: Leisten-Symbole, Plus/Minus, Zufall/Wiederholen fehlten). Deshalb:

- `tools/render-glyphs.js` rendert alle `CP_ICONS` in den benutzten Farben (#fff, #000, #1c1c1e, #ff6b6b, #0a84ff) als 96-px-PNG nach `client/glyphs/`. Nach jeder Änderung an `CP_ICONS` neu laufen lassen.
- Der Server schickt sie mit den App-Symbolen (`icons`, Schlüssel `g:<name>_<farbe>`), `cpSvg()` nimmt das PNG, sonst das SVG.
- Der Auto-Pfeil der Karte (`puck`) und der Ladeblitz sind aus Kästchen und Rand-Dreiecken gebaut.

## Einmessen abbrechen

Esc, Fokusverlust des Fensters und 60 s ohne Klick brechen das Einmessen ab. Der Server merkt sich, welche Leiste einmisst, und nimmt das Ziel auf dem Display weg, wenn diese Verbindung abbricht; eine neu startende Leiste schickt ebenfalls `calib -1`.
