<div align="center">

<img src="docs/bilder/icon.png" width="112" alt="CorsaPlay">

# CorsaPlay

**CarPlay für deinen Rennwagen.**<br>
Eine CarPlay-artige Oberfläche für das Mitteldisplay im Cockpit von **Assetto Corsa EVO**: Karte und Navi, Rundenzeiten mit Sektoren, Musik, Fahrzeugdaten und Kalender, direkt auf dem Display im Auto.

[![Version](https://img.shields.io/badge/Version-v0.5.0-ff3b30)](../../releases/latest)
![Windows 10/11](https://img.shields.io/badge/Windows-10%20%7C%2011-1f6feb)
![Assetto Corsa EVO](https://img.shields.io/badge/Spiel-Assetto%20Corsa%20EVO-34c759)
[![Open Source: MIT](https://img.shields.io/badge/Open%20Source-MIT-ff9f0a)](LICENSE)
[![GitHub Sterne](https://img.shields.io/github/stars/Ku3rb1s/CorsaPlay?style=flat&color=ffd60a&label=Sterne)](../../stargazers)

### [⬇&nbsp; CorsaPlay herunterladen](../../releases/latest)

[English](README.md) · Deutsch · [Anleitung](docs/ANLEITUNG.md) · [Häufige Fragen](docs/FAQ.de.md) · [Änderungen](CHANGELOG.md) · [Mitmachen](CONTRIBUTING.md)

**Kostenlos und Open Source.** Kein Konto, keine Werbung, keine Telemetrie: Alles läuft auf deinem PC, und jede Zeile Code steht hier.

<img src="docs/bilder/de/dashboard-dark.png" alt="CorsaPlay-Dashboard: Karte, Fahrzeugdaten und Musik" width="900"><br><sub>Das Dashboard: Karte mit Tempolimit, Gang, Tempo und Tank, dazu was gerade läuft</sub>

</div>

> **Inoffizielles Fan-Projekt.** Keine Verbindung zu Kunos Simulazioni, 505 Games oder Apple. Funktioniert im Einzelspieler und online (siehe [FAQ](docs/FAQ.de.md#kann-ich-corsaplay-online-nutzen)).

## Was du bekommst

🗺️ **Karte und Navi**: im freien Fahren (Eifel) eine echte Straßenkarte aus deinem Spiel, mit Abbiegehinweisen, Tempolimits, Tankstellen und Treffpunkten als Ziel. Auf Rennstrecken die Streckenkarte mit Ideallinie, Kurvenhinweisen, Sektorlinien und Bremspunkten.

🌐 **Auch online**: CorsaPlay läuft auch auf Multiplayer-Servern. Andere Fahrer (und KI-Autos) erscheinen als Punkte auf der Karte; einschalten unter Einstellungen → Karte → Andere Fahrzeuge.

⏱️ **Rundenzeiten mit Sektoren**: große Rundenzeit mit Delta, Fortschritt auf der Runde und drei Sektor-Kacheln wie im Rennsport: lila für deine Bestzeit, grün für schneller als die letzte Runde, gelb für langsamer. Dazu deine Idealrunde aus den besten Sektoren.

🎵 **Musik**: was auf deinem PC läuft (Spotify, Apple Music, Browser und mehr), mit Cover, Fortschritt und Tasten, dazu der **Songtext** mitlaufend wie bei Apple Music (von LRCLIB), **Zuletzt gehört**, Zufall/Wiederholen und Springen per Tipp auf den Fortschritt.

📻 **Radio**: über 100 Sender (Deutschland, UK, USA, I LOVE RADIO) mit dem Titel aus dem Stream und dem passenden Cover. Ein laufender Sender erscheint im Dashboard wie ein Song, mit Logo oder Cover und LIVE, und die App **Jetzt läuft** springt direkt zu dem, was gerade spielt. Radio und Musik laufen nie gleichzeitig. Auf Wunsch mit **Klang wie im Auto**: wie aus den Autolautsprechern, von vorne aus dem Armaturenbrett und mit dem Tempo lauter.

🚗 **Fahrzeug**: Gang, Tempo, Drehzahl, Tank und Reichweite, Temperaturen, Reifen, das Fahrprogramm mit TC, ABS und ESC. Metrisch oder imperial (mph, Meilen, °F, Gallonen).

⚙️ **Einstellungen-App**: alles direkt im Display wie beim iPhone, dieselben Einstellungen übersichtlich gruppiert auch in der Seitenleiste im Spiel: Sprache, Einheiten, Hell und Dunkel, Helligkeit, Symbole, Widgets, Karte und Softwareupdate.

🔄 **Automatische Updates**: CorsaPlay sucht auf GitHub nach neuen Versionen, prüft den Installer (SHA-256) und installiert ihn still, nachdem du AC EVO beendet hast.

📅 **Kalender**: Datum, Feiertage und eigene Termine aus einer `.ics`-Datei.

💡 **Ambiente**: färbt die LED-Innenbeleuchtung des Autos live beim Fahren: Voreinstellungen, Farbfeld, RGB-Code oder passend zum Cover.

✨ **Sieht aus wie CarPlay**: Dock, Home-Bildschirm, Dashboard und eine Widget-Seite zum Wischen, hell und dunkel, Symbole im Stil Standard, Dunkel oder Klar (mit Vorschau wählbar), Apps per Ziehen anordnen, Seitenpunkte und weiche Übergänge, eine Statusleiste mit Handy-Akku (lädt oder wird leerer) und 5G/LTE, dazu wahlweise das Apple-Music- oder Spotify-Symbol. Deutsch und Englisch. Bei Rechtslenkern wandert das Dock nach rechts.

🖱️ **Touch per Maus**: einmal einmessen und direkt aufs Display im Cockpit klicken. Wischen durch Ziehen, Karte zoomen mit dem Mausrad.

🧩 **Passt in jedes Auto**: CorsaPlay findet das Display des Autos und merkt sich den Bereich je Auto; breite, quadratische und hochkante Displays gehen alle.

## In 3 Schritten fertig

1. **[Herunterladen](../../releases/latest)**: `CorsaPlay-Setup-….exe` starten (AC EVO vorher beenden). Keine Adminrechte nötig.
2. **„Ins Spiel einbinden“** angehakt lassen. Das Setup legt eine kleine `version.dll` in den Spielordner und zwei Skripte in deinen mods-Ordner. Die Spieldateien selbst werden nie verändert.
3. **AC EVO starten** und einsteigen. CorsaPlay erscheint auf dem Mitteldisplay. Maus an den rechten Bildschirmrand: Seitenleiste mit allen Einstellungen.

Danach sitzt CorsaPlay als Symbol neben der Uhr und startet von selbst, wenn AC EVO läuft. Alles Weitere in der **[Anleitung](docs/ANLEITUNG.md)**.

## Im Spiel

Echte Screenshots aus AC EVO (Mercedes-AMG GT 63, freies Fahren in der Eifel):

![CorsaPlay im Auto: Dashboard mit Karte und Musik](docs/bilder/ingame/dashboard.jpg)

| | |
|---|---|
| ![Karte im Auto](docs/bilder/ingame/map.jpg) | ![Musik im Auto](docs/bilder/ingame/music.jpg) |
| Karte mit Navi | Musik vom PC |
| ![Fahrzeug im Auto](docs/bilder/ingame/car.jpg) | ![Ambiente im Auto](docs/bilder/ingame/ambient.jpg) |
| Fahrzeugdaten | Ambientebeleuchtung |
| ![Widgets im Auto](docs/bilder/ingame/widgets.jpg) | ![Display aus im Auto](docs/bilder/ingame/standby.jpg) |
| Widgets | Display aus: Uhr |

CorsaPlay passt sich an das Display jedes Autos an, vom Breitbild bis zum kleinen Mittel-Display:

| | | |
|---|---|---|
| ![CorsaPlay im Mercedes](docs/bilder/ingame/car-mercedes.jpg) | ![CorsaPlay im Porsche 911 GT3 RS](docs/bilder/ingame/car-porsche.jpg) | ![CorsaPlay im BMW M2](docs/bilder/ingame/car-bmw.jpg) |
| Mercedes | Porsche 911 GT3 RS | BMW M2 |

## Screenshots

| | |
|---|---|
| ![Karte mit Navi in der Eifel](docs/bilder/de/map.png) | ![Rundenzeiten mit Sektoren](docs/bilder/de/laps.png) |
| Navi in der Eifel mit Ankunft und Fortschritt | Rundenzeiten: laufender Sektor, Bestsektoren, Idealrunde |
| ![Home-Bildschirm](docs/bilder/de/home.png) | ![Widgets](docs/bilder/de/widgets.png) |
| Home-Bildschirm mit allen Apps | Widget-Seite links vom Dashboard |
| ![Musik](docs/bilder/de/music.png) | ![Fahrzeug](docs/bilder/de/car.png) |
| Musik vom PC | Fahrzeugdaten und Bordcomputer |
| ![Dashboard hell](docs/bilder/de/dashboard-light.png) | ![Kalender](docs/bilder/de/calendar.png) |
| Helle Darstellung | Kalender mit Feiertagen und eigenen Terminen |
| ![Radio](docs/bilder/de/radio.png) | ![Einstellungen](docs/bilder/de/settings.png) |
| Radio mit über 100 Sendern | Einstellungen-App im Display |
| ![Streckenkarte](docs/bilder/de/track.png) | ![Ambiente](docs/bilder/de/ambient.png) |
| Streckenkarte aus der Ideallinie des Spiels | Innenbeleuchtung in deiner Farbe |
| ![Dunkle Symbole](docs/bilder/de/icons-dark.png) | ![Klare Symbole](docs/bilder/de/icons-clear.png) |
| Dunkle Symbole | Klare Glas-Symbole |

### Die Leiste im Spiel

Maus an den rechten Bildschirmrand: alle Einstellungen, Apps und Ziele, ohne das Auto zu verlassen.

| | | |
|---|---|---|
| ![Leiste: Start](docs/bilder/de/hud-car.png) | ![Leiste: Navi](docs/bilder/de/hud-nav.png) | ![Leiste: Einstellungen](docs/bilder/de/hud-settings.png) |

<p align="center"><img src="docs/bilder/de/ultrawide.png" alt="CorsaPlay auf einem Breitbild-Display" width="900"><br><sub>Breite Displays bekommen mehr Platz: Karte, Fahrzeug und Musik nebeneinander</sub></p>

## Open Source

CorsaPlay ist **kostenlos und Open Source** unter der [MIT-Lizenz](LICENSE): nutzen, ändern, weitergeben. Alles, was auf deinem PC läuft, steht in diesem Repository, nichts ist versteckt und nichts wird irgendwohin geschickt:

| Ordner | Inhalt |
|---|---|
| `app/` | Lokaler Server (Node.js): Telemetrie aus dem Shared Memory von AC EVO, Karte und Navi aus deinen Spieldateien, Musik, Kalender |
| `client/` | Die Display-App, die in der Oberfläche des Spiels läuft, die Seitenleiste, Vorschauseiten |
| `native/` | `version.dll` (lädt die Display-App in die Seiten des Spiels), die Helfer für Musik und Radio und `CorsaPlay.exe` (Symbol neben der Uhr), C++ |
| `installer/` | Inno-Setup-Skript für `CorsaPlay-Setup.exe` |
| `tools/` | Installationsskripte, Release-Build, Screenshots |

Selbst bauen: Visual Studio 2022 (C++-Desktop), CMake, Node.js 20+. Dann `native\build.ps1`, `cd app && npm install`, `node server.js --demo` und `http://127.0.0.1:47811/preview.html` öffnen. `tools\build-release.ps1` baut das ZIP und mit Inno Setup das Installationsprogramm. Mehr in den [Entwickler-Notizen](docs/ENTWICKLER.md).

Beiträge sind willkommen: Fehlerberichte, Display-Bereiche für Autos, Übersetzungen, Code. Siehe [CONTRIBUTING.md](CONTRIBUTING.md). Wenn dir CorsaPlay gefällt, hilft ein ⭐ anderen, es zu finden.

## Danke

- App-Symbole aus [CabPlay](https://github.com/Ku3rb1s/CabPlay). Markennamen wie Spotify oder Apple Karten beschreiben nur, wofür ein Symbol steht.
- Schrift: [Inter](https://rsms.me/inter/) von Rasmus Andersson, SIL Open Font License (`client/Inter-OFL.txt`).
- Das Installationsprogramm liefert [Node.js](https://nodejs.org) mit (MIT).
- Demo-Cover, App-Symbol und der gesamte Code: CorsaPlay contributors, MIT.

Assetto Corsa EVO ist eine Marke der jeweiligen Inhaber. CorsaPlay liest Spieldaten nur auf deinem PC und gibt sie nie weiter.
