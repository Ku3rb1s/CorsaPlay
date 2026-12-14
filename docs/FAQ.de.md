# CorsaPlay – häufige Fragen

[English](FAQ.md) · Deutsch · [Anleitung](ANLEITUNG.md) · [Zur Startseite](../README.de.md)

### Kostet CorsaPlay etwas?
Nein. Kostenlos und Open Source unter der MIT-Lizenz. Kein Konto, keine Werbung, keine Datensammlung.

### Kann ich CorsaPlay online nutzen?
**Ja.** CorsaPlay läuft auf Multiplayer-Servern genauso wie im Einzelspieler, und andere Fahrer erscheinen als Punkte auf der Karte (Einstellungen → Karte → Andere Fahrzeuge). Es liest nur die Telemetrie des Spiels und zeichnet aufs Display; die Spielinhalte verändert es nicht, deshalb verursacht es keinen Inhalts- oder Versionsunterschied zum Server. Es bleibt eine inoffizielle Mod mit einer `version.dll` im Spielordner, nicht von Kunos freigegeben: Nutzung auf eigene Gefahr, und die Nutzungsbedingungen des Spiels selbst prüfen.

### Beim Beitreten meldet das Spiel „Content unavailable or version mismatch“. Liegt das an CorsaPlay?
Nein. Die Meldung heißt, dass die Inhaltsdateien des Spiels von denen des Servers abweichen, meist weil ein anderes Programm `content.kspkg` verändert hat oder ein Spiel-Update nicht fertig wurde. In Steam: Rechtsklick auf AC EVO → Eigenschaften → Installierte Dateien → **Dateien auf Fehler überprüfen**. CorsaPlay kann installiert bleiben.

### Verändert CorsaPlay meine Spieldateien?
Nein. Es liest Spieldaten (für Karte, Streckenlinien und Bremspunkte) nur auf deinem PC, schreibt nie hinein und gibt sie nicht weiter. Es legt Dateien daneben: `version.dll` in den Spielordner und zwei Skripte samt Schrift nach `Gespeicherte Spiele\ACE\mods\uiresources`. Deinstallieren entfernt sie wieder.

### Auf dem Display im Auto erscheint nichts
1. Ist das Symbol neben der Uhr da, und steht dort „CorsaPlay läuft“ (bzw. vor dem Spielstart „Wartet auf AC EVO“)?
2. Symbol → **Ins Spiel einbinden …** bei beendetem AC EVO, dann das Spiel neu starten.
3. Hat das Auto ein Mitteldisplay? Manche Rennwagen haben keins.
4. Seitenleiste (rechter Bildschirmrand) → Auto-Display → **CorsaPlay verwenden** muss für dieses Auto an sein.
5. Immer noch nichts: Symbol → **Protokoll öffnen** und `Dokumente\CorsaPlay\native.log`; ein Issue anlegen und beide anhängen.

### Die Seitenleiste geht nicht auf
Die Maus ganz an den rechten Bildschirmrand bewegen. In manchen Menüs fängt das Spiel die Maus ab; im Auto (Cockpit-Sicht) geht es. Mit „Griff am Rand“ zeigt ein kleiner Griff, wo du hinzeigen musst.

### Klicks aufs Display bewirken nichts
Das Spiel gibt Klicks nicht an das 3D-Display weiter; CorsaPlay braucht einmal eine Einmessung: Seitenleiste → Einstellungen → Touch per Maus → **Einmessen** (siehe [Anleitung](ANLEITUNG.md#5-touch-per-maus)). Nach anderer Sitzposition oder anderem Sichtfeld: **Mitte nachjustieren**.

### CorsaPlay verdeckt die Tasten des Autos / füllt das Display nicht
Den Bereich für dieses Auto einstellen: Seitenleiste → Einstellungen → Bildschirm → **Bereich anpassen**. Gespeichert wird je Auto.

### Navi geht nur in der Eifel?
Ja. Straßendaten und Ziele gibt es im Spiel nur für das freie Fahren in der Eifel. Auf Rennstrecken gibt es dafür die Streckenkarte mit Kurvenhinweisen, Sektorlinien und Bremspunkten.

### Die Karte auf der Rennstrecke zeigt eine Linie, wo ich abgeflogen / durch die Box gefahren bin
Das passiert nicht mehr: Auf Strecken mit Ideallinie zeichnet CorsaPlay nur die Linie des Spiels. Nur auf Strecken ohne Ideallinie zeichnet CorsaPlay die Strecke beim Fahren auf; dort gibt eine saubere Runde die beste Karte. Zum Neuanfang die Datei der Strecke in `Dokumente\CorsaPlay\maps` löschen.

### Kann Ambiente die Farbe der Innenbeleuchtung im Auto ändern?
Ja, live beim Fahren. Die Spiel-Schicht von CorsaPlay (`version.dll`) färbt das LED-Material des Autos direkt. Das Auto braucht eine im Konfigurator einstellbare LED-Beleuchtung; der Name des Materials muss „LED“ enthalten (getestet mit dem Mercedes-AMG GT 63).

### Die Innenbeleuchtung ändert sich nicht
Prüfen, ob CorsaPlay ins Spiel eingebunden ist (Seitenleiste → Einstellungen), und in `Dokumente\CorsaPlay\native.log` nach Zeilen mit `[licht]` schauen. „0 Ebene(n)“ heißt: Das Auto hat kein LED-Material, das CorsaPlay erkennt. Nach einem Spiel-Update steht dort evtl., dass das Spiel nicht passt; dann bleibt die Beleuchtung unverändert, bis CorsaPlay aktualisiert ist.

### Ich fahre einen Rechtslenker, das Dock ist auf der falschen Seite
Seitenleiste → Einstellungen → Bildschirm → **Rechtslenker**. Gespeichert wird je Auto, das Dock wandert nach rechts.

### Warum weichen die Sektoren vom Spiel ab?
AC EVO gibt Sektorzeiten nicht an andere Programme weiter. CorsaPlay misst sie selbst über deine Position auf der Runde, mit den Zeitlinien der Strecke, wo das Spiel sie hat. Auf Strecken ohne diese Linien teilt es die Runde in Drittel.

### Die Musik wird nicht angezeigt
CorsaPlay liest, was Windows als „wird abgespielt“ kennt (die Mediensteuerung, die du auch bei der Lautstärke siehst). Spotify, Apple Music, Browser und die meisten Player melden sich dort. Player starten und etwas abspielen. Player, die sich nicht bei Windows melden, kann CorsaPlay nicht zeigen.

### Das Radio ist stumm / ein Sender spielt nicht
Das Radio spielt über das Standard-Audiogerät deines PCs, nicht über das Spiel. Lautstärke in der Radio-App (− / +) und in Windows prüfen. Zeigt ein Sender „Sender nicht erreichbar“, ist sein Stream gerade weg; CorsaPlay holt die Sender-Adressen einmal pro Woche aus dem freien Verzeichnis radio-browser.info. Anderen Sender nehmen oder später noch einmal versuchen.

### Wie funktionieren die Updates?
Alle 6 Stunden fragt CorsaPlay bei GitHub nach dem neuesten Release. Ein neuerer Installer wird in deinen Temp-Ordner geladen und nur angeboten, wenn seine SHA-256-Prüfsumme zur `SHA256SUMS.txt` des Releases passt. In **Einstellungen → Allgemein → Softwareupdate** auf **Nach dem Spielen installieren** tippen; sobald AC EVO beendet ist, installiert CorsaPlay still und startet neu. Während du spielst, wird nichts installiert.

### Kostet das Leistung?
Sehr wenig. Die Display-App zeichnet einige hundert bis etwa 1.300 Elemente, gemessen rund 2–3 ms pro Bild auf der Karte. Der lokale Server läuft neben dem Spiel und schickt dem Display nur kleine Updates (10 pro Sekunde).

### Was passiert nach einem Spiel-Update?
CorsaPlay prüft alle 5 Minuten, ob es noch eingebunden ist, und repariert das selbst. Ändern sich die Spieldaten, werden Karte und Streckenlinien neu gebaut. Geht durch ein Update etwas tiefer kaputt, zeigt das Display einfach wieder die Original-Anzeige des Spiels; dann bitte ein Issue anlegen.

### Windows warnt beim Setup
Das Setup ist nicht signiert (das kostet jedes Jahr Geld), deshalb sagt Windows SmartScreen eventuell „Unbekannter Herausgeber“. **Weitere Informationen → Trotzdem ausführen** klicken, oder CorsaPlay selbst aus dem Quellcode bauen.

### Ist CorsaPlay Open Source?
Ja, unter der MIT-Lizenz. Der ganze Code liegt auf GitHub, du darfst ihn nutzen, ändern und weitergeben. Wer mithelfen will: [CONTRIBUTING](../CONTRIBUTING.md).

### Kann ich CorsaPlay selbst bauen?
Ja, siehe [Open Source](../README.de.md#open-source) in der README. Du brauchst Visual Studio 2022 mit C++, CMake und Node.js.

### Wie entferne ich CorsaPlay vollständig?
Windows-Einstellungen → Apps → CorsaPlay → Deinstallieren (bei beendetem AC EVO). Danach `Dokumente\CorsaPlay` löschen, wenn du Einstellungen und Karten nicht behalten willst.

### Wie prüfe ich den Download?
Jedes Release hat eine `SHA256SUMS.txt`. In PowerShell: `Get-FileHash .\CorsaPlay-Setup-0.5.0.exe` und den Wert mit der Datei vergleichen.

### Ich habe einen Fehler gefunden / eine Idee
Ein [Issue](../../../issues) anlegen. Bei Fehlern `Dokumente\CorsaPlay\server.log` und `native.log` anhängen und Auto und Strecke nennen.
