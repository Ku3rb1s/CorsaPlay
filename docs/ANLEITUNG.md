# CorsaPlay-Anleitung

[English](GUIDE.md) · Deutsch · [FAQ](FAQ.de.md) · [Zur Startseite](../README.de.md)

## Inhalt

1. [Installieren](#1-installieren)
2. [Erste Fahrt](#2-erste-fahrt)
3. [Die Seitenleiste](#3-die-seitenleiste)
4. [Display deines Autos einstellen](#4-display-deines-autos-einstellen)
5. [Touch per Maus](#5-touch-per-maus)
6. [Navi (Eifel)](#6-navi-eifel)
7. [Rennstrecken und Rundenzeiten](#7-rennstrecken-und-rundenzeiten)
8. [Ambiente und Symbol-Stile](#8-ambiente-und-symbol-stile)
9. [Musik](#9-musik)
10. [Kalender](#10-kalender)
11. [Bordcomputer, Wetter und Mitteilungen](#11-bordcomputer-wetter-und-mitteilungen)
12. [Das CorsaPlay-Fenster und das Symbol neben der Uhr](#12-das-corsaplay-fenster-und-das-symbol-neben-der-uhr)
13. [Updates und Deinstallieren](#13-updates-und-deinstallieren)

## 1. Installieren

**Du brauchst:** Windows 10 oder 11 (64 Bit) und Assetto Corsa EVO über Steam. Sonst nichts, Node.js ist dabei.

1. AC EVO beenden.
2. `CorsaPlay-Setup-<Version>.exe` von den [Releases](../../../releases/latest) laden und starten. Keine Adminrechte nötig; CorsaPlay landet in `%LOCALAPPDATA%\Programs\CorsaPlay`.
3. Optionen:
   - **CorsaPlay ins Spiel einbinden** (empfohlen): kopiert `version.dll` in den AC-EVO-Ordner und zwei Skripte samt Schrift nach `Gespeicherte Spiele\ACE\mods\uiresources`.
   - **Mit AC EVO starten** (Standard): Startest du das Spiel, startet CorsaPlay von selbst mit, und nach dem Spiel beendet es sich wieder ganz. Du musst nichts weiter tun.
   - **Mit Windows starten**: CorsaPlay wartet unauffällig neben der Uhr und startet seinen Server, sobald AC EVO läuft.
   - **Verknüpfung auf dem Desktop**.
4. Am Ende **CorsaPlay jetzt starten** anhaken.

**Ohne Installation:** `CorsaPlay-<Version>.zip` laden, in einen festen Ordner entpacken und `CorsaPlay.exe` doppelklicken. Beim ersten Start fragt es, ob es ins Spiel eingebunden werden soll.

Das Setup findet das Spiel über Steam. Liegt AC EVO an einem ungewöhnlichen Ort: in PowerShell `tools\install-test.ps1 -GameDir "D:\Spiele\Assetto Corsa EVO"` ausführen.

## 2. Erste Fahrt

AC EVO starten und in ein Auto mit Mitteldisplay steigen, Cockpit-Sicht. Auf dem Display erscheint kurz das Startlogo, dann das Dashboard:

![Dashboard](bilder/de/dashboard-dark.png)

- **Links:** das Dock mit Uhrzeit, Empfang und deinen Apps. Das Raster unten öffnet den Home-Bildschirm. Im Rechtslenker Seitenleiste → Einstellungen → **Bildschirm** → **Rechtslenker** einschalten (wird je Auto gemerkt), dann sitzt das Dock rechts auf der Fahrerseite. Hochkante Displays haben es unten.
- **Dashboard:** Karte, Fahrzeug-Kachel (Gang, Tempo, Tank, Drehzahl) und Musik.
- **Seiten:** vom Dashboard nach rechts wischen = **Widgets**, nach links = **Home-Bildschirm** mit allen Apps. Die Punkte unten zeigen, wo du bist.

| Home-Bildschirm | Widgets |
|---|---|
| ![Home](bilder/de/home.png) | ![Widgets](bilder/de/widgets.png) |

**Apps:** Karten, Musik, Radio, Jetzt läuft, Fahrzeug, Runden, Bordcomputer, Wetter, Kalender, Ambiente, Display aus (dunkel mit Uhr und Tank) und Einstellungen.

**Fahrzeug** hat oben einen Umschalter mit fünf Seiten:
- *Übersicht:* Fahren (Tempo, Gang, Drehzahl, Fahrmodus mit TC/ABS/ESC), Reifen & Bremsen (Auto von oben, Temperatur in Farbe, Druck, Bremse) und Motor & Sprit (Tank, Reichweite, Wasser, Öl, Öldruck, Verbrauch, Kilometerstand, Schaden).
- *Reifen:* je Rad Temperatur innen, Mitte und außen mit Sturz-Hinweis (innen 3 bis 12 °C wärmer = Sturz passt), Sturz in Grad, Druck, Profil und Verschmutzung.
- *Leistung:* PS und Drehmoment als Rundinstrumente mit Spitzenwert, dazu Ladedruck, Abgastemperatur, Wasser- und Kraftstoffdruck.
- *Elektronik:* TC, ABS, ESC, Motorkennfeld, Bremsbalance, Motorbremse, Turbo und Differenzialsperre (Last/Schub) mit ihren Stufen; „fest“ heißt, das Auto hat dafür keine Einstellung.
- *Service:* Restleben von Bremsbelägen und -scheiben vorne/hinten, Reifenprofil und Karosserie, oben der Zustand insgesamt („Alles in Ordnung“ oder „Service bald fällig“).

## 3. Die Seitenleiste

Im Spiel die Maus an den **rechten Bildschirmrand** bewegen. Die CorsaPlay-Leiste gleitet über das Spiel (wahlweise links: Einstellungen › Bedienung › Leiste im Spiel), Maus weg schließt sie. Ein schmaler Griff am Rand zeigt, wo sie ist (abschaltbar). Auswahlen öffnen ein Aufklappmenü mit Häkchen wie bei iOS, unter „Jetzt läuft“ sitzen große Tasten. Vier Reiter:

| Start | Navi | Einstellungen |
|---|---|---|
| ![Leiste: Start](bilder/de/hud-car.png) | ![Leiste: Navi](bilder/de/hud-nav.png) | ![Leiste: Einstellungen](bilder/de/hud-settings.png) |


- **Start:** CorsaPlay für dieses Auto an/aus, ganz oben „Jetzt läuft“ (Musik oder Radio) mit großen Tasten, darunter die Apps, Widgets / Dashboard / Apps und der Status.
- **Navi:** Ziele in der Eifel (siehe [6](#6-navi-eifel)).
- **Einstellungen** (in kleinen Gruppen wie bei iOS):
  - *Allgemein:* Sprache (Deutsch/English, wechselt sofort), Einheiten (km/h · km oder mph · Meilen, auch °F, Gallonen, psi).
  - *Anzeige:* hell/dunkel (nach Uhrzeit, nach Scheinwerfer, hell, dunkel), Helligkeit, nachts dunkler, Hintergrund.
  - *Home-Bildschirm:* Symbole (farbig, dunkel, klar), Musik-Symbol (automatisch, Apple Music, Spotify), Seitenleiste, **Home-Bildschirm bearbeiten**.
  - *Statusleiste:* Handy-Akku und Mobilfunk wie CabPlay.
  - *Karte:* Stil, Farbe, Zoom, 3D, andere Fahrzeuge, Spiegeln.
  - *Fahrhilfen:* Warnton bei zu schnell, Kurvenhinweise, Sektoren & Bremspunkte, Fahrmodus-Wechsel (CorsaPlay-Seite, Spiel-Display oder Aus: bei „Spiel-Display“ blendet sich CorsaPlay beim Umschalten des Fahrmodus kurz aus und das echte Display des Autos zeigt den Modus, wie im echten Auto; gilt je Auto, z. B. Aus beim Porsche, dessen Tacho den Wechsel schon zeigt).
  - *Bildrate:* Einstellungen › Anzeige › Bildrate: Normal (10 Bilder/s, ab Werk), Hoch (30) oder Maximal (60). Höher wirkt flüssiger, kostet aber etwas Leistung.
  - *Widgets, Radio, Bedienung:* Widget links/rechts, Dashboard oben (Fahrzeug, Wetter, Termine, Uhr, Tank, Runde, Bordcomputer; mit Navi-Ziel immer die Abbiegehinweise), Leiste im Spiel rechts/links, Klang wie im Auto, Griff am Rand.
- **Einrichtung** (einmal pro Auto bzw. PC):
  - *Lenkrad:* die Taste „Display Page Cycle“ wechselt die CorsaPlay-App.
  - *Touch per Maus:* siehe [5](#5-touch-per-maus).
  - *Bildschirm · <Auto>:* Rechtslenker (Dock rechts), welche Display-Seite und welchen Bereich CorsaPlay in diesem Auto nutzt (siehe [4](#4-display-deines-autos-einstellen)).

## 4. Display deines Autos einstellen

Jedes Auto hat ein anderes Display. CorsaPlay merkt sich den Bereich **je Auto**:

1. Seitenleiste → Einstellungen → **Display** → **Bereich anpassen**.
2. Auf dem Auto-Display erscheint ein Raster. Links, oben, Breite und Höhe so einstellen, dass CorsaPlay den Bildschirm füllt, ohne die eigenen Tasten des Autos zu verdecken.
3. **Übernehmen.** Beim nächsten Mal mit diesem Auto nimmt CorsaPlay wieder diesen Bereich.

Breite Displays zeigen Karte, Fahrzeug und Musik nebeneinander, hochkante untereinander:

| Breitbild | Hochkant (Mercedes-AMG GT 63) |
|---|---|
| ![Breitbild](bilder/de/ultrawide.png) | ![Hochkant](bilder/de/amg-portrait.png) |

**Zündung:** Ist die Zündung aus, ist auch CorsaPlay aus (schwarz wie das Original-Display). Beim Starten erscheint kurz das CorsaPlay-Logo, danach die zuletzt benutzte App. Unter **Einstellungen › Anzeige › Startbild** lässt sich stattdessen das **Hersteller-Logo** wählen: das Startbild des Autos aus dem Spiel, wie im echten Auto.

**Neues Auto einrichten:** Bei einem Auto, das noch nie eingerichtet war, zeigt die Leiste auf **Start** die Karte „Neues Auto“. **Einrichten** führt in vier Schritten durch Display, Format (z. B. 8:3, mit Raster), Touch und Lenkrad. Später jederzeit unter **Einrichtung › Assistent**. Der Bereich lässt sich auch dort mit **Format** oder **Übernehmen von** (anderes Auto) einstellen; das eingemessene Touch passt sich beim Ändern des Bereichs selbst an.

## 5. Touch per Maus

Das Spiel gibt Mausklicks nicht an das 3D-Display im Auto weiter. CorsaPlay umgeht das: Du zeigst einmal, wo das Display ist, danach wirkt jeder Klick darauf wie ein Tippen.

1. Cockpit-Sicht, Kopf in der normalen Position.
2. Seitenleiste → Einstellungen → **Touch per Maus** → **Einmessen**.
3. Die vier blauen Kreuze im Auto-Display nacheinander anklicken, dann das Kreuz in der Mitte (Rechtsklick überspringt die Mitte).
4. Fertig. Jetzt gilt:
   - **Klick** = Tippen (Apps, Dock, Tasten, Musik, Kacheln).
   - **Seitlich ziehen** = Wischen zwischen Widgets, Dashboard und Home.
   - **Mausrad** über der Karte = Zoom, sonst = Seite wechseln.
   - Ein weißer Punkt zeigt den Zeiger, das Ziel darunter bekommt einen blauen Rahmen (abschaltbar: *Zeiger anzeigen*).

Bei anderer Sitzposition verschiebt **Mitte nachjustieren** die Einmessung mit einem Klick. Gespeichert wird je Auto.

## 6. Navi (Eifel)

Im freien Fahren in der Eifel baut CorsaPlay aus deinen Spieldateien eine Straßenkarte mit Tempolimits, Orten und Zielen.

![Navi](bilder/de/map.png)

- **Ziel wählen:** Seitenleiste → **Navi** → Art wählen (Tankstellen, Treffpunkte, Restaurants, Hotels, Orte, Sehenswertes …) und Ziel antippen. Oder ein Ziel in der Spielkarte (M) setzen: CorsaPlay übernimmt es.
- **Tankstelle in der Nähe** sucht die nächste nach Fahrstrecke.
- **Ziel direkt in der Karten-App suchen** wie in CarPlay:
  - *Apple Karten:* Links das Blatt mit **Suchen**, **Angepinnt** und **Zuletzt**. **Suchen** zeigt die Tastatur und die Arten (Tankstellen, Restaurants, Hotels, Treffpunkte, Garagen, Sehenswertes, Orte), sortiert nach Entfernung. Ein Ziel antippen zeigt Art und Entfernung (Luftlinie), die blaue Taste **Route** startet, der Stern pinnt es an. Ein Tipp auf die Karte blendet das Blatt aus. Die Lupe oben links erscheint wie die Kartentasten erst, wenn du auf die Karte tippst.
  - *Google Maps:* Ein Tipp auf die Karte zeigt oben links einen runden Such-Knopf; er öffnet die Seite mit Kacheln (Letzte Ziele, Angepinnt, Arten) und der Tastatur. Ein Ziel zeigt eine Vorschau mit grüner Taste **Starten**.
  - *Tastatur:* deutsches QWERTZ wie in CabPlay, die Treffer erscheinen beim Tippen. „tank“ findet zum Beispiel alle Tankstellen.
  - *Unterwegs:* Antippen der Ankunft-Karte zeigt **Routenübersicht** und **Route beenden**.
  - Das Blatt folgt Hell und Dunkel.
- **Favoriten:** der Stern neben jedem Ziel (bis zu 8). Die letzten Ziele stehen auch da.
- Unterwegs: oben Abbiegepfeil mit Entfernung, unten Ankunft, Minuten und Kilometer mit Fortschrittslinie. **Routenübersicht** zeigt die ganze Strecke.
- **Tempolimit** oben rechts, auf Wunsch mit Warnton bei zu schnell.

## 7. Rennstrecken und Rundenzeiten

Auf Rennstrecken zeigt die Karte die Strecke aus der Ideallinie des Spiels mit deiner Position und der Start-/Ziellinie. Was du selbst fährst (Boxengasse, Ausritte, Dreher), wird nicht als Strecke eingezeichnet. Nur auf Strecken ohne Ideallinie zeichnet CorsaPlay die Strecke beim Fahren auf.

![Streckenkarte in Spa](bilder/de/track.png)

- **Boxengasse** auf der Rennstrecken-Karte: schmale graue Spur neben der Strecke, aus den Spieldaten jedes Layouts. In der Boxengasse blendet CorsaPlay die Kurvenhinweise aus.
- **Kurvenhinweise** („Leicht links“, „Haarnadel rechts“ …) im Karten-Banner und auf dem Dashboard im Widget rechts oben. Ab Werk aus; einschalten unter Einstellungen → Karten → Rennstrecke.
- **Sektoren & Bremspunkte** (ab Werk aus): Sektorlinien quer über die Strecke in Gelb und die Bremspunkte in Rot.
- Bei hohem Tempo zoomt die Karte heraus, damit du mehr von der Strecke siehst.
- **Kartentasten** wie in CarPlay: bei Apple Karten ein Tipp auf die Karte zeigt rechts Ton, 2D/3D und Zoom (+ / −) für 8 Sekunden; bei Google Maps stehen die schwarzen Tasten immer rechts unten. **AUTO** schaltet zurück auf automatischen Zoom (blau = an): nach Tempo, und vor einer Abbiegung zoomt die Karte näher heran wie im echten Navi. Mit + / − zoomst du von Hand (1 Minute lang).

**Die Runden-App:**

![Runden](bilder/de/laps.png)

- Große Rundenzeit mit Delta zur Bestzeit, Fortschrittsbalken mit den Sektorgrenzen.
- **S1, S2, S3:** der laufende Sektor ist blau und zählt mit. Fertige Sektoren: **lila** = bester Sektor, **grün** = schneller als die letzte Runde, **gelb** = langsamer, **grau** = Runde ungültig. Darunter der Abstand zum Bestsektor.
- **Ideal (Bestsektoren):** die Summe deiner drei besten Sektoren.

AC EVO liefert selbst keine Sektorzeiten; CorsaPlay misst sie über deine Position auf der Runde, mit den Zeitlinien der Strecke, wo das Spiel sie hat (sonst in Dritteln). Bestsektoren zählen nur aus gültigen Runden ab Start/Ziel.

## 8. Ambiente und Symbol-Stile

**Ambiente** (App auf dem Home-Bildschirm) färbt die LED-Innenbeleuchtung des Autos, live beim Fahren, wie das Ambiente-Menü im echten Auto. Nach etwa einer halben Sekunde leuchten die Leisten in der neuen Farbe. Eine Voreinstellung, **Vom Cover** (folgt dem Cover der laufenden Musik) oder **Eigene** wählen; **Aus** schaltet die LEDs aus. Solange du die App nicht benutzt hast, behält das Auto die Farbe aus dem Konfigurator. Die Helligkeit kommt aus dem Konfigurator. Funktioniert bei Autos, deren LED-Material im Konfigurator einstellbar ist (getestet mit dem Mercedes-AMG GT 63). **Eigene** öffnet ein Farbfeld (Farbton von links nach rechts, Sättigung von oben nach unten) mit R/G/B-Reglern und einem Feld, in das du einen Code wie `#3FA9FF` oder `63, 169, 255` tippen oder einfügen kannst; Enter übernimmt ihn. CorsaPlay merkt sich deine letzte eigene Farbe.

**Eigene Farbe:** Den Punkt im Farbfeld und die Regler R, G, B kannst du ziehen. Die Farbe ändert sich dabei sofort und wird beim Loslassen gespeichert. Im Spiel geht das über Touch per Maus: Maustaste halten und ziehen.

![Ambiente](bilder/de/ambient.png)

**Symbol-Stile** (Einstellungen → Darstellung → Symbole) wie in CabPlay: **Farbig**, **Dunkel** (dunkle Kacheln mit farbigen Symbolen) und **Klar** (Glaskacheln mit weißen Symbolen).

**In der App Einstellungen** im Auto-Display findest du jetzt auch, was sonst nur in der Seitenleiste stand:
- **Hintergrund:** alle Hintergründe als Kacheln, der gewählte mit blauem Rand.
- **Home-Bildschirm & App-Icons:** Symbole und wo die Seitenleiste sitzt (Automatisch, Links, Rechts, Unten).
- **Home-Bildschirm bearbeiten** (wie CabPlay): Die Symbole wackeln. **Ziehen** verschiebt eine App an eine andere Stelle, **Antippen** öffnet „App anpassen“ mit den Farbfeldern aus CabPlay (eigene Symbolfarbe, „Standard“ nimmt sie zurück). Mit eigener Farbe wird das Symbol eine Kachel im Farbverlauf mit weißem Zeichen, im Stil „Dunkel“ ist das Zeichen in der Farbe. **Fertig** in der Leiste unten beendet. Starten: Einstellungen → Home-Bildschirm & App-Icons → Home-Bildschirm bearbeiten, oder in der Seitenleiste im Spiel **Bearbeiten** neben AUTO-DISPLAY. Gilt in allen Autos.
- **Karten → Rennstrecke:** Kurvenhinweise sowie Sektoren und Bremspunkte.
- **Allgemein → Lenkrad:** ob die Taste „Display Page Cycle“ die App wechselt.

Nur in der Seitenleiste bleibt, was je Auto eingerichtet wird: Touch per Maus, Bildschirmbereich, Rechtslenker und Spiegeln.

| Dunkel | Klar |
|---|---|
| ![Dunkle Symbole](bilder/de/icons-dark.png) | ![Klare Symbole](bilder/de/icons-clear.png) |

## 9. Musik

CorsaPlay zeigt über Windows, was auf deinem PC läuft: Spotify, Apple Music, YouTube im Browser und die meisten anderen Player. Cover, Titel, Fortschritt sowie Play/Pause, zurück und weiter gehen vom Display und von der Seitenleiste aus.

![Musik](bilder/de/music.png)

**Songtext:** oben rechts **Songtext** antippen. Links bleiben Cover und Tasten, rechts läuft der Text mit, die aktuelle Zeile ist weiß (wie bei Apple Music). Die Texte kommen von LRCLIB (lrclib.net, frei, ohne Konto); nicht jeder Titel hat einen. Der Pfeil oben links führt zurück zum Player.

![Songtext](bilder/de/lyrics.png)

**Zuletzt gehört:** oben rechts antippen: die letzten 15 Titel mit Cover und Uhrzeit, der laufende oben. Die Liste gilt, solange CorsaPlay läuft.

**Zufall, Wiederholen, Springen:** die zwei Tasten unter dem Fortschritt schalten Zufall und Wiederholen (aus → Liste → Titel) im Player um, hervorgehoben = an. Ein Tipp auf den Fortschrittsbalken springt an die Stelle. Das geht über die Windows-Mediensteuerung; kann ein Player etwas davon nicht (z. B. Zufall im Browser), ist die Taste blass.

Nichts zu sehen? Player starten und etwas abspielen, CorsaPlay erkennt es nach ein paar Sekunden.

**Radio:** die App **Radio** spielt über 100 Sender (Deutschland, UK, USA, I LOVE RADIO). Sender antippen startet ihn, noch einmal antippen stoppt ihn. Die Pfeile neben den Tasten schalten zum vorigen/nächsten Sender, darunter die Lautstärke. Titel und Interpret kommen aus dem Stream, das Cover aus der iTunes-Suche. Startest du das Radio, pausiert Spotify & Co.; spielt die Musik wieder, geht das Radio aus. Der Ton kommt aus deinem PC (Windows-Standardgerät), nicht aus dem Soundsystem des Spiels.

**Klang wie im Auto:** unter Einstellungen → Apps → Radio (oder in der Leiste unter *Radio*). Das Radio klingt dann wie eine Auto-Anlage: Türlautsprecher links und rechts, Hochtöner vorne, leisere Lautsprecher hinten und Bass, alles räumlich um den Fahrerplatz mit Innenraum-Hall (mit Kopfhörern am deutlichsten; beim Rechtslenker gespiegelt). Mit dem Tempo wird es lauter, damit es den Motor übertönt.

**Radio im Dashboard:** läuft das Radio (und keine andere Musik), zeigt das Musik-Kärtchen im Dashboard den Sender wie bei Spotify: Logo oder Cover, Titel, Sender und LIVE. Die Tasten schalten den Sender weiter oder stoppen ihn, ein Tipp aufs Kärtchen öffnet das Radio.

**Jetzt läuft:** die App wie in CabPlay/CarPlay öffnet die laufende Audio-App (Radio oder Musik), läuft nichts, die zuletzt benutzte.

**Musik-Symbol:** unter Einstellungen → Apps → Musik: *Automatisch* (Spotify-Symbol, wenn Spotify spielt, sonst Apple Music), *Apple Music* oder *Spotify*.

**Handy-Akku und Mobilfunk:** unter Einstellungen → Anzeige & Helligkeit → Statusleiste, wie bei CabPlay: Akku *Aus*, *Anzeigen* (wird langsam leerer) oder *Lädt (Ladekabel)* (grün mit Blitz, ab Werk), dazu *Tankstand*. Mobilfunk *Dynamisch*, *Immer 5G*, *Immer LTE* oder *Aus*. Nur zur Optik.

![Radio](bilder/de/radio.png)

## 10. Kalender

![Kalender](bilder/de/calendar.png)

Der Kalender zeigt Datum, Feiertage und eigene Termine. Für eigene Termine eine `.ics`-Datei aus Google Kalender, Outlook oder Apple Kalender exportieren und nach `Dokumente\CorsaPlay\kalender` legen. CorsaPlay liest sie von selbst.

## 11. Bordcomputer, Wetter und Mitteilungen

**Bordcomputer** (App auf dem Home-Bildschirm): wie die Fahrtdaten im Kombiinstrument. Oben umschalten zwischen **Seit Start** (seit CorsaPlay läuft) und **Seit Reset** (bleibt über Neustarts, unten mit „Zurücksetzen“ und nochmal Tippen auf null). Groß Ø Verbrauch mit dem **aktuellen Verbrauch** (grün = sparsamer als der Schnitt, orange = mehr) und Reichweite mit Tankanzeige, darunter der **Verbrauch der letzten 30 km** (ein Balken je Kilometer, orange Linie = Schnitt) und Fahrstrecke, Fahrzeit, Ø Tempo, Höchsttempo. Den Bordcomputer gibt es auch als Widget.

**Wetter** (App und Widget, wie in CabPlay): Himmel nach Wetter und Tageszeit im Spiel, Ort, Temperatur, Höchst- und Tiefstwert, „Stündlich“ mit den letzten Spielstunden und die Strecke (Luft, Asphalt, Regen, Grip). Alles kommt aus dem Spiel; eine Vorhersage hat AC EVO nicht. Die Bewölkung schätzt CorsaPlay aus dem Unterschied zwischen Asphalt und Luft.

**Mitteilungen**: Banner unten mittig wie bei CarPlay und CabPlay, mit rundem Symbol; Antippen schließt sie oder führt die Aktion aus (Pfeil rechts). In **Einstellungen › Mitteilungen** (oder in der Seitenleiste unter MITTEILUNGEN) wählst du, was du bekommst: Rundenzeiten und Bestzeit, Tank-Assistent, Reifentemperatur, Boxengasse (Begrenzer vergessen), Flaggen und letzte Runde, Schaden, Wetter (Regen, kühler Asphalt), neues Tempolimit (Eifel) und neuer Titel. Die letzten beiden sind ab Werk aus.

**Tank-Assistent**: Wird der Sprit knapp (Eifel: wenn der Tank in der Reserve ist, unter 12 %, auf der Rennstrecke: unter 2 Runden), kommt ein Banner mit Reichweite und, in der Eifel, der nächsten Tankstelle. Banner antippen, und das Navi führt dich hin.

## 12. Das CorsaPlay-Fenster und das Symbol neben der Uhr

`CorsaPlay.exe` sitzt im Infobereich neben der Windows-Uhr (eventuell unter dem kleinen Pfeil).

**Linksklick** (oder CorsaPlay von Hand starten) öffnet das **CorsaPlay-Fenster** unten rechts:
- Oben der Zustand auf einen Blick: *Bereit* (wartet auf AC EVO), *Läuft im Spiel* mit der Zahl der verbundenen Displays, *AC EVO läuft – kein Display verbunden* mit einem Tipp, was zu tun ist, oder rot *Server startet nicht* (Klick öffnet das Protokoll).
- Darunter: läuft AC EVO, ist CorsaPlay im Spiel eingebunden (sonst Taste **Einbinden**), wie viele Displays im Auto verbunden sind, und ob es ein Update gibt.
- Große Tasten: **Vorschau**, **Display einrichten**, **Server starten / neu starten**, **Protokoll**.
- Schalter: **Mit AC EVO starten**, **Mit Windows starten**, **Nur wenn AC EVO läuft**. Ist CorsaPlay mit dem Spiel gestartet, beendet es sich nach dem Spiel; nicht, solange das Fenster offen ist oder du den Server von Hand gestartet hast.
- Unten: **Ordner öffnen**, **Aus dem Spiel entfernen**, **CorsaPlay beenden**.

Das Fenster schließen (X oder Esc) versteckt es nur, CorsaPlay läuft neben der Uhr weiter. Einbinden und Entfernen laufen ohne schwarzes Konsolenfenster; danach kommt eine klare Meldung (z. B. „AC EVO läuft noch, bitte zuerst beenden“).

**Rechtsklick** öffnet das Menü mit denselben Punkten (Vorschau, Einrichtung, Protokoll, Ordner, Einbinden bzw. Entfernen, Autostart, nur mit AC EVO, Server starten/neu starten, Beenden).

Stürzt der Server ab, startet CorsaPlay ihn bis zu dreimal neu und meldet sich dann; ein Klick auf die Meldung öffnet das Protokoll.

## 13. Updates und Deinstallieren

- **Automatische Updates:** CorsaPlay schaut alle 6 Stunden auf GitHub nach einer neuen Version, lädt den Installer und prüft ihn (SHA-256). In der App **Einstellungen → Allgemein → Softwareupdate** siehst du den Stand. Tippe auf **Nach dem Spielen installieren**: sobald AC EVO beendet ist, installiert CorsaPlay still und startet neu. Deine Einstellungen bleiben.
- **Update von Hand:** das neue Setup über das alte installieren.
- **Nach einem Spiel-Update:** CorsaPlay prüft alle 5 Minuten, ob es noch im Spiel eingebunden ist, und repariert das selbst. Die Karte wird aus den neuen Spieldateien neu gebaut.
- **Deinstallieren:** Windows-Einstellungen → Apps → **CorsaPlay** → Deinstallieren (bei beendetem Spiel). Das entfernt CorsaPlay, `version.dll`, die Skripte und den Autostart. Deine Daten in `Dokumente\CorsaPlay` bleiben; den Ordner bei Bedarf selbst löschen.
