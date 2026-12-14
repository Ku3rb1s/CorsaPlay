/* CorsaPlay Display-App: der sichtbare Teil auf den Auto-Bildschirmen. Kommt live vom Server und wird bei jeder
 * Aenderung an dieser Datei oder an display-config.json sofort ausgetauscht (kein Neustart des Spiels).
 * Laeuft als Funktionsrumpf mit API (siehe corsaplay-display.js); muss {destroy} zurueckgeben. ES5. */
// Einstellungen je Auto (display-config.json, auf http://127.0.0.1:47811/setup.html einstellbar):
//   { default: {media, area}, cars: { <auto-ordner>: {media, area} }, setup: {car, grid} }
//   media = Display-Seite fuer CorsaPlay, area = sichtbarer Bereich dafuer in Prozent {left, top, width, height}
// Im Spiel kommt der Code manchmal, bevor die Display-Seite ihren <body> hat (Fehler "reading 'appendChild'"):
// dann kurz warten und den Code neu anfordern, statt mit einem leeren Display zu enden
if (!document.body) {
  var bodyWait = setTimeout(function () { API.log("Display-Seite noch ohne body, Code neu anfordern"); API.send({ t: "code-only" }); }, 400);
  return { destroy: function () { clearTimeout(bodyWait); } };
}
var all = API.cfg();
var car = (/\/cars\/([^/]+)\//.exec(API.page) || [])[1] || "";
var def = all["default"] || {};
var mine = (all.cars && all.cars[car]) || {};
var cfg = {
  lang: all.lang === "de" ? "de" : "en", // Sprache der Oberflaeche: Englisch (ab Werk) oder Deutsch
  media: mine.media || def.media || "display_3.html",
  area: mine.area || def.area || { left: 0, top: 0, width: 100, height: 100 },
  mapMirror: !!(mine.mapMirror || def.mapMirror), // Karte spiegeln, falls links/rechts vertauscht
  rhd: !!(mine.rhd || def.rhd), // Rechtslenker (je Auto): Leiste bei "Automatisch" rechts, auf der Fahrerseite
  mapStyle: all.mapStyle === "google" ? "google" : "apple", // Kartenstil wie CabPlay: Apple Karten oder Google Maps
  mapTheme: all.mapTheme === "light" || all.mapTheme === "dark" ? all.mapTheme : "auto", // Kartenfarbe: wie Darstellung, immer hell oder immer dunkel
  units: all.units === "imperial" ? "imperial" : "metric", // Einheiten: metric (km/h, km, Liter, °C) oder imperial (mph, Meilen, Gallonen, °F)
  speedWarn: all.speedWarn === true, // Warnton, wenn man deutlich zu schnell faehrt
  trackTurns: all.trackTurns === true, // Rennstrecke: Kurvenhinweise ("Leicht links", "Haarnadel rechts"); ab Werk aus (CarPlay zeigt auf der Rennstrecke keine)
  trackMarks: all.trackMarks === true, // Rennstrecke: Sektorgrenzen und Bremspunkte aus den Spieldaten einzeichnen
  pageCycle: all.pageCycle === true, // Lenkradtaste "Display Page Cycle" wechselt die CorsaPlay-App (schaltet auch den Tacho um)
  mapZoom: { auto: 1, near: 1, mid: 1, far: 1 }[all.mapZoom] ? all.mapZoom : "auto", // Kartenzoom: auto (nach Tempo), near, mid, far
  otherCars: all.otherCars === true, // andere Fahrzeuge (Multiplayer/KI) auf der Karte
  map3d: all.map3d !== false, // Karte leicht gekippt (3D) wie im Navi; aus = flach von oben
  brightness: Math.max(30, Math.min(100, +all.brightness || 100)), // Helligkeit in % (dunkle Schicht ueber dem Display)
  nightDim: all.nightDim === true, // wie CabPlay "Nachts dunkler": nachts (Spielzeit 20-6 Uhr) oder mit Licht zusaetzlich dunkler
  modePopup: all.modePopup !== false, // alt (bis 0.2): beim Fahrmodus-Wechsel kurz die Fahrprogramm-Seite zeigen
  // Fahrmodus-Wechsel: corsa = eigene Fahrprogramm-Seite, game = CorsaPlay kurz ausblenden und das echte Display des Spiels zeigen
  // (wie im echten Auto, dort zeigt das Kombi/Display den Modus), off = nichts (gilt fuer alle Autos)
  // je Auto einstellbar (cars[auto].modeShow), sonst der allgemeine Wert: z. B. beim Porsche zeigt das Kombi den Wechsel schon
  modeShow: { corsa: 1, game: 1, off: 1 }[mine.modeShow] ? mine.modeShow : { corsa: 1, game: 1, off: 1 }[all.modeShow] ? all.modeShow : all.modePopup === false ? "off" : "corsa",
  // Bildrate der Display-App: normal (10/s), high (30/s), max (60/s); Server schickt die Daten im selben Takt
  fps: { high: 1, max: 1 }[all.fps] ? all.fps : "normal",
  // Startbild beim Einschalten der Zuendung: corsaplay = CorsaPlay-Logo, car = Startbild des Autos (das Original-Display zeigt es), off = keins
  bootLogo: { corsaplay: 1, car: 1 }[all.bootLogo] ? all.bootLogo : "off", // Standard: kein Startbild
  // eigene Reihenfolge der Apps im Home-Bildschirm (wie "CarPlay anpassen" am iPhone); fehlt = Standard
  // eigene Symbolfarbe je App wie CabPlay ("App anpassen": Farbfelder), { id: "blue" | "red" | ... }
  appColors: all.appColors && typeof all.appColors === "object" && !Array.isArray(all.appColors) ? all.appColors : {},
  appOrder: Array.isArray(all.appOrder) ? all.appOrder.filter(function (x) { return typeof x === "string"; }).slice(0, 40) : [],
  theme: all.theme || def.theme || "auto", // Darstellung wie CabPlay: auto (Uhrzeit im Spiel), lights (Scheinwerfer), light, dark
  iconStyle: all.iconStyle || "color", // Symbole: color (Farbig), dark (Dunkel), clear (Klar) wie CabPlay
  radioCar: all.radioCar === true, // Radio: Klang wie im Auto (der Server stellt den Radio-Helfer um)
  phoneBattery: { on: 1, charging: 1, off: 1, fuel: 1 }[all.phoneBattery] ? all.phoneBattery : "charging", // Handy-Akku wie CabPlay: charging (am Ladekabel, ab Werk), on (entlaedt sich), off; fuel = Tankstand
  phoneSignal: { "5g": 1, lte: 1, off: 1 }[all.phoneSignal] ? all.phoneSignal : "auto", // Mobilfunk: auto (nach Verbindung), 5g, lte, off
  musicIcon: all.musicIcon === "apple" || all.musicIcon === "spotify" ? all.musicIcon : "auto", // Musik-Symbol: auto (nach Player), apple, spotify
  sidebar: all.sidebar || "auto", // Seitenleiste: auto (Fahrerseite: links, beim Rechtslenker rechts; hochkant unten), left, bottom, right
  ambient: /^(#[0-9a-f]{6}|cover)$/i.test(all.ambient || "") ? all.ambient : "off", // Ambiente: Farbe der Innenbeleuchtung im Auto (#rrggbb, "cover" = Farbe vom Cover, off = LEDs aus; fehlt = Konfigurator)
  ambientCustom: /^#[0-9a-f]{6}$/i.test(all.ambientCustom || "") ? all.ambientCustom : "#3fa9ff", // zuletzt gewaehlte eigene Farbe
  wallpaper: all.wallpaper || "blue", // Hintergrund wie CabPlay (Bildpaare hell/dunkel oder Verlauf)
  // Dashboard: Widget ueber der Musik (car = Fahrzeug, ab Werk; weather, cal, clock, fuel, laps, trip); mit Navi-Ziel zeigt es die Abbiegehinweise
  // Dashboard-Aufteilung: auto (nebeneinander erst ab 32:10 der App-Flaeche), stack (Widget ueber der Musik), columns (drei Spalten)
  dashLayout: { stack: 1, columns: 1 }[all.dashLayout] ? all.dashLayout : "auto",
  dashTop: { car: 1, weather: 1, cal: 1, clock: 1, fuel: 1, laps: 1, trip: 1 }[all.dashTop] ? all.dashTop : "car",
  hudSide: all.hudSide === "left" ? "left" : "right", // Leiste im Spiel (hud.html): rechts (ab Werk) oder links
  widgetL: all.widgetL || "clock", widgetR: all.widgetR || "fuel", // Widget-Seite: clock, fuel, laps, cal, music
  grid: !!(all.setup && all.setup.grid && (all.setup.car === car || !all.setup.car))
};
// Nur Browser-Vorschau (preview.html): ?media=1&area=links,oben,breite,hoehe&grid=0 (im Spiel haben die Seiten keine Abfrage)
var PV = String(location.search || "");
if (/[?&]media=1/.test(PV)) cfg.media = API.name;
if (/[?&]area=([\d.]+),([\d.]+),([\d.]+),([\d.]+)/.test(PV)) { var pa = /area=([\d.]+),([\d.]+),([\d.]+),([\d.]+)/.exec(PV); cfg.area = { left: +pa[1], top: +pa[2], width: +pa[3], height: +pa[4] }; }
if (/[?&]grid=0/.test(PV)) cfg.grid = false;
if (/[?&]mapstyle=(apple|google)/.test(PV)) cfg.mapStyle = /mapstyle=(\w+)/.exec(PV)[1];
if (/[?&]icons=(color|dark|clear)/.test(PV)) cfg.iconStyle = /icons=(\w+)/.exec(PV)[1];
if (/[?&]units=imperial/.test(PV)) cfg.units = "imperial"; // Vorschau/Screenshots: Einheiten mph/mi
if (/[?&]theme=(light|dark|auto|lights)/.test(PV)) cfg.theme = /theme=(\w+)/.exec(PV)[1];
if (/[?&]marks=1/.test(PV)) cfg.trackMarks = true;
if (/[?&]ambient=([0-9a-f]{6}|cover|off)/i.test(PV)) { var pam = /ambient=(\w+)/.exec(PV)[1]; cfg.ambient = /^[0-9a-f]{6}$/i.test(pam) ? "#" + pam : pam; }
if (/[?&]lang=(en|de)/.test(PV)) cfg.lang = /lang=(\w+)/.exec(PV)[1]; // Vorschau: Englisch ansehen, ohne die Einstellung zu aendern
if (/[?&]setpage=([\w:,]+)/.test(PV)) (window.__corsa = window.__corsa || { app: "dash" }).setStack = /setpage=([\w:,]+)/.exec(PV)[1].split(","); // Vorschau: Unterseite der Einstellungen
// CorsaPlay aus (Seitenleiste, gilt fuer alle Autos): nichts zeichnen, das Spiel zeigt sein eigenes Display
cfg.off = all.off === true;
// Mitteilungen wie CarPlay: Banner oben; je Art ein- und ausschaltbar (Schluessel n_<art>), Hauptschalter notifyOn
// [Art, Name, ab Werk an, Symbol, Farbe, Erklaerung]
var NOTIFY = [
  ["lap", "Rundenzeiten & Bestzeit", true, "flag", "orange", "Runde beendet, neue Bestzeit"],
  ["fuel", "Tank-Assistent", true, "warning", "blue", "Sprit knapp, mit Route zur nächsten Tankstelle"],
  ["tyres", "Reifentemperatur", true, "wheel", "red", "Reifen zu kalt oder zu heiß"],
  ["pit", "Boxengasse", true, "car", "indigo", "Begrenzer vergessen, Boxengasse"],
  ["flag", "Flaggen", true, "flag", "green", "Gelb, Blau, Schwarz, letzte Runde, Zielflagge"],
  ["damage", "Schaden", true, "warning", "red", "Neuer Schaden am Auto"],
  ["weather", "Wetter", true, "sun", "teal", "Regen setzt ein, Asphalt kühlt ab"],
  ["limit", "Neues Tempolimit", false, "ultra", "red", "Tempolimit ändert sich (nur Eifel)"],
  ["music", "Neuer Titel", false, "play", "pink", "Titelwechsel bei Musik"]
];
cfg.notifyOn = all.notifyOn !== false;
cfg.notify = {};
NOTIFY.forEach(function (n) { var v = all["n_" + n[0]]; cfg.notify[n[0]] = v == null ? n[2] : v === true; });
var isMedia = API.name === cfg.media && !cfg.off;
var nodes = [];

function el(tag, css, parent) {
  var d = document.createElement(tag);
  d.style.cssText = css;
  (parent || document.body).appendChild(d);
  if (!parent) { nodes.push(d); if (nodes.length > 40) nodes = nodes.filter(function (n) { return n.parentNode; }); }
  return d;
}

// --- Einstell-Ansicht (cfg.grid): Raster, abgedunkelter Rest und Rahmen mit seinen Kantenwerten ---
// Alles in Pixeln: Prozent-Angaben verarbeitet Gameface hier nicht zuverlaessig (Karte war damit 0x0).
var W = window.innerWidth || 1024, H = window.innerHeight || 1024;
function X(p) { return Math.round(p * W / 100); }
function Y(p) { return Math.round(p * H / 100); }
function fmt(v) { return String(Math.round(v * 10) / 10).replace(".", cfg.lang === "de" ? "," : ".") + " %"; } // DEC ist hier noch nicht gesetzt
// erst nach den Uebersetzungen zeichnen (unten aufgerufen), sonst bleibt alles deutsch
function drawGrid() {
  if (!(isMedia && cfg.grid && document.body)) return;
  var A = cfg.area, R = A.left + A.width, B = A.top + A.height;
  var layer = el("div", "position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px;z-index:100000;pointer-events:none;");
  var u = Math.max(12, Math.round(Math.min(W, H) / 70)); // Grundgroesse fuer Schrift (16 px auf 1024)
  var pill = "position:absolute;padding:" + Math.round(u * 0.25) + "px " + Math.round(u * 0.5) + "px;border-radius:" + u + "px;" +
    "font:bold " + u + "px sans-serif;white-space:nowrap;";
  // ausserhalb des Bereichs abdunkeln
  [[0, 0, W, Y(A.top)], [0, Y(B), W, H - Y(B)], [0, Y(A.top), X(A.left), Y(B) - Y(A.top)], [X(R), Y(A.top), W - X(R), Y(B) - Y(A.top)]]
    .forEach(function (r) { el("div", "position:absolute;background:rgba(0,0,0,0.6);left:" + r[0] + "px;top:" + r[1] + "px;width:" + r[2] + "px;height:" + r[3] + "px;", layer); });
  // Linien alle 5 %, kraeftiger alle 10 %; Beschriftung alle 10 % am oberen und linken Rand
  for (var i = 1; i < 20; i++) {
    var pct = i * 5, major = i % 2 === 0, col = major ? "rgba(255,220,0,0.75)" : "rgba(255,220,0,0.3)", th = major ? 3 : 1;
    el("div", "position:absolute;top:0;height:" + H + "px;left:" + X(pct) + "px;width:" + th + "px;background:" + col + ";", layer);
    el("div", "position:absolute;left:0;width:" + W + "px;top:" + Y(pct) + "px;height:" + th + "px;background:" + col + ";", layer);
    if (!major) continue;
    el("div", pill + "background:rgba(0,0,0,0.75);color:#ffdc00;left:" + (X(pct) + 4) + "px;top:4px;", layer).textContent = tr(pct + "");
    el("div", pill + "background:rgba(0,0,0,0.75);color:#ffdc00;left:4px;top:" + (Y(pct) + 4) + "px;", layer).textContent = tr(pct + "");
  }
  // Rahmen
  var bw = Math.max(4, Math.round(u * 0.4));
  el("div", "position:absolute;box-sizing:border-box;border:" + bw + "px solid #2af;left:" + X(A.left) + "px;top:" + Y(A.top) +
    "px;width:" + (X(R) - X(A.left)) + "px;height:" + (Y(B) - Y(A.top)) + "px;", layer);
  // Kantenwerte innen an jeder Kante, dazu Titel in der Mitte
  var cx = Math.round((X(A.left) + X(R)) / 2), cy = Math.round((Y(A.top) + Y(B)) / 2), blue = pill + "background:#2af;color:#001a2c;";
  function tag(text, css) { var d = el("div", blue + css, layer); d.textContent = tr(text); return d; }
  tag("oben " + fmt(A.top), "left:" + (cx - u * 4) + "px;top:" + (Y(A.top) + bw + 6) + "px;");
  tag("unten " + fmt(B), "left:" + (cx - u * 4) + "px;top:" + (Y(B) - bw - u * 2 - 6) + "px;");
  tag("links " + fmt(A.left), "left:" + (X(A.left) + bw + 6) + "px;top:" + (cy - u) + "px;");
  tag("rechts " + fmt(R), "left:" + (X(R) - bw - u * 8 - 6) + "px;top:" + (cy - u) + "px;");
  var title = el("div", "position:absolute;color:#fff;text-align:center;font:bold " + Math.round(u * 1.6) + "px sans-serif;" +
    "text-shadow:0 0 6px #000;left:" + X(A.left) + "px;width:" + (X(R) - X(A.left)) + "px;top:" + (cy - u * 4) + "px;", layer);
  title.textContent = tr("CorsaPlay-Bereich");
}

// --- CorsaPlay-Oberflaeche wie CabPlay (iOS-27-CarPlay): Seitenleiste mit Uhr und Dock, Glas-Karten, Karte, Musik ---
// Alles absolut in Pixeln; k(1) entspricht 1rem in CabPlay (10 px bei 1280x720 Bereichsgroesse).
var keep = window.__corsa || (window.__corsa = { app: "dash" });
if (/[?&]ctl=1/.test(PV)) keep.mapCtlUntil = Date.now() + 864e5; // Screenshots: Kartentasten (Apple) sichtbar
if (/[?&]lyrics=1/.test(PV)) keep.musicTab = "lyrics"; // Screenshots: Musik mit Songtext
if (/[?&]hist=1/.test(PV)) keep.musicTab = "history"; // Screenshots: Zuletzt gehört
if (/[?&]app=(\w+)/.test(PV) && !keep.pvApp) keep.app = keep.pvApp = /app=(\w+)/.exec(PV)[1]; // Vorschau/Screenshots: mit dieser App starten
// Toene: Gameface spielt WAV (getestet 13.12.); kurzer Zweiklang als data:-URL, einmal erzeugt
// Warntoene genau wie CabPlay (ui/src/08a-blitzer.js, TONES): [Start s, Frequenz Hz, Dauer s], Dreieckswelle,
// 12 ms Anstieg und exponentielles Abklingen. Gameface hat kein WebAudio, deshalb als kleine WAV-Datei erzeugt.
var TONES = {
  camera: [[0, 1318, 0.12], [0.17, 1318, 0.12], [0.34, 1760, 0.26]],
  info: [[0, 880, 0.16], [0.2, 660, 0.26]],
  speed: [[0, 988, 0.09], [0.13, 988, 0.09]]
};
function chime(name, vol) {
  try {
    var T = TONES[name] || TONES.info, sr = 22050, end = 0, q, j;
    T.forEach(function (t) { end = Math.max(end, t[0] + t[2] + 0.03); });
    var n = Math.ceil(end * sr), buf = new Uint8Array(44 + n), dv = new DataView(buf.buffer), acc = new Float32Array(n);
    var wr = function (o, t) { for (var i = 0; i < t.length; i++) buf[o + i] = t.charCodeAt(i); };
    wr(0, "RIFF"); dv.setUint32(4, 36 + n, true); wr(8, "WAVEfmt "); dv.setUint32(16, 16, true); dv.setUint16(20, 1, true); dv.setUint16(22, 1, true);
    dv.setUint32(24, sr, true); dv.setUint32(28, sr, true); dv.setUint16(32, 1, true); dv.setUint16(34, 8, true); wr(36, "data"); dv.setUint32(40, n, true);
    for (j = 0; j < T.length; j++) {
      var s0 = Math.round(T[j][0] * sr), len = Math.round(T[j][2] * sr), fr = T[j][1], att = 0.012 * sr;
      for (q = 0; q < len && s0 + q < n; q++) {
        // Huellkurve wie CabPlay: 0.0001 -> 0.5 in 12 ms, dann exponentiell auf 0.0001 bis zum Ende
        var env = q < att ? 0.0001 * Math.pow(5000, q / att) : 0.5 * Math.pow(0.0002, (q - att) / Math.max(1, len - att));
        var ph = (q * fr / sr) % 1, tri = 4 * Math.abs(ph - 0.5) - 1; // Dreieck
        acc[s0 + q] += env * tri;
      }
    }
    for (q = 0; q < n; q++) buf[44 + q] = 128 + Math.max(-127, Math.min(127, Math.round(200 * acc[q])));
    var bs = ""; for (q = 0; q < buf.length; q++) bs += String.fromCharCode(buf[q]);
    var au = new Audio("data:audio/wav;base64," + btoa(bs)); au.volume = vol || 0.6; var pr = au.play(); if (pr && pr.catch) pr.catch(function () {});
  } catch (e) {}
} // bleibt beim Live-Austausch erhalten (App, Cover-Hintergrund, Karte)
// Fehlen die Startdaten (Symbole, Karte, Navi ...), weil sie vor dem Start der App ankamen und verloren gingen:
// beim Server neu anfordern (sonst Ersatzsymbole und Rennstrecken-Karte statt Eifel-Karte, bis man 450 m faehrt)
if ((isMedia || API.name === "hud.html") && !keep.icons && (!keep.stateAt || Date.now() - keep.stateAt > 5000)) {
  keep.stateAt = Date.now();
  setTimeout(function () { if (!keep.icons) { API.log("Startdaten fehlen, neu anfordern"); API.send({ t: "display-state" }); } }, 600);
}
var root = null, scr = null, refs = {}, side = {}, lastPaint = 0;
var PAINT_MS = cfg.fps === "max" ? 10 : cfg.fps === "high" ? 24 : 80; // Abstand zwischen zwei Malvorgaengen (Bildrate)
// Schrift: Roboto aus dem Spiel (uiresources\fonts). Ohne Angabe nimmt das Spiel im HUD eine Schrift ohne Umlaute.
(function () {
  if (window.__corsaFont || !document.head) return; window.__corsaFont = true;
  // Inter wie CabPlay (OFL-Lizenz, liegt im mods-Ordner bzw. beim Server); geht sie im Spiel nicht, nimmt es Roboto
  var st = document.createElement("style"), f = "coui://uiresources/fonts/roboto-";
  st.textContent = "@font-face{font-family:CorsaInter;src:url(coui://uiresources/fonts/corsaplay/InterVariable.woff2),url(http://127.0.0.1:47811/InterVariable.woff2);font-weight:100 900;}" +
    "@font-face{font-family:CorsaFont;src:url(" + f + "regular.ttf);font-weight:normal;}" +
    "@font-face{font-family:CorsaFont;src:url(" + f + "bold.ttf);font-weight:bold;}";
  document.head.appendChild(st);
})();
var FONT = "font-family:CorsaInter,CorsaFont,Inter,sans-serif;";
// Gameface erkennen (Browser-Vorschau verhaelt sich teils anders, z. B. beim Mausrad)
var GAME = !/Chrome|Firefox|Safari/.test(navigator.userAgent || "");
var AX = X(cfg.area.left), AY = Y(cfg.area.top);
var AW = X(cfg.area.left + cfg.area.width) - AX, AH = Y(cfg.area.top + cfg.area.height) - AY;
var PORT = AH > AW * 1.1; // hochkant: Einheit nach der Breite, Leiste unten
var KU = Math.max(6, PORT ? Math.min(AW / 72, AH / 128) : Math.min(AW / 128, AH / 72));
function k(v) { return Math.round(v * KU); }
function box(parent, x, y, w, h, css) {
  return el("div", "position:absolute;left:" + Math.round(x) + "px;top:" + Math.round(y) + "px;width:" + Math.round(w) +
    "px;height:" + Math.round(h) + "px;" + (css || ""), parent);
}
// --- Sprache: Englisch ueber eine Tabelle (Deutsch ist der Grundtext im Code). tr() sitzt in txt(), fitT() und an den
// textContent-Stellen; Zahlen ohne Buchstaben gehen sofort durch. Erst ganze Texte, dann feste Muster (Kurven, Runden,
// Zeiten, Datum) – frei uebersetzt wird nichts, damit Songtitel, Orts- und Streckennamen unberuehrt bleiben.
var DEC = cfg.lang === "de" ? "," : "."; // Dezimalzeichen: Deutsch Komma, Englisch Punkt
var LANG = cfg.lang, TR_EN = {"Automatisch (Fahrerseite)":"Automatic (driver side)","Lenkrad":"Steering wheel","Rennstrecke":"Race track","Der Hintergrund folgt Hell und Dunkel.":"The wallpaper follows light and dark mode.","Lavendel":"Lavender","Rosé":"Rosé","Aqua":"Aqua","Gold":"Gold","Silber":"Silver","Mauve":"Mauve","Fluss":"Flow","Polarlicht":"Aurora","Ozean":"Ocean","Abendrot":"Sunset","Düne":"Dune","Wald":"Forest","Graphit":"Graphite","Nacht":"Night","Morgen":"Dawn","„Farbig“, „Dunkel“ oder „Klar“ (Glas) wie in CabPlay.":"\"Color\", \"Dark\" or \"Clear\" (glass) like CabPlay.","„Automatisch“: auf der Fahrerseite, beim Rechtslenker rechts, bei hochkanten Displays unten.":"\"Automatic\": on the driver side, on the right in right-hand drive cars, at the bottom on portrait displays.","Die Taste „Display Page Cycle“ wechselt die CorsaPlay-App. Im Spiel schaltet sie auch den Tacho um.":"The \"Display Page Cycle\" button switches the CorsaPlay app. In the game it also switches the gauges.","Auf Rennstrecken: Hinweise wie „Haarnadel rechts“ und die Sektorgrenzen und Bremspunkte aus dem Spiel auf der Karte.":"On race tracks: hints like \"Hairpin right\" and the sector lines and braking points from the game on the map.","Ambiente":"Ambient","Töne":"Sounds","Warnton ein":"Warning on","Softwareupdate verfügbar":"Software Update Available","Info":"About","Name":"Name","Version":"Version","Verbindung":"Connection","Kartenstil":"Map style","CorsaPlay ist ein Fan-Projekt und nicht mit Apple, Google oder KUNOS Simulazioni verbunden.":"CorsaPlay is a fan project and not affiliated with Apple, Google or KUNOS Simulazioni.","Wie CabPlay: zweimal Piep, wenn du mehr als 5 km/h über dem Tempolimit fährst, solange du zu schnell bist alle 8 Sekunden wieder.":"Two beeps when you drive more than 5 km/h over the speed limit, repeated every 8 seconds while you stay too fast.","Softwareupdate":"Software Update","Update":"Update","Suche nach Updates …":"Checking for updates …","Wird geladen …":"Downloading …","Wird installiert, sobald AC EVO beendet ist":"Installs once AC EVO is closed","Geladen und geprüft · bereit zur Installation":"Downloaded and verified · ready to install","Neue Version verfügbar":"New version available","Neue Version auf GitHub (Releases)":"New version on GitHub (Releases)","Wird installiert …":"Installing …","CorsaPlay ist auf dem neuesten Stand":"CorsaPlay is up to date","Prüfen nicht möglich":"Could not check","Noch nicht geprüft":"Not checked yet","Installation abbrechen":"Cancel installation","Nach dem Spielen installieren":"Install after playing","Jetzt suchen":"Check now","CorsaPlay sucht alle 6 Stunden selbst. Der Installer wird geprüft (SHA-256) und erst nach dem Beenden von AC EVO still installiert, danach startet CorsaPlay neu.":"CorsaPlay checks every 6 hours. The installer is verified (SHA-256) and installed silently only after AC EVO is closed, then CorsaPlay restarts.","Radio":"Radio","Deutschland":"Germany","UK":"UK","USA":"USA","I LOVE":"I LOVE","Live":"Live","Verbinde …":"Connecting …","Internetradio":"Internet radio","Radio aus":"Radio off","Sender nicht erreichbar":"Station unreachable","Senderliste wird geladen …":"Loading stations …","Einrichtung":"Setup","Eingemessen":"Calibrated","Nicht eingemessen  ›":"Not calibrated  ›","Auto":"Car","Touch per Maus":"Mouse touch","Die zwei kleinen Kacheln auf der Seite Widgets. Alles hier gibt es auch in der App Einstellungen im Auto-Display.":"The two small tiles on the Widgets page. Everything here is also in the Settings app on the car display.","Verrutscht der Klickpunkt, reicht meist „Mitte nachjustieren“: einmal auf die Mitte des Kreuzes klicken.":"If clicks are off, “Re-center” is usually enough: click once on the center of the cross.","Einmal je Auto die vier Ecken des Displays anklicken. Danach wirken Mausklicks aufs Display wie Touch.":"Click the four corners of the display once per car. After that, mouse clicks on the display work like touch.","Nur nötig, wenn CorsaPlay nicht genau im Display sitzt. Gilt nur für dieses Auto.":"Only needed if CorsaPlay does not fit the display exactly. Applies to this car only.","Die Taste „Display Page Cycle“ schaltet im Spiel auch den Tacho um.":"The “Display Page Cycle” button also switches the gauges in the game.","Allgemein":"General","Anzeige & Helligkeit":"Display & Brightness","Home-Bildschirm & App-Icons":"Home Screen & App Icons","Darstellung":"Appearance","Mit dem Spiel verbunden":"Connected to the game","Nicht verbunden":"Not connected","Metrisch (km/h, km, °C, l)":"Metric (km/h, km, °C, l)","Imperial (mph, mi, °F, gal)":"Imperial (mph, mi, °F, gal)","Nachts (Spielzeit 20 bis 6 Uhr) oder mit Licht zusätzlich dunkler.":"At night (game time 8 pm to 6 am) or with lights on, extra dark.","Die zwei kleinen Kacheln auf der Seite Widgets.":"The two small tiles on the Widgets page.","Der Warnton kommt, wenn man länger deutlich zu schnell fährt.":"The tone plays when you drive clearly too fast for a while.","Metrisch":"Metric","Imperial":"Imperial","EINHEITEN & SPRACHE":"UNITS & LANGUAGE","Einheiten":"Units","Eigene":"Custom","#RRGGBB oder R, G, B":"#RRGGBB or R, G, B","Innenbeleuchtung im Auto":"Car interior lighting","Vom Cover":"From cover","Weiß":"White","Rot":"Red","Orange":"Orange","Gelb":"Yellow","Grün":"Green","Türkis":"Teal","Indigo":"Indigo","Violett":"Purple","Pink":"Pink","Leicht":"Low","Stark":"High","Stärke":"Intensity","Als Nächstes":"Up Next","Rechtslenker":"Right-hand drive","Als Naechstes":"Up Next","Andere Fahrzeuge":"Other cars","Angekommen":"Arrived","Ankunft":"Arrival","Anzeigen":"Show","Apple Karten":"Apple Maps","Apps":"Apps","Art":"Type","Aus":"Off","Auto-Display":"Car display","AUTO-DISPLAY":"CAR DISPLAY","Automatisch":"Automatic","Beenden":"Quit","Bereich anpassen":"Adjust area","Beste Runde":"Best lap","Bitte wenden":"Make a U-turn","Blau":"Blue","Breite":"Width","CorsaPlay verwenden":"Use CorsaPlay","CorsaPlay-Bereich":"CorsaPlay area","Dann":"Then","Der Straße folgen":"Follow the road","Display aus":"Display off","Display-Seite wechseln":"Change display page","Dunkel":"Dark","Einmessen":"Calibrate","Einstellungen":"Settings","Fahrmodus zeigen":"Show drive mode","Fahrzeug":"Vehicle","Farbe":"Color","Farbig":"Color","Favorit":"Favorite","Gang":"Gear","Ganze Seite":"Whole page","Garagen":"Garages","Geradeaus":"Straight ahead","Gesamt":"Total","Griff am Rand":"Edge handle","Hell":"Light","Hell / Dunkel":"Light / Dark","Bildrate":"Frame rate","Home-Bildschirm bearbeiten":"Edit home screen","Bearbeiten":"Edit","Beim Bearbeiten wackeln die Symbole: ziehen zum Verschieben.":"While editing the icons jiggle: drag to move.","Apps anordnen":"Arrange apps","Standard":"Default","Standard wiederherstellen":"Restore default","Anordnen":"Arrange","Die Reihenfolge gilt für den Home-Bildschirm in allen Autos. Die Seitenleiste zeigt weiter Navi, Audio und die zuletzt benutzten Apps.":"The order applies to the home screen in all cars. The sidebar still shows navigation, audio and the recently used apps.","vorbei":"over","getrennt":"disconnected","wenn möglich":"if possible","Aus: Das Auto zeigt seine Original-Anzeige aus dem Spiel.":"Off: the car shows its original display from the game.","Welche Seite des Auto-Displays CorsaPlay zeigt. Ist das Display im Auto leer oder sitzt CorsaPlay an der falschen Stelle, eine andere wählen.":"Which page of the car display CorsaPlay uses. If the display in the car stays empty or CorsaPlay sits in the wrong place, pick another one.","Das Format wählen, bei dem CorsaPlay das Display genau ausfüllt (das Raster zeigt die Ränder). Feinschliff später unter Einrichtung › Bereich anpassen.":"Pick the format at which CorsaPlay exactly fills the display (the grid shows the edges). Fine-tune later under Setup › Adjust area.","Damit Mausklicks aufs Auto-Display gehen: die vier Kreuze im Display nacheinander anklicken, zum Schluss die Mitte. Kann man auch überspringen.":"So mouse clicks reach the car display: click the four crosses in the display one after another, then the centre. You can also skip this.","Rechtslenker legt die Leiste auf die Fahrerseite. Fahrmodus: was beim Umschalten des Fahrprogramms passiert (gilt für dieses Auto).":"Right-hand drive puts the bar on the driver's side. Drive mode: what happens when you switch the drive programme (for this car).","Startbild":"Startup screen","Zu weit von der Mitte entfernt – bitte genau auf das blaue Kreuz im Display klicken":"Too far from the centre – please click exactly on the blue cross in the display","Die Klicks passen nicht zusammen – bitte nochmal: das blaue Kreuz OBEN LINKS (1/4)":"The clicks don't fit together – please again: the blue cross TOP LEFT (1/4)","CorsaPlay-Logo":"CorsaPlay logo","Hersteller-Logo":"Maker logo","Hersteller-Logo (vom Auto)":"Maker logo (from the car)","Keins":"None","Beim Einschalten der Zündung. „Hersteller-Logo“: das Startbild des Autos aus dem Spiel, wie im echten Auto.":"When the ignition is switched on. \"Maker logo\": the car's own startup screen from the game, like in the real car.","„Nachts dunkler“: Spielzeit 20 bis 6 Uhr oder mit Licht zusätzlich dunkler. Startbild: beim Einschalten der Zündung.":"\"Darker at night\": game time 8 pm to 6 am, or extra dark with the lights on. Startup screen: when the ignition is switched on.","Mitte nachjustieren  ›":"Re-center  ›","Fahrmodus":"Drive mode","Einrichten":"Set up","Später":"Later","Zurück":"Back","Weiter":"Next","Fertig":"Done","Einrichtungs-Assistent":"Setup assistant","Touch eingemessen":"Touch calibrated","Noch nicht eingemessen":"Not calibrated yet","ASSISTENT":"ASSISTANT","In vier kurzen Schritten einrichten: Display, Format, Touch und Lenkrad.":"Set up in four short steps: display, format, touch and steering.","Führt Schritt für Schritt durch Display, Format, Touch und Lenkrad für dieses Auto.":"Walks you through display, format, touch and steering for this car.","Tank in der Reserve":"Fuel in reserve","Warnton: zweimal Piep ab 5 km/h über dem Limit. Kurven, Sektoren und Bremspunkte gibt es auf Rennstrecken. Fahrmodus-Wechsel gilt nur für dieses Auto.":"Warning tone: two beeps from 5 km/h over the limit. Corners, sectors and braking points are on race tracks. Drive mode change is saved per car.","Wetter":"Weather","Fahrmodus-Wechsel":"Drive mode change","Übernehmen von":"Copy from","Auto wählen":"Choose car","Eigenes":"Custom","Nur nötig, wenn CorsaPlay nicht genau im Display sitzt. Gilt nur für dieses Auto. Touch passt sich beim Ändern des Bereichs selbst an.":"Only needed if CorsaPlay doesn't sit exactly in the display. Only for this car. Touch follows when you change the area.","Dashboard oben":"Dashboard top","Dashboard-Aufteilung":"Dashboard layout","Übereinander":"Stacked","Nebeneinander":"Side by side","Dashboard":"Dashboard","Fahrzeug":"Vehicle","Mit Navi-Ziel zeigt das Widget über der Musik immer die Abbiegehinweise.":"With a navigation destination the widget above the music always shows the turn hints.","Die zwei Kacheln auf der Seite Widgets. Mit Navi-Ziel zeigt das Widget über der Musik immer die Abbiegehinweise.":"The two tiles on the Widgets page. With a navigation destination the widget above the music always shows the turn hints.","Leiste im Spiel":"In-game bar","Normal (10 Bilder/s)":"Normal (10 fps)","Hoch (30 Bilder/s)":"High (30 fps)","Maximal (60 Bilder/s)":"Maximum (60 fps)","Normal (10/s)":"Normal (10 fps)","Hoch (30/s)":"High (30 fps)","Maximal (60/s)":"Maximum (60 fps)","Höher wirkt flüssiger (Tacho, Karte), kostet aber etwas Leistung im Spiel.":"Higher looks smoother (gauges, map) but costs a little game performance.","Fahrmodus-Wechsel (dieses Auto)":"Drive mode change (this car)","Helligkeit":"Brightness","Heute keine Termine":"No events today","Hintergrund":"Background","Hotels":"Hotels","Höhe":"Height","JETZT LÄUFT":"NOW PLAYING","Jetzt läuft":"Now Playing","Jetzt laeuft":"Now Playing","Kalender":"Calendar","Karte":"Map","Karten":"Maps","Karte aus den Spieldaten nicht verfügbar":"Map from game data not available","Karte wird beim Fahren aufgezeichnet":"Map is recorded while driving","Karte wird geladen …":"Loading map …","Kein Ziel":"No destination","Keine Position vom Spiel":"No position from the game","Keine Termine":"No events","Keine Wiedergabe":"Not playing","Keine weiteren Termine in den nächsten 7 Tagen":"No more events in the next 7 days","Klar":"Clear","Klicks aufs Display":"Clicks on display","Kreisverkehr":"Roundabout","Kurvenhinweise":"Corner hints","Leerlauf":"Neutral","Letzte Runde":"Last lap","Links":"Left","Links abbiegen":"Turn left","Linkskurve":"Left bend","Liter":"Liters","Los":"Go","Maus vom Rand weg schließt die Leiste. Ein Ziel aus der Spielkarte (M) übernimmt CorsaPlay automatisch.":"Move the mouse away to close. A destination set on the game map (M) is used automatically.","Mitte nachjustieren":"Re-center","Mittel":"Medium","Musik":"Music","NAVI · EIFEL":"NAV · EIFEL","Nach Scheinwerfer":"By headlights","Nach Uhrzeit":"By time of day","Nach Update prüfen":"Check for update","Nachts dunkler":"Darker at night","Nah":"Near","Navi":"Nav","Neu einmessen":"Recalibrate","Neue Bestzeit":"New best lap","Neue Strecke":"New track","Oben":"Top","Orte":"Places","Position":"Position","Prognose":"Forecast","Raster zum Einstellen":"Grid for adjusting","Rechts":"Right","Rechts abbiegen":"Turn right","Rechtskurve":"Right bend","Reichweite":"Range","Reifen":"Tyres","Restaurants":"Restaurants","Route wird berechnet …":"Calculating route …","Routenübersicht":"Route overview","Runde":"Lap","Runde & Sektoren":"Lap & sectors","Runden":"Laps","Rückwärts":"Reverse","Sehenswertes":"Sights","Seitenleiste":"Sidebar","Sektoren & Bremspunkte":"Sectors & brake points","Spiegeln":"Mirror","Spieldaten nach einem Update nicht lesbar – die Karte ist vom letzten Stand.":"Game data unreadable after an update – the map is from the last version.","Spotify oder einen anderen Player starten":"Start Spotify or another player","Spotify starten":"Start Spotify","Sprit":"Fuel","Sprit wird knapp":"Fuel is running low","Stil":"Style","Strecke":"Track","Symbole":"Icons","TOUCH PER MAUS":"MOUSE TOUCH","Tank":"Fuel","Tankstelle in der Nähe":"Nearby gas station","Tankstellen":"Gas stations","Taste wechselt App":"Button switches app","Tempo":"Speed","Termine":"Events","Treffpunkte":"Meeting points","Uhr":"Clock","Uhr II":"Clock II","Unten":"Bottom","Verbrauch Ø":"Avg consumption","Warnton bei zu schnell":"Speeding warning tone","Warteschlange und Jam":"Queue and Jam","Wasser · Öl":"Water · Oil","Weit":"Far","Weiter auf der Strecke":"Continue on the track","Weiter zum Ziel":"Continue to destination","Wenden":"U-turn","Widget links":"Left widget","Widget rechts":"Right widget","Wie Darstellung":"Match appearance","Zeiger anzeigen":"Show pointer","Ziel":"Destination","Ziel erreicht":"Destination reached","Zuletzt":"Recent","Zuletzt gehört":"Recently played","Min.":"min","Zurück":"Back","alle Autos":"all cars","kein Fahrzeug":"no vehicle","Öldruck":"Oil pressure","Übernehmen":"Apply","Übersicht":"Overview","wird beim Fahren aufgezeichnet":"recorded while driving","Songtext":"Lyrics","Suchen":"Search","Angepinnt":"Pinned","In der Nähe":"Nearby","Letzte Ziele":"Recent Places","Tankstelle":"Gas Station","Restaurant":"Restaurant","Hotel":"Hotel","Treffpunkt":"Meeting Point","Garage":"Garage","Sehenswürdigkeit":"Sight","Ort":"Place","Ziele":"Places","Keine Treffer":"No Results","Starten":"Start","Luftlinie":"straight line","ENTFERNUNG":"DISTANCE","ART":"TYPE","ANGEPINNT":"PINNED","Ja":"Yes","Nein":"No","Zurück zur Fahrt":"Back to Route","Route beenden":"End Route","Druck":"Pressure","Bremse":"Brake","Leistung":"Power","Elektronik":"Electronics","MOTORLEISTUNG":"ENGINE OUTPUT","LEISTUNG":"POWER","DREHMOMENT":"TORQUE","MOTOR":"ENGINE","Ladedruck":"Boost","Abgas":"Exhaust","Wasserdruck":"Water pressure","Kraftstoffdruck":"Fuel pressure","ohne Turbo":"no turbo","innen":"inner","Mitte":"middle","außen":"outer","Noch kalt":"Still cold","Zu viel Sturz":"Too much camber","Zu wenig Sturz":"Too little camber","Sturz passt":"Camber OK","Verschmutzt":"Dirty","Leicht verschmutzt":"Slightly dirty","Sauber":"Clean","Sturz":"Camber","Profil":"Tread","BREMSE & ANTRIEB":"BRAKES & DRIVETRAIN","Traktion (TC)":"Traction (TC)","Motorkennfeld":"Engine map","Bremsbalance":"Brake bias","Motorbremse":"Engine braking","Sperre Last":"Diff on power","Sperre Schub":"Diff on coast","fest":"fixed","vorne":"front","BREMSEN":"BRAKES","REIFEN & KAROSSERIE":"TYRES & BODY","Bremsbeläge vorne":"Front brake pads","Bremsbeläge hinten":"Rear brake pads","Bremsscheiben vorne":"Front brake discs","Bremsscheiben hinten":"Rear brake discs","Reifenprofil vorne":"Front tyre tread","Reifenprofil hinten":"Rear tyre tread","Karosserie":"Body","keine Daten":"no data","Keine Schäden":"No damage","Leichte Schäden":"Minor damage","Schwere Schäden":"Major damage","Alles in Ordnung":"All OK","Schaden am Fahrzeug":"Vehicle damaged","Service jetzt fällig":"Service due now","Service bald fällig":"Service due soon","Bremsen, Reifen und Karosserie ohne Befund":"Brakes, tyres and body all fine","Boxenstopp zur Reparatur empfohlen":"Pit stop for repairs recommended","wechseln":"replace","bald wechseln":"replace soon","Service":"Service","FAHREN":"DRIVING","REIFEN & BREMSEN":"TYRES & BRAKES","MOTOR & SPRIT":"ENGINE & FUEL","VORNE LINKS":"FRONT LEFT","VORNE RECHTS":"FRONT RIGHT","HINTEN LINKS":"REAR LEFT","HINTEN RECHTS":"REAR RIGHT","Wasser":"Water","Öl":"Oil","Schwer":"Heavy","CorsaPlay-Seite":"CorsaPlay page","Spiel-Display":"Game display","Spiel-Display (wie im echten Auto)":"Game display (like a real car)","Fahrmodus":"Drive mode","Gilt nur für dieses Auto. „Spiel-Display“: CorsaPlay blendet sich beim Umschalten des Fahrmodus kurz aus, das echte Display des Autos zeigt den Modus. „Aus“: z. B. wenn der Tacho den Wechsel schon zeigt.":"Only for this car. \"Game display\": when you change the drive mode, CorsaPlay hides briefly and the car's real display shows the mode. \"Off\": e.g. when the gauges already show the change.","VERBRAUCH · LETZTE 30 KM":"CONSUMPTION · LAST 30 KM","VERBRAUCH · LETZTE 19 MI":"CONSUMPTION · LAST 19 MI","Sonnig":"Sunny","Teilweise bewölkt":"Partly cloudy","Bedeckt":"Cloudy","STÜNDLICH · SPIELZEIT":"HOURLY · GAME TIME","STRECKE":"TRACK","Luft":"Air","Keiner":"None","Jetzt":"Now","Niederschlag":"Precipitation","Nass":"Wet","Kalt, wenig Grip":"Cold, low grip","Heiß, rutschig":"Hot, slippery","Trocken, gut":"Dry, good","Startet das Spiel, kommt hier das Wetter der Strecke.":"Once the game runs, the track weather shows here.","Eifel":"Eifel","Zu Beginn":"At start","Ø VERBRAUCH":"AVG. CONSUMPTION","REICHWEITE":"RANGE","VERBRAUCH · LETZTE 30 MIN":"CONSUMPTION · LAST 30 MIN","jetzt":"now","FAHRSTRECKE":"DISTANCE","FAHRZEIT":"DRIVING TIME","Ø TEMPO":"AVG. SPEED","HÖCHSTTEMPO":"TOP SPEED","Aktuell –":"Current –","Bordcomputer":"Trip computer","Fahrstrecke":"Distance","Fahrzeit":"Driving time","Ø Tempo":"Avg. speed","Ø Verbrauch":"Avg. consumption","Höchsttempo":"Top speed","Seit Start":"Since start","Seit Reset":"Since reset","Zurücksetzen":"Reset","Nochmal tippen":"Tap again","Seit CorsaPlay läuft":"Since CorsaPlay started","Mitteilungen":"Notifications","Mitteilungen zeigen":"Show notifications","Was du bekommst":"What you get","Rundenzeiten & Bestzeit":"Lap times & best lap","Tank-Assistent":"Fuel assistant","Reifentemperatur":"Tyre temperature","Boxengasse":"Pit lane","Flaggen":"Flags","Schaden":"Damage","Neues Tempolimit":"New speed limit","Neuer Titel":"New song","Banner unten im Display wie bei CarPlay. Antippen schließt sie, beim Tank-Assistenten startet es die Route zur nächsten Tankstelle.":"Banners at the bottom of the display like CarPlay. Tap to dismiss; for the fuel assistant, tapping starts the route to the nearest gas station.","Rundenzeiten, Sprit, Reifen, Boxengasse, Flaggen, Schaden und Wetter kommen aus dem Spiel. Tempolimit nur in der Eifel.":"Lap times, fuel, tyres, pit lane, flags, damage and weather come from the game. Speed limit only in the Eifel.","Banner unten im Display wie bei CarPlay. Der Tank-Assistent zeigt in der Eifel die nächste Tankstelle, Antippen startet die Route.":"Banners at the bottom of the display like CarPlay. In the Eifel the fuel assistant shows the nearest gas station; tap to start the route.","MITTEILUNGEN":"NOTIFICATIONS","Route":"Route","Öffnen":"Open","Tank fast leer":"Fuel almost empty","Gelbe Flagge":"Yellow flag","Gefahr auf der Strecke, nicht überholen":"Hazard on track, no overtaking","Blaue Flagge":"Blue flag","Schnelleres Auto hinter dir, Platz machen":"Faster car behind, let it pass","Schwarze Flagge":"Black flag","Disqualifiziert, in die Box":"Disqualified, go to the pits","Schwarz-weiße Flagge":"Black and white flag","Verwarnung für unsportliches Fahren":"Warning for unsporting behaviour","Zielflagge":"Chequered flag","Rennen beendet":"Race finished","Rote Flagge":"Red flag","Session unterbrochen":"Session stopped","Technische Flagge":"Meatball flag","Schaden, bitte an die Box":"Damage, please pit","Noch eine Runde":"One lap to go","Boxengassen-Begrenzer aus":"Pit limiter off","Zu schnell in der Boxengasse: Begrenzer einschalten":"Too fast in the pit lane: turn on the limiter","Begrenzer ist an":"Limiter is on","Begrenzer einschalten":"Turn on the limiter","Schaden am Auto":"Car damaged","Schwerer Schaden, besser an die Box":"Heavy damage, better pit","Leichter Schaden, Auto prüfen":"Light damage, check the car","Reifen zu heiß":"Tyres too hot","Reifen kalt":"Cold tyres","Weniger Grip, vorsichtig fahren":"Less grip, drive carefully","Es regnet":"It's raining","Asphalt nass, früher bremsen":"Wet track, brake earlier","Asphalt kühlt ab":"Track cooling down","Ab hier schneller erlaubt":"Higher limit from here","Ab hier langsamer":"Lower limit from here","Keine Wetterdaten":"No weather data","Starker Regen":"Heavy rain","Regen":"Rain","Klare Nacht":"Clear night","Kühl":"Cool","Sonnig und warm":"Sunny and warm","Heiter":"Fair","Asphalt":"Track","Grip":"Grip","Nass, früher bremsen":"Wet, brake earlier","Kalter Asphalt":"Cold track","Heißer Asphalt":"Hot track","Trocken":"Dry","WETTER":"WEATHER","BORDCOMPUTER · SEIT START":"TRIP COMPUTER · SINCE START","Radio pausiert":"Radio paused","Musik oder Radio starten":"Start music or radio","Internetradio · LIVE":"Internet radio · LIVE","ALLGEMEIN":"GENERAL","ANZEIGE":"DISPLAY","HOME-BILDSCHIRM":"HOME SCREEN","STATUSLEISTE":"STATUS BAR","FAHRHILFEN":"DRIVING AIDS","BEDIENUNG":"CONTROLS","Start":"Start","„Nachts dunkler“: Spielzeit 20 bis 6 Uhr oder mit Licht zusätzlich dunkler.":"“Darker at night”: game time 8 pm to 6 am or with lights on, extra dark.","Akku und Empfang oben in der Leiste, nur zur Optik wie CabPlay.":"Battery and signal at the top of the sidebar, just for looks like CabPlay.","Warnton: zweimal Piep ab 5 km/h über dem Limit. Kurven, Sektoren und Bremspunkte gibt es auf Rennstrecken.":"Warning: two beeps from 5 km/h over the limit. Turns, sectors and braking points are shown on race tracks.","Die zwei Kacheln auf der Seite Widgets.":"The two tiles on the Widgets page.","Klingt wie aus den Autolautsprechern, mit Kopfhörern am deutlichsten.":"Sounds like the car speakers, clearest with headphones.","Die Leiste geht am gewählten Bildschirmrand auf, wenn die Maus dorthin fährt; ein schmaler Griff zeigt, wo. Alles hier gibt es auch in der App Einstellungen im Auto-Display.":"The bar opens at the chosen screen edge when the mouse goes there; a slim handle shows where. Everything here is also in the Settings app on the car display.","Musik-Symbol":"Music icon","Automatisch (nach Player)":"Automatic (by player)","Handy-Akku":"Phone battery","Mobilfunk":"Cellular","Anzeigen":"Show","Lädt (Ladekabel)":"Charging (cable)","Lädt":"Charging","Tankstand":"Fuel level","Dynamisch (nach Verbindung)":"Dynamic (by connection)","Dynamisch":"Dynamic","Immer 5G":"Always 5G","Immer LTE":"Always LTE","Statusleiste":"Status bar","Empfang und Akku des „Handys“ oben in der Seitenleiste, nur zur Optik (wie CabPlay). „Anzeigen“: der Akku wird langsam leerer, „Lädt“: am Ladekabel, grün mit Blitz. „Tankstand“ zeigt den Sprit.":"Signal and battery of the “phone” at the top of the sidebar, just for looks (like CabPlay). “Show”: the battery slowly drains, “Charging”: on the cable, green with a bolt. “Fuel level” shows the fuel.","Noch nichts gehört.":"Nothing played yet.","Klang wie im Auto":"Car sound","Das Radio klingt wie eine Auto-Anlage: Türlautsprecher links und rechts, Hochtöner vorne, leisere Lautsprecher hinten und Bass, alles räumlich um den Fahrerplatz mit Innenraum-Hall (mit Kopfhörern am deutlichsten). Mit dem Tempo wird es lauter, damit es den Motor übertönt. Der Ton läuft neben dem Spiel her, nicht über dessen Soundsystem.":"The radio sounds like a car audio system: door speakers left and right, tweeters up front, quieter rear speakers and bass, all placed around the driver's seat with cabin reverb (clearest with headphones). It gets louder with speed so it stays above the engine. The sound plays alongside the game, not through its sound system.","Gerade läuft nichts.":"Nothing is playing.","Songtext wird gesucht …":"Searching for lyrics …","Der Songtext-Dienst ist gerade nicht erreichbar.":"The lyrics service is unavailable right now.","Instrumental – ohne Text.":"Instrumental – no lyrics.","Für diesen Titel gibt es keinen Songtext.":"No lyrics for this song.","Leicht links halten":"Keep slightly left","Leicht rechts halten":"Keep slightly right","Scharf links abbiegen":"Turn sharp left","Scharf rechts abbiegen":"Turn sharp right","Display":"Display","Sprache":"Language","DARSTELLUNG":"APPEARANCE","KARTE":"MAP","WIDGETS":"WIDGETS","LENKRAD":"STEERING WHEEL","NAVI":"NAV","ZIEL":"DESTINATION","Start":"Start","Demo":"Demo","Verbunden":"Connected","Getrennt":"Disconnected"};
var TR_DAY = { Montag: "Monday", Dienstag: "Tuesday", Mittwoch: "Wednesday", Donnerstag: "Thursday", Freitag: "Friday", Samstag: "Saturday", Sonntag: "Sunday",
  "Mo.": "Mon", "Di.": "Tue", "Mi.": "Wed", "Do.": "Thu", "Fr.": "Fri", "Sa.": "Sat", "So.": "Sun", "MO.": "MON", "DI.": "TUE", "MI.": "WED", "DO.": "THU", "FR.": "FRI", "SA.": "SAT", "SO.": "SUN" };
var TR_MON = { Januar: "January", Februar: "February", "März": "March", April: "April", Mai: "May", Juni: "June", Juli: "July", August: "August", September: "September",
  Oktober: "October", November: "November", Dezember: "December", "Jan.": "Jan", "Feb.": "Feb", "Apr.": "Apr", "Aug.": "Aug", "Sep.": "Sep", "Okt.": "Oct", "Nov.": "Nov", "Dez.": "Dec" };
var TR_SIDE = { links: "left", rechts: "right" };
(function () {
  var x = { "Ganztägig": "All day", "Ganztaegig": "All day", MORGEN: "TOMORROW",
    // Feiertage aus app/calendar.js
    "Neujahr": "New Year's Day", "Karfreitag": "Good Friday", "Ostersonntag": "Easter Sunday", "Ostermontag": "Easter Monday", "Tag der Arbeit": "Labour Day", "Christi Himmelfahrt": "Ascension Day", "Pfingstsonntag": "Whit Sunday", "Pfingstmontag": "Whit Monday", "Tag der Deutschen Einheit": "German Unity Day", "Heiligabend": "Christmas Eve", "1. Weihnachtstag": "Christmas Day", "2. Weihnachtstag": "Boxing Day", "Silvester": "New Year's Eve", "1. Advent": "1st Advent", "2. Advent": "2nd Advent", "3. Advent": "3rd Advent", "4. Advent": "4th Advent", "Rosenmontag": "Shrove Monday", "Valentinstag": "Valentine's Day", "Termin": "Event", Tankstelle: "Gas station", Treffpunkt: "Meeting point", "Sehenswürdigkeit": "Sight", FAHRPROGRAMM: "DRIVE MODE", Fahrprogramm: "Drive mode", HEUTE: "TODAY", Heute: "Today", Morgen: "Tomorrow",
    "Ideal (Bestsektoren)": "Ideal (best sectors)", "Runde ungültig": "Lap invalid", "Bestzeit": "Best", "läuft": "running", "letzte Runde": "last lap",
    "Eigene Termine: .ics-Datei (Google, Outlook, Apple) nach Dokumente\\CorsaPlay\\kalender": "Your own events: .ics file (Google, Outlook, Apple) in Documents\\CorsaPlay\\kalender" }, k2;
  for (k2 in x) TR_EN[k2] = x[k2];
  for (k2 in TR_DAY) if (k2.length > 3 && !/\./.test(k2)) TR_EN[k2.toUpperCase()] = TR_DAY[k2].toUpperCase(); // SONNTAG -> SUNDAY
})();
// Einheiten und feste Woerter in Texten mit Zahlen ("7282 U/min", "reicht fuer 7,3 Runden · 5,8 l/Runde", "· Bremse 340 °C")
var TR_UNITS = [[/ · Ankunft /g, " · arrival "], [/ Min\. · /g, " min · "], [/ U\/min\b/g, " rpm"], [/\/Runde\b/g, "/lap"], [/ Runden\b/g, " laps"], [/ Runde\b/g, " lap"], [/·(\s+)Bremse(\s)/g, "·$1Brake$2"],
  [/·(\s+)Beste(\s)/g, "·$1Best$2"], [/·(\s+)Letzte(\s)/g, "·$1Last$2"], [/\bStd\./g, "h"], [/ Min\./g, " min"], [/\bnoch /g, ""], [/ Uhr\b/g, ""]];
// Einheiten (Einstellung "Einheiten"): intern rechnet alles metrisch, umgerechnet wird nur fuer die Anzeige
var IMP = cfg.units === "imperial", U_SPD = IMP ? "mph" : "km/h", U_KM = IMP ? "mi" : "km", U_VOL = IMP ? "gal" : "l", U_T = IMP ? "°F" : "°C";
function uSpd(kmh) { return Math.round(IMP ? (kmh || 0) * 0.621371 : (kmh || 0)); }
function uLim(kmh) { return IMP ? Math.round(kmh * 0.621371 / 5) * 5 : kmh; } // Tempolimit: auf 5 mph gerundet wie ein Schild
function uKm(km) { return IMP ? km * 0.621371 : km; }
function uVol(l) { return IMP ? l / 3.78541 : l; }
function uDec(v, n) { return (Math.round(v * Math.pow(10, n)) / Math.pow(10, n)).toFixed(n).replace(".", DEC); }
function uTemp(c) { return Math.round(IMP ? c * 9 / 5 + 32 : c); }
var TR_RULES = [
  [/^Reichweite (.+)$/, function (m) { return "Range " + m[1]; }],
  [/^Bremse (.+)$/, function (m) { return "Brake " + m[1]; }],
  [/^H: (.+)°  T: (.+)°$/, function (m) { return "H: " + m[1] + "°  L: " + m[2] + "°"; }],
  [/^T: (.+)°$/, function (m) { return "L: " + m[1] + "°"; }],
  [/^Asphalt (.+)° · (.+) · Wetter aus dem Spiel$/, function (m) { return "Track " + m[1] + "° · " + tr(m[2]) + " · weather from the game"; }],
  [/^(.+) · (Nass|Kalt, wenig Grip|Heiß, rutschig|Trocken, gut)$/, function (m) { return m[1] + " · " + tr(m[2]); }],
  [/^Aktuell (.+)$/, function (m) { return "Current " + m[1]; }],
  [/^(.+) von (\d+ (?:l|gal))$/, function (m) { return m[1] + " of " + m[2]; }],
  [/^Noch (\d+) (km|mi) Reichweite(?: · Tankstelle in ca\. ([\d.,]+) (km|mi))?$/, function (m) { return m[1] + " " + m[2] + " range left" + (m[3] ? " · gas station about " + m[3] + " " + m[4] + " away" : ""); }],
  [/^Seit (\d+\.\d+\.\d+)$/, function (m) { return "Since " + m[1]; }],
  [/^Seit CorsaPlay läuft, (\d+:\d+) Uhr$/, function (m) { return "Since CorsaPlay started, " + m[1]; }],
  [/^Jetzt (.+) statt (.+), weniger Grip$/, function (m) { return "Now " + m[1] + " instead of " + m[2] + ", less grip"; }],
  [/^Luft (.+) · Asphalt (.+)$/, function (m) { return "Air " + m[1] + " · track " + m[2]; }],
  [/^Tempolimit (.+)$/, function (m) { return "Speed limit " + m[1]; }],
  [/^Du liegst auf P(\d+)$/, function (m) { return "You are P" + m[1]; }],
  [/^(VL|VR|HL|HR) (.+) · etwas Tempo raus, weniger rutschen$/, function (m) { return { VL: "FL", VR: "FR", HL: "RL", HR: "RR" }[m[1]] + " " + m[2] + " · ease off, less sliding"; }],
  // Ortsnamen vom Server: "Treffpunkt Adenau" -> "Meeting point Adenau"
  [/^(Tankstelle|Treffpunkt|Sehenswürdigkeit|Ort) (.+)$/, function (m) { return { Tankstelle: "Gas station", Treffpunkt: "Meeting point", "Sehenswürdigkeit": "Sight", Ort: "Place" }[m[1]] + " " + m[2]; }],
  [/^(.*?)(\s+›)$/, function (m) { return tr(m[1]) + m[2]; }],
  [/^Klick auf das blaue Kreuz (.*) im Display \((\d)\/4\) · Rechtsklick bricht ab$/, function (m) { return "Click the blue cross " + ({ "OBEN LINKS": "TOP LEFT", "OBEN RECHTS": "TOP RIGHT", "UNTEN RECHTS": "BOTTOM RIGHT", "UNTEN LINKS": "BOTTOM LEFT" }[m[1]] || m[1]) + " on the display (" + m[2] + "/4) · right-click cancels"; }],
  [/^Klick genau auf die Mitte des blauen Kreuzes im Display · Rechtsklick: (.*)$/, function (m) { return "Click exactly on the center of the blue cross · right-click: " + (m[1] === "abbrechen" ? "cancel" : "save without center"); }],
  [/^(Leicht|Scharf|Haarnadel) (links|rechts)$/, function (m) { return { Leicht: "Slight ", Scharf: "Sharp ", Haarnadel: "Hairpin " }[m[1]] + TR_SIDE[m[2]]; }],
  [/^Im Kreisverkehr (\d+)\. Ausfahrt nehmen$/, function (m) { return "At the roundabout, take exit " + m[1]; }],
  [/^(\d+)\. Ausfahrt$/, function (m) { return "Exit " + m[1]; }],
  [/^(RUNDE|Runde) (.*)$/, function (m) { return (m[1] === "RUNDE" ? "LAP " : "Lap ") + tr(m[2]); }],
  [/^(Beste|Letzte)(\s+)(.*)$/, function (m) { return (m[1] === "Beste" ? "Best" : "Last") + m[2] + m[3]; }],
  [/^(noch |reicht noch für |reicht für |reicht )(.*)$/, function (m) { return { "noch ": "", "reicht noch für ": "enough for ", "reicht für ": "enough for ", "reicht ": "enough for " }[m[1]] + tr(m[2]); }],
  [/^(.*?) Runden$/, function (m) { return m[1] + " laps"; }],
  [/^in (.*)$/, function (m) { return "in " + tr(m[1]); }],
  [/^(\d+) Min\.(.*)$/, function (m) { return m[1] + " min" + tr(m[2]); }],
  [/^ · Ankunft (.*)$/, function (m) { return " · arrival " + m[1]; }],
  [/^(.*) Std\.$/, function (m) { return m[1] + " h"; }],
  [/^(.*) Uhr$/, function (m) { return m[1]; }],
  [/^Morgen, (.*)$/, function (m) { return "Tomorrow, " + tr(m[1]); }],
  [/^Heute, (.*)$/, function (m) { return "Today, " + tr(m[1]); }],
  [/^Nächster Termin (.*)$/, function (m) { return "Next event " + tr(m[1]); }],
  [/^Übersicht · (.*)$/, function (m) { return "Overview · " + m[1]; }],
  [/^Richtung (.*)$/, function (m) { return "Toward " + m[1]; }],
  [/^Dann (.*)$/, function (m) { return "Then " + tr(m[1]); }],
  [/^(.*) zur Bestzeit$/, function (m) { return m[1] + " to best"; }],
  [/^von (\d+)$/, function (m) { return "of " + m[1]; }],
  [/^Neu: (.*)$/, function (m) { return "New: " + m[1]; }],
  [/^Neues Auto: (.*)$/, function (m) { return "New car: " + m[1]; }],
  [/^SCHRITT (\d+) VON (\d+) · (.*)$/, function (m) { var n = { DISPLAY: "DISPLAY", FORMAT: "FORMAT", TOUCH: "TOUCH", LENKRAD: "STEERING WHEEL" }; return "STEP " + m[1] + " OF " + m[2] + " · " + (n[m[3]] || m[3]); }],
  // Kalender-Widget: "Mo. 14. 12:00" / "Mo. 14. Ganztägig"
  [/^([A-Z][a-z]\.) (\d+)\. (.*)$/, function (m) { return TR_DAY[m[1]] ? TR_DAY[m[1]] + " " + m[2] + " " + tr(m[3]) : null; }],
  [/^(.*) von (.*)$/, function (m) { return /\d/.test(m[1]) ? m[1] + " of " + m[2] : null; }],
  [/^BILDSCHIRM · (.*)$/, function (m) { return "SCREEN · " + m[1]; }],
  // Datum: "Sonntag, 13. Dezember" -> "Sunday, December 13"; "So. 13. Dez." -> "Sun Dec 13"
  [/^([A-Za-zÄÖÜäöü]+\.?),? (\d+)\. ([A-Za-zÄÖÜäöü]+\.?)(.*)$/, function (m) { return TR_DAY[m[1]] && TR_MON[m[3]] ? TR_DAY[m[1]] + ", " + TR_MON[m[3]] + " " + m[2] + m[4] : null; }],
  [/^([A-Z]{2}) (\d+)\. ([A-ZÄÖÜ]+\.?)$/, function (m) { var d = TR_DAY[m[1].charAt(0) + m[1].charAt(1).toLowerCase() + "."], mo = null, kk; for (kk in TR_MON) if (kk.toUpperCase() === m[3]) mo = TR_MON[kk]; return d && mo ? d.toUpperCase() + " " + mo.toUpperCase() + " " + m[2] : null; }],
  [/^(\d+)\. ([A-Za-zÄÖÜäöü]+\.?)(.*)$/, function (m) { return TR_MON[m[2]] ? TR_MON[m[2]] + " " + m[1] + m[3] : null; }]
];
var trCache = {}, trN = 0;
function tr(t) {
  if (LANG !== "en" || t == null) return t;
  t = String(t);
  if (!/[A-Za-zÄÖÜäöüß]/.test(t)) return t;
  var c = trCache[t]; if (c != null) return c;
  var out = TR_EN[t] || TR_DAY[t] || TR_MON[t];
  for (var i = 0; out == null && i < TR_RULES.length; i++) { var m = TR_RULES[i][0].exec(t); if (m) out = TR_RULES[i][1](m); }
  if (out == null) out = t;
  if (/\d/.test(out)) for (var u = 0; u < TR_UNITS.length; u++) out = out.replace(TR_UNITS[u][0], TR_UNITS[u][1]);
  if (++trN > 3000) { trCache = {}; trN = 0; }
  trCache[t] = out;
  return out;
}
drawGrid(); // Raster-Ansicht (cfg.grid), jetzt mit Uebersetzung
function txt(parent, x, y, w, size, css, t) {
  var d = el("div", "position:absolute;left:" + Math.round(x) + "px;top:" + Math.round(y) + "px;width:" + Math.round(w) +
    "px;font-size:" + Math.round(size) + "px;line-height:1.25;white-space:nowrap;overflow:hidden;" + FONT + (css || ""), parent);
  if (t != null) d.textContent = tr(t);
  return d;
}
// Text auf die Breite kuerzen ("…"): Gameface bricht lange Zeilen trotz nowrap um, dann ueberlappen Titel und Interpret
// Breite eines Textes schaetzen (Inter): je Zeichenart eigene Breite in Schriftgroessen, fett ~6 % breiter
function textW(t, fs2, bold) {
  var w = 0, i, c;
  for (i = 0; i < t.length; i++) {
    c = t.charAt(i);
    w += /[ilI.,:;'|!]/.test(c) ? 0.27 : c === " " ? 0.27 : /[mwMW]/.test(c) ? 0.86 : /[A-ZÄÖÜ]/.test(c) ? 0.68 : /[0-9]/.test(c) ? 0.6 : /[ftrj]/.test(c) ? 0.36 : 0.55;
  }
  return w * fs2 * (bold ? 1.06 : 1);
}
function fitT(d, t) {
  t = tr(t || ""); var w = parseFloat(d.style.width) || 0, fs2 = parseFloat(d.style.fontSize) || 16, bold = /bold|[6-9]00/.test(d.style.fontWeight || d.style.cssText);
  if (textW(t, fs2, bold) <= w) { d.textContent = tr(t); return; }
  var n = t.length; while (n > 1 && textW(t.slice(0, n) + "…", fs2, bold) > w) n--;
  d.textContent = tr(t.slice(0, n).replace(/\s+$/, "") + "…");
}
var SHADOW = "box-shadow:0 " + k(0.8) + "px " + k(2.4) + "px rgba(0,0,0,0.2);";
var GLASS = "background:rgba(255,255,255,0.6);border:1px solid rgba(255,255,255,0.85);" + SHADOW;
var DARK = "color:#000;", MUTED = "color:rgba(0,0,0,0.5);", WHITE = "color:#fff;", WHITE2 = "color:rgba(255,255,255,0.8);";
// --- Hell/Dunkel wie CabPlay ([data-theme]): Farben je Schema; beim Wechsel wird alles neu aufgebaut ---
var TH = "", MTHEME = "", INK, TRACK, SEPC, MAPBG, MAPEDGE, MAPROAD, SIDEBG, SIDEWIN;
function applyTheme(th) {
  TH = th; var d = th === "dark";
  // Karte eigenes Hell/Dunkel (Einstellung Kartenfarbe), sonst wie die Darstellung
  MTHEME = cfg.mapTheme === "light" || cfg.mapTheme === "dark" ? cfg.mapTheme : th; var md = MTHEME === "dark";
  INK = d ? "#fff" : "#000";
  DARK = "color:" + INK + ";"; MUTED = d ? "color:rgba(235,235,245,0.64);" : "color:rgba(0,0,0,0.5);";
  GLASS = (d ? "background:rgba(36,36,42,0.55);border:1px solid rgba(255,255,255,0.16);" : "background:rgba(255,255,255,0.6);border:1px solid rgba(255,255,255,0.85);") + SHADOW;
  TRACK = d ? "rgba(255,255,255,0.16)" : "rgba(0,0,0,0.1)";
  SEPC = d ? "rgba(255,255,255,0.1)" : "rgba(0,0,0,0.1)";
  MAPBG = md ? "#1d2027" : "#f2f1ed"; MAPEDGE = md ? "#2c3038" : "#cdc8be"; MAPROAD = md ? "#5d6371" : "#ffffff";
  SIDEBG = d ? "background:rgba(26,26,32,0.6);border:1px solid rgba(255,255,255,0.14);" : "background:rgba(250,250,253,0.45);border:1px solid rgba(255,255,255,0.75);";
  SIDEWIN = d ? "rgba(38,38,44,0.95)" : "rgba(250,250,253,0.9)";
}
// Kartenstil wie CabPlay (maplayers.js STYLES): Apple Karten oder Google Maps, je hell/dunkel
function MS() { return cfg.mapStyle === "google" ? "google" : "apple"; }
function MTH() { return MS() + "-" + MTHEME; }
var MAPSTY = {
  "apple-light": { road: "#ffffff", edge: "#c9c2b6", bg: "#f4f2ee", route: ["#0b5bd3", "#2f8bff"], banner: "rgba(24,24,27,0.92)" },
  "apple-dark": { road: "#64768d", edge: "#283849", bg: "#334459", route: ["#0a5fd8", "#3d8bff"], banner: "rgba(24,24,27,0.92)" },
  "google-light": { road: "#ffffff", edge: "#aeb7c8", bg: "#f6f6f2", route: ["#2a00a8", "#3e06e6"], banner: "#0b5f5c" },
  "google-dark": { road: "#667aa0", edge: "#4f6386", bg: "#18334f", route: ["#005872", "#00d6ec"], banner: "#0b5f5c" }
};
function MSTY() { return MAPSTY[MTH()] || MAPSTY["apple-light"]; }
function wantTheme() {
  var m = cfg.theme || "auto", t = API.shared.telemetry;
  if (m === "light" || m === "dark") return m;
  if (m === "lights") return t && t.car && t.car.lights ? "dark" : "light";
  // nach Uhrzeit: im Spiel die Spielzeit, sonst die PC-Uhr; dunkel von 20 bis 6 Uhr (wie CabPlay)
  var h = t && t.source === "acevo" && t.session && t.session.clock ? t.session.clock[0] : new Date().getHours();
  return h >= 20 || h < 6 ? "dark" : "light";
}
applyTheme(wantTheme());
function card(x, y, w, h, css) { return box(scr, x, y, w, h, GLASS + "border-radius:" + k(2.6) + "px;overflow:hidden;" + (css || "")); }

// Cover-Hintergrund: verwischtes Mini-Bild und Grundfarbe kommen vom Musik-Helfer (wie CabPlay np-bg und --art)
function artBg(d) {
  var want = keep.blur || "";
  if (d.__u !== want) { d.__u = want; d.style.backgroundImage = want ? "url('" + want + "')" : "none"; }
  d.style.backgroundColor = keep.color || "#2a2a2a";
}
function setCover(d) {
  var want = API.shared.coverUrl && API.shared.music && API.shared.music.artId === API.shared.coverId ? API.shared.coverUrl : "";
  if (d.__url !== want) { d.__url = want; d.style.backgroundImage = want ? "url('" + want + "')" : "none"; }
}
// Verlaeufe aus CabPlays Hintergrund-Katalog (die Bildpaare schickt der Server)
var WPCSS = {
  liquid: "radial-gradient(70% 90% at 15% 20%, #3a7bd5 0%, transparent 60%), radial-gradient(60% 80% at 85% 75%, #b24bd8 0%, transparent 60%), radial-gradient(50% 60% at 60% 15%, #2fd1c5 0%, transparent 60%), linear-gradient(160deg, #0a1030, #120822)",
  aurora: "radial-gradient(120% 90% at 15% 10%, #2b6f6a 0%, transparent 55%), radial-gradient(90% 80% at 85% 30%, #3b2a7a 0%, transparent 60%), linear-gradient(160deg, #06121c, #0b0b1a)",
  ocean: "radial-gradient(100% 80% at 80% 0%, #1b6fb5 0%, transparent 60%), linear-gradient(180deg, #062644, #020b16)",
  sunset: "radial-gradient(110% 80% at 50% 110%, #ff7a3d 0%, transparent 55%), linear-gradient(180deg, #2a1240, #5a1e3a 60%, #8a3b2a)",
  dune: "radial-gradient(90% 70% at 20% 100%, #e0894a 0%, transparent 60%), radial-gradient(80% 70% at 90% 10%, #7a4bb0 0%, transparent 55%), linear-gradient(170deg, #2a1a2e, #160d14)",
  forest: "radial-gradient(100% 90% at 20% 100%, #1f6b3a 0%, transparent 60%), linear-gradient(170deg, #0b1f14, #050c08)",
  graphite: "linear-gradient(160deg, #2c2c2e, #0c0c0d)",
  night: "#000000",
  dawn: "radial-gradient(120% 90% at 70% 0%, #ffd9a8 0%, transparent 60%), linear-gradient(180deg, #a8c8f0, #e8eef8)"
};
// Farbpaare wie CabPlays GitHub-Version (dort ohne die Apple-Bilder): je hell und dunkel ein eigener Verlauf
// [Licht, Mitte, Rand]; gleiche Formel wie CabPlay "soft()"
var WPPAIR = {
  blue: [["#cfe0f5", "#8fb1dd", "#5d86bd"], ["#2c5490", "#132a52", "#060d1c"]],
  lavender: [["#e6def6", "#b7a8e0", "#8a78bf"], ["#4a4280", "#231f45", "#0c0a1c"]],
  rose: [["#f3e1de", "#d7aba6", "#a87a76"], ["#6e2a2a", "#3a1414", "#140606"]],
  aqua: [["#e0f0f3", "#9fc7cf", "#6a98a3"], ["#2f5a63", "#14292e", "#050c0e"]],
  green: [["#e5f0d8", "#aac698", "#7a9a68"], ["#4a6b3a", "#1f3018", "#080f06"]],
  gold: [["#f2e6d2", "#c8a77d", "#7d7f9c"], ["#4d4a78", "#24223f", "#0b0a16"]],
  silver: [["#eef2f6", "#b7c4d1", "#8796a6"], ["#3c4a5c", "#1a222d", "#07090d"]],
  mauve: [["#efdfe3", "#c7a6b4", "#8e7690"], ["#6a5679", "#352a40", "#140f19"]]
};
function wpSoft(c) { return "radial-gradient(85% 75% at 28% 18%, " + c[0] + " 0%, transparent 62%), radial-gradient(70% 70% at 88% 82%, " + c[1] + " 0%, transparent 65%), linear-gradient(155deg, " + c[1] + ", " + c[2] + ")"; }
function paintWallpaper() {
  if (!side.wp) return;
  var name = cfg.wallpaper || "blue", W = keep.wps || {}, want, css = WPCSS[name] || (WPPAIR[name] ? wpSoft(WPPAIR[name][TH === "dark" ? 1 : 0]) : "");
  want = css ? "" : (TH === "dark" ? W[name + "|dark"] || W[name + "|light"] : W[name + "|light"] || W[name + "|dark"]) || "";
  var k2 = css || want;
  if (side.wp.__u === k2) return;
  side.wp.__u = k2;
  side.wp.style.background = css || "none";
  if (!css) { side.wp.style.backgroundImage = want ? "url('" + want + "')" : "none"; side.wp.style.backgroundSize = "cover"; side.wp.style.backgroundPosition = "center"; }
}
function isSpotify() { var m = API.shared.music; return !!(m && /spotify/i.test(m.app || "")); }
// Musik-Symbol und -Name: wie eingestellt (Apple Music / Spotify) oder automatisch nach dem laufenden Player
function spotifyLook() { return cfg.musicIcon === "spotify" ? true : cfg.musicIcon === "apple" ? false : isSpotify(); }

// --- App-Symbole (eigene CSS-Zeichnungen im Stil der CabPlay-Symbole) ---
// Apps im Raster und Dock. Dashboard und Widgets sind wie in CarPlay Seiten (Wischen bzw. "Display Page Cycle" am Lenkrad)
var APPS = [
  { id: "map", name: "Karte", kind: "nav" }, { id: "music", name: "Musik", kind: "audio" }, { id: "radio", name: "Radio", kind: "audio" }, { id: "nowplaying", name: "Jetzt läuft", kind: "system" }, { id: "car", name: "Fahrzeug", kind: "other" },
  { id: "laps", name: "Runden", kind: "other" }, { id: "trip", name: "Bordcomputer", kind: "other" }, { id: "weather", name: "Wetter", kind: "other" }, { id: "cal", name: "Kalender", kind: "other" }, { id: "ambient", name: "Ambiente", kind: "other" }, { id: "standby", name: "Display aus", kind: "other" }, { id: "settings", name: "Einstellungen", kind: "other" }
];
var PAGE_NAMES = { home: "Home", dash: "Dashboard", widgets: "Widgets" };
// Farben fuer "App anpassen" genau wie CabPlay (defaults.js COLORS): oben hell, unten kraeftig
var CUST_COL = { blue: ["#5ac8fa", "#0a84ff"], indigo: ["#8e8cff", "#4b44e0"], cyan: ["#7fe3ff", "#18a7d8"], green: ["#3ae374", "#1db954"], mint: ["#8ff0d0", "#1fbf8f"],
  teal: ["#64e3d4", "#00a3a3"], yellow: ["#ffe066", "#f5b800"], orange: ["#ffb340", "#ff7a00"], red: ["#ff6b6b", "#e0312b"], pink: ["#ff8fb8", "#ff2d78"],
  purple: ["#c38bff", "#7d3cff"], graphite: ["#5b5b60", "#2c2c2e"], gray: ["#a1a1a6", "#636366"] };
var CUST_KEYS = ["blue", "indigo", "cyan", "green", "mint", "teal", "yellow", "orange", "red", "pink", "purple", "graphite", "gray"];
function appColor(id) { var c = cfg.appColors && cfg.appColors[id]; return c && CUST_COL[c] ? CUST_COL[c] : null; }
// Apps in der eigenen Reihenfolge; Apps, die (noch) nicht in der Liste stehen, kommen in Standard-Reihenfolge ans Ende
function orderedApps(order) {
  var o = order || cfg.appOrder || [];
  return APPS.slice().sort(function (a, b) {
    var ia = o.indexOf(a.id), ib = o.indexOf(b.id);
    return (ia < 0 ? 1000 + APPS.indexOf(a) : ia) - (ib < 0 ? 1000 + APPS.indexOf(b) : ib);
  });
}
function appInfo(id) { return APPS.filter(function (a) { return a.id === id; })[0]; }
function appName(id) { if (id === "map") return MS() === "google" ? "Google Maps" : "Karten"; return id === "music" && spotifyLook() ? "Spotify" : PAGE_NAMES[id] || (appInfo(id) || {}).name; }
// Seitenleiste wie CarPlay/CabPlay: Navi und Audio fest, darunter die zwei zuletzt benutzten anderen Apps;
// eine neu geoeffnete App ersetzt die laenger nicht benutzte der beiden, Apps behalten ihren Platz
var REC = keep.rec || (keep.rec = { nav: "map", audio: "music", other: "car", other2: "laps", next: "other2" });
function dockApps() { return [REC.nav, REC.audio, REC.other, REC.other2]; }
function rememberRecent(id) {
  var a = appInfo(id); if (!a || id === "standby") return false;
  if (a.kind !== "other") { if (REC[a.kind] === id) return false; REC[a.kind] = id; return true; }
  if (REC.other === id || REC.other2 === id) { REC.next = REC.other === id ? "other2" : "other"; return false; }
  REC[REC.next] = id; REC.next = REC.next === "other" ? "other2" : "other";
  return true;
}
// CabPlay-Symbole (vom Server als PNG; einmal aus CabPlay gerendert): Karte, Musik, Fahrzeug, Dashboard, Display aus
// Symbol-Stil wie CabPlay (Farbig / Dunkel / Klar), unabhaengig von Hell/Dunkel der Oberflaeche
function iconStyle() { return cfg.iconStyle === "dark" || cfg.iconStyle === "clear" ? cfg.iconStyle : "color"; }
function cabIcon(id) {
  var I = keep.icons, st = iconStyle(); if (!I) return "";
  var sp = spotifyLook(), n;
  // Karten-Symbol nach Kartenstil: Apple Karten (a-maps, c-/d-amaps) oder Google Maps (b-maps, c-/d-maps), wie CabPlay
  var ap = MS() === "apple";
  if (st === "color") n = { map: ap ? "a-maps" : "b-maps", music: sp ? "b-music" : "a-music", car: "b-ultra", dash: "b-dashboard", standby: "b-standby", laps: "b-laps" }[id];
  else { var p = st === "dark" ? "d-" : "c-"; n = { map: p + (ap ? "amaps" : "maps"), music: sp ? p + "music" : p + "amusic", car: p + "ultra", dash: p + "dashboard", standby: p + "standby", laps: p + "laps" }[id]; }
  // Einstellungen und Radio genau wie CabPlay (appicons.js, als PNG gerendert) in allen drei Stilen: Farbe, Klar/Glas, Dunkel
  if (id === "settings" || id === "radio" || id === "nowplaying" || id === "trip" || id === "weather") n = (st === "dark" ? "d-" : st === "color" ? "b-" : "c-") + id;
  return (n && I[n]) || "";
}
function icon(parent, id, x, y, s) {
  var cc = appColor(id), png = cc ? "" : cabIcon(id), ist = iconStyle();
  // Glas wie CabPlay: heller Verlauf von links oben, helle Kante
  var glassBg = "background-color:transparent;background:linear-gradient(160deg,rgba(255,255,255,0.22),rgba(255,255,255,0.08));border:" + Math.max(1, Math.round(s * 0.012)) + "px solid rgba(255,255,255,0.38);box-sizing:border-box;";
  // wie CabPlay: Glas mit hellem Schimmer oben, Dunkel mit feiner heller Kante (als eigene Ebene, das kann Gameface sicher)
  function sheen(el) {
    if (ist === "clear") box(el, 0, 0, s, s * 0.55, "border-radius:" + Math.round(s * 0.24) + "px " + Math.round(s * 0.24) + "px 0 0;background:linear-gradient(180deg,rgba(255,255,255,0.2),rgba(255,255,255,0));");
    else if (ist === "dark") box(el, 0, 0, s, s, "box-sizing:border-box;border-radius:" + Math.round(s * 0.24) + "px;border:" + Math.max(1, Math.round(s * 0.012)) + "px solid rgba(255,255,255,0.13);");
    return el;
  }
  if (png) return sheen(box(parent, x, y, s, s, "border-radius:" + Math.round(s * 0.24) + "px;" + (ist === "clear" ? glassBg : "") + "background-image:url(\x27" + png + "\x27)" + (ist === "clear" ? ",linear-gradient(160deg,rgba(255,255,255,0.22),rgba(255,255,255,0.08))" : "") + ";background-size:cover;background-position:center;" +
    "box-shadow:0 " + Math.round(s * 0.05) + "px " + Math.round(s * 0.12) + "px rgba(0,0,0,0.25);"));
  if (id === "music" && spotifyLook() && !cc) id = "spotify";
  var bg = { radio: "#ff6b6b,#e0312b", settings: "#aeaeb2,#636366", ambient: "#5e2bff,#d6249f", standby: "#3a3a3c,#000000", dash: "#48484a,#1c1c1e", music: "#ff6a7d,#e5194a", car: "#64d2ff,#0a84ff", laps: "#ffc04d,#ff7a00", map: "#ffffff,#eef1f4", cal: "#ffffff,#f2f2f5", widgets: "#5e5ce6,#2c2a8f", spotify: "#1a1a1a,#000000",
    nowplaying: "#ff6a7d,#e5194a", trip: "#ffc04d,#ff7a00", weather: "#5ac8fa,#0a84ff" }[id];
  if (cc) bg = cc[0] + "," + cc[1];
  var b = box(parent, x, y, s, s, "border-radius:" + Math.round(s * 0.24) + "px;" + (ist === "dark" ? "background:linear-gradient(180deg,#2c2c30,#0e0e10);" : ist === "clear" ? glassBg : "background:linear-gradient(180deg," + bg + ");") +
    "box-shadow:0 " + Math.round(s * 0.05) + "px " + Math.round(s * 0.12) + "px rgba(0,0,0,0.25);overflow:hidden;");
  function p(x2, y2, w2, h2, css) { return box(b, s * x2, s * y2, s * w2, s * h2, css); }
  function rr0(f) { return "border-radius:" + Math.round(s * f) + "px;"; }
  function rr(f) { return "border-radius:" + Math.round(s * f) + "px;"; }
  var gc = cc ? (ist === "dark" ? cc[0] : "#fff") : ist === "dark" ? { laps: "#ff9f0a", car: "#0a84ff", music: "#ff375f" }[id] || "#fff" : "#fff", w = "background:" + gc + ";";
  // Glyphe als vorgerendertes PNG (tools/render-glyphs.js; auch in den Farben fuer "App anpassen")
  function gly(name, f) { p(f, f, 1 - 2 * f, 1 - 2 * f, "background-size:100% 100%;background-image:" + cpSvg(name, gc, 2) + ";"); }
  if (id === "nowplaying") { [[0.22, 0.42, 0.16], [0.34, 0.3, 0.4], [0.46, 0.2, 0.6], [0.58, 0.34, 0.32], [0.7, 0.44, 0.12]].forEach(function (a) { p(a[0], a[1], 0.08, a[2], w + rr0(0.04)); }); }
  if (id === "trip") gly("route", 0.2);
  if (id === "weather") gly("sun", 0.18);
  if (id === "dash") { p(0.2, 0.2, 0.27, 0.27, w + rr(0.06)); p(0.53, 0.2, 0.27, 0.27, w + "opacity:.7;" + rr(0.06)); p(0.2, 0.53, 0.27, 0.27, w + "opacity:.7;" + rr(0.06)); p(0.53, 0.53, 0.27, 0.27, w + rr(0.06)); }
  if (id === "music") { p(0.24, 0.6, 0.2, 0.17, w + "border-radius:50%;"); p(0.6, 0.53, 0.2, 0.17, w + "border-radius:50%;");
    p(0.38, 0.24, 0.06, 0.45, w); p(0.74, 0.18, 0.06, 0.45, w); p(0.38, 0.2, 0.42, 0.09, w + "transform:skewY(-11deg);"); }
  if (id === "spotify") {
    var g = p(0.15, 0.15, 0.7, 0.7, "background:#1ed760;border-radius:50%;overflow:hidden;"), gs = s * 0.7;
    [[0.15, 0.25, 0.7, 0.1], [0.2, 0.43, 0.6, 0.085], [0.26, 0.59, 0.48, 0.07]].forEach(function (a) {
      box(g, gs * a[0], gs * a[1], gs * a[2], gs * a[2] * 0.8, "box-sizing:border-box;border-radius:50%;border:" + Math.max(1, Math.round(gs * a[3])) +
        "px solid transparent;border-top-color:#000;");
    });
  }
  if (id === "car") { p(0.17, 0.22, 0.66, 0.66, "box-sizing:border-box;border:" + Math.round(s * 0.07) + "px solid " + gc + ";border-radius:50%;border-bottom-color:transparent;");
    p(0.475, 0.3, 0.05, 0.25, w + "transform-origin:50% 100%;transform:rotate(40deg);" + rr(0.03)); p(0.44, 0.5, 0.12, 0.12, w + "border-radius:50%;"); }
  if (id === "laps") {
    // Stoppuhr wie bei iOS: Ring, Krone oben, Knopf schraeg rechts, Zeiger auf 2 Uhr, Mittelpunkt
    p(0.21, 0.27, 0.58, 0.58, "box-sizing:border-box;border:" + Math.round(s * 0.075) + "px solid " + gc + ";border-radius:50%;");
    p(0.41, 0.12, 0.18, 0.08, w + rr(0.03)); p(0.475, 0.18, 0.05, 0.1, w);
    p(0.71, 0.21, 0.09, 0.06, w + rr(0.02) + "transform:rotate(45deg);");
    p(0.475, 0.37, 0.05, 0.2, w + rr(0.025) + "transform-origin:50% 100%;transform:rotate(40deg);");
    p(0.455, 0.535, 0.09, 0.09, w + "border-radius:50%;");
  }
  if (id === "ambient") {
    // Lichtleiste mit Schein und drei Strahlen: im Hellen weiss auf dem Lila-Pink-Verlauf, im Dunkeln (wie die anderen
    // dunklen Symbole) die Glyphe selbst in diesem Verlauf: oben lila, unten pink, ueber alle Teile durchgehend
    var A0 = [94, 43, 255], A1 = [214, 36, 159], G0 = 0.18, G1 = 0.78;
    function acAt(fy) { var f = Math.max(0, Math.min(1, (fy - G0) / (G1 - G0))); return "rgb(" + [0, 1, 2].map(function (i) { return Math.round(A0[i] + (A1[i] - A0[i]) * f); }).join(",") + ")"; }
    function acBg(y0, h0) { if (cc) return "background:" + gc + ";"; return ist === "dark" ? "background:linear-gradient(180deg," + acAt(y0) + "," + acAt(y0 + h0) + ");" : "background:#ffffff;"; }
    var glow = cc ? rgba(gc, 0.5) : ist === "dark" ? "rgba(180,40,200,0.5)" : rgba("#ffffff", 0.55);
    p(0.18, 0.44, 0.64, 0.3, "border-radius:50%;background:radial-gradient(closest-side, " + glow + ", transparent);");
    p(0.2, 0.56, 0.6, 0.085, acBg(0.56, 0.085) + rr(0.045));
    p(0.475, 0.2, 0.05, 0.16, acBg(0.2, 0.16) + rr(0.025));
    p(0.3, 0.27, 0.05, 0.13, acBg(0.27, 0.13) + rr(0.025) + "transform:rotate(-35deg);");
    p(0.65, 0.27, 0.05, 0.13, acBg(0.27, 0.13) + rr(0.025) + "transform:rotate(35deg);");
    p(0.2, 0.7, 0.6, 0.05, acBg(0.7, 0.05) + "opacity:0.45;" + rr(0.025));
  }
  if (id === "radio") p(0.18, 0.18, 0.64, 0.64, "background-size:100% 100%;background-image:" + cpSvg("radio", cc ? gc : ist === "dark" ? "#ff6b6b" : "#fff", 2) + ";"); // CabPlay-Radio (rot, Radio-Glyphe)
  if (id === "settings") {
    // Zahnrad aus CabPlay (ui/icons.js "settings", 24er-Raster) als SVG-Bild
    var gw = ist === "dark" ? "#aeaeb2" : "#fff";
    if (cc) gly("settings", 0.14); else
    p(0.14, 0.14, 0.72, 0.72, "background-size:100% 100%;background-image:" + svgUrl(24, 24, '<path fill="' + gw + '" fill-rule="evenodd" d="M13.7 2.5l.5 2.4a7.6 7.6 0 0 1 1.9 1.1l2.3-.8 1.7 3-1.8 1.6a7.7 7.7 0 0 1 0 2.2l1.8 1.6-1.7 3-2.3-.8a7.6 7.6 0 0 1-1.9 1.1l-.5 2.4h-3.4l-.5-2.4a7.6 7.6 0 0 1-1.9-1.1l-2.3.8-1.7-3 1.8-1.6a7.7 7.7 0 0 1 0-2.2L3.8 8.2l1.7-3 2.3.8a7.6 7.6 0 0 1 1.9-1.1l.5-2.4zM12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"/>') + ";");
  }
  if (id === "standby") { var sc = p(0.2, 0.28, 0.6, 0.44, "box-sizing:border-box;border:" + Math.max(1, Math.round(s * 0.03)) + "px solid rgba(255,255,255,0.6);" + rr(0.08));
    txt(sc, 0, s * 0.08, s * 0.56, s * 0.2, "color:#fff;text-align:center;font-weight:bold;", "9:41"); p(0.66, 0.16, 0.12, 0.12, "background:#ffd60a;border-radius:50%;"); }
  if (id === "widgets") {
    p(0.16, 0.16, 0.32, 0.68, "background:rgba(255,255,255,0.9);" + rr(0.07));
    p(0.24, 0.42, 0.16, 0.16, "box-sizing:border-box;border:" + Math.max(1, Math.round(s * 0.03)) + "px solid #1c1c1e;border-radius:50%;");
    p(0.54, 0.16, 0.3, 0.32, "background:#30d158;" + rr(0.07)); p(0.54, 0.52, 0.3, 0.32, "background:rgba(255,255,255,0.55);" + rr(0.07)); }
  if (id === "cal") { var nd = new Date();
    txt(b, 0, s * 0.11, s, s * 0.16, "color:" + (cc ? (ist === "dark" ? cc[0] : "#fff") : "#ff3b30") + ";text-align:center;font-weight:600;letter-spacing:0.02em;", ["SO.", "MO.", "DI.", "MI.", "DO.", "FR.", "SA."][nd.getDay()]);
    txt(b, 0, s * 0.27, s, s * 0.56, "color:" + (ist === "color" && !cc ? "#1c1c1e" : "#fff") + ";text-align:center;font-weight:300;letter-spacing:-0.03em;", String(nd.getDate())); }
  if (id === "map" && cc) {
    p(0.3, 0.15, 0.4, 0.4, w + "border-radius:50% 50% 50% 0;transform:rotate(-45deg);");
    p(0.43, 0.28, 0.14, 0.14, "border-radius:50%;background:" + (ist === "color" ? cc[1] : "#1c1c1e") + ";");
    p(0.36, 0.72, 0.28, 0.07, w + "opacity:0.45;border-radius:50%;");
  } else if (id === "map") { p(-0.1, 0.55, 1.2, 0.16, "background:#ffd60a;transform:rotate(-28deg);"); p(0.45, -0.1, 0.14, 1.2, "background:#c7d3df;transform:rotate(18deg);");
    p(0.3, 0.12, 0.4, 0.4, "background:#ea4335;border-radius:50% 50% 50% 0;transform:rotate(-45deg);"); p(0.43, 0.25, 0.14, 0.14, w + "border-radius:50%;"); }
  return sheen(b);
}
// Wiedergabe-Symbole (Dreiecke aus Rahmen, Pause aus zwei Balken) wie in CabPlay: Zurueck, Wiedergabe, Weiter
function tri(parent, x, y, s, col) { return box(parent, x, y, 0, 0, "border-style:solid;border-color:transparent;border-left-color:" + col +
  ";border-width:" + Math.round(s / 2) + "px 0 " + Math.round(s / 2) + "px " + Math.round(s * 0.85) + "px;"); }
function triL(parent, x, y, s, col) { return box(parent, x, y, 0, 0, "border-style:solid;border-color:transparent;border-right-color:" + col +
  ";border-width:" + Math.round(s / 2) + "px " + Math.round(s * 0.85) + "px " + Math.round(s / 2) + "px 0;"); }
function transport(parent, cx, cy, s, col, gap) {
  var o = {}, g2 = gap || s * 2.6;
  triL(parent, cx - g2 - s * 0.85, cy - s * 0.35, s * 0.7, col); triL(parent, cx - g2 - s * 0.25, cy - s * 0.35, s * 0.7, col);
  o.play = tri(parent, cx - s * 0.35, cy - s * 0.5, s, col);
  o.pause = box(parent, cx - s * 0.4, cy - s * 0.5, s * 0.8, s, "");
  box(o.pause, 0, 0, s * 0.28, s, "background:" + col + ";border-radius:" + Math.round(s * 0.06) + "px;");
  box(o.pause, s * 0.52, 0, s * 0.28, s, "background:" + col + ";border-radius:" + Math.round(s * 0.06) + "px;");
  tri(parent, cx + g2 - s * 0.35, cy - s * 0.35, s * 0.7, col); tri(parent, cx + g2 + s * 0.25, cy - s * 0.35, s * 0.7, col);
  // Tippflaechen fuer Touch per Maus (Zurueck / Wiedergabe / Weiter)
  if (isMedia) [["previous", -g2], ["toggle", 0], ["next", g2]].forEach(function (b) {
    tap(box(parent, cx + b[1] - s * 1.3, cy - s * 1.1, s * 2.6, s * 2.2, "pointer-events:none;"), function () {
      if (radioOn() && keep.app !== "music") API.send(b[0] === "toggle" ? { t: "radio", cmd: "toggle" } : { t: "radio", cmd: "step", dir: b[0] === "next" ? 1 : -1 });
      else API.send({ t: "media", cmd: b[0] });
    });
  });
  return o;
}

// --- Werte ---
function T() { return API.shared.telemetry || null; }
function lapTime(ms) {
  if (!(ms > 0) || ms > 36e6) return "–:––.–––";
  var m = Math.floor(ms / 60000), sec = Math.floor(ms / 1000) % 60, t = ms % 1000;
  return m + ":" + (sec < 10 ? "0" : "") + sec + "." + ("00" + t).slice(-3);
}
function delta(ms) { if (typeof ms !== "number" || Math.abs(ms) > 600000) return "±0.000"; return (ms > 0 ? "+" : ms < 0 ? "−" : "±") + (Math.abs(ms) / 1000).toFixed(3); }
function deltaCol(ms) { return !ms ? (TH === "dark" ? "rgba(235,235,245,0.6)" : "rgba(0,0,0,0.45)") : ms > 0 ? "#ff3b30" : "#28b84c"; }
function gearText(g) { return g == null ? "–" : g < 0 ? "R" : g === 0 ? "N" : String(g); }
function mm(ms) { if (!(ms >= 0)) ms = 0; var s2 = Math.floor(ms / 1000); return Math.floor(s2 / 60) + ":" + ("0" + s2 % 60).slice(-2); }
function tyreCol(c) { return !(c > 0) ? "#8e8e93" : c < 60 ? "#0a84ff" : c < 100 ? "#30d158" : c < 115 ? "#ff9f0a" : "#ff453a"; }
function musicPos(m) { return m.positionMs + (m.playing ? Date.now() - m.recv : 0); }

// --- Karte: lernt beim Fahren mit (Punkte vom Server), Fahrtrichtung oben wie im Navi ---
// Strasse = gedrehte Balken (Rand grau, Fahrbahn weiss), nur das Stueck um das Auto; Gameface braucht dafuer kein Canvas.
// --- Navi wie CarPlay: Karte dreht mit (Fahrtrichtung oben), Strassen mit Rand, blaue Route voraus,
// Abbiegehinweis oben links (aus der aufgezeichneten Strecke berechnet), im Vollbild leicht gekippt (3D) ---
function makeMap(parent, x, y, w, h, metersAcross, carX, carY, opt) {
  opt = opt || {};
  var m = { w: w, h: h, s: w / metersAcross, segs: [], carX: carX, carY: carY, tilt: cfg.map3d, idx: -1 };
  m.el = box(parent, x, y, w, h, "overflow:hidden;background:" + (keep.gmap ? MSTY().bg : MAPBG) + ";");
  var host = m.el;
  // 3D: Gameface kennt perspective() und die perspective-Eigenschaft nicht (Karte wurde nur gestaucht) ->
  // Perspektive als matrix3d (m34 = -1/Abstand), dann rotateX
  // Schrift und Ortsmarken liegen flach auf der geneigten Karte: senkrecht um 1/cos(Neigung) strecken, damit sie
  // aufrecht und unverzerrt wirken wie in Apple Karten / Google Maps
  m.upY = m.tilt ? 1 / Math.cos((opt.tilt ? 40 : 30) * Math.PI / 180) : 1;
  if (m.tilt) {
    host = box(m.el, 0, 0, w, h, "transform-origin:" + Math.round(carX) + "px " + Math.round(carY) + "px;transform:matrix3d(1,0,0,0,0,1,0,0,0,0,1," + (-1 / Math.round(h * 1.2)).toFixed(6) + ",0,0,0,1) rotateX(" + (opt.tilt ? 40 : 30) + "deg);");
  }
  m.layer = box(host, carX, carY, 0, 0, ""); // dreht sich um das Auto
  m.empty = txt(m.el, 0, h * 0.3, w, k(1.9), MUTED + "text-align:center;", "");
  m.puckEl = box(m.el, 0, 0, w, h, ""); puck(m.puckEl, carX, carY, Math.min(w, h * 1.4), m.tilt);
  m.host = host; m.hostT = host === m.el ? "" : host.style.transform;
  if (opt.maneuver) m.mv = maneuverCard(m.el, opt.maneuver);
  return m;
}
// Positionspfeil genau wie in CabPlay (map-src/04-route-zeichnen.js drawTruck), als SVG-Bild statt Canvas:
//  Groesse wie dort: size = min(Breite, Hoehe * 1,4), s = size / 30
//  Apple: R = 1,08 s, weisser Ring, Scheibe 0,84 R mit Verlauf #47a2ff -> #0a6cf0, weisser Pfeil mit runden Ecken, kein Schatten.
//         In 3D liegt die Scheibe wie eine Muenze auf der Strasse: 0,76 so hoch, mit Kante (0,17 R, #e9edf3 -> #b7c0cc).
//  Google: g = 1,6 s, Scheibe 1,15 g (hell weiss 82 %, dunkel blau 90 %), Schatten nur aussen, Pfeil blau bzw. weiss;
//          in 3D auf 0,775 der Hoehe gestaucht (0,55 + 0,45 * 0,5 wie CabPlay)
function svgUrl(w, h, body, attr) {
  return "url('data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" ' + (attr || "") + 'width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '">' + body + '</svg>') + "')";
}
function pts(list) { return list.map(function (p) { return (Math.round(p[0] * 100) / 100) + "," + (Math.round(p[1] * 100) / 100); }).join(" "); }
// Auto-Pfeil der Karte, aus Kaestchen und Rand-Dreiecken gebaut (Gameface zeigt keine SVG-Bilder):
// Apple = weisse Scheibe mit blauem Verlauf und weissem Pfeil, Google = blauer Kreis mit Pfeil. 3D: Kasten flach gedrueckt.
function puck(parent, cx, cy, size, tilt) {
  var st = MS(), d = MTHEME === "dark", sc = (size || k(70)) / 30, fy = tilt ? 0.76 : 1;
  function up(p, x, y, w, h, col) { // Dreieck mit Spitze oben, Grundlinie unten (x,y = linke obere Ecke des Rahmens)
    return box(p, x, y, 0, 0, "border-style:solid;border-color:transparent;border-bottom-color:" + col + ";border-width:0 " + Math.round(w / 2) + "px " + Math.round(h) + "px " + Math.round(w / 2) + "px;");
  }
  function arrow(p, r, ar, col, notch) { // Pfeilspitze wie CarPlay: Dreieck mit Kerbe unten
    var w = ar * 0.84, h = ar * 0.98;
    up(p, r - w / 2, r - ar * 0.56, w, h, col);
    up(p, r - w / 2, r + ar * 0.22, w, ar * 0.2 + 1, notch);
  }
  if (st === "google") {
    var g = sc * 1.6, r = g * 1.15, el = box(parent, cx - r, cy - r, 2 * r, 2 * r, "border-radius:50%;transform:scaleY(" + fy + ");background:" + (d ? "rgba(26,92,214,0.9)" : "rgba(255,255,255,0.82)") + ";box-shadow:0 0 " + Math.round(g * 0.5) + "px rgba(0,0,0,0.3);");
    var bg = d ? "rgb(26,92,214)" : "rgb(255,255,255)";
    arrow(el, r, g * 1.3, d ? "#ffffff" : "#1a73e8", bg);
    return el;
  }
  var R = sc * 1.08, wrap = box(parent, cx - R, cy - R, 2 * R, 2 * R, "transform:scaleY(" + fy + ");");
  if (tilt) box(wrap, 0, R * 0.2, 2 * R, 2 * R, "border-radius:50%;background:#b7c0cc;"); // Kante (3D)
  box(wrap, 0, 0, 2 * R, 2 * R, "border-radius:50%;background:#ffffff;box-shadow:0 " + Math.round(R * 0.12) + "px " + Math.round(R * 0.4) + "px rgba(0,0,0,0.3);");
  var ri = R * 0.84, inner = box(wrap, R - ri, R - ri, 2 * ri, 2 * ri, "border-radius:50%;background:linear-gradient(180deg,#47a2ff,#0a6cf0);");
  arrow(inner, ri, R, "#ffffff", "#1679f3");
  return wrap;
}
// Abbiegekarte wie CarPlay/Apple Karten: dunkle Karte, Pfeil links, Entfernung gross, darunter der Hinweis
function maneuverCard(parent, o) {
  var g = MS() === "google", w = o.w, h = k(10.4), c = box(parent, o.x, o.y, w, h, "border-radius:" + (g ? k(3.2) : k(2.6)) + "px;background:" + MSTY().banner + ";box-shadow:0 " + k(1) + "px " + k(3) + "px rgba(0,0,0,0.35);display:none;");
  var r = { el: c, h: h, as: k(7.2), w: w };
  // "Dann": naechste Abbiegung kurz danach, als Lasche unter der Karte (wie CabPlay .mv-then)
  r.then = box(parent, o.x + k(2), o.y + h - k(0.6), k(13), k(4.6), "border-radius:0 0 " + k(1.6) + "px " + k(1.6) + "px;background:" + (g ? "#084744" : "rgba(40,40,44,0.92)") + ";display:none;");
  txt(r.then, k(1.4), k(1.6), k(6), k(2.4), "color:rgba(255,255,255,0.8);font-size:" + k(1.9) + "px;font-weight:bold;", "Dann");
  r.thenA = box(r.then, k(7.6), k(0.9), k(3.6), k(3.6), "");
  r.arrow = box(c, k(1.6), (h - r.as) / 2, r.as, r.as, "");
  r.dist = txt(c, k(1.6) + r.as + k(1.6), k(1.5), w - r.as - k(4.4), k(4), "color:#fff;font-weight:bold;font-size:" + k(3.6) + "px;");
  r.text = txt(c, k(1.6) + r.as + k(1.6), k(6), w - r.as - k(4.4), k(2.8), "color:rgba(255,255,255,0.75);font-size:" + k(2.2) + "px;");
  return r;
}
// Pfeil: Schaft von unten, dann um "ang" Grad abgeknickt (0 = geradeaus, + rechts, - links), mit Spitze
function drawArrow(p, s, ang, col) { p.innerHTML = ""; bentArrow(p, s, ang, col || "#fff"); }
function seg(m, i, x1, y1, x2, y2, wpx, col) {
  var d = m.segs[i];
  if (!d) d = m.segs[i] = box(m.layer, 0, 0, 0, 0, "transform-origin:0 50%;");
  var L = Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)), r = Math.atan2(y2 - y1, x2 - x1);
  var st = d.style;
  st.display = "block"; st.background = col;
  st.left = Math.round(x1 - wpx / 2 * Math.cos(r)) + "px";
  st.top = Math.round(y1 - wpx / 2 * Math.sin(r) - wpx / 2) + "px";
  st.width = Math.round(L + wpx) + "px"; st.height = Math.round(wpx) + "px";
  st.borderRadius = Math.round(wpx / 2) + "px";
  st.transform = "rotate(" + (r * 180 / Math.PI).toFixed(1) + "deg)";
}
// naechster Punkt entlang der Strecke; am Ende eines Stuecks weiter am Anschluss (z. B. Rundenanfang)
var JUMPS = { v: null, j: {} };
function stepNext(pts, i) {
  if (pts[i + 1]) return i + 1;
  var M = keep.map; if (JUMPS.v !== (M && M.version)) JUMPS = { v: M && M.version, j: {} };
  if (JUMPS.j[i] !== undefined) return JUMPS.j[i];
  var best = -1, bd = 625, p = pts[i];
  if (p) for (var j = 0; j < pts.length; j++) if (pts[j] && pts[j + 1] && Math.abs(j - i) > 40) { var d = dist2(pts[j], { x: p[0], z: p[1] }); if (d < bd) { bd = d; best = j; } }
  return (JUMPS.j[i] = best);
}
function dist2(p, P) { var dx = p[0] - P.x, dz = p[1] - P.z; return dx * dx + dz * dz; }
// naechster Streckenpunkt (zuerst rund um den letzten, sonst alles)
function nearestIdx(pts, P, hint) {
  var best = -1, bd = 1e18, i;
  if (hint >= 0) for (i = Math.max(0, hint - 60); i < Math.min(pts.length, hint + 400); i++) { if (pts[i]) { var d = dist2(pts[i], P); if (d < bd) { bd = d; best = i; } } }
  if (best < 0 || bd > 900) { best = -1; bd = 1e18; for (i = 0; i < pts.length; i++) if (pts[i]) { var d2 = dist2(pts[i], P); if (d2 < bd) { bd = d2; best = i; } } }
  return bd < 3600 ? best : -1; // weiter als 60 m weg: nicht auf der Strecke
}
function headingAt(pts, i, ahead) { // Richtung ueber die naechsten "ahead" Meter
  var j = i, acc = 0, nx, guard = 0;
  while ((nx = stepNext(pts, j)) >= 0 && acc < ahead && guard++ < 400) { acc += Math.sqrt(dist2(pts[nx], { x: pts[j][0], z: pts[j][1] })); j = nx; }
  if (j === i) return null;
  return Math.atan2(pts[j][0] - pts[i][0], pts[j][1] - pts[i][1]) * 180 / Math.PI;
}
function angDiff(a, b) { var d = b - a; while (d > 180) d -= 360; while (d < -180) d += 360; return d; }
// naechste Kurve voraus: Entfernung, Winkel (+ rechts)
function aheadIdx(pts, i, meters) { var j = i, acc = 0, nx, g = 0; while ((nx = stepNext(pts, j)) >= 0 && acc < meters && g++ < 400) { acc += Math.sqrt(dist2(pts[nx], { x: pts[j][0], z: pts[j][1] })); j = nx; } return acc >= meters * 0.8 ? j : -1; }
// naechste Kurve voraus: Richtung hier gegen Richtung 90 m weiter; Entfernung bis Kurvenbeginn, Gesamtwinkel (+ rechts)
function nextCurve(pts, i0) {
  var acc = 0, i = i0, g = 0, nx;
  if (headingAt(pts, i0, 20) == null) return null;
  while (acc < 1500 && g++ < 3000) {
    var hA = headingAt(pts, i, 20), j = aheadIdx(pts, i, 90), hB = j >= 0 ? headingAt(pts, j, 20) : null;
    if (hA == null || hB == null) break;
    var d = angDiff(hA, hB);
    if (Math.abs(d) > 28) {
      var j2 = aheadIdx(pts, i, 200), hC = j2 >= 0 ? headingAt(pts, j2, 20) : null, tot = hC != null ? angDiff(hA, hC) : d;
      if (Math.abs(tot) < Math.abs(d) || (tot > 0) !== (d > 0)) tot = d;
      return { dist: acc + 25, ang: tot };
    }
    for (var st = 0; st < 3 && (nx = stepNext(pts, i)) >= 0; st++) { acc += Math.sqrt(dist2(pts[nx], { x: pts[i][0], z: pts[i][1] })); i = nx; }
    if (nx < 0) break;
  }
  return { dist: acc, ang: 0, end: stepNext(pts, i) < 0 || aheadIdx(pts, i, 90) < 0 };
}
// Entfernung wie CabPlay/CarPlay: unter 300 m in 10-m-Schritten, bis 975 m in 50-m-Schritten, dann km mit Komma, ab 10 km ganze km
function fmtDist(m) {
  if (IMP) { // US-Stil: unter 0,1 Meilen in Fuss (50er-Schritte), sonst Meilen mit einer Nachkommastelle, ab 10 ganze
    var mi = m / 1609.344;
    if (mi < 0.1) return Math.max(50, Math.round(m * 3.28084 / 50) * 50) + " ft";
    return (mi >= 9.95 ? String(Math.round(mi)) : (Math.round(mi * 10) / 10).toString().replace(".", DEC)) + " mi";
  }
  if (m >= 9950) return Math.round(m / 1000) + " km";
  if (m >= 975) return (Math.round(m / 100) / 10).toString().replace(".", DEC) + " km";
  return (m < 300 ? Math.max(10, Math.round(m / 10) * 10) : Math.round(m / 50) * 50) + " m";
}
function curveName(a) {
  var r = a > 0 ? "rechts" : "links", A = Math.abs(a);
  if (A > 135) return "Haarnadel " + r;
  if (A > 80) return "Scharf " + r;
  if (A > 50) return (a > 0 ? "Rechtskurve" : "Linkskurve");
  return "Leicht " + r;
}
// --- Navi aus den Spieldaten (Eifel): Strassen und Ziele vom Server, einmal je Kartenausschnitt als Ebene gebaut,
// beim Fahren nur verschoben/gedreht. Route blau, Ziel als Stecknadel, keine Abbiegehinweise. ---
var themeSent = "";
// Google Maps: Farben der Ortsmarken (Tanken blau, Essen orange, Hotel pink, Sehenswertes tuerkis, Werkstatt grau)
var POICOL_G = { gas: "#1a73e8", meet: "#f29900", garage: "#5f6368", landmark: "#12b5cb", statue: "#12b5cb", restaurant: "#f57c00", hotel: "#e8467c", pin: "#ea4335" };
var POICOL = { gas: "#0a84ff", meet: "#ff9f0a", garage: "#8e8e93", landmark: "#af52de", statue: "#af52de", restaurant: "#ff9500", hotel: "#5e5ce6" };
function segEl(p, x1, y1, x2, y2, wpx, col) {
  var L = Math.sqrt((x2 - x1) * (x2 - x1) + (y2 - y1) * (y2 - y1)), r = Math.atan2(y2 - y1, x2 - x1);
  return box(p, x1 - wpx / 2 * Math.cos(r), y1 - wpx / 2 * Math.sin(r) - wpx / 2, L + wpx, wpx,
    "background:" + col + ";border-radius:" + Math.round(wpx / 2) + "px;transform-origin:0 50%;transform:rotate(" + (r * 180 / Math.PI).toFixed(1) + "deg);");
}
function gmBuild(m) {
  var G = keep.gmap, s = m.s, mir = cfg.mapMirror ? 1 : -1;
  // Neuer Ausschnitt (alle 450 m) baut alles neu; Gameface zeigt die neuen Kartenbilder erst einige Bilder spaeter ->
  // die alte Karte bleibt kurz darunter liegen (mitgefuehrt in paintGameMap), sonst blitzt die Karte leer auf
  if (m.oldW) { if (m.oldW.el.parentNode) m.oldW.el.parentNode.removeChild(m.oldW.el); clearTimeout(m.oldW.t); m.oldW = null; }
  if (m.world && m.world.parentNode) {
    if (m.gk && m.gk.cx != null && m.wMir === mir) {
      var OW = m.oldW = { el: m.world, G: m.gk };
      OW.t = setTimeout(function () { if (OW.el.parentNode) OW.el.parentNode.removeChild(OW.el); if (m.oldW === OW) m.oldW = null; }, 700);
    } else m.world.parentNode.removeChild(m.world);
  }
  m.world = box(m.layer, 0, 0, 0, 0, ""); m.gk = G; m.wMir = mir; m.rk = null; m.labels = [];
  var X = function (x) { return (x - G.cx) * s * mir; }, Y = function (z) { return -(z - G.cz) * s; };
  // Breite je Art: beide Richtungen 11 m, eine Linie 8 m, Kreuzungsverbindung 9 m; Rand zuerst, dann Fahrbahn,
  // damit Kreuzungen ohne Naht ineinander laufen
  // Uebersicht: Strassen in festen Bildpunkten (sonst beim Herauszoomen unsichtbar duenn)
  var wf = G.ov ? 1 / Math.max(0.05, m.ovZ || 0.3) : 1;
  var road = Math.max(k(0.9), 11 * s) * (G.ov ? 0.6 : 1) * wf, W = [Math.max(k(0.8), 9 * s) * (G.ov ? 0.5 : 1) * wf, Math.max(k(0.7), 8 * s) * (G.ov ? 0.5 : 1) * wf, road], ew = Math.max(2, k(0.45)) * wf, L = [];
  G.roads.forEach(function (r) { var w = W[r[0]] || road; for (var i = 3; i + 1 < r.length; i += 2) L.push([X(r[i - 2]), Y(r[i - 1]), X(r[i]), Y(r[i + 1]), w]); });
  // Kacheln (Ingame-Minimap) zuunterst; die Strassen aus dem Verkehrsnetz nur, solange keine Kachel da ist
  m.tileEl = box(m.world, 0, 0, 0, 0, m.ovOn ? "display:none;" : ""); m.tk = -1;
  m.roadEl = box(m.world, 0, 0, 0, 0, "");
  L.forEach(function (q) { segEl(m.roadEl, q[0], q[1], q[2], q[3], q[4] + ew, MAPEDGE); });
  L.forEach(function (q) { segEl(m.roadEl, q[0], q[1], q[2], q[3], q[4], MAPROAD); });
  // Bruecken: die Kartenkacheln aus dem Spiel zeigen sie schon richtig; kein eigenes Zeichnen (sah falsch aus)
  m.routeEl = box(m.world, 0, 0, 0, 0, "");
  m.road = road;
  // Ziele: Punkt in Kategoriefarbe mit Namen, Orte als Schrift (Schrift dreht beim Malen gegen die Karte)
  var P2 = keep.pois || [], small = m.w < k(70);
  // Schrift mit Rand in Kartenfarbe (wie Apple/Google), damit sie auf hellen Flaechen und Strassen lesbar bleibt
  var mdk = MTHEME === "dark", halo = mdk ? "rgba(0,0,0,0.85)" : "rgba(255,255,255,0.95)", hw = Math.max(1, Math.round(k(0.14)));
  var haloCss = "text-shadow:" + [[hw, 0], [-hw, 0], [0, hw], [0, -hw], [hw, hw], [-hw, -hw], [hw, -hw], [-hw, hw]].map(function (o) { return o[0] + "px " + o[1] + "px 0 " + halo; }).join(",") + ";";
  var gcol = MS() === "google" ? POICOL_G : POICOL;
  P2.forEach(function (p) {
    if (Math.abs(p.x - G.cx) > G.R || Math.abs(p.z - G.cz) > G.R) return;
    if (G.ov && p.cat !== "label") return; // Uebersicht: nur Ortsnamen (Ziel hat die Stecknadel)
    var x = X(p.x), y = Y(p.z), lb = box(m.world, x, y, 0, 0, "");
    if (p.cat === "label") txt(lb, -k(15), -k(1.4), k(30), k(2.8), "color:" + (mdk ? "#e5e5ea" : "#3a3a3c") + ";" + haloCss + "text-align:center;font-weight:bold;letter-spacing:0.02em;font-size:" + k(small ? 1.7 : 2.2) + "px;", p.name);
    else {
      if (small) return;
      // Ortsmarken wie in den echten Apps: Symbol (Zapfsaeule, Besteck, Bett ...) weiss auf der Farbe der Art,
      // Name daneben in derselben Farbe (auf dunkler Karte heller) mit Rand in Kartenfarbe.
      //  Apple Karten: runder Punkt mit leichtem Verlauf und feinem weissen Rand.
      //  Google Maps: Tropfen-Stecknadel, deren Spitze auf dem Ort steht.
      var col = gcol[p.cat] || "#8e8e93", icn = navCat(p.cat)[3], ink = mdk ? mixWhite(col, 0.45) : col, lfs = k(2.1), cy;
      if (MS() === "google") {
        var d = k(4.4);
        cy = -d * 0.95;
        box(lb, -d / 2, cy - d / 2, d, d, "box-sizing:border-box;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:" + col + ";border:" + Math.max(1, k(0.18)) + "px solid " + (mdk ? "rgba(0,0,0,0.35)" : "#fff") + ";box-shadow:0 " + k(0.15) + "px " + k(0.5) + "px rgba(0,0,0,0.3);");
        box(lb, -d * 0.29, cy - d * 0.29, d * 0.58, d * 0.58, "background-size:100% 100%;background-image:" + cpSvg(icn, "#fff") + ";");
      } else {
        var d = k(4.6);
        cy = 0;
        box(lb, -d / 2, -d / 2, d, d, "box-sizing:border-box;border-radius:50%;background:linear-gradient(180deg," + mixWhite(col, 0.3) + "," + col + " 75%);border:" + Math.max(1, k(0.2)) + "px solid #fff;box-shadow:0 " + k(0.15) + "px " + k(0.55) + "px rgba(0,0,0,0.3);");
        box(lb, -d * 0.29, -d * 0.29, d * 0.58, d * 0.58, "background-size:100% 100%;background-image:" + cpSvg(icn, "#fff") + ";");
      }
      txt(lb, d / 2 + k(0.8), cy - lfs * 0.65, k(36), lfs, "color:" + ink + ";" + haloCss + "font-size:" + lfs + "px;font-weight:bold;letter-spacing:-0.01em;", p.name);
    }
    m.labels.push(lb);
  });
}
// Kacheln: 512 m je Kachel, Bildzeile 0 = kleinstes z; gespiegelt/gedreht wie die Karte (scale(mir, -1))
var TILES = keep.tiles || (keep.tiles = { v: 0, map: {} });
// Kacheln nur ergaenzen/entfernen statt alle neu zu bauen: beim schnellen Fahren kommen laufend neue Kacheln,
// das komplette Neuaufbauen liess die ganze Karte bei jeder Kachel kurz flackern (Bilder neu dekodiert)
function gmTiles(m) {
  var G = keep.gmap, s = m.s, mir = cfg.mapMirror ? 1 : -1, S = 512, n = 0, key, keepK = {};
  if (m.tilesFor !== m.tileEl) { m.tilesFor = m.tileEl; m.tiles = {}; m.tileEl.innerHTML = ""; }
  m.tk = TILES.v + "|" + MTH();
  for (key in TILES.map) {
    var t = TILES.map[key]; if (t.theme !== MTH()) continue;
    if (Math.abs((t.x + 0.5) * S - G.cx) > G.R + S || Math.abs((t.y + 0.5) * S - G.cz) > G.R + S) continue;
    var ek = key + "|" + (t.n || t.url.length) + "|" + s + "|" + mir; keepK[ek] = 1; n++;
    if (m.tiles[ek]) continue;
    var xa = (t.x * S - G.cx) * s * mir, xb = ((t.x + 1) * S - G.cx) * s * mir, sz = S * s + 1;
    m.tiles[ek] = box(m.tileEl, Math.min(xa, xb), -((t.y + 1) * S - G.cz) * s, sz, sz,
      "background-image:url(" + t.url + ");background-size:100% 100%;transform:scale(" + mir + ",-1);");
  }
  for (key in m.tiles) if (!keepK[key]) { var oe = m.tiles[key]; if (oe.parentNode) oe.parentNode.removeChild(oe); delete m.tiles[key]; }
  m.roadEl.style.display = n && !G.ov ? "none" : "block"; // Uebersicht: Kacheln aus, eigene Strassen an
}
// Route ab dem Auto: Position auf die Route projizieren (Suche ab dem letzten Abschnitt), gefahrene Abschnitte
// ausblenden, den aktuellen Abschnitt ab dem Auto neu zeichnen. Neben der Route (> 40 m) bleibt alles sichtbar.
function routeTrim(m, P) {
  var R = keep.route; if (!m.rsegs || !R || !R.pts) return;
  var p = R.pts, n = m.rsegs.length, best = -1, bd = 1600, bt = 0, j;
  for (j = Math.max(0, m.ri - 3); j < n && j < m.ri + 60; j++) {
    var ax = p[j * 2], az = p[j * 2 + 1], dx = p[j * 2 + 2] - ax, dz = p[j * 2 + 3] - az, L2 = dx * dx + dz * dz || 1;
    var t = Math.max(0, Math.min(1, ((P.x - ax) * dx + (P.z - az) * dz) / L2)), ex = ax + dx * t - P.x, ez = az + dz * t - P.z, d = ex * ex + ez * ez;
    if (d < bd) { bd = d; best = j; bt = t; }
  }
  if (best < 0) return;
  if (best !== m.ri || !m.rcut) {
    for (j = 0; j < n; j++) { var v = j <= best ? "none" : "block"; if (m.rsegs[j][0].style.display !== v) { m.rsegs[j][0].style.display = v; m.rsegs[j][1].style.display = v; } }
    m.ri = best;
  }
  var cx = p[best * 2] + (p[best * 2 + 2] - p[best * 2]) * bt, cz = p[best * 2 + 1] + (p[best * 2 + 3] - p[best * 2 + 1]) * bt;
  if (m.rcut && Math.abs(m.rcut.x - cx) < 0.8 && Math.abs(m.rcut.z - cz) < 0.8 && m.rcut.j === best) return;
  if (m.rcut) { m.rcut.e.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); }
  var X = m.rX, Y = m.rY, bx = p[best * 2 + 2], bz = p[best * 2 + 3];
  m.rcut = { x: cx, z: cz, j: best, e: [segEl(m.rOuter, X(cx), Y(cz), X(bx), Y(bz), m.rw + Math.max(3, k(0.45)), MSTY().route[0]), segEl(m.rInner, X(cx), Y(cz), X(bx), Y(bz), m.rw, MSTY().route[1])] };
}
function gmRoute(m) {
  var G = keep.gmap, R = keep.route, s = m.s, mir = cfg.mapMirror ? 1 : -1;
  m.routeEl.innerHTML = ""; m.rk = R; m.rsegs = null; m.ri = 0; m.rcut = null;
  if (m.rPin) { var pi0 = m.labels.indexOf(m.rPin); if (pi0 >= 0) m.labels.splice(pi0, 1); m.rPin = null; } // alte Nadel nicht weiter mitdrehen
  if (!R || !R.id || !R.pts) return;
  var X = function (x) { return (x - G.cx) * s * mir; }, Y = function (z) { return -(z - G.cz) * s; }, p = R.pts, i;
  var rw = Math.max(k(0.75), m.road * 0.7);
  if (!R.none) {
    // Rand und Fahrbahn je Abschnitt merken: beim Malen werden gefahrene Abschnitte ausgeblendet (routeTrim)
    var outer = box(m.routeEl, 0, 0, 0, 0, ""), inner = box(m.routeEl, 0, 0, 0, 0, "");
    m.rsegs = []; m.rX = X; m.rY = Y; m.rw = rw; m.rOuter = outer; m.rInner = inner;
    for (i = 2; i + 1 < p.length; i += 2) m.rsegs.push([segEl(outer, X(p[i - 2]), Y(p[i - 1]), X(p[i]), Y(p[i + 1]), rw + Math.max(3, k(0.45)), MSTY().route[0]),
      segEl(inner, X(p[i - 2]), Y(p[i - 1]), X(p[i]), Y(p[i + 1]), rw, MSTY().route[1])]);
  }
  // Stecknadel am Ziel
  var ex = X(p[p.length - 2]), ey = Y(p[p.length - 1]), pin = box(m.routeEl, ex, ey, 0, 0, ""), ps = k(3.4);
  box(pin, -ps / 2, -ps / 2, ps, ps, "box-sizing:border-box;border-radius:50%;background:#ff3b30;border:" + Math.max(2, k(0.4)) + "px solid #fff;box-shadow:0 " + k(0.3) + "px " + k(0.9) + "px rgba(0,0,0,0.35);");
  box(pin, -ps * 0.14, -ps * 0.14, ps * 0.28, ps * 0.28, "border-radius:50%;background:#fff;");
  m.labels.push(pin); m.rPin = pin;
}
// Abbiegehinweise: der Server schickt je Route [x, z, Art, Seite, Richtung]; hier Weg bis zur Stelle entlang der Route
var TURNTXT = { slight: ["Leicht links halten", "Leicht rechts halten"], turn: ["Links abbiegen", "Rechts abbiegen"], sharp: ["Scharf links abbiegen", "Scharf rechts abbiegen"], uturn: ["Wenden", "Wenden"] };
// Kreisverkehr: "Im Kreisverkehr 2. Ausfahrt nehmen" (kurz im Widget: "2. Ausfahrt")
function turnText(t) { return t.kind === "roundabout" ? "Im Kreisverkehr " + (t.exit || 1) + ". Ausfahrt" : (TURNTXT[t.kind] || TURNTXT.turn)[t.side === "left" ? 0 : 1]; }
function turnExtra(t) { return t && t.kind === "roundabout" ? { a: t.xa || 0, arms: t.arms || [] } : null; }
var TURNANG = { slight: 45, turn: 90, sharp: 135, uturn: 180 };
function routeCum(R) {
  if (R.__cum) return R.__cum;
  var p = R.pts, c = [0], i, T = [], j;
  for (i = 2; i + 1 < p.length; i += 2) c.push(c[c.length - 1] + Math.sqrt((p[i] - p[i - 2]) * (p[i] - p[i - 2]) + (p[i + 1] - p[i - 1]) * (p[i + 1] - p[i - 1])));
  (R.turns || []).forEach(function (t) {
    var bi = 0, bd = 1e18; for (j = 0; j + 1 < p.length; j += 2) { var d = (p[j] - t[0]) * (p[j] - t[0]) + (p[j + 1] - t[1]) * (p[j + 1] - t[1]); if (d < bd) { bd = d; bi = j / 2; } }
    T.push({ s: c[bi], kind: t[2], side: t[3], to: t[4], exit: t[5], arms: t[6], xa: t[7] });
  });
  T.sort(function (a, b) { return a.s - b.s; });
  R.__cum = { c: c, turns: T, total: c[c.length - 1] };
  return R.__cum;
}
// Abbiegepfeile als glatte Linienzuege (gedrehte Balken mit runden Enden, Gelenke rund) und Spitze aus einem
// Rahmen-Dreieck; Koordinaten 0..1 im Quadrat, Winkel: 0 = geradeaus, + = rechts
function arrowLine(el, size, pts, col, lw) {
  for (var i = 0; i + 3 < pts.length; i += 2) segEl(el, pts[i] * size, pts[i + 1] * size, pts[i + 2] * size, pts[i + 3] * size, lw, col);
}
function arrowHead(el, size, x, y, dir, col, hs) {
  // Spitze bei (x,y), zeigt in Richtung dir (Grad, 0 = oben)
  var h = hs * 0.82, wrap = box(el, x * size - hs / 2, y * size, hs, h, "transform-origin:50% 0;transform:rotate(" + dir.toFixed(1) + "deg);");
  box(wrap, 0, 0, 0, 0, "border-style:solid;border-color:transparent;border-bottom-color:" + col + ";border-width:0 " + Math.round(hs / 2) + "px " + Math.round(h) + "px " + Math.round(hs / 2) + "px;transform:translateY(-" + Math.round(h) + "px);");
}
function turnArrow(el, size, kind, side, col, extra) {
  var key = kind + side + size + (col || "") + (extra ? JSON.stringify(extra) : ""); if (el.__k === key) return; el.__k = key;
  el.innerHTML = ""; col = col || "#fff";
  var lw = Math.max(3, Math.round(size * 0.12)), hs = Math.round(size * 0.34), i, n;
  if (kind === "arrive") { var ps = size * 0.62; box(el, (size - ps) / 2, (size - ps) / 2, ps, ps, "box-sizing:border-box;border-radius:50%;background:#ff3b30;border:" + Math.max(2, Math.round(size * 0.07)) + "px solid #fff;"); return; }
  if (kind === "uturn") {
    // Wenden (Rechtsverkehr: ueber links): rechts hoch, Halbkreis nach links, links runter mit Spitze nach unten
    var R = 0.17, cx = 0.47, cy = 0.36, pts = [cx + R, 0.92, cx + R, cy];
    for (i = 1; i <= 12; i++) { var t = Math.PI * i / 12; pts.push(cx + R * Math.cos(t), cy - R * Math.sin(t)); }
    pts.push(cx - R, 0.6);
    arrowLine(el, size, pts, col, lw); arrowHead(el, size, cx - R, 0.6, 180, col, hs);
    return;
  }
  if (kind === "roundabout") {
    // Kreisverkehr: Ring, andere Ausfahrten als kurze Stummel, Weg von unten gegen den Uhrzeigersinn zur Ausfahrt
    var ex = extra || {}, xa = ex.a != null ? ex.a : 0, rc = 0.2, ox = 0.5, oy = 0.42, dim = col, dl = box(el, 0, 0, size, size, "opacity:0.38;");
    var ring = []; for (i = 0; i <= 24; i++) { var q = 2 * Math.PI * i / 24; ring.push(ox + rc * Math.cos(q), oy + rc * Math.sin(q)); }
    arrowLine(dl, size, ring, dim, Math.max(2, Math.round(lw * 0.55)));
    (ex.arms || []).forEach(function (am) {
      if (Math.abs(am - xa) < 8 || Math.abs(Math.abs(am) - 180) < 8) return;
      var rr = am * Math.PI / 180; arrowLine(dl, size, [ox + Math.sin(rr) * rc, oy - Math.cos(rr) * rc, ox + Math.sin(rr) * (rc + 0.16), oy - Math.cos(rr) * (rc + 0.16)], dim, Math.max(2, Math.round(lw * 0.55)));
    });
    var p2 = [ox, 0.95, ox, oy + rc], from = 180, to = xa <= -179 ? -179 : xa; n = Math.max(2, Math.round((from - to) / 12));
    for (i = 1; i <= n; i++) { var ph = (from - (from - to) * i / n) * Math.PI / 180; p2.push(ox + Math.sin(ph) * rc, oy - Math.cos(ph) * rc); }
    var xr = to * Math.PI / 180, L2 = rc + 0.13;
    p2.push(ox + Math.sin(xr) * L2, oy - Math.cos(xr) * L2);
    arrowLine(el, size, p2, col, lw);
    arrowHead(el, size, ox + Math.sin(xr) * (L2 + 0.02), oy - Math.cos(xr) * (L2 + 0.02), to, col, Math.round(hs * 0.85));
    return;
  }
  bentArrow(el, size, kind === "straight" ? 0 : (TURNANG[kind] || 90) * (side === "left" ? -1 : 1), col);
}
function bentArrow(el, size, ang, col) {
  var lw = Math.max(3, Math.round(size * 0.12)), hs = Math.round(size * 0.34), i, n;
  ang = Math.max(-150, Math.min(150, Math.round(ang)));
  // Stamm von unten, dann Bogen (Radius 0.14) in die neue Richtung, dann gerader Arm bis zur Spitze
  var rad = ang * Math.PI / 180, sx = 0.5 - Math.sin(rad) * 0.1, base = 0.62, Rb = 0.14, p3 = [sx, 0.94, sx, base];
  if (ang !== 0) {
    var sg = ang > 0 ? 1 : -1, ccx = sx + sg * Rb; // Kreismittelpunkt seitlich vom Stamm
    n = Math.max(3, Math.round(Math.abs(ang) / 12));
    for (i = 1; i <= n; i++) { var u = Math.abs(rad) * i / n; p3.push(ccx - sg * Rb * Math.cos(u), base - Rb * Math.sin(u)); }
  }
  var lx = p3[p3.length - 2], ly = p3[p3.length - 1], arm = ang === 0 ? 0.3 : 0.17;
  var tx = lx + Math.sin(rad) * arm, ty = ly - Math.cos(rad) * arm;
  p3.push(tx, ty);
  // ganzen Pfeil (mit Spitze) mittig ins Quadrat schieben
  var hx = tx + Math.sin(rad) * (0.02 + hs * 0.82 / size), hy = ty - Math.cos(rad) * (0.02 + hs * 0.82 / size), x0 = hx, x1 = hx, y0 = hy, y1 = hy;
  for (i = 0; i + 1 < p3.length; i += 2) { x0 = Math.min(x0, p3[i]); x1 = Math.max(x1, p3[i]); y0 = Math.min(y0, p3[i + 1]); y1 = Math.max(y1, p3[i + 1]); }
  var ox2 = 0.5 - (x0 + x1) / 2, oy2 = 0.5 - (y0 + y1) / 2;
  for (i = 0; i + 1 < p3.length; i += 2) { p3[i] += ox2; p3[i + 1] += oy2; }
  arrowLine(el, size, p3, col, lw);
  arrowHead(el, size, tx + ox2 + Math.sin(rad) * 0.02, ty + oy2 - Math.cos(rad) * 0.02, ang, col, hs);
}
// naechster Hinweis: { dist, kind, side, what (Aktion), to (Richtung/Ziel), then (Abbiegung kurz danach) } oder null
// Falsche Richtung: Route an der Position zeigt nach hinten (in Kartenansicht, Fahrtrichtung = oben). Nach 1,5 s
// "Bitte wenden" wie im echten Navi; nur bis 40 m neben der Route
function wrongWay(P) {
  var R = keep.route, p = R && R.pts; if (!p || p.length < 4 || P.bearing == null) return false;
  var bd = 1600, bj = -1, j;
  for (j = 0; j + 3 < p.length; j += 2) {
    var ax = p[j], az = p[j + 1], dx = p[j + 2] - ax, dz = p[j + 3] - az, L2 = dx * dx + dz * dz || 1;
    var t = Math.max(0, Math.min(1, ((P.x - ax) * dx + (P.z - az) * dz) / L2)), ex = ax + dx * t - P.x, ez = az + dz * t - P.z, d = ex * ex + ez * ez;
    if (d < bd) { bd = d; bj = j; }
  }
  var bad = false;
  if (bj >= 0) {
    var mir = cfg.mapMirror ? 1 : -1, vx = (p[bj + 2] - p[bj]) * mir, vy = -(p[bj + 3] - p[bj + 1]), L = Math.sqrt(vx * vx + vy * vy) || 1;
    var th = -P.bearing * mir * Math.PI / 180, sy = vx * Math.sin(th) + vy * Math.cos(th);
    bad = -sy / L < -0.5; // Bildschirm-"oben" ist -y
  }
  var now = Date.now();
  // Hysterese: kurze Ausreisser (neue Route alle 2 s, Kreuzung) setzen nicht gleich zurueck
  if (!bad) { if (!keep.wwOk) keep.wwOk = now; if (now - keep.wwOk > 1000) keep.wwSince = 0; return keep.wwSince && now - keep.wwSince > 1500 && now - keep.wwOk < 1000; }
  keep.wwOk = 0;
  if (!keep.wwSince) keep.wwSince = now;
  return now - keep.wwSince > 1500;
}
var TI = null; // turnInfo je Route und Position nur einmal rechnen (Karte, Zoom und Widget fragen je Bild)
function turnInfo(P) {
  var R0 = keep.route;
  if (TI && P && TI.r === R0 && TI.x === P.x && TI.z === P.z) return TI.v;
  var v0 = turnInfo0(P); TI = P ? { r: R0, x: P.x, z: P.z, v: v0 } : null; return v0;
}
function turnInfo0(P) {
  var R = keep.route;
  if (!P || !R || !R.id || !R.pts || R.none) return null;
  if (wrongWay(P)) return { dist: 0, kind: "uturn", side: "left", what: "Bitte wenden", to: "", then: null, uturn: true };
  var C = routeCum(R), left = routeLeft(P); if (left == null) return null;
  var here = C.total - left, nx = null, nx2 = null, i;
  for (i = 0; i < C.turns.length; i++) if (C.turns[i].s > here + 5) { nx = C.turns[i]; nx2 = C.turns[i + 1] || null; break; }
  if (!nx || left < nx.s - here) return { dist: left, kind: left < 300 ? "arrive" : "straight", side: "", what: left < 300 ? "Ziel erreicht" : "Weiter zum Ziel", to: R.name, then: null };
  if (nx.s - here > 2000) return { dist: nx.s - here, kind: "straight", side: "", what: "Der Straße folgen", to: nx.to ? "Richtung " + nx.to : "", then: nx };
  return { dist: nx.s - here, kind: nx.kind, side: nx.side, exit: nx.exit, arms: nx.arms, xa: nx.xa, what: turnText(nx), to: nx.to ? "Richtung " + nx.to : "", then: nx2 && nx2.s - nx.s <= 400 ? nx2 : null };
}
function paintTurn(m, P) {
  var mv = m.mv; if (!mv) return;
  if (m.ovOn) { mv.el.style.display = "none"; mv.then.style.display = "none"; return; } // Uebersicht hat eigene Karte oben
  var I = turnInfo(P);
  // Dashboard mit Navi-Widget rechts oben: Banner in der Karte aus (wie CabPlay/CarPlay)
  if (!I || (m === refs.map && refs.navW)) { mv.el.style.display = "none"; mv.then.style.display = "none"; return; }
  var dist = I.dist, kind = I.kind, side = I.side, line = I.what + (I.to ? " · " + I.to.replace(/^Richtung /, "") : ""), nx2 = I.then;
  mv.el.style.display = "block";
  if (isMedia && !mv.el.__tap) tap(mv.el, function () { setOverview(true); });
  turnArrow(mv.arrow, mv.as, kind, side, null, turnExtra(I));
  var dt = I.uturn ? "Wenden" : fmtDist(dist); if (mv.lastD !== dt) { mv.lastD = dt; mv.dist.textContent = tr(dt); }
  if (I.uturn) line = tr("wenn möglich");
  if (mv.lastT !== line) { mv.lastT = line; fitT(mv.text, line); }
  if (nx2) { mv.then.style.display = "block"; turnArrow(mv.thenA, k(3.6), nx2.kind, nx2.side, null, turnExtra(nx2)); } else mv.then.style.display = "none";
}
// Restweg entlang der Route ab dem naechsten Punkt
function routeLeft(P) {
  var R = keep.route; if (!R || !R.id || !R.pts) return null;
  var p = R.pts, bi = 0, bd = 1e18, i, d, RL = keep.rlast;
  // zuerst kurz vor/nach der letzten Stelle suchen (eine Route, die dieselbe Stelle zweimal passiert, springt sonst
  // auf den spaeteren Teil); nur wenn dort nichts in 40 m liegt, die ganze Route
  if (RL && RL.id === R.id && RL.n === p.length) {
    for (i = Math.max(0, RL.i - 40); i + 1 < p.length && i < RL.i + 800; i += 2) { d = (p[i] - P.x) * (p[i] - P.x) + (p[i + 1] - P.z) * (p[i + 1] - P.z); if (d < bd) { bd = d; bi = i; } }
    if (bd > 1600) bd = 1e18;
  }
  if (bd === 1e18) for (i = 0; i + 1 < p.length; i += 2) { d = (p[i] - P.x) * (p[i] - P.x) + (p[i + 1] - P.z) * (p[i + 1] - P.z); if (d < bd) { bd = d; bi = i; } }
  keep.rlast = { id: R.id, n: p.length, i: bi };
  var acc = Math.sqrt(bd);
  for (i = bi + 2; i + 1 < p.length; i += 2) acc += Math.sqrt((p[i] - p[i - 2]) * (p[i] - p[i - 2]) + (p[i + 1] - p[i - 1]) * (p[i + 1] - p[i - 1]));
  return acc;
}
// Kartenzoom: fest (Nah/Mittel/Weit) oder automatisch nach Tempo wie im Navi (langsam nah, schnell weit);
// weich nachgefuehrt, als Massstab auf der drehenden Ebene um das Auto
var ZOOMS = { near: 1.45, mid: 1, far: 0.68 };
function mapZoom(m, t) {
  var v = t && t.car ? Math.abs(t.car.speed || 0) : 0, tg;
  if (cfg.mapZoom === "auto") {
    tg = Math.max(0.6, Math.min(1.35, 1.35 - (v - 30) * 0.0065));
    // wie im echten Navi: vor einer Abbiegung (unter 400 m) naeher heran, danach wieder nach Tempo
    var I = keep.route && keep.route.id && t && t.pos ? turnInfo(t.pos) : null;
    if (I && I.kind !== "straight" && I.kind !== "arrive" && I.dist < 400) tg = Math.max(tg, 1.15 + (400 - I.dist) / 400 * 0.4);
  } else tg = ZOOMS[cfg.mapZoom] || 1;
  // Mausrad-Zoom (Touch per Maus): gilt 60 s nach der letzten Drehung, dann wieder der eingestellte Zoom
  if (keep.zoomMul && keep.zoomMul !== 1) { if (Date.now() - (keep.zoomAt || 0) > 60000) keep.zoomMul = 1; else tg *= keep.zoomMul; }
  if (m.z == null || Math.abs(tg - m.z) < 0.004) m.z = tg; else m.z += (tg - m.z) * 0.08;
  var AL = refs.autoLbl; if (AL) { var ac = cfg.mapZoom === "auto" && !(keep.zoomMul && keep.zoomMul !== 1) ? "#0a84ff" : AL.__ink; if (AL.__c !== ac) { AL.__c = ac; AL.style.color = ac; } }
  return m.z;
}
// Routenuebersicht (aus der Seitenleiste): Ausschnitt und Massstab, damit die ganze Route ins Bild passt
function overviewBox(m) {
  var R = keep.route; if (!keep.overview || !R || !R.id || !R.pts || R.pts.length < 4) return null;
  var p = R.pts, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, i;
  for (i = 0; i + 1 < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
  var w = Math.max(200, x1 - x0), h = Math.max(200, z1 - z0);
  var z = Math.min((m.w - FREE - k(6)) * 0.85 / (w * m.s), m.h * 0.62 / (h * m.s));
  return { cx: (x0 + x1) / 2 - (FREE / 2) / (m.s * z) * (cfg.mapMirror ? 1 : -1), cz: (z0 + z1) / 2, z: Math.max(0.05, Math.min(2, z)) };
}
function paintGameMap(m, t, P) {
  var G = keep.gmap, s = m.s, mir = cfg.mapMirror ? 1 : -1, n;
  m.empty.textContent = "";
  for (n = 0; n < m.segs.length; n++) m.segs[n].style.display = "none";
  var ovb = G.ov ? overviewBox(m) : null;
  if (ovb && (!m.ovZ || Math.abs(ovb.z / m.ovZ - 1) > 0.25)) { m.ovZ = ovb.z; m.gk = null; }
  if (m.gk !== G || m.gmir !== mir || m.gth !== MTH()) { m.gmir = mir; m.gth = MTH(); gmBuild(m); }
  if (m.rk !== keep.route) gmRoute(m);
  routeTrim(m, P);
  if (m.tk !== TILES.v + "|" + MTH()) gmTiles(m);
  if (themeSent !== MTH() && isMedia) { themeSent = MTH(); API.send({ t: "map-theme", theme: MTH() }); }
  paintTurn(m, P);
  var b = P.bearing != null ? P.bearing : (m.lastB || 0); m.lastB = b;
  var zm = mapZoom(m, t), ov = overviewBox(m), cx0 = P.x, cz0 = P.z;
  // Routenuebersicht: ganze Route eingepasst, Norden oben, flach, Auto als Punkt; sonst Navi-Ansicht ums Auto
  if (ov) { b = 0; zm = ov.z; cx0 = ov.cx; cz0 = ov.cz; }
  if (m.ovOn !== !!ov) {
    m.ovOn = !!ov;
    m.layer.style.left = Math.round(ov ? m.w / 2 : m.carX) + "px"; m.layer.style.top = Math.round(ov ? m.h * 0.52 : m.carY) + "px";
    if (m.host !== m.el) m.host.style.transform = ov ? "none" : m.hostT;
    m.puckEl.style.display = ov ? "none" : "block"; m.tileEl.style.display = ov ? "none" : "block";
    if (!ov && m.ovCar) m.ovCar.style.display = "none";
    if (m.ovCard) m.ovCard.el.style.display = ov ? "block" : "none";
  }
  // Uebersicht: Karte oben mittig mit Ziel, Restzeit, Strecke und Ankunft (gross, wie Apple Karten "Übersicht")
  if (ov) {
    if (!m.ovCard) {
      var ocw = Math.min(m.w - FREE - k(6), k(62)), och = k(11.5), ocx = FREE + (m.w - FREE - ocw) / 2, dk = MTHEME === "dark";
      var oe = box(m.el, ocx, k(1.6), ocw, och, "z-index:5;border-radius:" + k(2.8) + "px;background:" + (dk ? "rgba(28,28,32,0.94)" : "rgba(255,255,255,0.95)") + ";box-shadow:0 " + k(0.3) + "px " + k(1.4) + "px rgba(0,0,0,0.28);");
      if (isMedia) tap(oe, function () { setOverview(false); });
      m.ovCard = { el: oe, name: txt(oe, k(2.6), k(1.5), ocw - k(5.2), k(2.6), "color:" + (dk ? "rgba(235,235,245,0.7)" : "rgba(60,60,67,0.7)") + ";font-weight:600;font-size:" + k(2.2) + "px;"),
        big: txt(oe, k(2.6), k(4.6), ocw - k(5.2), k(5.4), "color:" + (dk ? "#fff" : "#000") + ";font-weight:bold;letter-spacing:-0.02em;font-size:" + k(4.6) + "px;") };
    }
    var EN = keep.etaNow;
    if (EN) { var t1 = "Übersicht · " + (EN.name || "Ziel"), t2 = EN.mn + " Min. · " + EN.km + " " + U_KM + " · Ankunft " + EN.hh;
      if (m.ovCard.name.__t !== t1) { m.ovCard.name.__t = t1; fitT(m.ovCard.name, t1); } if (m.ovCard.big.__t !== t2) { m.ovCard.big.__t = t2; fitT(m.ovCard.big, t2); } }
    if (m.mv) { m.mv.el.style.display = "none"; m.mv.then.style.display = "none"; }
  }
  m.layer.style.transform = "rotate(" + (-b * mir).toFixed(1) + "deg) scale(" + zm.toFixed(3) + ")";
  m.world.style.display = "block";
  m.world.style.left = Math.round(-(cx0 - G.cx) * s * mir) + "px";
  m.world.style.top = Math.round((cz0 - G.cz) * s) + "px";
  if (m.oldW) { m.oldW.el.style.left = Math.round(-(cx0 - m.oldW.G.cx) * s * mir) + "px"; m.oldW.el.style.top = Math.round((cz0 - m.oldW.G.cz) * s) + "px"; }
  if (ov) {
    var cd = k(2.6) / zm;
    if (!m.ovCar || m.ovCar.parentNode !== m.world) m.ovCar = box(m.world, 0, 0, cd, cd, "box-sizing:border-box;border-radius:50%;background:#0a84ff;border:" + Math.max(2, Math.round(k(0.45) / zm)) + "px solid #fff;box-shadow:0 0 " + Math.round(k(0.8) / zm) + "px rgba(0,0,0,0.35);");
    m.ovCar.style.width = m.ovCar.style.height = Math.round(cd) + "px";
    m.ovCar.style.left = Math.round((P.x - G.cx) * s * mir - cd / 2) + "px"; m.ovCar.style.top = Math.round(-(P.z - G.cz) * s - cd / 2) + "px"; m.ovCar.style.display = "block";
  }
  var hostFlat = m.host && m.host !== m.el && m.host.style.transform === "none"; // Uebersicht schaltet die Neigung ab
  var rot = "rotate(" + (b * mir).toFixed(1) + "deg) scale(" + (1 / zm).toFixed(3) + "," + ((hostFlat ? 1 : m.upY || 1) / zm).toFixed(3) + ")"; // Schrift bleibt gleich gross und aufrecht
  for (n = 0; n < m.labels.length; n++) m.labels[n].style.transform = rot;
  paintOthers(m, t, m.world, function (x) { return (x - G.cx) * s * mir; }, function (z) { return -(z - G.cz) * s; });
}
// andere Fahrzeuge (Multiplayer/KI) als orange Punkte, nur wenn in der Seitenleiste eingeschaltet
function paintOthers(m, t, parent, fx, fz) {
  var list = cfg.otherCars && t && t.others ? t.others : [], d = k(1.9), i;
  if (m.ocP !== parent) { (m.oc || []).forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); m.oc = []; m.ocP = parent; }
  for (i = 0; i < list.length && i < 60; i++) {
    var e = m.oc[i] || (m.oc[i] = box(parent, 0, 0, d, d, "box-sizing:border-box;border-radius:50%;background:#ff9f0a;border:" + Math.max(2, k(0.3)) + "px solid #fff;box-shadow:0 0 " + k(0.5) + "px rgba(0,0,0,0.35);"));
    e.style.left = Math.round(fx(list[i][0]) - d / 2) + "px"; e.style.top = Math.round(fz(list[i][1]) - d / 2) + "px"; e.style.display = "block";
  }
  for (; i < m.oc.length; i++) m.oc[i].style.display = "none";
}
function paintMap(m, t) {
  var P = t && t.pos, M = keep.map, pts = M && M.pts, mir = cfg.mapMirror ? 1 : -1, n = 0;
  if (P && keep.gmap && keep.gmap.roads) { paintGameMap(m, t, P); return; }
  if (m.world) m.world.style.display = "none";
  if (m.oldW) m.oldW.el.style.display = "none";
  if (!P || !pts || pts.length < 2) {
    m.empty.textContent = tr(P ? "Karte wird beim Fahren aufgezeichnet" : "Keine Position vom Spiel");
    for (; n < m.segs.length; n++) m.segs[n].style.display = "none";
    if (m.mv) m.mv.el.style.display = "none";
    return;
  }
  m.empty.textContent = "";
  var b = P.bearing != null ? P.bearing : (m.lastB || 0); m.lastB = b;
  // Rennstrecke: weiter herausgezoomt als im Navi (man sieht mehr von der Strecke), keine blaue "Route"
  var zm = mapZoom(m, t) * (cfg.mapZoom === "auto" ? 0.45 : 0.7);
  m.layer.style.transform = "rotate(" + (-b * mir).toFixed(1) + "deg) scale(" + zm.toFixed(3) + ")";
  var R = Math.sqrt(m.w * m.w + m.h * m.h) / m.s * (m.tilt ? 1.1 : 0.6) / Math.min(1, zm), s = m.s, list = [];
  var road = Math.max(k(1.6), 15 * s / Math.min(1, zm * 1.4)), edge = road + Math.max(3, k(0.7));
  // dichte Strecken (Ideallinie alle 3 m): bei mehr als 420 Punkten im Bild nur jeden n-ten verbinden, sonst fehlt ein Teil
  var cnt = 0, i;
  for (i = 0; i < pts.length; i++) { var c0 = pts[i]; if (c0 && Math.abs(c0[0] - P.x) <= R && Math.abs(c0[1] - P.z) <= R) cnt++; }
  var stp = Math.max(1, Math.ceil(cnt / 420));
  for (i = stp; i < pts.length && list.length < 440; i += stp) {
    var p = pts[i - stp], q = pts[i], gap = false;
    for (var gi = i - stp + 1; gi < i; gi++) if (!pts[gi]) { gap = true; break; }
    if (!p || !q || gap) { if (stp > 1) i = i - stp + 1; continue; }
    var dx = p[0] - P.x, dz = p[1] - P.z;
    if (Math.abs(dx) > R || Math.abs(dz) > R) continue;
    list.push([dx * s * mir, -dz * s, (q[0] - P.x) * s * mir, -(q[1] - P.z) * s]);
  }
  var j, L;
  // Boxengasse aus den Spieldaten: schmalere Fahrbahn unter der Strecke (wie Apple/Google Karten die Boxengasse zeigen)
  var PIT = M.marks && M.marks.pit, plist = [];
  if (PIT) for (i = 2; i + 1 < PIT.length && plist.length < 320; i += 2) {
    var px0 = PIT[i - 2] - P.x, pz0 = PIT[i - 1] - P.z; if (Math.abs(px0) > R || Math.abs(pz0) > R) continue;
    plist.push([px0 * s * mir, -pz0 * s, (PIT[i] - P.x) * s * mir, -(PIT[i + 1] - P.z) * s]);
  }
  // schmaler und etwas grauer als die Strecke, mit eigenem Rand: liegt oft nur 15-20 m neben der Start-Ziel-Geraden
  var proad = Math.max(k(0.8), road * 0.4), pedge = proad + Math.max(2, k(0.45)), pcol = MAPROAD === "#ffffff" ? "#dcdce2" : "#4a4a50";
  for (j = 0; j < plist.length; j++) { L = plist[j]; seg(m, n++, L[0], L[1], L[2], L[3], pedge, MAPEDGE); }
  for (j = 0; j < plist.length; j++) { L = plist[j]; seg(m, n++, L[0], L[1], L[2], L[3], proad, pcol); }
  for (j = 0; j < list.length; j++) { L = list[j]; seg(m, n++, L[0], L[1], L[2], L[3], edge, MAPEDGE); }
  for (j = 0; j < list.length; j++) { L = list[j]; seg(m, n++, L[0], L[1], L[2], L[3], road, MAPROAD); }
  var idx = nearestIdx(pts, P, m.idx); m.idx = idx;
  // Rennstrecke (optional): Zeitlinien quer ueber die Strecke (Start/Ziel weiss, Sektorgrenzen gelb) und Bremspunkte
  // als rote Querstriche; Daten aus dem Spiel (timelines*.scene, trackcontrolpoints), siehe gamemap.js
  var MK = M.marks;
  if (MK) {
    var mark = function (o, half, col) {
      var dx = o.x - P.x, dz = o.z - P.z; if (Math.abs(dx) > R || Math.abs(dz) > R || !o.t) return;
      var cx = dx * s * mir, cy = -dz * s, px = -o.t[1] * mir, py = -o.t[0];
      seg(m, n++, cx - px * half, cy - py * half, cx + px * half, cy + py * half, Math.max(k(0.9), road * 0.42), "rgba(0,0,0,0.55)");
      seg(m, n++, cx - px * half, cy - py * half, cx + px * half, cy + py * half, Math.max(k(0.5), road * 0.24), col);
    };
    // Start/Ziel immer, Sektorgrenzen und Bremspunkte nur mit "Sektoren & Bremspunkte"
    if (cfg.trackMarks) (MK.brakes || []).forEach(function (o) { mark(o, road * 0.75, "#ff453a"); });
    (MK.sectors || []).forEach(function (o, si) { if (si === 0 || cfg.trackMarks) mark(o, road * 0.62, si === 0 ? (MAPROAD === "#ffffff" ? "#1c1c1e" : "#ffffff") : "#ffd60a"); });
  }
  for (; n < m.segs.length; n++) m.segs[n].style.display = "none";
  paintOthers(m, t, m.layer, function (x) { return (x - P.x) * s * mir; }, function (z) { return -(z - P.z) * s; });
  // Abbiegehinweis
  if (m.mv) {
    // in der Boxengasse passen Kurvenhinweise der Ideallinie nicht; Suche nur, wenn eingeschaltet (teuer)
    var mv = m.mv, cv = cfg.trackTurns && !(t.car && t.car.inPit) && idx >= 0 ? nextCurve(pts, idx) : null;
    if (!cv) { mv.el.style.display = "none"; refs.trackTurn = null; return; }
    var ang = Math.max(-150, Math.min(150, Math.round(cv.ang * mir / 5) * 5));
    // Dashboard: Kurvenhinweis wie die Route im Widget rechts oben statt als Banner in der Karte
    if (m === refs.map && refs.navW) {
      var tt = !ang && cv.end && cv.dist < 80 ? ["Neue Strecke", "wird beim Fahren aufgezeichnet"] : [fmtDist(cv.dist), !ang ? (cv.end ? "Weiter auf der Strecke" : "Geradeaus") : curveName(ang)];
      refs.trackTurn = { at: Date.now(), ang: ang, d: tt[0], what: tt[1] };
      mv.el.style.display = "none"; return;
    }
    mv.el.style.display = "block";
    if (mv.lastA !== ang) { mv.lastA = ang; drawArrow(mv.arrow, mv.as, Math.max(-120, Math.min(120, ang))); }
    if (!ang && cv.end && cv.dist < 80) { mv.dist.textContent = tr("Neue Strecke"); mv.text.textContent = tr("wird beim Fahren aufgezeichnet"); }
    else if (!ang) { mv.dist.textContent = tr(fmtDist(cv.dist)); mv.text.textContent = tr(cv.end ? "Weiter auf der Strecke" : "Geradeaus"); }
    else { mv.dist.textContent = tr(fmtDist(cv.dist)); mv.text.textContent = tr(curveName(ang)); }
  }
}

// --- Grundgeruest: Hintergrund, Seitenleiste (Uhr, Verbindung, Dock, Home), Buehne ---
// Quer: Leiste links wie CabPlay. Hochkant (PORT): Leiste unten wie CabPlay "sidebar-bottom", Inhalte gestapelt.
// SX/SY/SW/SH = Buehne neben der Leiste; FREE = linker Rand, BOT = unterer Rand, den Vollbild-Apps (Karte, Musik)
// fuer ihre Inhalte freihalten (der Hintergrund reicht wie in CabPlay unter die Leiste).
var SIDE = k(11.6), SX, SY, SW, SH, FREE, BOT;
var SPOS = cfg.sidebar === "left" || cfg.sidebar === "bottom" || cfg.sidebar === "right" ? cfg.sidebar : PORT ? "bottom" : cfg.rhd ? "right" : "left";
var SBOT = SPOS === "bottom", SRIGHT = SPOS === "right";
if (SRIGHT) { SX = k(1.2); SY = k(1.2); SW = AW - SIDE - k(3.6); SH = AH - k(2.4); FREE = 0; BOT = 0; }
else if (SBOT) { SX = k(1.2); SY = k(1.2); SW = AW - k(2.4); SH = AH - SIDE - k(3.6); FREE = 0; BOT = SIDE + k(1.2); }
else { SX = k(1.2) + SIDE + k(1.2); SY = k(1.2); SW = AW - SX - k(1.2); SH = AH - k(2.4); FREE = SX - k(1.2); BOT = 0; }
var RFREE = SRIGHT ? SIDE + k(1.2) : 0; // rechter Rand fuer Vollbild-Apps bei Leiste rechts
var WIDE = SW > SH * 2.4; // sehr breite Leiste (32:9 und breiter)
function buildSide() {
  var sb = side.el;
  sb.innerHTML = "";
  var is = k(6.6), a;
  side.bars = [];
  if (SBOT) {
    // wie CarPlay mit Leiste unten: links Home-Taste und Uhrzeit, Mitte die Apps, rechts Empfang und Netz
    var sw = AW - k(2.4), cy = SIDE / 2;
    is = Math.min(is, SIDE * 0.66);
    side.home = box(sb, k(2.6), cy - k(1.5), k(3), k(3), "");
    side.clock = txt(sb, k(8), cy - k(1.6), k(12), k(3.2), DARK + "font-weight:600;letter-spacing:-0.02em;line-height:1;font-size:" + k(2.6) + "px;");
    statusRow(sb, sw - k(2.6) - k(6.6), cy - k(0.9), false);
    side.bat = null;
    var gap = k(1.6), total = 4 * is + 3 * gap, ix = (sw - total) / 2;
    side.dock = [];
    var DK = dockApps();
    for (a = 0; a < 4; a++) { (function (id) { tap(icon(sb, id, ix, (SIDE - is) / 2, is), function () { go(id); }); })(DK[a]); side.dock.push({ id: DK[a], dot: box(sb, ix + is / 2 - k(0.28), SIDE - k(1.1), k(0.55), k(0.55), "border-radius:50%;background:" + INK + ";display:none;") }); ix += is + gap; }
  } else {
    // wie CabPlay (.sidebar .status-*): Uhrzeit gross fast ueber die ganze Breite, darunter Balken + 5G, darunter die Akku-Pille
    side.clock = txt(sb, 0, k(1.5), SIDE, k(3.6), DARK + "text-align:center;font-weight:600;letter-spacing:-0.03em;line-height:1.05;font-size:" + k(3.05) + "px;");
    statusRow(sb, SIDE / 2, k(5.4), true);
    battery(sb, SIDE / 2 - k(4.8) / 2, k(8.5));
    var top = k(12), room = AH - k(2.4) - top - k(7), fit = Math.max(1, Math.min(4, Math.floor((room + k(1.4)) / (is + k(1.4)))));
    // wie CabPlay (.recents margin:auto): Symbole senkrecht mittig zwischen Akku und Home-Taste, Punkt neben der aktiven App
    var blk = fit * is + (fit - 1) * k(1.5), iy = top + Math.max(0, (room - blk) / 2);
    side.dock = [];
    var DK2 = dockApps();
    for (a = 0; a < fit; a++) { (function (id) { tap(icon(sb, id, (SIDE - is) / 2, iy, is), function () { go(id); }); })(DK2[a]); side.dock.push({ id: DK2[a], dot: box(sb, (SIDE - is) / 2 - k(1.2) - k(0.28), iy + is / 2 - k(0.28), k(0.55), k(0.55), "border-radius:50%;background:" + INK + ";display:none;") }); iy += is + k(1.5); }
    side.home = box(sb, (SIDE - k(3)) / 2, AH - k(2.4) - k(5), k(3), k(3), "");
  }
  if (side.home) tap(side.home, function () { go(keep.app === "home" ? "dash" : "home"); });
  side.spotify = spotifyLook();
  side.dockApp = null; side.barsK = null;
  homeIcon();
}
// Empfang wie iOS/CabPlay: vier Balken (Hoehe steigt), daneben 5G/LTE
// Masse aus CabPlay: Balken 0,65 breit, Abstand 0,3, Hoehen 0,55/0,9/1,25/1,7; Netz 2,4 gross, 0,5 neben den Balken.
// centered = x ist die Mitte der ganzen Reihe (Balken + Text)
function statusRow(p, x, y, centered) {
  side.bars = [];
  var bw = k(0.65), gap = k(0.3), hs = [0.55, 0.9, 1.25, 1.7], H = k(1.7), fs = k(2.2), tw = fs * 1.25, bars = 4 * bw + 3 * gap;
  if (centered) x -= (bars + k(0.5) + tw) / 2;
  for (var i = 0; i < 4; i++) side.bars.push(box(p, x + i * (bw + gap), y + H - k(hs[i]), bw, k(hs[i]), "background:" + INK + ";border-radius:" + Math.max(1, Math.round(k(0.15))) + "px;"));
  // wie CabPlay: neben den Balken das Netz als Text (5G / LTE) statt WLAN-Zeichen, unten buendig mit den Balken
  side.net = txt(p, x + bars + k(0.5), y + H - fs * 0.92, tw + k(1), fs, DARK + "font-weight:600;letter-spacing:0;font-size:" + fs + "px;line-height:1;", "");
  side.wifi = null;
}
// Akku wie iOS: Pille, gefuellter Teil in Schriftfarbe, Rest halbtransparent, Knopf rechts; Fuellung = Tank
// wie CabPlay (SVG 28x13 auf 4,8 x 2,25): Pille 24 breit mit Radius 4,2, Rest 38 % Schriftfarbe, Knopf 2,4 breit / 4,6 hoch;
// die Fuellung wird von der Pille abgeschnitten (gerade Kante), rot ab 20 %
function battery(p, x, y) {
  var W = k(4.8), bh = k(2.25), bw = W * 24 / 28, rad = Math.round(bh * 4.2 / 13), dim = TH === "dark" ? "rgba(255,255,255,0.38)" : "rgba(0,0,0,0.38)";
  var b = box(p, x, y, bw, bh, "border-radius:" + rad + "px;background:" + dim + ";overflow:hidden;");
  var nh = bh * 4.6 / 13, nw = W * 2.4 / 28;
  box(p, x + bw + W * 1.3 / 28, y + (bh - nh) / 2, nw, nh, "background:" + dim + ";border-radius:0 " + Math.round(nw) + "px " + Math.round(nw) + "px 0;");
  side.batW = bw; side.batR = 0;
  side.bat = box(b, 0, 0, bw, bh, "background:" + INK + ";");
  side.batEls = [b, p.lastChild.previousSibling === b ? p.lastChild : b.nextSibling];
  var u = bh / 13, bz = box(p, x, y, W, bh, "display:none;"), bc = INK;
  box(bz, 9 * u, 1.4 * u, 0, 0, "border-style:solid;border-color:transparent;border-bottom-color:" + bc + ";border-width:0 0 " + Math.round(5.9 * u) + "px " + Math.round(3.7 * u) + "px;");
  box(bz, 11 * u, 5.5 * u, 0, 0, "border-style:solid;border-color:transparent;border-top-color:" + bc + ";border-width:" + Math.round(6.1 * u) + "px " + Math.round(3.9 * u) + "px 0 0;");
  side.bolt = bz;
}
// Handy-Akku wie CabPlay (04-status.js): Anzeigen (entlaedt sich 0,25 %/min bis 4 %), Laedt (1,2 %/min, gruen mit Blitz), Aus; dazu Tankstand
function phoneBat(t) {
  var mode = cfg.phoneBattery || "charging";
  if (mode === "fuel") return { mode: mode, f: fuelFrac(t) };
  if (mode === "off") return { mode: mode };
  var now = Date.now();
  if (keep.batLvl == null) { var v = null; try { v = +window.localStorage.getItem("corsaplayBattery"); } catch (e) {} keep.batLvl = v > 0 ? v : 82; keep.batAt = now; }
  var min = (now - (keep.batAt || now)) / 60000; keep.batAt = now;
  keep.batLvl = mode === "charging" ? Math.min(100, keep.batLvl + min * 1.2) : Math.max(4, keep.batLvl - min * 0.25);
  if (!keep.batSaved || now - keep.batSaved > 30000) { keep.batSaved = now; try { window.localStorage.setItem("corsaplayBattery", keep.batLvl.toFixed(1)); } catch (e) {} }
  return { mode: mode, f: keep.batLvl / 100 };
}
// Grundfarben ohne Hintergrundbild (wie CabPlays weicher Verlauf), hell und dunkel
function baseColors() {
  var d = TH === "dark";
  root.style.background = d ? "linear-gradient(155deg,#26324a 0%,#172033 45%,#0a0e17 100%)" : "linear-gradient(155deg,#a9c4e8 0%,#8fb1dd 45%,#5d86bd 100%)";
  side.blob.style.background = d ? "rgba(70,95,140,0.25)" : "rgba(207,224,245,0.55)";
}
// Schema gewechselt: Grund, Leiste, Hintergrundbild und App neu
function restyle() {
  baseColors();
  side.el.style.background = TH === "dark" ? "rgba(26,26,32,0.6)" : "rgba(250,250,253,0.45)";
  side.el.style.border = "1px solid " + (TH === "dark" ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.75)");
  buildSide(); paintWallpaper(); go(keep.app);
  API.log("Darstellung: " + (TH === "dark" ? "dunkel" : "hell"));
}
function homeIcon() {
  var hb = side.home; if (!hb) return;
  if (side.dock && side.dockApp !== keep.app) { side.dockApp = keep.app; side.dock.forEach(function (d) { d.dot.style.display = d.id === keep.app ? "block" : "none"; }); }
  var onHome = keep.app === "home";
  if (hb.__h === onHome) return;
  hb.__h = onHome; hb.innerHTML = "";
  if (onHome) box(hb, k(0.4), k(0.4), k(2.2), k(2.2), "box-sizing:border-box;border:" + k(0.3) + "px solid " + INK + ";border-radius:" + k(0.55) + "px;");
  else for (var di = 0; di < 9; di++) box(hb, (di % 3) * k(1.15), Math.floor(di / 3) * k(1.15), k(0.7), k(0.7), "background:" + INK + ";border-radius:" + k(0.18) + "px;");
}
if (isMedia && document.body) {
  root = el("div", "position:absolute;z-index:99990;overflow:hidden;" + FONT + "left:" + AX + "px;top:" + AY + "px;width:" + AW + "px;height:" + AH + "px;");
  side.blob = box(root, -AW * 0.15, -AH * 0.2, AW * 0.9, AH * 0.8, "border-radius:50%;");
  baseColors();
  side.wp = box(root, 0, 0, AW, AH, "background-size:cover;background-position:center;");
  paintWallpaper();
  side.amb = box(root, 0, 0, AW, AH, "pointer-events:none;");
  scr = box(root, 0, 0, AW, AH, "z-index:0;"); // eigene Ebene: nichts vom Bildschirm (z. B. Seitenpunkte) liegt ueber Banner oder Fahrprogramm
  var sideCss = SIDEBG + "border-radius:" + k(3.4) + "px;box-shadow:0 " + k(1) + "px " + k(3) + "px rgba(0,0,0,0.14);";
  side.el = SBOT ? box(root, k(1.2), AH - SIDE - k(1.2), AW - k(2.4), SIDE, sideCss) : box(root, SRIGHT ? AW - SIDE - k(1.2) : k(1.2), k(1.2), SIDE, AH - k(2.4), sideCss);
  buildSide();
  localMouse();
  // Helligkeit: schwarze Schicht ganz oben, laesst Klicks durch (wie CabPlay body.night-dim::after)
  side.dim = box(root, 0, 0, AW, AH, "z-index:2000;pointer-events:none;background:#000;opacity:0;"); side.dimA = -1;
  side.ambL = box(root, 0, 0, AW, AH, "z-index:1500;pointer-events:none;");
  paintAmbient();
}
// Ambiente: Farbe der Innenbeleuchtung im Auto. Der Server gibt sie an die native Schicht (version.dll), die die
// LED-Leisten des Autos live faerbt. Das Display selbst leuchtet nicht mit.
function ambientColor() {
  if (cfg.ambient === "cover") {
    // Cover-Farbe kommt als hsl(h,s%,l%) vom Musik-Helfer (dunkel fuer Hintergruende): fuers Licht kraeftiger und heller
    var hm = /hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/.exec(keep.color || "");
    return hm ? "hsl(" + hm[1] + "," + Math.max(70, +hm[2]) + "%,60%)" : "#bf5af2";
  }
  return cfg.ambient === "off" ? "" : cfg.ambient;
}
function rgba(c, a) {
  var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(c), r, g, b;
  if (m) { r = parseInt(m[1], 16); g = parseInt(m[2], 16); b = parseInt(m[3], 16); }
  else if (/^hsl\(/.test(c || "")) return c.replace("hsl(", "hsla(").replace(")", "," + a + ")");
  else { m = /(\d+)\D+(\d+)\D+(\d+)/.exec(c || ""); if (!m) return "transparent"; r = +m[1]; g = +m[2]; b = +m[3]; }
  return "rgba(" + r + "," + g + "," + b + "," + a + ")";
}
function paintAmbient() {
  // frueher leuchtete das Display in der Ambiente-Farbe; jetzt leuchtet nur das Auto (siehe oben)
  if (side.amb) side.amb.innerHTML = "";
  if (side.ambL) side.ambL.innerHTML = "";
}
// Deckkraft der Schicht: Regler (100 % = keine) und nachts zusaetzlich 0,28 (hell 0,42) wie CabPlay
function dimAlpha() {
  var a = 1 - cfg.brightness / 100, t = API.shared.telemetry;
  if (cfg.nightDim) {
    var h = t && t.source === "acevo" && t.session && t.session.clock ? t.session.clock[0] : new Date().getHours();
    if (h >= 20 || h < 6 || (t && t.car && t.car.lights)) a = 1 - (1 - a) * (1 - (TH === "dark" ? 0.28 : 0.42));
  }
  return Math.round(a * 100) / 100;
}

// --- Bausteine, die mehrere Apps nutzen ---
// Fahrzeug-Widget wie in CabPlay: Kopfzeile mit Symbol und Position, grosses Tempo mit Einheit,
// Gang als Pille rechts (R orange, Schaltpunkt blau), Drehzahl als Segmentbalken, unten Tank mit Balken
function carWidget(x, y, w, h) {
  var c = card(x, y, w, h), P = k(2.6), PR = k(3.6), lab = k(2.2);
  // Kopf: Symbol der Fahrzeug-App + "Fahrzeug", rechts die Position im Rennen
  var bd = k(3); icon(c, "car", P, P - k(0.1), bd); // dasselbe Symbol wie die Fahrzeug-App
  txt(c, P + bd + k(1), P + (bd - lab * 1.2) / 2, w * 0.45, lab * 1.2, MUTED + "font-weight:600;font-size:" + Math.round(lab) + "px;", "Fahrzeug");
  refs.speedSub = txt(c, w * 0.45, P + (bd - lab * 1.2) / 2, w * 0.55 - PR, lab * 1.2, MUTED + "text-align:right;font-weight:600;font-size:" + Math.round(lab) + "px;");
  // Platz verteilen: Tank unten, Drehzahl darueber, der Rest fuer Tempo und Gang
  var top = P + bd + k(1.4), fuelH = k(6.2), rpmH = k(4.6);
  var fy = h - P - fuelH, ry = fy - rpmH, areaH = ry - top - k(0.6), bw = w - P - PR;
  var fsB = Math.max(k(4), Math.min(areaH * 0.92, (bw - k(7)) / 2.95));
  var sy = top + (areaH - fsB) / 2;
  // Tempo rechtsbuendig in einem Feld fuer drei Ziffern, Einheit daneben auf der Grundlinie
  var slot = fsB * 1.72;
  refs.speed = txt(c, P - fsB * 0.04, sy, slot, fsB * 1.05, DARK + "text-align:right;font-weight:bold;letter-spacing:-0.03em;font-size:" + Math.round(fsB) + "px;line-height:" + Math.round(fsB * 1.05) + "px;");
  txt(c, P + slot + k(0.8), sy + fsB * 0.98 - k(2.6), k(8), k(2.6), MUTED + "font-weight:600;font-size:" + k(2.1) + "px;", U_SPD);
  // Gang als abgerundete Pille rechts
  var gs = Math.min(fsB * 1.12, areaH), gx = w - PR - gs;
  refs.gearBox = box(c, gx, top + (areaH - gs) / 2, gs, gs, "border-radius:" + Math.round(gs * 0.24) + "px;background:" + TRACK + ";");
  refs.gear = txt(refs.gearBox, 0, gs * 0.1, gs, gs * 0.64, DARK + "text-align:center;font-weight:bold;font-size:" + Math.round(gs * 0.56) + "px;line-height:" + Math.round(gs * 0.64) + "px;");
  refs.gearSub = txt(refs.gearBox, 0, gs * 0.7, gs, gs * 0.2, MUTED + "text-align:center;font-weight:600;font-size:" + Math.round(Math.max(k(1.3), gs * 0.13)) + "px;");
  refs.gearTint = false;
  // Drehzahl als Balken aus Segmenten (gruen, gelb, rot, blau beim Schalten) und Zahl darunter
  var n = 24, sg = Math.max(1, k(0.25)), segW = (bw - (n - 1) * sg) / n;
  refs.seg = [];
  for (var si = 0; si < n; si++) refs.seg.push(box(c, P + si * (segW + sg), ry + k(0.4), segW, k(1.1), "border-radius:" + k(0.25) + "px;background:" + TRACK + ";"));
  refs.segN = n;
  refs.info = txt(c, P, ry + k(2), bw, k(2.2), MUTED + "font-size:" + k(1.8) + "px;");
  // Tank: Beschriftung, Menge, Reichweite in Runden, darunter der Balken (rot unter 12 %)
  txt(c, P, fy + k(0.6), k(12), lab * 1.2, DARK + "font-weight:bold;font-size:" + Math.round(lab) + "px;", "Sprit");
  refs.fuelC = txt(c, P + k(6.6), fy + k(0.6), k(14), lab * 1.2, DARK + "font-size:" + Math.round(lab) + "px;");
  refs.fuelSub = txt(c, P + k(18), fy + k(0.6), bw - k(18), lab * 1.2, MUTED + "text-align:right;font-size:" + Math.round(lab * 0.9) + "px;");
  var bt = box(c, P, fy + k(3.8), bw, k(1.2), "border-radius:" + k(0.6) + "px;background:" + TRACK + ";overflow:hidden;");
  refs.fuelBar = box(bt, 0, 0, 0, k(1.2), "border-radius:" + k(0.6) + "px;background:#30d158;");
  refs.fuelBarW = bw;
}
// Musik-Widget wie CarPlay (Dashboard rechts unten): verwischtes Cover als Glas, Cover oben mittig,
// grosser Titel, Interpret, duenner Fortschritt, Tasten ueber die ganze Breite. Flach (21:9): Cover links.
function musicWidget(x, y, w, h) {
  refs.mw = true;
  var m = box(scr, x, y, w, h, "border-radius:" + k(2.6) + "px;overflow:hidden;" + SHADOW);
  refs.bg = box(m, -k(3), -k(3), w + k(6), h + k(6), "background-size:cover;background-position:center;");
  box(m, 0, 0, w, h, "background:linear-gradient(180deg,rgba(255,255,255,0.10),rgba(0,0,0,0.30));");
  box(m, 0, 0, w, h, "box-sizing:border-box;border:1px solid rgba(255,255,255,0.35);border-radius:" + k(2.6) + "px;");
  var coverCss = "border-radius:" + k(1.2) + "px;background-color:rgba(255,255,255,0.2);background-size:cover;background-position:center;box-shadow:0 " + k(0.8) + "px " + k(2.4) + "px rgba(0,0,0,0.3);";
  var ts, as;
  if (w > h * 2.8) { // nur sehr flache Kacheln: Cover links; sonst wie CarPlay Cover oben, darunter Titel, Fortschritt, Tasten
    // breit (Widget ueber der Musik) wie die CarPlay-Kachel: oben Cover mit Titel und Interpret daneben,
    // darunter ueber die ganze Breite der Fortschritt und die Tasten. Groessen nach der Hoehe (im Cockpit gut lesbar)
    var pd = Math.max(k(1.6), h * 0.08), sz = Math.max(k(2.4), Math.min(k(4), h * 0.15)), gp = Math.min((w - 2 * pd) * 0.28, sz * 3.2);
    var cs = Math.max(k(5), h - 2 * pd - k(1.6) - k(0.7) - k(1.8) - sz), tx = pd + cs + k(1.8), tw = w - tx - pd;
    ts = Math.max(k(2), Math.min(k(3.2), cs * 0.26, tw * 0.09)); as = ts * 0.78;
    refs.cover = box(m, pd, pd, cs, cs, coverCss);
    var ty = pd + (cs - ts * 1.25 - k(0.3) - as * 1.25) / 2;
    refs.title = txt(m, tx, ty, tw, ts * 1.25, WHITE + "font-weight:bold;font-size:" + Math.round(ts) + "px;");
    refs.artist = txt(m, tx, ty + ts * 1.25 + k(0.3), tw, as * 1.25, WHITE2 + "font-size:" + Math.round(as) + "px;");
    var by = pd + cs + k(1.6), bw = w - 2 * pd;
    refs.barBg = box(m, pd, by, bw, k(0.7), "background:rgba(255,255,255,0.3);border-radius:" + k(0.35) + "px;overflow:hidden;");
    refs.bar = box(refs.barBg, 0, 0, 0, k(0.7), "background:#fff;"); refs.barW = bw;
    liveBadge(m, pd, by - k(1.1), k(2.6));
    refs.tp = transport(m, w / 2, Math.min(h - pd * 0.6 - sz / 2, by + k(0.7) + k(1.8) + sz / 2), sz, "#fff", gp);
    return;
  }
  var cs2 = Math.min(w * 0.62, h * 0.44), cy0 = h * 0.075;
  ts = Math.min(k(3.1), w * 0.075); as = Math.min(k(2.2), ts * 0.72);
  refs.cover = box(m, (w - cs2) / 2, cy0, cs2, cs2, coverCss);
  var ty = cy0 + cs2 + k(1.6);
  refs.title = txt(m, k(2), ty, w - k(4), ts * 1.2, WHITE + "text-align:center;font-weight:bold;font-size:" + Math.round(ts) + "px;");
  refs.artist = txt(m, k(2), ty + ts * 1.3, w - k(4), as * 1.2, WHITE2 + "text-align:center;font-size:" + Math.round(as) + "px;");
  var barY = ty + ts * 1.3 + as * 1.2 + k(2);
  refs.barBg = box(m, k(2.4), barY, w - k(4.8), k(0.7), "background:rgba(255,255,255,0.3);border-radius:" + k(0.35) + "px;overflow:hidden;");
  refs.bar = box(refs.barBg, 0, 0, 0, k(0.7), "background:#fff;"); refs.barW = w - k(4.8);
  liveBadge(m, (w - k(7)) / 2, barY - k(1.2), k(2.6));
  refs.tp = transport(m, w / 2, Math.min(h - k(3.6), barY + (h - barY) / 2), Math.min(k(3), w * 0.07), "#fff", w * 0.33);
}
// Karten-Kachel mit Tempo-Blase und Rundenleiste
function mapCard(x, y, w, h) {
  var mc = refs.mapCard = box(scr, x, y, w, h, "border-radius:" + k(2.6) + "px;overflow:hidden;" + SHADOW);
  refs.map = makeMap(mc, 0, 0, w, h, 420 * Math.max(1, w / h / 1.6), w / 2, h * 0.64, { maneuver: { x: k(1.6), y: k(1.6), w: Math.min(w - k(20), k(46)) } });
  speedBubble(mc, w);
  lapBar(mc, 0, w, h);
}

// --- Bildschirme ---
var screens = {};
screens.home = function () {
  var APPS = orderedApps(); // eigene Reihenfolge (Einstellungen › Home-Bildschirm › Apps anordnen)
  // Spalten nach Platz (CabPlay: 5 bei 16:9; mit 11 Apps bis 6, damit es zwei Reihen bleiben), Symbole nicht groesser als 11rem
  var s = Math.min(k(11), SH / 3.6), cols = Math.max(3, Math.min(APPS.length > 10 ? 6 : 5, APPS.length, Math.floor(SW / (s * 1.6))));
  var rows = Math.ceil(APPS.length / cols);
  if (rows * (s + k(4)) + (rows - 1) * s * 0.5 > SH * 0.92) s = (SH * 0.92 - rows * k(4)) / (rows + (rows - 1) * 0.5);
  // Abstand hoechstens eine Symbolbreite, Raster mittig (bei Leiste unten sonst riesige Luecken)
  var gapX = Math.min((SW - cols * s) / (cols + 1), s), padX = (SW - cols * s - (cols - 1) * gapX) / 2 - gapX, gapY = s * 0.55, top = SY + (SH - rows * (s + k(4)) - (rows - 1) * gapY) / 2;
  var ED = keep.editHome === "style" || keep.editHome === "move" ? keep.editHome : "", cells = [];
  for (var i = 0; i < APPS.length; i++) {
    var c = i % cols, r = Math.floor(i / cols), x = SX + padX + gapX + c * (s + gapX), y = top + r * (s + k(4) + gapY);
    if (!ED) (function (id) { tap(icon(scr, id, x, y, s), function () { go(id); }); })(APPS[i].id);
    else {
      // Symbole wackeln (wie CabPlay .editing .app .icon), jedes zweite versetzt
      var ic = icon(scr, APPS[i].id, x, y, s); if (ED === "move") ic.style.animation = "cpjig 0.32s ease-in-out infinite" + (i % 2 ? " -0.16s" : "");
      cells.push({ id: APPS[i].id, x: x, y: y, el: ic });
    }
    var nm = appName(APPS[i].id), lw = Math.max(s * 0.8, nm.length * k(1.15) + k(2.4));
    var lab = box(scr, x + s / 2 - lw / 2, y + s + k(0.9), lw, k(2.8), "border-radius:" + k(1.4) + "px;background:rgba(0,0,0,0.26);");
    txt(lab, 0, k(0.35), lw, k(1.8), WHITE + "text-align:center;font-weight:bold;", nm);
    if (ED) cells[cells.length - 1].lab = lab;
  }
  if (ED) editHome(cells, s);
};
// --- Home-Bildschirm wie CarPlay, zwei getrennte Modi (oben links Zurueck):
//   "style" (Einstellungen > Symbole): unten die Auswahl Standard, Dunkel oder Klar mit Vorschau; nichts verschiebbar
//   "move"  (Home-Bildschirm bearbeiten): Symbole wackeln, ziehen zum Verschieben ---
function editHome(cells, s) {
  var mode = keep.editHome, dk = TH === "dark", INK2 = dk ? "#fff" : "#1c1c1e", py = SY + SH;
  if (!document.getElementById("cpJiggle")) {
    var stl = document.createElement("style"); stl.id = "cpJiggle";
    stl.textContent = "@keyframes cpjig { 0% { transform: rotate(-1.6deg); } 50% { transform: rotate(1.6deg); } 100% { transform: rotate(-1.6deg); } }";
    (document.head || document.body).appendChild(stl);
  }
  if (mode === "style") {
  // Unten das Glasfeld wie CarPlay "Anpassen": Standard, Dunkel, Klar mit Vorschau-Symbol
  // Flaechen folgen Hell/Dunkel wie ueberall: hell = helles Glas mit dunkler Schrift, dunkel = dunkles Glas mit weisser
  var pw = Math.min(SW - k(6), k(84)), ph = k(21), px = SX + (SW - pw) / 2; py = SY + SH - ph - k(1.6);
  var panel = box(scr, px, py, pw, ph, "z-index:40;box-sizing:border-box;border-radius:" + k(5) + "px;background:" + (dk ? "rgba(58,58,64,0.62)" : "rgba(255,255,255,0.62)") + ";" +
    "border:" + Math.max(1, Math.round(k(0.14))) + "px solid " + (dk ? "rgba(255,255,255,0.22)" : "rgba(255,255,255,0.8)") + ";box-shadow:0 " + k(1) + "px " + k(3.6) + "px rgba(0,0,0," + (dk ? 0.45 : 0.16) + ");");
  var cur = iconStyle(), cw = pw / 3, is = k(8.6), demo = cells.length ? cells[0].id : "radio";
  [["color", "Standard"], ["dark", "Dunkel"], ["clear", "Klar"]].forEach(function (o, i) {
    var col = box(panel, i * cw, 0, cw, ph, "");
    var keepS = cfg.iconStyle; cfg.iconStyle = o[0];
    try { icon(col, demo, (cw - is) / 2, k(3), is); } finally { cfg.iconStyle = keepS; }
    var on = cur === o[0], lw = Math.min(cw - k(2), k(15)), lh = k(5);
    var pill = box(col, (cw - lw) / 2, k(13.4), lw, lh, "border-radius:" + Math.round(lh / 2) + "px;" + (on ? "background:" + (dk ? "rgba(235,235,240,0.92)" : "rgba(120,120,128,0.2)") + ";" : ""));
    txt(pill, 0, (lh - k(3)) / 2, lw, k(3), "color:" + (on && dk ? "#1c1c1e" : INK2) + ";text-align:center;font-weight:600;font-size:" + k(2.5) + "px;", o[1]);
    tap(col, function () { if (cfg.iconStyle !== o[0]) { cfg.iconStyle = o[0]; setCfgKey("iconStyle", o[0]); } go("home"); });
  });
  }
  var bk = k(7), back = box(scr, SX + k(1.4), SY + k(1.4), bk, bk, "z-index:40;border-radius:50%;background:" + (dk ? "rgba(30,30,32,0.72)" : "rgba(255,255,255,0.75)") +
    ";box-shadow:0 " + k(0.3) + "px " + k(1.2) + "px rgba(0,0,0," + (dk ? 0.3 : 0.12) + ");");
  box(back, bk * 0.22, bk * 0.22, bk * 0.56, bk * 0.56, "background-size:100% 100%;background-image:" + cpSvg("chevron", INK2, 3) + ";transform:rotate(180deg);");
  // Zurueck: dorthin, woher der Modus kam (Einstellungen-Seite), sonst Home
  tap(back, function () { var from = keep.editFrom; keep.editHome = false; keep.editFrom = null; if (from) { keep.setStack = from; go("settings"); } else go("home"); });
  if (mode !== "move") return;
  // Symbole ziehen zum Verschieben
  var zx = SX, zy = SY, zw = SW, zh = py - SY - k(0.6), st = null;
  var zoneEl = box(scr, zx, zy, zw, zh, "");
  function cellAt(px2, py2) {
    for (var i = 0; i < cells.length; i++) { var c = cells[i]; if (px2 >= c.x - k(1) && px2 <= c.x + s + k(1) && py2 >= c.y - k(1) && py2 <= c.y + s + k(4)) return c; }
    return null;
  }
  drag(zoneEl, function (u, v, end) {
    var X0 = zx + u * zw, Y0 = zy + v * zh;
    if (!st) st = { c: cellAt(X0, Y0), x: X0, y: Y0, moved: false, gh: null };
    if (st.c && !st.moved && Math.sqrt(Math.pow(X0 - st.x, 2) + Math.pow(Y0 - st.y, 2)) > k(1.8)) {
      st.moved = true;
      st.c.el.style.opacity = "0.25"; if (st.c.lab) st.c.lab.style.opacity = "0.25";
      st.gh = icon(root, st.c.id, 0, 0, s * 1.08); st.gh.style.zIndex = "50"; st.gh.style.pointerEvents = "none";
      st.gh.style.boxShadow = "0 " + k(1) + "px " + k(2.4) + "px rgba(0,0,0,0.5)";
    }
    if (st.gh) { st.gh.style.left = Math.round(X0 - s * 0.54) + "px"; st.gh.style.top = Math.round(Y0 - s * 0.54) + "px"; }
    if (!end) return;
    var S = st; st = null;
    if (S.gh && S.gh.parentNode) S.gh.parentNode.removeChild(S.gh);
    if (!S.moved) return;
    // Ablegen: an den Platz des naechsten Symbols
    var best = 0, bd = 1e18;
    cells.forEach(function (c, i) { var d = Math.pow(c.x + s / 2 - X0, 2) + Math.pow(c.y + s / 2 - Y0, 2); if (d < bd) { bd = d; best = i; } });
    var ids = cells.map(function (c) { return c.id; }), from = ids.indexOf(S.c.id);
    if (from !== best) { ids.splice(from, 1); ids.splice(best, 0, S.c.id); cfg.appOrder = ids; setCfgKey("appOrder", ids); }
    go("home");
  });
}
// Tempo-Blase oben rechts auf der Karte (in CabPlay Tempolimit und Tempo; hier Gang und Tempo)
// Tempo oben rechts wie CabPlay (03-ios-stil.css / 05-sport.css):
//  Apple: mit Tempolimit nur das Schild (weiss, roter Rand), ohne Tempo; sonst dunkle Pille mit Gang und Tempo
//  Google: immer dunkle Pille #1b1b1d, links das Schild (oder der Gang), rechts Tempo und km/h
//  Zu schnell (mehr als 3 km/h drueber): Tempo orange. Darunter die Vorschau aufs naechste Limit (silberner Rand).
// Zahl im runden Schild: ueber die ganze Innenflaeche, senkrecht mittig (Zeilenhoehe = Innenmass); Groesse nach Stellen,
// damit "100" oder "130" wie auf einem echten Schild Rand zum roten Ring behaelt (Ziffern hoechstens ca. 62 % der Innenbreite)
function signNum(el, inner, t) {
  t = String(t); var n = t.length, f = n >= 3 ? 0.36 : n === 2 ? 0.5 : 0.58;
  el.textContent = tr(t);
  var st = el.style; st.left = "0px"; st.top = "0px"; st.width = st.height = Math.round(inner) + "px"; st.lineHeight = Math.round(inner) + "px";
  st.fontSize = Math.round(inner * f) + "px"; st.letterSpacing = n >= 3 ? "-0.04em" : "-0.02em";
}
function speedBubble(parent, w, full) {
  var g = MS() === "google", rd = full ? k(6.6) : k(6), ph = rd + k(1), sw = k(7.4), pw = k(0.5) + rd + k(1.2) + sw + k(1.4);
  var R0 = w - k(1.4), T0 = k(1.4), S = refs.sb = { g: g, full: full, T0: T0, R0: R0 };
  S.pill = box(parent, R0 - pw, T0, pw, ph, "border-radius:" + Math.round(ph / 2) + "px;background:#1b1b1d;box-shadow:0 " + k(0.6) + "px " + k(1.6) + "px rgba(0,0,0,0.3);");
  S.ph = ph;
  S.ring = refs.bRing = box(S.pill, k(0.5), k(0.5), rd, rd, "box-sizing:border-box;border-radius:50%;background:#fff;border:" + k(0.55) + "px solid #e0312b;");
  refs.bGear = txt(S.ring, 0, (rd - k(1.1)) / 2 - k(1.8), rd - k(1.1), k(3.4), "color:#000;text-align:center;font-weight:bold;letter-spacing:-0.02em;font-size:" + k(2.8) + "px;");
  refs.bSpeed = txt(S.pill, k(0.5) + rd + k(1.2), ph / 2 - k(3), sw, k(4.2), "color:#fff;text-align:center;font-weight:bold;font-size:" + k(3.6) + "px;line-height:1.1;");
  S.unit = txt(S.pill, k(0.5) + rd + k(1.2), ph / 2 + k(1.4), sw, k(1.8), "color:rgba(255,255,255,0.9);text-align:center;font-weight:600;font-size:" + k(1.5) + "px;", U_SPD);
  // Apple: nur das Schild
  var ad = full ? k(7.6) : k(6.2), ab = full ? k(0.68) : k(0.56);
  S.aSign = box(parent, R0 - ad, T0, ad, ad, "display:none;box-sizing:border-box;border-radius:50%;background:#fff;border:" + ab + "px solid #e0312b;box-shadow:0 " + k(0.3) + "px " + k(1) + "px rgba(0,0,0,0.3);");
  S.ad = ad; S.aIn = ad - 2 * ab; S.rIn = rd - 2 * k(0.55); S.nIn = 0;
  S.aTxt = txt(S.aSign, 0, (ad - 2 * ab) / 2 - (full ? k(2.05) : k(1.7)), ad - 2 * ab, full ? k(4) : k(3.4), "color:#000;text-align:center;font-weight:bold;letter-spacing:-0.03em;font-size:" + (full ? k(3.2) : k(2.6)) + "px;");
  // Vorschau naechstes Limit: Pille unter dem Tempo, rechtsbuendig; erscheint mit kurzer Bewegung
  var sm = g && !full, nd = sm ? k(3) : k(3.4), nh = nd + k(0.7), dark = g || MTHEME === "dark";
  S.nd = nd; S.nh = nh; S.nIn = nd - 2 * k(0.32); S.nfs = sm ? k(1.4) : k(1.6);
  S.next = box(parent, R0 - k(12), T0 + ph + k(0.7), k(12), nh, "opacity:0;transform:translateY(-" + k(0.6) + "px) scale(0.9);transition:opacity 0.35s,transform 0.5s cubic-bezier(0.2,0.9,0.3,1);" +
    "border-radius:" + Math.round(nh / 2) + "px;background:" + (dark ? "#1b1b1d" : "rgba(255,255,255,0.94)") + ";box-shadow:0 " + k(0.3) + "px " + k(1.2) + "px rgba(0,0,0,0.28);");
  S.nSign = box(S.next, k(0.35), k(0.35), nd, nd, "box-sizing:border-box;border-radius:50%;background:#fff;border:" + k(0.32) + "px solid #a7a7ad;box-shadow:0 " + k(0.1) + "px " + k(0.3) + "px rgba(0,0,0,0.25);" + (dark ? "opacity:0.92;" : ""));
  S.nV = txt(S.nSign, 0, (nd - k(0.64)) / 2 - (sm ? k(0.85) : k(0.95)), nd - k(0.64), sm ? k(1.8) : k(2), "color:#2a2a2e;text-align:center;font-weight:bold;letter-spacing:-0.02em;font-size:" + (sm ? k(1.3) : k(1.45)) + "px;");
  S.nD = txt(S.next, k(0.35) + nd + k(0.7), (nh - S.nfs * 1.25) / 2, k(9), S.nfs * 1.3, "color:" + (dark ? "#fff" : "#000") + ";opacity:0.85;white-space:nowrap;font-weight:600;font-size:" + S.nfs + "px;");
}
// Warnton unabhaengig von der offenen App, wie CabPlay: mehr als 5 km/h ueber dem Limit -> Zweifach-Piep ("speed"),
// solange man zu schnell bleibt alle 8 s wieder
function speedWarn(C) {
  var LM = keep.limit && keep.limit.v && keep.gmap ? keep.limit.v : 0;
  if (!cfg.speedWarn || !isMedia) return;
  var over = LM && C.speed > LM + 5, now = Date.now();
  if (over && now - (keep.lastSpeedBeep || 0) > 8000) { keep.lastSpeedBeep = now; chime("speed"); }
}
// Tempo-Anzeige oben rechts fuellen (C = Auto aus der Telemetrie)
function paintSpeed(C) {
  var S = refs.sb; if (!S) return;
  var LM = keep.limit && keep.limit.v && keep.gmap ? keep.limit.v : 0, apl = !S.g && LM, over = LM && C.speed > LM + 3;

  var rk = (LM ? "L" : "G") + (apl ? "A" : "");
  if (S.k !== rk) {
    S.k = rk;
    S.pill.style.display = apl ? "none" : "block"; S.aSign.style.display = apl ? "block" : "none";
    var rs = S.ring.style; rs.background = LM ? "#fff" : "#3a3a3c"; rs.borderColor = LM ? "#e0312b" : "#3a3a3c"; refs.bGear.style.color = LM ? "#000" : "#fff";
    S.next.style.top = (S.T0 + (apl ? S.ad : S.ph) + k(0.7)) + "px";
  }
  refs.bSpeed.textContent = tr(uSpd(C.speed));
  var gk = LM ? String(uLim(LM)) : gearText(C.gear); if (refs.bGear.__k !== gk) { refs.bGear.__k = gk; signNum(refs.bGear, S.rIn, gk); }
  if (apl) { var lt = String(uLim(LM)); if (S.aTxt.__k !== lt) { S.aTxt.__k = lt; signNum(S.aTxt, S.aIn, lt); } }
  var oc = over ? "#ff9f0a" : "#fff"; refs.bSpeed.style.color = oc; S.unit.style.color = over ? "#ff9f0a" : "rgba(255,255,255,0.9)";
  // Vorschau naechstes Limit (vom Server: etwa 12 s voraus)
  var N = LM && keep.next && keep.next.v ? keep.next : null, nk = N ? N.v + "|" + N.d : "";
  if (S.nk !== nk) {
    S.nk = nk;
    if (N) {
      var vt = String(uLim(N.v)), dt = fmtDist(N.d), tw2 = textW(dt, S.nfs, true), nw = k(0.35) + S.nd + k(0.7) + tw2 + k(1.3);
      signNum(S.nV, S.nIn, vt);
      S.nD.textContent = tr(dt); S.nD.style.width = (tw2 + k(0.6)) + "px";
      S.next.style.width = nw + "px"; S.next.style.left = (S.R0 - nw) + "px";
      S.next.style.opacity = "1"; S.next.style.transform = "none";
    } else { S.next.style.opacity = "0"; S.next.style.transform = "translateY(-" + k(0.6) + "px) scale(0.9)"; }
  }
}
// Leiste unten auf der Karte (in CabPlay Ankunft, Restzeit, Strecke; hier Rundenzeit, Delta, Runde, Position)
function lapBar(parent, x0, w, h) {
  var bh = k(6.4), bw = Math.min(w - k(3.2), k(62));
  var b = box(parent, x0 + k(1.6), h - bh - k(1.6), bw, bh, GLASS + "border-radius:" + Math.round(bh / 2) + "px;");
  refs.barTime = txt(b, k(2.4), k(1.5), bw * 0.4, k(3), DARK + "font-weight:bold;");
  refs.barDelta = txt(b, bw * 0.42, k(1.1), bw * 0.3, k(2), "font-weight:bold;");
  refs.barLap = txt(b, bw * 0.42, k(3.6), bw * 0.4, k(1.5), MUTED);
  refs.barPos = txt(b, bw * 0.75, k(1.8), bw * 0.25 - k(2.4), k(2.6), DARK + "text-align:right;font-weight:bold;");
  // Navi-Leiste: drei Spalten wie CarPlay (Ankunft, Min., km), darueber das Ziel; ohne Ziel ein Hinweis
  var nv = refs.nav = { bar: b, el: box(b, 0, 0, bw, bh, "display:none;"), lap: [refs.barTime, refs.barDelta, refs.barLap, refs.barPos], cols: [] };
  var cw = (bw - k(4.8)) / 3; nv.colsEl = box(nv.el, 0, 0, bw, bh, "");
  [["Ankunft"], ["Min."], [U_KM]].forEach(function (c, i) {
    var x = k(2.4) + i * cw;
    nv.cols.push(txt(nv.colsEl, x, k(0.9), cw, k(3), DARK + "text-align:center;font-weight:bold;font-size:" + k(2.5) + "px;"));
    txt(nv.colsEl, x, k(4), cw, k(1.6), MUTED + "text-align:center;font-size:" + k(1.35) + "px;", c[0]);
  });
  nv.none = txt(nv.el, k(2.4), k(1), bw - k(4.8), k(2.6), DARK + "font-weight:bold;font-size:" + k(2.1) + "px;");
  nv.hint = txt(nv.el, k(2.4), k(3.7), bw - k(4.8), k(1.8), MUTED + "font-size:" + k(1.35) + "px;");
  // Ankunft wie CabPlay (.apple-eta / .google-eta): eigene Karte, kein Zielname.
  //  Dashboard: eine Zeile ueber die ganze Breite ("15:49 Ankunft  7 Min.  7,7 km")
  //  Vollbild Apple: Karte unten links mit drei Spalten (Zahl gross, Einheit klein grau, Ankunft gruen)
  //  Vollbild Google: Karte unten links, oben "15:49 Ankunft", darunter "7 Min. · 7,7 km" (Minuten gruen)
  var g = MS() === "google", d = MTHEME === "dark", full = !!refs.navFull;
  var bg = g ? (d ? "rgba(52,62,82,0.86)" : "rgba(98,102,108,0.82)") : (d ? "rgba(28,28,32,0.94)" : "rgba(255,255,255,0.94)");
  var ink = g ? "#fff" : (d ? "#fff" : "#000"), dim = g ? "rgba(255,255,255,0.92)" : (d ? "rgba(235,235,245,0.6)" : "rgba(60,60,67,0.6)");
  var eta = g ? "#5ee08a" : (d ? "#30d158" : "#188038");
  var cssB = "background:" + bg + ";box-shadow:0 " + k(0.3) + "px " + k(1.2) + "px rgba(0,0,0,0.28);display:none;";
  // Groesse ca. 1,3 x CabPlay (im Auto aus Fahrersicht sonst zu klein)
  nv.eta = { g: g, full: full, eta: eta };
  if (!full) {
    var eh = g ? k(6.8) : k(6), ew = w - k(3.1);
    nv.eta.el = box(parent, x0 + k(1.6), h - eh - k(1.6), ew, eh, cssB + "border-radius:" + Math.round(eh / 2) + "px;");
    // Teile einzeln nebeneinander (Gameface bricht Zeilen mit mehreren <span> um): Zeit, "Ankunft", Min., km
    var rfs = g ? k(3.1) : k(2.7);
    nv.eta.row = { w: ew, fs: rfs, y: (eh - rfs * 1.25) / 2, ink: ink, dim: dim, els: [] };
    for (var ri = 0; ri < 6; ri++) nv.eta.row.els.push(txt(nv.eta.el, 0, nv.eta.row.y, 10, rfs * 1.25, "color:" + ink + ";font-size:" + Math.round(rfs) + "px;"));
  } else if (!g) {
    var cw2 = k(14.3), aw = cw2 * 3 + k(1.6), ah = k(9.4);
    nv.eta.el = box(parent, x0 + k(1.8), h - ah - k(1.8), aw, ah, cssB + "border-radius:" + k(2.9) + "px;");
    nv.eta.cols = []; ["Ankunft", "Min.", U_KM].forEach(function (u, i) {
      var x = k(0.8) + i * cw2 + k(1.8);
      nv.eta.cols.push(txt(nv.eta.el, x, k(1.3), cw2 - k(1.8), k(4.4), "color:" + (i ? ink : eta) + ";font-weight:bold;font-size:" + k(3.9) + "px;line-height:1.1;"));
      txt(nv.eta.el, x, k(5.9), cw2 - k(1.8), k(2.3), "color:" + dim + ";font-weight:600;font-size:" + k(1.8) + "px;", u);
    });
  } else {
    var gw = Math.max(k(44.2), w * 0.34), gh = k(12.5);
    nv.eta.el = box(parent, x0 + k(1.8), h - gh - k(1.8), gw, gh, cssB + "border-radius:" + k(3.4) + "px;");
    nv.eta.top = [txt(nv.eta.el, k(3.4), k(1.8), 10, k(5.5), "color:#fff;font-weight:600;letter-spacing:-0.02em;font-size:" + k(4.7) + "px;line-height:1.1;"),
      txt(nv.eta.el, k(3.4), k(1.8), 10, k(5.5), "color:#fff;font-weight:500;font-size:" + k(4.7) + "px;line-height:1.1;")];
    nv.eta.sub = [txt(nv.eta.el, k(3.4), k(7.3), 10, k(3.9), "color:" + eta + ";font-weight:500;font-size:" + k(3.4) + "px;"),
      txt(nv.eta.el, k(3.4), k(7.3), 10, k(3.9), "color:" + dim + ";font-weight:500;font-size:" + k(3.4) + "px;")];
  }
  // Vollbild-Karte: Antippen der Ankunft-Karte zeigt Routenuebersicht und "Route beenden" (wie CarPlay)
  if (full && keep.app === "map") tap(nv.eta.el, function () { keep.mp = { v: "route" }; mpShow(); });
}
// Navi-Widget rechts oben im Dashboard (CabPlay .wn): bei aktiver Route statt des Fahrzeug-Widgets, Glas wie die anderen
// Widgets, Pfeil und Schrift in Textfarbe; Entfernung gross, darunter Aktion und Richtung
function navWidget(x, y, w, h) {
  var c = card(x, y, w, h, "display:none;"), g = MS() === "google", pad = k(2.2), as = Math.min(k(7.4), h * 0.42);
  var W = { el: c, as: as };
  W.arrow = box(c, pad, (h - as) / 2 - k(2.6), as, as, "");
  var tx = pad + as + k(1.8), tw = w - tx - pad;
  W.dist = txt(c, tx, (h - as) / 2 - k(2.6), tw, k(5), DARK + "font-weight:bold;letter-spacing:-0.02em;font-size:" + (g ? k(4.8) : k(4.4)) + "px;line-height:1.1;");
  W.what = txt(c, tx, (h - as) / 2 - k(2.6) + k(5.4), tw, k(2.8), DARK + "font-weight:" + (g ? "bold" : "600") + ";font-size:" + k(2.2) + "px;");
  W.to = txt(c, pad, h - pad - k(2.4), w - 2 * pad, k(2.4), MUTED + "font-weight:500;font-size:" + k(1.9) + "px;");
  W.then = txt(c, w - pad - k(9), pad * 0.7, k(9), k(2), MUTED + "text-align:right;font-weight:600;font-size:" + k(1.6) + "px;", "");
  return W;
}
function paintNavWidget(t) {
  var W = refs.navW; if (!W) return;
  var I = turnInfo(t && t.pos), TT = !I && refs.trackTurn && Date.now() - refs.trackTurn.at < 1500 ? refs.trackTurn : null, on = !!(I || TT);
  if (W.on !== on) { W.on = on; W.el.style.display = on ? "block" : "none"; (refs.carEls || []).forEach(function (e) { e.style.display = on ? "none" : ""; }); }
  if (!on) return;
  if (TT) {
    // Rennstrecke: Kurvenpfeil, Entfernung und Kurvenart
    if (W.lastA !== TT.ang) { W.lastA = TT.ang; W.arrow.__k = null; drawArrow(W.arrow, W.as, Math.max(-120, Math.min(120, TT.ang)), INK); }
    if (W.lastD !== TT.d) { W.lastD = TT.d; W.dist.textContent = tr(TT.d); }
    if (W.lastW !== TT.what) { W.lastW = TT.what; fitT(W.what, TT.what); }
    if (W.lastTo !== "") { W.lastTo = ""; W.to.textContent = ""; }
    if (W.lastTh !== "") { W.lastTh = ""; W.then.textContent = ""; }
    return;
  }
  W.lastA = null;
  turnArrow(W.arrow, W.as, I.kind, I.side, INK, turnExtra(I));
  var dt = I.uturn ? "Wenden" : fmtDist(I.dist); if (W.lastD !== dt) { W.lastD = dt; W.dist.textContent = tr(dt); }
  if (W.lastW !== I.what) { W.lastW = I.what; fitT(W.what, I.what); }
  if (W.lastTo !== I.to) { W.lastTo = I.to; fitT(W.to, I.to); }
  var th = I.then ? "Dann " + (I.then.kind === "roundabout" ? "Kreisverkehr" : turnText(I.then).split(" ")[0]) : "";
  if (W.lastTh !== th) { W.lastTh = th; W.then.textContent = tr(th); }
}
function fmtKm(m) { if (IMP) m = m * 0.621371; return m >= 10000 ? String(Math.round(m / 1000)) : (Math.round(m / 100) / 10).toFixed(1).replace(".", DEC); }
var NAVV = { v: 0 };
function paintNavBar(t) {
  var nv = refs.nav; if (!nv) return false;
  var on = !!(t && t.pos && keep.gmap && keep.gmap.roads), i;
  nv.el.style.display = on ? "block" : "none";
  for (i = 0; i < 4; i++) nv.lap[i].style.display = on ? "none" : "block";
  if (!on) { nv.eta.el.style.display = "none"; nv.bar.style.display = "block"; paintNavWidget(null); return false; }
  paintNavWidget(t);
  var R = keep.route, left = routeLeft(t.pos), active = !!(R && R.id && left != null);
  var arrived = keep.arrived && Date.now() - keep.arrived.at < 10000;
  if (!active && !arrived) { nv.el.style.display = "none"; nv.eta.el.style.display = "none"; nv.bar.style.display = "none"; return true; }
  // Angekommen: kurz die alte Leiste mit Hinweis; mit Route: nur die Ankunftskarte
  nv.bar.style.display = active ? "none" : "block";
  nv.eta.el.style.display = active ? "block" : "none";
  if (isMedia && !nv.eta.el.__tap) tap(nv.eta.el, function () { setOverview(!keep.overview); });
  nv.colsEl.style.display = "none";
  nv.none.style.display = nv.hint.style.display = active ? "none" : "block";
  if (!active) {
    nv.none.textContent = tr("Angekommen");
    nv.hint.textContent = tr(keep.arrived.name);
    return true;
  }
  // Tempo geglaettet; unter 25 km/h mit 50 km/h rechnen (Ortsdurchfahrt, Ampel)
  var v = t.car && t.car.speed > 25 ? t.car.speed : 50; NAVV.v = NAVV.v ? NAVV.v * 0.97 + v * 0.03 : v;
  var sec = left / (NAVV.v / 3.6), at = new Date(Date.now() + sec * 1000);
  var hh = at.getHours() + ":" + ("0" + at.getMinutes()).slice(-2), mn = String(Math.max(1, Math.round(sec / 60))), km = fmtKm(left), E = nv.eta;
  keep.etaNow = { hh: hh, mn: mn, km: km, name: R.name };
  var key = hh + "|" + mn + "|" + km; if (E.key === key) return true; E.key = key;
  // Teile nebeneinander setzen: [Element, Text, fett?, Farbe?, Abstand danach]
  var place = function (parts, x0, fs, center, totalW) {
    var ws = parts.map(function (p) { return textW(p[1], fs, p[2]) + 2; }), tot = 0;
    parts.forEach(function (p, i) { tot += ws[i] + (p[4] || 0); });
    var x = center ? Math.max(0, (totalW - tot) / 2) : x0;
    parts.forEach(function (p, i) { var e = p[0]; e.textContent = tr(p[1]); e.style.left = Math.round(x) + "px"; e.style.width = Math.ceil(ws[i] + 4) + "px"; e.style.fontWeight = p[2] ? "600" : "500"; if (p[3]) e.style.color = p[3]; x += ws[i] + (p[4] || 0); });
  };
  if (E.row) {
    var R0 = E.row, el6 = R0.els, gp = R0.fs * 0.3, big = R0.fs * 1.6;
    place([[el6[0], hh, true, R0.ink, gp], [el6[1], "Ankunft", false, R0.dim, big], [el6[2], mn, true, E.g ? E.eta : R0.ink, gp], [el6[3], "Min.", false, E.g ? E.eta : R0.dim, big], [el6[4], km, true, R0.ink, gp], [el6[5], U_KM, false, R0.dim, 0]], 0, R0.fs, true, R0.w);
  }
  if (E.cols) { E.cols[0].textContent = tr(hh); E.cols[1].textContent = tr(mn); E.cols[2].textContent = tr(km); }
  if (E.top) {
    var f1 = k(4.7), f2 = k(3.4);
    place([[E.top[0], hh, true, null, f1 * 0.28], [E.top[1], "Ankunft", false, null, 0]], k(3.4), f1, false);
    place([[E.sub[0], mn + " Min.", false, null, f2 * 0.3], [E.sub[1], "· " + km + " " + U_KM, false, null, 0]], k(3.4), f2, false);
  }
  return true;
}
// Dashboard wie CabPlay: Karte und zwei Widgets (quer: Karte links; hochkant: Karte oben; sehr breit: drei Spalten)
// Widget oben im Dashboard: Fahrzeug oder ein Widget der Widget-Seite als Glas-Karte
function dashWidget(x, y, w, h) {
  var kind = cfg.dashTop;
  if (kind === "car" || !WIDGET[kind]) { carWidget(x, y, w, h); return "car"; }
  // Die Widgets sind fuer die grossen Kacheln der Widget-Seite gebaut: passt der Inhalt nicht in die kleinere Karte,
  // einmal messen und das Widget groesser aufbauen und als Ganzes verkleinern (nichts wird abgeschnitten)
  var c = card(x, y, w, h), inner = box(c, 0, 0, w, h, ""), fn = WIDGET[kind](inner, w, h);
  if (fn) try { fn(T(), new Date()); } catch (e) {} // Texte einmal fuellen, damit sie mitgemessen werden
  // Unterkante aus den gesetzten Positionen und Schriftgroessen rechnen (im Spiel liefert Text beim Aufbau noch keine Hoehe)
  var bot = 0, all2 = inner.getElementsByTagName("div");
  for (var i = 0; i < all2.length; i++) {
    var e2 = all2[i], hh = parseFloat(e2.style.height) || (parseFloat(e2.style.fontSize) || 0) * 1.3, yy = 0, p2 = e2;
    if (!hh || !e2.textContent && !e2.style.height) continue;
    while (p2 && p2 !== inner) { yy += parseFloat(p2.style.top) || 0; p2 = p2.parentNode; }
    if (p2 === inner && yy + hh > bot) bot = yy + hh;
  }
  if (bot > h + 1) {
    var f = Math.max(0.6, h / (bot + k(2)));
    c.removeChild(inner);
    inner = box(c, 0, 0, w / f, h / f, "transform:scale(" + f + ");transform-origin:0 0;");
    fn = WIDGET[kind](inner, w / f, h / f);
  }
  if (fn) (refs.wp || (refs.wp = [])).push(fn);
  return { clock: "cal", cal: "cal", fuel: "car", laps: "laps", trip: "trip", weather: "weather" }[kind] || "car";
}
screens.dash = function () {
  var g = k(1.2);
  refs.wp = [];
  function Z(x, y, w, h, id) { zone(scr, x, y, w, h, function () { go(id === "@music" ? (radioOn() ? "radio" : "music") : id); }); }
  if (PORT) {
    var mh = Math.round(SH * 0.56), wh = SH - mh - g, ww = (SW - g) / 2;
    mapCard(SX, SY, SW, mh);
    var to1 = dashWidget(SX, SY + mh + g, ww, wh);
    musicWidget(SX + ww + g, SY + mh + g, ww, wh);
    Z(SX, SY, SW, mh, "map"); Z(SX, SY + mh + g, ww, wh, to1); Z(SX + ww + g, SY + mh + g, ww, wh, "@music");
    return;
  }
  if (cfg.dashLayout === "columns" || (cfg.dashLayout !== "stack" && SW > SH * 3.2)) {
    var c1 = Math.round(SW * 0.46), c2 = Math.round((SW - c1 - 2 * g) / 2);
    mapCard(SX, SY, c1, SH);
    var to2 = dashWidget(SX + c1 + g, SY, c2, SH);
    musicWidget(SX + c1 + c2 + 2 * g, SY, SW - c1 - c2 - 2 * g, SH);
    Z(SX, SY, c1, SH, "map"); Z(SX + c1 + g, SY, c2, SH, to2); Z(SX + c1 + c2 + 2 * g, SY, SW - c1 - c2 - 2 * g, SH, "@music");
    return;
  }
  // breite Displays: Karte breiter (bis 66 %), die rechte Spalte bleibt so breit wie noetig
  var lw = Math.round(SW * (SW > SH * 2.2 ? 0.66 : SW > SH * 1.8 ? 0.63 : 0.6)), rw = SW - lw - g, th = Math.round((SH - g) * 0.42);
  mapCard(SX, SY, lw, SH);
  var n0 = scr.childNodes.length;
  var to3 = dashWidget(SX + lw + g, SY, rw, th);
  refs.carEls = [].slice.call(scr.childNodes, n0); // weicht den Abbiegehinweisen, solange ein Navi-Ziel aktiv ist
  refs.navW = navWidget(SX + lw + g, SY, rw, th);
  musicWidget(SX + lw + g, SY + th + g, rw, SH - th - g);
  Z(SX, SY, lw, SH, "map"); Z(SX + lw + g, SY, rw, th, to3); Z(SX + lw + g, SY + th + g, rw, SH - th - g, "@music");
};
// Karte im Vollbild: reicht wie in CabPlay bis unter die Leiste, Auto in der Mitte des freien Teils
screens.map = function () {
  var fh = AH - BOT;
  refs.map = makeMap(scr, 0, 0, AW, AH, 520 * Math.max(1, (AW - FREE - RFREE) / fh / 1.6), FREE + (AW - FREE - RFREE) / 2, fh * 0.7, { tilt: true, maneuver: { x: FREE + k(1.6), y: k(1.6), w: Math.min(AW - FREE - RFREE - k(22), k(52)) } });
  speedBubble(scr, AW - RFREE, true);
  refs.navFull = true;
  lapBar(scr, FREE, AW - FREE - RFREE, fh);
  refs.navFull = false;
  mapControls(AW - RFREE, fh);
  mapPanel(AW - RFREE, fh);
};
// Kartentasten wie CabPlay (11-apple-karten.css / 03-ios-stil.css), angelehnt an das echte CarPlay:
// Apple Karten = Spalte am rechten Rand von oben bis unten: oben runder Ton-Knopf, unten runder 2D/3D-Knopf und
// Glas-Kapsel mit + und -. Die Knoepfe erscheinen erst mit einem Tipp auf die Karte (8 s), das Tempo-Schild rueckt
// dann nach links. Google Maps = immer sichtbar rechts unten: schwarze Pille + / -, darunter runde schwarze Knoepfe.
function mapControls(right, fh) {
  var G = MS() === "google", dark = MTHEME === "dark";
  var autoLbl = null;
  function autoOn() { return cfg.mapZoom === "auto" && !(keep.zoomMul && keep.zoomMul !== 1); }
  function autoPaint() { if (autoLbl) { autoLbl.__c = autoOn() ? "#0a84ff" : autoLbl.__ink; autoLbl.style.color = autoLbl.__c; } }
  function zoom(f2) { keep.zoomMul = Math.max(0.45, Math.min(2.6, (keep.zoomMul || 1) * f2)); keep.zoomAt = Date.now(); autoPaint(); paint(); }
  // AUTO: zurueck zum automatischen Zoom (nach Tempo, vor Abbiegungen naeher); blau = Auto-Zoom aktiv
  function autoZoom() { keep.zoomMul = 1; if (cfg.mapZoom !== "auto") setCfgKey("mapZoom", "auto"); autoPaint(); paint(); }
  function ico(parent, s, name, col) { return box(parent, (s - s * 0.46) / 2, (s - s * 0.46) / 2, s * 0.46, s * 0.46, "background-size:100% 100%;background-image:" + cpSvg(name, col, 2.2) + ";"); }
  function label(parent, w, h, t, col, sz) { return txt(parent, 0, (h - sz * 1.2) / 2, w, sz * 1.2, "color:" + col + ";text-align:center;font-weight:700;letter-spacing:-0.02em;font-size:" + sz + "px;", t); }
  var sndName = cfg.speedWarn ? "speaker" : "mute";
  if (G) {
    var b = k(8), hb = Math.round(b * 0.78), gp = k(2), x = right - b - k(1.2), yb = fh - k(1.2);
    var gbg = "background:#1b1b1d;box-shadow:0 " + k(0.6) + "px " + k(1.6) + "px rgba(0,0,0,0.3);";
    var snd = box(scr, x, yb - b, b, b, "border-radius:50%;" + gbg); ico(snd, b, sndName, "#fff");
    tap(snd, function () { setCfgKey("speedWarn", !cfg.speedWarn); });
    var d3 = box(scr, x, yb - 2 * b - gp, b, b, "border-radius:50%;" + gbg); label(d3, b, b, cfg.map3d ? "2D" : "3D", "#fff", k(2.4));
    tap(d3, function () { setCfgKey("map3d", !cfg.map3d); });
    var au = box(scr, x, yb - 3 * b - 2 * gp, b, b, "border-radius:50%;" + gbg); autoLbl = label(au, b, b, "AUTO", "#fff", k(1.7)); autoLbl.__ink = "#fff"; refs.autoLbl = autoLbl; autoPaint();
    tap(au, autoZoom);
    var pill = box(scr, x, yb - 3 * b - 3 * gp - 2 * hb, b, 2 * hb, "border-radius:" + Math.round(b / 2) + "px;" + gbg);
    [["plus", 1 / 0.85], ["minus", 0.85]].forEach(function (z, i) {
      var h2 = box(pill, 0, i * hb, b, hb, ""); box(h2, (b - b * 0.42) / 2, (hb - b * 0.42) / 2, b * 0.42, b * 0.42, "background-size:100% 100%;background-image:" + cpSvg(z[0], "#fff", 2) + ";");
      tap(h2, function () { zoom(z[1]); });
    });
    // Suche erscheint erst nach einem Tipp auf die Karte (wie die Kartentasten bei Apple)
    mpCtlTimer();
    zone(scr, FREE, 0, x - FREE, fh, function () { if (mpTapMap()) return; mpCtlToggle(); });
    return;
  }
  var a = k(7.2), m = k(1.6), gap = k(1.2), ax = right - a - m, ink = dark ? "#fff" : "#1c1c1e";
  var glass = "box-sizing:border-box;" + (dark ? "background:linear-gradient(140deg,rgba(80,80,88,0.9),rgba(38,38,42,0.86) 45%,rgba(58,58,64,0.88));border:1px solid rgba(255,255,255,0.2);"
    : "background:linear-gradient(140deg,rgba(255,255,255,0.97),rgba(246,246,248,0.88) 40%,rgba(255,255,255,0.94));border:1px solid rgba(255,255,255,0.95);") +
    "box-shadow:0 " + k(0.6) + "px " + k(1.8) + "px rgba(0,0,0," + (dark ? "0.4" : "0.18") + ");";
  var cw = box(scr, 0, 0, AW, fh, "pointer-events:none;");
  var t1 = box(cw, ax, m, a, a, "border-radius:50%;" + glass); ico(t1, a, sndName, ink);
  tap(t1, function () { keep.mapCtlUntil = Date.now() + 8000; setCfgKey("speedWarn", !cfg.speedWarn); });
  var cap = box(cw, ax, fh - m - 2 * a, a, 2 * a, "border-radius:" + Math.round(a / 2) + "px;" + glass);
  [["plus", 1 / 0.85], ["minus", 0.85]].forEach(function (z, i) {
    var h2 = box(cap, 0, i * a, a, a, ""); box(h2, a * 0.29, a * 0.29, a * 0.42, a * 0.42, "background-size:100% 100%;background-image:" + cpSvg(z[0], ink, 2) + ";");
    tap(h2, function () { keep.mapCtlUntil = Date.now() + 8000; zoom(z[1]); });
  });
  var d3a = box(cw, ax, fh - m - 2 * a - gap - a, a, a, "border-radius:50%;" + glass); label(d3a, a, a, cfg.map3d ? "2D" : "3D", ink, k(2.3));
  tap(d3a, function () { keep.mapCtlUntil = Date.now() + 8000; setCfgKey("map3d", !cfg.map3d); });
  var aua = box(cw, ax, fh - m - 2 * a - 2 * gap - 2 * a, a, a, "border-radius:50%;" + glass); autoLbl = label(aua, a, a, "AUTO", ink, k(1.6)); autoLbl.__ink = ink; refs.autoLbl = autoLbl; autoPaint();
  tap(aua, function () { keep.mapCtlUntil = Date.now() + 8000; autoZoom(); });
  function show(on) {
    cw.style.display = on ? "block" : "none";
    if (refs.mpSearch && document.body.contains(refs.mpSearch)) refs.mpSearch.style.display = on ? "block" : "none";
    var S = refs.sb; if (!S || !S.aSign) return;
    var sh = on ? a + m : 0; if (S.R00 == null) S.R00 = S.R0;
    S.R0 = S.R00 - sh; S.aSign.style.left = (S.R0 - S.ad) + "px";
  }
  var until = keep.mapCtlUntil || 0;
  show(Date.now() < until);
  clearTimeout(keep.mapCtlT);
  if (Date.now() < until) keep.mapCtlT = setTimeout(function () { if (document.body.contains(cw)) show(false); }, until - Date.now());
  zone(scr, FREE, 0, right - FREE, fh, function () {
    if (mpTapMap()) return; // offenes Such-Blatt zuerst schliessen
    var on = cw.style.display === "none"; keep.mapCtlUntil = on ? Date.now() + 8000 : 0; show(on);
    clearTimeout(keep.mapCtlT); if (on) keep.mapCtlT = setTimeout(function () { if (document.body.contains(cw)) show(false); }, 8000);
  });
}
// --- Suchen in der Karten-App wie in CarPlay, gebaut wie das Glas-Blatt aus CabPlay (11-apple-karten.css .report-sheet:
// runde Farb-Symbole .rs-ic, grosse Zeilen .rs-row, runder Zurueck-Knopf .rs-close) und die Tastatur aus CabPlay (02b-tastatur.js) ---
// Apple Karten: Glas-Blatt links mit Suchfeld, "Angepinnt" und "Zuletzt"; Suchen -> Tastatur und Kategorien -> Liste ->
//   Ort mit blauer Taste "Route" und Stern zum Anpinnen.
// Google Maps: "Suchen" oben links -> dunkle Seite mit Kacheln -> Liste -> Vorschau mit gruener Taste "Starten".
// Ziele = Orte der Spielkarte (Tankstellen, Restaurants, Hotels ...). Die Entfernung ist Luftlinie (die Fahrzeit kennt erst
// die Route). Waehrend einer Route oeffnet ein Tipp auf die Ankunft-Karte "Routenuebersicht" und "Route beenden".
var NAV_CATS = [["gas", "Tankstellen", "Tankstelle", "fuel", "blue"], ["restaurant", "Restaurants", "Restaurant", "food", "orange"],
  ["hotel", "Hotels", "Hotel", "bed", "indigo"], ["meet", "Treffpunkte", "Treffpunkt", "flag", "green"], ["garage", "Garagen", "Garage", "wrench", "gray"],
  ["landmark", "Sehenswertes", "Sehenswürdigkeit", "landmark", "purple"], ["label", "Orte", "Ort", "place", "red"]];
function navCat(c) { c = c === "statue" ? "landmark" : c; for (var i = 0; i < NAV_CATS.length; i++) if (NAV_CATS[i][0] === c) return NAV_CATS[i]; return ["pin", "Ziele", "Ziel", "place", "red"]; }
function navHasPois() { return !!keep.gmap && (keep.pois || []).length > 0; }
function navById(id) { var P = keep.pois || []; for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i]; return null; }
function navDist(p) { var t = T(), P = t && t.pos; return P ? Math.sqrt((p.x - P.x) * (p.x - P.x) + (p.z - P.z) * (p.z - P.z)) : null; }
function navDistTxt(d) { if (d == null) return ""; var km = uKm(d / 1000); return uDec(km, km < 10 ? 1 : 0) + " " + U_KM; }
function navSort(list) {
  return list.map(function (p) { return { p: p, d: navDist(p) }; }).sort(function (a, b) { return ((a.d || 0) - (b.d || 0)) || (a.p.name < b.p.name ? -1 : 1); });
}
function navOfCat(cat) { return navSort((keep.pois || []).filter(function (p) { return navCat(p.cat)[0] === cat; })); }
function navNorm(t) { return String(t || "").toLowerCase().replace(/ä/g, "a").replace(/ö/g, "o").replace(/ü/g, "u").replace(/ß/g, "ss"); }
// Suche nach Namen und Art ("tank" findet alle Tankstellen); Treffer am Wortanfang zuerst, dann die naechsten
function navFind(q) {
  var n = navNorm(q).replace(/^\s+|\s+$/g, ""); if (!n) return [];
  var hit = (keep.pois || []).filter(function (p) {
    if (p.cat === "pin") return false;
    var c = navCat(p.cat); return navNorm(p.name).indexOf(n) >= 0 || navNorm(tr(c[2])).indexOf(n) === 0 || navNorm(tr(c[1])).indexOf(n) === 0;
  });
  var r = navSort(hit), st = function (x) { return (" " + navNorm(x.p.name)).indexOf(" " + n) >= 0 ? 0 : 1; };
  return r.sort(function (a, b) { return (st(a) - st(b)) || ((a.d || 0) - (b.d || 0)); });
}
function navFavIds() { var c = API.cfg() || {}; return (c.navFavs || []).filter(function (id) { return navById(id); }); }
function navRecentIds() { var c = API.cfg() || {}, f = navFavIds(); return (c.navRecent || []).filter(function (id) { return navById(id) && f.indexOf(id) < 0; }).slice(0, 4); }
function navToggleFav(id) { var f = navFavIds(), on = f.indexOf(id) >= 0; f = f.filter(function (x) { return x !== id; }); if (!on) f.unshift(id); setCfgKey("navFavs", f.slice(0, 8)); }
function navRouteOn() { var R = keep.route; return !!(R && R.id); }
function navGo(id) { keep.mp = null; keep.mpOff = 0; keep.mpHide = true; API.send({ t: "nav-dest", id: id }); mpShow(); }
function mpOpen(v, o) { var n = o || {}; n.v = v; n.back = keep.mp; keep.mp = n; keep.mpOff = 0; mpShow(); }
function mpBack() { keep.mp = keep.mp ? keep.mp.back : null; keep.mpOff = 0; mpShow(); }
function mpClose() { keep.mp = null; keep.mpOff = 0; keep.mpHide = true; mpShow(); }
function mpShow() {
  if (keep.app !== "map") return;
  if (!refs.mpHost || !document.body.contains(refs.mpHost)) { go("map"); return; }
  refs.mpHost.innerHTML = ""; refs.mpInner = null; refs.mpClip = null; mapPanelDraw();
}
function mpScroll(d) {
  var I = refs.mpInner; if (!I || !document.body.contains(I) || !(refs.mpMax > 0)) return false;
  keep.mpOff = Math.max(0, Math.min(refs.mpMax, (keep.mpOff || 0) + d)); I.style.top = -Math.round(keep.mpOff) + "px"; return true;
}
// liegt (u, v) auf der Liste des Blatts? (Mausrad blaettert dann statt zu zoomen)
function mpHit(u, v) {
  var c = refs.mpClip; if (!c || !root || !document.body.contains(c)) return false;
  var rr = root.getBoundingClientRect(), b = c.getBoundingClientRect(), x = rr.left + u * rr.width, y = rr.top + v * rr.height;
  return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
}
// welche Ansicht gerade offen ist ("" = keine); Apple zeigt ohne Route das Start-Blatt, bis es weggetippt wird
function mpView() {
  var route = navRouteOn(), M = keep.mp;
  if (M && (M.v === "route") !== route) { keep.mp = M = null; }
  if (M) return M.v;
  return MS() !== "google" && !route && !keep.mpHide && navHasPois() ? "home" : "";
}
// Tipp auf die freie Karte: offenes Blatt schliessen (true = erledigt)
function mpTapMap() { var v = mpView(); if (!v || v === "kbd") return false; mpClose(); return true; }
// Farben des Such-Blatts nach Hell/Dunkel der Karte (wie CabPlay: hell = weisses Glas mit schwarzer Schrift,
// dunkel = dunkles Glas mit weisser Schrift); Suchfeld und Zurueck-Knopf heben sich jeweils ab
function mpPal(G) {
  if (MTHEME !== "dark") return { sheet: "rgba(250,250,252,0.9)", edge: "rgba(255,255,255,0.95)", row: "rgba(0,0,0,0.06)", sep: "rgba(0,0,0,0.1)", ink: "#000",
    dim: "rgba(60,60,67,0.6)", ic: "#1c1c1e", field: "rgba(118,118,128,0.14)", btn: "rgba(118,118,128,0.16)", gpage: "linear-gradient(160deg,#f4f4f8,#e5e5eb)",
    gbtn: "rgba(255,255,255,0.96)", gtile: "#fff", gpill: "rgba(255,255,255,0.93)", gcard: "rgba(255,255,255,0.96)", kbg: "#e9e9ee", kfield: "#fff",
    osk: "rgba(208,211,218,0.95)", key: "#fff", fn: "#abb0ba" };
  return { sheet: "rgba(40,40,46,0.9)", edge: "rgba(255,255,255,0.18)", row: "rgba(255,255,255,0.12)", sep: "rgba(255,255,255,0.16)", ink: "#fff",
    dim: "rgba(235,235,245,0.62)", ic: "#fff", field: "rgba(235,235,240,0.94)", btn: "rgba(235,235,240,0.92)", gpage: "linear-gradient(160deg,#3c3d4e,#24242c 55%,#2d2d38)",
    gbtn: "rgba(28,28,34,0.92)", gtile: "rgba(24,24,30,0.9)", gpill: "rgba(48,52,58,0.82)", gcard: "rgba(44,60,70,0.93)", kbg: G ? "#141416" : "#0c0c0e", kfield: "#1c1c1e",
    osk: "rgba(40,42,48,0.9)", key: "rgba(255,255,255,0.2)", fn: "rgba(255,255,255,0.1)" };
}
// Google: Such-Knopf ein-/ausblenden (Apple macht das mit den Kartentasten in mapControls/show)
function mpCtlShow(on) { if (refs.mpSearch && document.body.contains(refs.mpSearch)) refs.mpSearch.style.display = on ? "block" : "none"; }
function mpCtlTimer() {
  clearTimeout(keep.mapCtlT); var until = keep.mapCtlUntil || 0;
  if (Date.now() < until) keep.mapCtlT = setTimeout(function () { mpCtlShow(false); }, until - Date.now());
}
function mpCtlToggle() {
  var on = !(refs.mpSearch && refs.mpSearch.style.display === "block");
  keep.mapCtlUntil = on ? Date.now() + 8000 : 0; mpCtlShow(on); mpCtlTimer();
}
function mapPanel(right, fh) {
  refs.mpHost = box(scr, 0, 0, AW, fh, "pointer-events:none;"); refs.mpR = right; refs.mpH = fh;
  mapPanelDraw();
}
// Ziele/Karte/Route kommen nach dem Aufbau an: Blatt neu zeichnen, wenn sich dadurch die Ansicht aendert
function mpSig() { var t = T(); return mpView() + "|" + navRouteOn() + "|" + navHasPois() + "|" + !!(t && t.pos); }
function mpSync() { if (keep.app === "map" && refs.mpHost && document.body.contains(refs.mpHost) && refs.mpSig !== mpSig()) mpShow(); }
function mapPanelDraw() {
  refs.mpSig = mpSig();
  var H = refs.mpHost, right = refs.mpR, fh = refs.mpH, G = MS() === "google", v = mpView(), M = keep.mp || {}, P = mpPal(G);
  var gx = FREE, gw = right - FREE, mdk = MTHEME === "dark";
  function ico(parent, x, y, s, name, col) { return box(parent, x, y, s, s, "background-size:100% 100%;background-image:" + cpSvg(name, col || P.ic) + ";"); }
  // rundes Farb-Symbol wie CabPlay .rs-ic (Verlauf von hell oben links nach kraeftig)
  function catIc(parent, x, y, d, cat, name) {
    var c = navCat(cat), C2 = CP_COLORS[c[4]] || CP_COLORS.gray;
    var b = box(parent, x, y, d, d, "border-radius:50%;background:radial-gradient(circle at 35% 25%," + mixWhite(C2[0], 0.25) + "," + C2[1] + " 70%);");
    ico(b, d * 0.24, d * 0.24, d * 0.52, name || c[3], "#fff"); return b;
  }
  // Schrift so weit verkleinern, dass der Name passt (hoechstens auf 3/4)
  function fitFs(t, w, fs) { var f = fs; while (f > fs * 0.75 && textW(tr(t), f, true) > w) f -= Math.max(1, fs * 0.04); return f; }
  function T2(parent, x, y, w, fs, css, t) { var d = txt(parent, x, y, w, fs * 1.25, "font-size:" + Math.round(fs) + "px;" + css); fitT(d, t); return d; }
  // Liste mit eigenem Ausschnitt (blaettern per Wischen/Mausrad); rows: { head } oder { cat, icon, title, sub, fn }
  function list(parent, x, y, w, h, rows, st) {
    var clip = box(parent, x, y, w, h, "overflow:hidden;"), yy = 0, inner = box(clip, 0, 0, w, 10, "");
    rows.forEach(function (r) {
      if (r.head) { T2(inner, k(1), yy + k(1.6), w - k(2), st.headFs, "color:" + P.ink + ";font-weight:bold;", r.head); yy += st.headH; return; }
      var row = box(inner, 0, yy, w, st.rowH, st.row), d = st.ic, tx = st.ic ? k(2.2) + d + k(2) : k(2.6);
      if (st.ic) { if (r.cat) catIc(row, k(2.2), (st.rowH - d) / 2, d, r.cat, r.icon); else ico(row, k(2.2) + d * 0.2, (st.rowH - d * 0.6) / 2, d * 0.6, r.icon); }
      var tw = w - tx - (st.chev ? k(6) : k(2));
      if (r.sub) { T2(row, tx, st.rowH / 2 - st.fs * 1.18, tw, st.fs, "color:" + P.ink + ";font-weight:600;", r.title); T2(row, tx, st.rowH / 2 + k(0.3), tw, st.subFs, st.subCss, r.sub); }
      else T2(row, tx, (st.rowH - st.fs * 1.25) / 2, tw, st.fs, "color:" + P.ink + ";font-weight:600;", r.title);
      if (st.chev) ico(row, w - k(5.4), (st.rowH - k(3.4)) / 2, k(3.4), "chevron", P.ic).style.opacity = "0.45";
      if (st.sep) box(inner, tx, yy + st.rowH, w - tx, 1, "background:" + P.sep + ";");
      tap(row, r.fn).__clip = clip;
      yy += st.rowH + st.gap;
    });
    inner.style.height = yy + "px";
    refs.mpInner = inner; refs.mpClip = clip; refs.mpMax = Math.max(0, yy - st.gap - h);
    keep.mpOff = Math.max(0, Math.min(refs.mpMax, keep.mpOff || 0)); inner.style.top = -Math.round(keep.mpOff) + "px";
  }
  function poiRows(items, withCat) {
    return items.map(function (it) {
      var c = navCat(it.p.cat), dt = navDistTxt(it.d);
      return { cat: it.p.cat, title: it.p.name, sub: withCat ? tr(c[2]) + (dt ? " · " + dt : "") : dt, fn: function () { mpOpen("poi", { id: it.p.id }); } };
    });
  }
  function catRows() {
    return NAV_CATS.filter(function (c) { return navOfCat(c[0]).length; }).map(function (c) {
      return { cat: c[0], title: c[1], fn: function () { mpOpen("cat", { cat: c[0] }); } };
    });
  }
  function idRows(ids) { return poiRows(navSort(ids.map(navById)).sort(function (a, b) { return ids.indexOf(a.p.id) - ids.indexOf(b.p.id); }), true); }
  // runder Knopf wie CabPlay .rs-close
  function roundBtn(parent, x, y, d, icon, bg, col, fn) { var b = box(parent, x, y, d, d, "border-radius:50%;" + bg); ico(b, d * 0.27, d * 0.27, d * 0.46, icon, col); tap(b, fn); return b; }

  if (v === "kbd") return mpKeyboard(H, gx, gw, fh, G);

  // ---------------- keine Ansicht offen: Einstieg ----------------
  if (!v) {
    if (navRouteOn() || !navHasPois()) return;
    var sw = refs.mpSearch = box(H, 0, 0, 0, 0, "display:" + (Date.now() < (keep.mapCtlUntil || 0) ? "block" : "none") + ";");
    if (G) {
      // runder dunkler Knopf wie die Google-Kartentasten rechts
      var gb = k(8), gp = box(sw, gx + k(1.6), k(1.6), gb, gb, "border-radius:50%;background:#1b1b1d;box-shadow:0 " + k(0.6) + "px " + k(1.6) + "px rgba(0,0,0,0.3);");
      ico(gp, gb * 0.27, gb * 0.27, gb * 0.46, "search", "#fff");
      tap(gp, function () { keep.mapCtlUntil = 0; mpOpen("search"); });
    } else {
      var a = k(7.2), glass = mdk ? "background:linear-gradient(140deg,rgba(80,80,88,0.9),rgba(38,38,42,0.86) 45%,rgba(58,58,64,0.88));border:1px solid rgba(255,255,255,0.2);"
        : "background:linear-gradient(140deg,rgba(255,255,255,0.97),rgba(246,246,248,0.88) 40%,rgba(255,255,255,0.94));border:1px solid rgba(255,255,255,0.95);";
      roundBtn(sw, gx + k(1.6), k(1.6), a, "search", "box-sizing:border-box;" + glass + "box-shadow:0 " + k(0.6) + "px " + k(1.8) + "px rgba(0,0,0,0.25);", mdk ? "#fff" : "#1c1c1e",
        function () { keep.mpHide = false; keep.mp = null; mpShow(); });
    }
    return;
  }

  // ---------------- Route laeuft: Uebersicht / Route beenden (unten links ueber der Ankunft-Karte) ----------------
  if (v === "route") {
    var rw = Math.min(k(50), gw * 0.45), rh = k(32), rx = gx + k(1.8), ry = fh - rh - k(1.8);
    var rc = box(H, rx, ry, rw, rh, "box-sizing:border-box;border-radius:" + k(4.4) + "px;background:" + (MTHEME === "dark" ? "#2b2b31" : "#f7f7f9") + ";border:1px solid " + P.edge + ";box-shadow:0 " + k(0.6) + "px " + k(2.4) + "px rgba(0,0,0,0.35);");
    tap(rc, function () {});
    var ov = !!keep.overview, r1 = box(rc, k(2), k(2), rw - k(4), k(12), "border-radius:" + k(3.3) + "px;background:" + P.row + ";");
    var ic1 = box(r1, k(2.2), k(2.2), k(7.6), k(7.6), "border-radius:50%;background:radial-gradient(circle at 35% 25%,#7cc4ff,#0a84ff 70%);"); ico(ic1, k(1.8), k(1.8), k(4), "route", "#fff");
    T2(r1, k(12), (k(12) - k(3.4) * 1.25) / 2, rw - k(18), k(3.4), "color:" + P.ink + ";font-weight:600;", ov ? "Zurück zur Fahrt" : "Routenübersicht");
    tap(r1, function () { keep.mp = null; setOverview(!ov); mpShow(); });
    var r2 = box(rc, k(2), k(16.4), rw - k(4), k(11.6), "border-radius:" + k(5.8) + "px;background:#ff3b30;");
    T2(r2, 0, (k(11.6) - k(3.6) * 1.25) / 2, rw - k(4), k(3.6), "color:#fff;font-weight:bold;text-align:center;", "Route beenden");
    tap(r2, function () { keep.mp = null; keep.overview = false; API.send({ t: "nav-dest", id: null }); mpShow(); });
    return;
  }

  var poi = M.id ? navById(M.id) : null;
  if (v === "poi" && !poi) { mpBack(); return; }

  // ---------------- Google Maps ----------------
  if (G) {
    if (v === "poi") {
      // Vorschau: Karte bleibt sichtbar, links die Karte mit Name, Art, Entfernung und "Starten"
      roundBtn(H, gx + k(1.6), k(1.6), k(8), "back", "background:" + P.gpill + ";box-shadow:0 " + k(0.4) + "px " + k(1.4) + "px rgba(0,0,0,0.25);", P.ic, mpBack);
      var cw = Math.min(k(56), gw * 0.44), chh = k(33), cx = gx + k(1.8), cy = k(11.4), on = navFavIds().indexOf(poi.id) >= 0;
      var cd = box(H, cx, cy, cw, chh, "border-radius:" + k(4) + "px;background:" + P.gcard + ";box-shadow:0 " + k(0.6) + "px " + k(2.4) + "px rgba(0,0,0,0.35);");
      tap(cd, function () {});
      T2(cd, k(3), k(3), cw - k(14), fitFs(poi.name, cw - k(14), k(4.4)), "color:" + P.ink + ";font-weight:bold;", poi.name);
      T2(cd, k(3), k(9.4), cw - k(6), k(3), "color:" + P.dim + ";", navCat(poi.cat)[2]);
      var dd = navDistTxt(navDist(poi));
      if (dd) T2(cd, k(3), k(14.4), cw - k(6), k(3.2), "color:" + P.ink + ";font-weight:600;", dd + " · " + tr("Luftlinie"));
      roundBtn(cd, cw - k(10.4), k(2.4), k(8), "star", on ? "background:#f9ab00;" : "background:" + P.row + ";", on ? "#fff" : P.ic, function () { navToggleFav(poi.id); });
      var sb = box(cd, k(3), chh - k(13.4), cw - k(6), k(10.6), "border-radius:" + k(5.3) + "px;background:#5ee08a;");
      T2(sb, 0, (k(10.6) - k(4) * 1.25) / 2, cw - k(6), k(4), "color:#0b2e17;font-weight:bold;text-align:center;", "Starten");
      tap(sb, function () { navGo(poi.id); });
      return;
    }
    // dunkle Vollbildseite wie Google Maps in CarPlay
    box(H, 0, 0, gx + gw, fh, "background:" + P.gpage + ";"); // auch unter der Seitenleiste
    var pg = box(H, gx, 0, gw, fh, "");
    tap(pg, function () {});
    var hd = k(8.4);
    roundBtn(pg, k(1.6), k(1.6), hd, "back", "box-sizing:border-box;background:" + P.gbtn + ";border:1px solid " + P.edge + ";", P.ic, mpBack);
    var ttl = v === "search" ? "Suchen" : v === "cat" ? navCat(M.cat)[1] : v === "res" ? "„" + M.q + "“" : M.title || "";
    T2(pg, k(14), k(1.6) + (hd - k(4) * 1.25) / 2, gw - k(28), k(4), "color:" + P.ink + ";font-weight:bold;text-align:center;", ttl);
    if (v === "search") {
      var kp = box(pg, gw - k(1.6) - k(14), k(1.6), k(14), hd, "border-radius:" + Math.round(hd / 2) + "px;background:" + P.gbtn + ";");
      ico(kp, (k(14) - k(4.6)) / 2, (hd - k(4.6)) / 2, k(4.6), "keyboard"); tap(kp, function () { mpOpen("kbd", { q: "" }); });
      // Kacheln: Letzte Ziele, Angepinnt, dann die Arten mit Zielen
      var tiles = [], rec = navRecentIds(), fav = navFavIds();
      if (rec.length) tiles.push(["clock", "Letzte Ziele", function () { mpOpen("ids", { ids: rec, title: "Letzte Ziele" }); }]);
      if (fav.length) tiles.push(["star", "Angepinnt", function () { mpOpen("ids", { ids: fav, title: "Angepinnt" }); }]);
      NAV_CATS.forEach(function (c) { if (navOfCat(c[0]).length) tiles.push([c[3], c[1], function () { mpOpen("cat", { cat: c[0] }); }]); });
      var cols = 4, tw2 = Math.min(k(27), (gw - k(6)) / cols), sq = Math.min(tw2 * 0.62, (fh - k(16)) / 2 - k(9)), th = sq + k(8), t0 = gx;
      var tx0 = (gw - cols * tw2) / 2, ty0 = Math.max(k(13), (fh - 2 * th - k(3)) / 2 + k(4));
      tiles.slice(0, 8).forEach(function (t, i) {
        var x = tx0 + (i % cols) * tw2, y = ty0 + Math.floor(i / cols) * (th + k(3)), cell = box(pg, x, y, tw2, th, "border-radius:" + k(3) + "px;");
        var sqb = box(cell, (tw2 - sq) / 2, 0, sq, sq, "border-radius:" + Math.round(sq * 0.2) + "px;background:" + P.gtile + ";");
        ico(sqb, sq * 0.24, sq * 0.24, sq * 0.52, t[0]);
        T2(cell, k(0.6), sq + k(1.4), tw2 - k(1.2), k(3), "color:" + P.ink + ";text-align:center;", t[1]);
        tap(cell, t[2]);
      });
      return;
    }
    var items = v === "cat" ? poiRows(navOfCat(M.cat), false) : v === "res" ? poiRows(navFind(M.q), true) : idRows(M.ids || []);
    if (!items.length) { T2(pg, k(4), k(16), gw - k(8), k(3.4), "color:" + P.dim + ";text-align:center;", "Keine Treffer"); return; }
    list(pg, k(4), k(12), gw - k(8), fh - k(13), items, { rowH: k(12.6), gap: 0, fs: k(3.8), subFs: k(3), subCss: "color:" + P.dim + ";", row: "", ic: 0, chev: true, sep: true, headFs: k(3.4), headH: k(7) });
    return;
  }

  // ---------------- Apple Karten: Glas-Blatt links (CabPlay .report-sheet) ----------------
  var pw = Math.round(Math.max(k(44), Math.min(k(56), gw * 0.42))), ph = fh - k(2.4), px = gx + k(1.2), py = k(1.2), pad = k(2.2);
  var sh = box(H, px, py, pw, ph, "box-sizing:border-box;border-radius:" + k(4.4) + "px;background:" + P.sheet +
    ";border:1px solid " + P.edge + ";box-shadow:inset 0 1px 1px rgba(255,255,255,0.16),0 " + k(0.6) + "px " + k(2.4) + "px rgba(0,0,0,0.35);");
  tap(sh, function () {});
  var IW = pw - 2 * pad, ST = { rowH: k(11.6), gap: k(1.3), fs: k(3.4), subFs: k(2.6), subCss: "color:" + P.dim + ";", row: "border-radius:" + k(3.2) + "px;background:" + P.row + ";",
    ic: k(7.2), chev: false, sep: false, headFs: k(3.4), headH: k(6.6) };
  var hb = k(7.2), hy = pad;
  function head(title) {
    roundBtn(sh, pad, hy, hb, "back", "background:" + P.btn + ";", "#1c1c1e", mpBack);
    if (title) T2(sh, pad + hb + k(1), hy + (hb - k(3.6) * 1.25) / 2, IW - 2 * hb - k(2), k(3.6), "color:" + P.ink + ";font-weight:bold;text-align:center;", title);
    return hy + hb + k(1.6);
  }
  if (v === "home") {
    // Suchfeld (hell) wie CarPlay, darunter Angepinnt und Zuletzt; ohne beides die Arten
    var sf = box(sh, pad, pad, IW, k(7.6), "border-radius:" + k(3.8) + "px;background:" + P.field + ";");
    ico(sf, k(2.4), k(1.9), k(3.8), "search", "#1c1c1e");
    txt(sf, k(7.8), (k(7.6) - k(3.4) * 1.25) / 2, IW - k(10), k(3.4), "color:#1c1c1e;font-weight:600;", "Suchen");
    tap(sf, function () { mpOpen("search"); });
    var rows = [], fav = navFavIds(), rec = navRecentIds();
    if (fav.length) rows = rows.concat([{ head: "Angepinnt" }], idRows(fav));
    if (rec.length) rows = rows.concat([{ head: "Zuletzt" }], idRows(rec));
    if (!rows.length) rows = [{ head: "In der Nähe" }].concat(catRows());
    list(sh, pad, pad + k(8.6), IW, ph - pad * 2 - k(8.6), rows, ST);
    return;
  }
  if (v === "search") {
    var y1 = head("Suchen");
    var kb = box(sh, pad, y1, IW, k(8.4), "border-radius:" + k(4.2) + "px;background:" + P.row + ";");
    ico(kb, (IW - k(4.6)) / 2, k(1.9), k(4.6), "keyboard"); tap(kb, function () { mpOpen("kbd", { q: "" }); });
    y1 += k(8.4) + k(1.6);
    list(sh, pad, y1, IW, ph - y1 - pad, catRows(), ST);
    return;
  }
  if (v === "cat" || v === "res" || v === "ids") {
    var y2 = head(v === "cat" ? navCat(M.cat)[1] : v === "res" ? "„" + M.q + "“" : M.title);
    var it2 = v === "cat" ? poiRows(navOfCat(M.cat), false) : v === "res" ? poiRows(navFind(M.q), true) : idRows(M.ids || []);
    if (!it2.length) { T2(sh, pad, y2 + k(2), IW, k(3.2), "color:" + P.dim + ";text-align:center;", "Keine Treffer"); return; }
    list(sh, pad, y2, IW, ph - y2 - pad, it2, ST);
    return;
  }
  if (v === "poi") {
    // Ort: Name, Art, blaue Taste "Route" (wie CarPlay "6 Min."), Stern zum Anpinnen, Entfernung
    head("");
    var on2 = navFavIds().indexOf(poi.id) >= 0, c3 = navCat(poi.cat), yy = pad + hb + k(2.4);
    T2(sh, pad, yy, IW, fitFs(poi.name, IW, k(4.4)), "color:" + P.ink + ";font-weight:bold;", poi.name);
    T2(sh, pad, yy + k(5.8), IW, k(3), "color:" + P.dim + ";", c3[2]);
    yy += k(11.4);
    var bh = k(9.4), gb = box(sh, pad, yy, IW - bh - k(1.4), bh, "border-radius:" + Math.round(bh / 2) + "px;background:#0a84ff;");
    var lbW = textW(tr("Route"), k(3.8), true) + k(5.6), lx = (IW - bh - k(1.4) - lbW) / 2;
    ico(gb, lx, (bh - k(4.4)) / 2, k(4.4), "car", "#fff");
    txt(gb, lx + k(5.6), (bh - k(3.8) * 1.25) / 2, lbW, k(3.8), "color:#fff;font-weight:bold;", "Route");
    tap(gb, function () { navGo(poi.id); });
    roundBtn(sh, pad + IW - bh, yy, bh, "star", on2 ? "background:#ff9f0a;" : "background:" + P.row + ";", on2 ? "#fff" : P.ic, function () { navToggleFav(poi.id); });
    yy += bh + k(3);
    var dd2 = navDistTxt(navDist(poi));
    [["ENTFERNUNG", dd2 ? dd2 + " · " + tr("Luftlinie") : "–"], ["ART", c3[2]], ["ANGEPINNT", on2 ? "Ja" : "Nein"]].forEach(function (r) {
      if (yy + k(8) > ph - pad) return;
      T2(sh, pad, yy, IW, k(2.5), "color:" + P.dim + ";font-weight:600;letter-spacing:0.04em;", r[0]);
      T2(sh, pad, yy + k(3.2), IW, k(3.2), "color:" + P.ink + ";", r[1]);
      yy += k(9);
    });
  }
}
// Tastatur zum Suchen (Vollbild ueber der Karte) wie CabPlay 02b-tastatur.js: Glas-Tafel unten, deutsches QWERTZ mit Umlauten,
// Umschalt, "123" fuer Ziffern, Leertaste mit "Deutsch", Loeschen und blaue Taste "Suchen". Oben das Suchfeld mit X,
// dazwischen die Treffer (Antippen oeffnet den Ort).
var KB_ROWS = { abc: ["qwertzuiopü", "asdfghjklöä", "yxcvbnm"], num: ["1234567890", "-/:;()€&@\"", ".,?!'"] };
function mpKeyboard(H, gx, gw, fh, G) {
  var M = keep.mp, q = M.q || "", page = M.page || "abc", P = mpPal(G);
  // Flaeche geht wie die Karte unter der Seitenleiste durch; Inhalt rechts davon
  box(H, 0, 0, gx + gw, fh, "background:" + P.kbg + ";");
  var bg = box(H, gx, 0, gw, fh, ""); tap(bg, function () {});
  function ico(parent, x, y, s, name, col) { return box(parent, x, y, s, s, "background-size:100% 100%;background-image:" + cpSvg(name, col || P.ic) + ";"); }
  function setQ(t) { M.q = t; M.shift = false; mpShow(); }
  // Suchfeld und Schliessen
  var d = k(8.6), fw = Math.min(gw - d - k(8), k(110)), fx = (gw - fw - k(1.6) - d) / 2, fy = k(1.6);
  var fld = box(bg, fx, fy, fw, d, "box-sizing:border-box;border-radius:" + Math.round(d / 2) + "px;background:" + P.kfield + ";border:1px solid " + P.edge + ";");
  ico(fld, k(2.6), (d - k(3.8)) / 2, k(3.8), "search").style.opacity = "0.55";
  var fs = k(3.6), tx = k(7.8), shown = q ? q : tr("Suchen"), tw = Math.min(fw - tx - k(3), textW(q, fs));
  var ft = txt(fld, tx, (d - fs * 1.25) / 2, fw - tx - k(3), fs, "color:" + (q ? P.ink : P.dim) + ";");
  ft.textContent = shown;
  if (q) { // gemessene Breite (die Schaetzung textW liegt etwas daneben); Strich dicht hinter dem letzten Buchstaben
    var msr = document.createElement("span"); msr.style.cssText = "position:absolute;left:0;top:0;white-space:pre;visibility:hidden;font-size:" + fs + "px;"; msr.textContent = q; fld.appendChild(msr);
    var mw = msr.offsetWidth; fld.removeChild(msr); if (mw > 0) tw = Math.min(fw - tx - k(3), mw);
  }
  box(fld, tx + (q ? tw : 0) + Math.max(1, k(0.12)), (d - fs * 1.2) / 2, Math.max(2, k(0.3)), fs * 1.2, "background:#0a84ff;border-radius:2px;");
  var xb = box(bg, fx + fw + k(1.6), fy, d, d, "border-radius:50%;background:" + P.btn + ";");
  ico(xb, d * 0.27, d * 0.27, d * 0.46, "close", "#1c1c1e"); tap(xb, mpBack);
  // Tastatur-Tafel unten (CabPlay .osk)
  var KW = Math.min(gw - k(4), k(118)), kh = k(7.6), gp = k(1), kx = (gw - KW) / 2, kbH = 4 * kh + 3 * gp + k(2.6), ky = fh - kbH - k(1.2);
  var osk = box(bg, kx, ky, KW, kbH, "border-radius:" + k(2.4) + "px;background:" + P.osk + ";box-shadow:inset 0 1px 1px rgba(255,255,255,0.16);");
  var iw = KW - k(2.6), unit = (iw - 10 * gp) / 11, KEY = "border-radius:" + k(1) + "px;background:" + P.key + ";", FN = "border-radius:" + k(1) + "px;background:" + P.fn + ";";
  var up = page === "abc" && (M.shift || M.caps || !q || / $/.test(q));
  function key(x, y, w, label, css, fn, icon, icCol) {
    var b = box(osk, k(1.3) + x, k(1.3) + y, w, kh, css);
    if (icon) ico(b, (w - k(3.4)) / 2, (kh - k(3.4)) / 2, k(3.4), icon, icCol);
    else txt(b, 0, (kh - k(3) * 1.25) / 2, w, k(3), "color:" + P.ink + ";text-align:center;font-weight:500;", label).textContent = label;
    tap(b, fn); return b;
  }
  var rows = KB_ROWS[page];
  rows.forEach(function (r, ri) {
    var n = r.length, y = ri * (kh + gp), side = ri === 2 ? unit * 1.5 + gp : 0, w = ri === 2 ? (iw - 2 * side - (n - 1) * gp) / n : unit;
    if (ri === 2) w = Math.min(w, unit);
    var tot = n * w + (n - 1) * gp, x0 = ri === 2 ? (iw - tot) / 2 : (iw - tot) / 2;
    for (var i = 0; i < n; i++) (function (ch) {
      var lab = up ? (ch === "ß" ? ch : ch.toUpperCase()) : ch;
      key(x0 + i * (w + gp), y, w, lab, KEY, function () { setQ(q + lab); });
    })(r.charAt(i));
  });
  var y3 = 2 * (kh + gp), fnW = unit * 1.5;
  if (page === "abc") key(0, y3, fnW, "", M.shift || M.caps ? "border-radius:" + k(1) + "px;background:#fff;" : FN, function () { M.shift = !M.shift; mpShow(); }, "shift", M.shift || M.caps ? "#1c1c1e" : "#fff");
  key(iw - fnW, y3, fnW, "", FN, function () { setQ(q.slice(0, -1)); }, "backspace");
  var y4 = 3 * (kh + gp), nW = unit * 1.5, eW = unit * 2.6, spW = iw - nW - eW - 2 * gp;
  key(0, y4, nW, page === "abc" ? "123" : "ABC", FN, function () { M.page = page === "abc" ? "num" : "abc"; mpShow(); });
  var sp = key(nW + gp, y4, spW, "", KEY, function () { if (q && !/ $/.test(q)) setQ(q + " "); });
  txt(sp, 0, (kh - k(2.2) * 1.25) / 2, spW - k(2), k(2.2), "color:" + P.dim + ";text-align:right;letter-spacing:0.05em;", LANG === "en" ? "English" : "Deutsch").textContent = LANG === "en" ? "English" : "Deutsch";
  var en = key(nW + gp + spW + gp, y4, eW, tr("Suchen"), "border-radius:" + k(1) + "px;background:" + (q ? "#0a84ff" : "rgba(10,132,255,0.45)") + ";", function () { if (q.replace(/\s/g, "")) mpOpen("res", { q: q.replace(/\s+$/, "") }); });
  en.firstChild.style.fontWeight = "600"; en.firstChild.style.color = "#fff";
  // Treffer zwischen Suchfeld und Tastatur
  var ly = fy + d + k(1.6), lh = ky - ly - k(1.4), rh = k(8.4), res = q.replace(/\s/g, "") ? navFind(q) : [];
  if (q.replace(/\s/g, "") && !res.length) txt(bg, fx, ly + k(2), fw, k(3), "color:" + P.dim + ";text-align:center;", "Keine Treffer");
  res.slice(0, Math.max(0, Math.floor(lh / rh))).forEach(function (it, i) {
    var c = navCat(it.p.cat), row = box(bg, fx, ly + i * rh, fw, rh, "border-radius:" + k(2.2) + "px;"), dt = navDistTxt(it.d);
    var b = box(row, k(1.4), (rh - k(6)) / 2, k(6), k(6), "border-radius:50%;background:radial-gradient(circle at 35% 25%," + mixWhite((CP_COLORS[c[4]] || CP_COLORS.gray)[0], 0.25) + "," + (CP_COLORS[c[4]] || CP_COLORS.gray)[1] + " 70%);");
    ico(b, k(1.5), k(1.5), k(3), c[3], "#fff");
    var nm = txt(row, k(9.4), (rh - k(3.2) * 1.25) / 2, fw * 0.6, k(3.2), "color:" + P.ink + ";font-weight:600;"); fitT(nm, it.p.name);
    txt(row, fw * 0.6 + k(10), (rh - k(2.6) * 1.25) / 2, fw * 0.4 - k(12), k(2.6), "color:" + P.dim + ";text-align:right;", tr(c[2]) + (dt ? " · " + dt : ""));
    if (i) box(bg, fx + k(9.4), ly + i * rh, fw - k(9.4), 1, "background:" + P.row + ";");
    tap(row, function () { mpOpen("poi", { id: it.p.id }); });
  });
}
// Songtext wie CabPlay / Apple Music (04-radio.css .np-lyrics): links Cover, Titel und Bedienung, rechts der Text.
// Zeitgestempelte Zeilen (LRCLIB): die aktuelle Zeile ist weiss und steht etwas ueber der Mitte, die anderen sind
// gedimmt und werden nach oben und unten blasser; ohne Zeitstempel der ganze Text. Zurueck fuehrt zum Player.
function musicLyrics() {
  refs.bg = box(scr, -k(3), -k(3), AW + k(6), AH + k(6), "background-size:cover;background-position:center;");
  box(scr, 0, 0, AW, AH, "background:linear-gradient(180deg,rgba(0,0,0,0.38),rgba(0,0,0,0.55));");
  var glassBtn = "box-sizing:border-box;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);box-shadow:0 " + k(0.4) + "px " + k(1.2) + "px rgba(0,0,0,0.18);";
  var bs = k(6.2), back = box(scr, FREE + k(1.6), k(1.6), bs, bs, "z-index:5;border-radius:50%;" + glassBtn);
  box(back, bs * 0.4, bs * 0.49, bs * 0.3, k(0.5), "background:#fff;transform-origin:0 50%;transform:rotate(-45deg);border-radius:" + k(0.25) + "px;");
  box(back, bs * 0.4, bs * 0.45, bs * 0.3, k(0.5), "background:#fff;transform-origin:0 50%;transform:rotate(45deg);border-radius:" + k(0.25) + "px;");
  tap(back, function () { keep.musicTab = ""; go("music"); });
  var Lx = FREE + k(3.2), Rr = k(3.2) + RFREE, T0 = k(9.6), bottom = AH - BOT - k(2.4), mw = AW - Lx - Rr;
  var lw = Math.min(k(40), mw * 0.36), cs = Math.max(k(12), Math.min(lw, bottom - T0 - k(19)));
  var cx = Lx + (lw - cs) / 2, y = T0 + Math.max(0, (bottom - T0 - cs - k(19)) / 2);
  refs.cover = box(scr, cx, y, cs, cs, "border-radius:" + k(1.6) + "px;background-color:rgba(255,255,255,0.12);background-size:cover;background-position:center;box-shadow:0 " + k(1.4) + "px " + k(3.6) + "px rgba(0,0,0,0.35);");
  y += cs + k(2);
  refs.title = txt(scr, Lx, y, lw, k(3.2), WHITE + "text-align:center;font-weight:bold;font-size:" + k(2.6) + "px;");
  refs.artist = txt(scr, Lx, y + k(3.4), lw, k(2.8), "color:rgba(255,255,255,0.75);text-align:center;font-size:" + k(2.2) + "px;");
  refs.barBg = box(scr, Lx, y + k(8), lw, k(0.8), "background:rgba(255,255,255,0.3);border-radius:" + k(0.4) + "px;");
  refs.bar = box(refs.barBg, 0, 0, 0, k(0.8), "background:#fff;border-radius:" + k(0.4) + "px;"); refs.barW = lw;
  seekZone(Lx, y + k(8), lw);
  refs.tp = transport(scr, Lx + lw / 2, y + k(14), k(3.4), "#fff", Math.min(lw * 0.3, k(11)));
  // Textbereich: Ausschnitt mit verschiebbarem Inhalt
  var ax = Lx + lw + k(5), aw = AW - Rr - ax, ay = k(2), ah = bottom - ay;
  var clip = box(scr, ax, ay, aw, ah, "overflow:hidden;");
  var L = refs.ly = { clip: clip, h: ah, w: aw, key: null };
  L.cont = box(clip, 0, 0, aw, ah, "transition:transform 0.55s cubic-bezier(0.22,1,0.36,1);");
}
function lyricsState() {
  var m = API.shared.music, l = keep.lyrics;
  if (!m || !m.available || !m.title) return { msg: "Gerade läuft nichts." };
  var key = (String(m.artist || "") + "|" + m.title).toLowerCase();
  if (!l || l.key !== key || l.loading) return { msg: "Songtext wird gesucht …" };
  if (l.error) return { msg: "Der Songtext-Dienst ist gerade nicht erreichbar." };
  if (l.instrumental) return { msg: "Instrumental – ohne Text." };
  if (l.synced && l.synced.length) return { synced: l.synced, key: key + "#s" };
  if (l.plain) return { plain: l.plain.split(/\r?\n/), key: key + "#p" };
  return { msg: "Für diesen Titel gibt es keinen Songtext." };
}
// Tippen auf den Fortschrittsbalken springt an die Stelle (wenn der Player das kann, Windows-Mediensteuerung)
function seekZone(x, y, w) {
  tap(box(scr, x, y - k(2.4), w, k(5.6), "pointer-events:none;"), function (fx) {
    var m = API.shared.music; if (!m || !m.available || !m.seek || !(m.durationMs > 0)) return;
    API.send({ t: "media", cmd: "seek " + Math.round(fx * m.durationMs) });
  });
}
function paintLyrics() {
  var L = refs.ly; if (!L) return;
  var st = lyricsState(), sk = st.key || ("msg:" + st.msg);
  if (L.key !== sk) {
    // auch die Zeitmarken zuruecksetzen: sonst greift die Zeilensuche bei "Songtext wird gesucht" nach Weiter auf die alten Zeilen (TypeError .y)
    L.key = sk; L.cont.innerHTML = ""; L.lines = []; L.synced = null; L.cur = -2; L.cont.style.transform = "translateY(0px)";
    if (st.msg) { txt(L.cont, 0, L.h * 0.4, L.w, k(4), "color:rgba(255,255,255,0.8);font-weight:700;font-size:" + k(2.8) + "px;", tr(st.msg)); return; }
    var rows = st.synced ? st.synced.map(function (r) { return r[1] || "…"; }) : st.plain;
    var fs = st.synced ? k(3.4) : k(2.6), lh = fs * 1.22, gap = st.synced ? k(1.6) : k(0.5), y = st.synced ? L.h * 0.38 : k(1);
    rows.forEach(function (t) {
      var n = Math.max(1, Math.ceil(textW(t, fs, true) * 1.16 / L.w)), h = n * lh; // eher eine Zeile zu viel als abgeschnitten
      var el = txt(L.cont, 0, y, L.w, fs, "white-space:normal;line-height:" + lh + "px;height:" + h + "px;font-weight:800;font-size:" + fs + "px;color:" + (st.synced ? "rgba(255,255,255,0.38)" : "rgba(255,255,255,0.9)") + ";transition:color 0.3s,opacity 0.3s;");
      el.textContent = t; // Songtext nicht uebersetzen
      L.lines.push({ el: el, y: y, h: h }); y += h + gap;
    });
    L.synced = st.synced || null;
  }
  if (!L.synced) return;
  // aktuelle Zeile: wie CabPlay 300 ms vorauslaufen, damit sie beim Singen schon steht
  var m = API.shared.music, pos = musicPos(m) + 300, i = -1;
  for (var j = 0; j < L.synced.length && L.synced[j][0] <= pos; j++) i = j;
  if (i === L.cur) return;
  L.cur = i;
  L.lines.forEach(function (ln, j2) {
    var d = Math.abs(j2 - Math.max(0, i));
    ln.el.style.color = j2 === i ? "#fff" : "rgba(255,255,255,0.38)";
    ln.el.style.opacity = j2 === i ? "1" : String(Math.max(0.25, 1 - d * 0.12));
  });
  var ln0 = i >= 0 && L.lines[i], tgt = ln0 ? ln0.y + ln0.h / 2 : L.h * 0.38;
  L.cont.style.transform = "translateY(" + Math.round(L.h * 0.4 - tgt) + "px)";
}
// "Zuletzt gehört" wie CabPlay (07-musik.js renderHistory): die letzten 15 Titel mit Cover und Uhrzeit, der laufende oben
function noteHist() {
  var m = API.shared.music; if (!m || !m.available || !m.title) return;
  var H = keep.hist || (keep.hist = []), key = m.title + "|" + (m.artist || ""), isNew = false;
  if (!H.length || H[0].key !== key) {
    for (var i = H.length - 1; i >= 0; i--) if (H[i].key === key) H.splice(i, 1);
    var d = new Date(); H.unshift({ key: key, title: m.title, artist: m.artist || "", art: "", at: ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2) });
    if (H.length > 15) H.length = 15; isNew = true;
  }
  if (!H[0].art && API.shared.coverUrl && m.artId === API.shared.coverId) { H[0].art = API.shared.coverUrl; isNew = true; }
  if (isNew && root && keep.app === "music" && keep.musicTab === "history") go("music");
}
function musicHistory() {
  refs.bg = box(scr, -k(3), -k(3), AW + k(6), AH + k(6), "background-size:cover;background-position:center;");
  box(scr, 0, 0, AW, AH, "background:linear-gradient(180deg,rgba(0,0,0,0.42),rgba(0,0,0,0.6));");
  var glassBtn = "box-sizing:border-box;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);box-shadow:0 " + k(0.4) + "px " + k(1.2) + "px rgba(0,0,0,0.18);";
  var bs = k(6.2), back = box(scr, FREE + k(1.6), k(1.6), bs, bs, "z-index:5;border-radius:50%;" + glassBtn);
  box(back, bs * 0.4, bs * 0.49, bs * 0.3, k(0.5), "background:#fff;transform-origin:0 50%;transform:rotate(-45deg);border-radius:" + k(0.25) + "px;");
  box(back, bs * 0.4, bs * 0.45, bs * 0.3, k(0.5), "background:#fff;transform-origin:0 50%;transform:rotate(45deg);border-radius:" + k(0.25) + "px;");
  tap(back, function () { keep.musicTab = ""; go("music"); });
  artBg(refs.bg);
  var X = FREE + k(1.6) + bs + k(2), W = AW - RFREE - k(3.2) - X;
  txt(scr, X, k(2.2), W, k(4.6), WHITE + "font-weight:800;font-size:" + k(3.8) + "px;", "Zuletzt gehört");
  var H = keep.hist || [], y = k(10), rh = k(8.6), cs = k(6.6), maxN = Math.max(1, Math.floor((AH - BOT - k(2) - y) / rh));
  if (!H.length) { txt(scr, X, y + k(2), W, k(3.4), "color:rgba(255,255,255,0.8);font-size:" + k(2.6) + "px;", "Noch nichts gehört."); return; }
  H.slice(0, maxN).forEach(function (h, i) {
    var r = box(scr, X - k(1), y + i * rh, W + k(2), rh - k(0.8), "border-radius:" + k(1.6) + "px;" + (i === 0 ? "background:rgba(255,255,255,0.14);" : ""));
    box(r, k(1), (rh - k(0.8) - cs) / 2, cs, cs, "border-radius:" + k(0.9) + "px;background-color:rgba(255,255,255,0.14);background-size:cover;background-position:center;" + (h.art ? "background-image:url('" + h.art + "');" : ""));
    var tx = k(1) + cs + k(1.8), tw = W - tx - k(10);
    var t1 = txt(r, tx, (rh - k(0.8)) / 2 - k(3.1), tw, k(3), WHITE + "font-weight:bold;font-size:" + k(2.5) + "px;"); fitT(t1, h.title);
    var t2 = txt(r, tx, (rh - k(0.8)) / 2 + k(0.2), tw, k(2.8), "color:rgba(255,255,255,0.7);font-size:" + k(2.2) + "px;"); fitT(t2, h.artist);
    txt(r, W - k(8.5), (rh - k(0.8)) / 2 - k(1.4), k(8.5), k(2.8), "color:rgba(255,255,255,0.7);text-align:right;font-size:" + k(2.2) + "px;").textContent = i === 0 ? (LANG === "en" ? "playing" : "läuft") : h.at; // eigenes Wort: "läuft" heisst in Runden "running"
  });
}
// "Jetzt laeuft" wie CarPlay: Zurueck-Knopf und Pille oben, Titel/Interpret/Album links, Cover rechts,
// grosse Tasten, Fortschritt ueber die ganze Breite, darunter die Reihe Gemerkt/Zufall/Wiederholen/Ausgabe.
// Hochkant/fast quadratisch: Cover oben. Hintergrund = Cover verwischt, reicht unter die Leiste.
screens.music = function () {
  if (keep.musicTab === "lyrics") return musicLyrics();
  if (keep.musicTab === "history") return musicHistory();
  refs.bg = box(scr, -k(3), -k(3), AW + k(6), AH + k(6), "background-size:cover;background-position:center;");
  box(scr, 0, 0, AW, AH, "background:radial-gradient(ellipse at 30% 40%,rgba(0,0,0,0.05) 0%,rgba(0,0,0,0.42) 100%);"); // wie .np-bg::after
  var Lx = FREE + k(3.2), T0 = k(9), Rr = k(3.2) + RFREE;
  var mw = AW - Lx - Rr, gap = k(3.4), cs, cx0, cy0, ix, iw, textY, ctlY, py, rowY, px0, pw;
  var coverCss = "border-radius:" + k(1.2) + "px;background-color:rgba(255,255,255,0.15);background-size:cover;background-position:center;box-shadow:0 " + k(1.6) + "px " + k(4) + "px rgba(0,0,0,0.45);";
  var bottom = AH - BOT - k(2.6);
  if (PORT || mw < (bottom - T0) * 1.2) {
    // hochkant / fast quadratisch: Cover oben, darunter Text, Tasten, Fortschritt und Tastenreihe ueber die volle Breite
    // von unten aufgebaut, damit sich nichts ueberlappt: Tastenreihe, Fortschritt, Pause-Pille, Textblock (Titel,
    // Interpret, Album ~12 Einheiten), Cover; uebriger Platz geht gleichmaessig nach oben und zwischen die Bloecke
    rowY = bottom - k(1.8); py = rowY - k(6.2);
    var tsP = Math.min(k(3.6), mw * 0.075), txtH = tsP * 1.4 + k(6.9);
    var need = k(2.4) + txtH + k(2.2) + k(6.6) + k(2.6); // Cover->Text, Text, Luecke, Pille, Luecke bis Fortschritt
    cs = Math.max(k(10), Math.min(mw * 0.82, py - T0 - need, k(60)));
    var spare = Math.max(0, py - T0 - need - cs), sp3 = spare / 3;
    cx0 = Lx + (mw - cs) / 2; cy0 = T0 + sp3;
    ix = Lx; iw = mw; textY = cy0 + cs + k(2.4) + sp3; ctlY = textY + txtH + k(2.2) + k(3.3);
    px0 = Lx; pw = mw;
  } else {
    // quer wie CarPlay (16:9): Cover rechts gross und senkrecht mittig; links Titel, Tasten, Fortschritt und Tastenreihe
    cs = Math.min(mw * 0.4, k(52), bottom - T0 - k(2));
    cx0 = AW - Rr - cs; cy0 = T0 + Math.max(0, (bottom - T0 - cs) / 2);
    ix = Lx; iw = mw - cs - gap;
    textY = cy0 + k(0.4);
    rowY = Math.min(bottom - k(1.8), cy0 + cs * 0.93);
    py = rowY - Math.max(k(6.2), cs * 0.19);
    ctlY = Math.min(py - k(6.4), Math.max(textY + k(13.5), cy0 + cs * 0.5));
    px0 = ix; pw = iw;
  }
  refs.cover = box(scr, cx0, cy0, cs, cs, coverCss);
  // Zurueck-Knopf (zum Home) und Pillen (Zuletzt gehört, Songtext) als Glas wie CarPlay (Jetzt laeuft)
  var glassBtn = "box-sizing:border-box;background:rgba(255,255,255,0.16);border:1px solid rgba(255,255,255,0.28);box-shadow:0 " + k(0.4) + "px " + k(1.2) + "px rgba(0,0,0,0.18);";
  var bs = k(6.2), back = box(scr, FREE + k(1.6), k(1.6), bs, bs, "border-radius:50%;" + glassBtn);
  box(back, bs * 0.4, bs * 0.49, bs * 0.3, k(0.5), "background:#fff;transform-origin:0 50%;transform:rotate(-45deg);border-radius:" + k(0.25) + "px;");
  box(back, bs * 0.4, bs * 0.45, bs * 0.3, k(0.5), "background:#fff;transform-origin:0 50%;transform:rotate(45deg);border-radius:" + k(0.25) + "px;");
  tap(back, function () { go("home"); });
  var pills = [["Zuletzt gehört", 17], ["Songtext", 12.5]], px2 = AW - RFREE - k(1.6);
  pills.forEach(function (p) {
    var w = Math.min(textW(p[0], k(2.4)) + k(4.4), AW * 0.4); px2 -= w;
    var bb = box(scr, px2, k(1.6), w, k(6.2), "border-radius:" + k(3.1) + "px;" + glassBtn);
    txt(bb, 0, k(1.55), w, k(3), WHITE + "text-align:center;font-size:" + k(2.4) + "px;", tr(p[0]));
    tap(bb, function () { keep.musicTab = p[0] === "Songtext" ? "lyrics" : "history"; go("music"); });
    px2 -= k(1);
  });
  var ts = Math.min(k(3.6), iw * 0.075);
  refs.title = txt(scr, ix, textY, iw, ts * 1.25, WHITE + "text-align:center;font-weight:bold;font-size:" + Math.round(ts) + "px;");
  refs.artist = txt(scr, ix, textY + ts * 1.4, iw, k(3.1), WHITE + "text-align:center;font-size:" + k(2.5) + "px;");
  refs.album = txt(scr, ix, textY + ts * 1.4 + k(3.8), iw, k(3.1), "color:rgba(255,255,255,0.62);text-align:center;font-size:" + k(2.5) + "px;");
  // Pause/Wiedergabe auf einer hellen Pille in der Mitte (wie CarPlay)
  var tg = Math.min(iw * 0.34, k(17)), plw = Math.min(tg * 1.2, k(15)), plh = k(6.6);
  box(scr, ix + iw / 2 - plw / 2, ctlY - plh / 2, plw, plh, "border-radius:" + Math.round(plh / 2) + "px;background:rgba(255,255,255,0.22);");
  refs.tp = transport(scr, ix + iw / 2, ctlY, k(4.2), "#fff", tg);
  // Fortschritt unter dem Text (quer) bzw. volle Breite (hochkant), Knopf als Pille, Restzeit mit Minus
  refs.tPos = txt(scr, px0, py - k(1.15), k(6), k(2.6), "color:rgba(255,255,255,0.92);font-size:" + k(2.2) + "px;");
  refs.tLeft = txt(scr, px0 + pw - k(7), py - k(1.15), k(7), k(2.6), "color:rgba(255,255,255,0.92);text-align:right;font-size:" + k(2.2) + "px;");
  var bw = pw - k(15.5);
  refs.barBg = box(scr, px0 + k(7.2), py, bw, k(1), "background:rgba(255,255,255,0.3);border-radius:" + k(0.5) + "px;");
  refs.bar = box(refs.barBg, 0, 0, 0, k(1), "background:#fff;border-radius:" + k(0.5) + "px;"); refs.barW = bw;
  refs.knob = box(refs.barBg, 0, -k(0.75), k(3.8), k(2.5), "border-radius:" + k(1.25) + "px;background:#fff;box-shadow:0 " + k(0.2) + "px " + k(0.6) + "px rgba(0,0,0,0.3);");
  seekZone(px0 + k(7.2), py, bw);
  musicRow(px0 + pw / 2, rowY, Math.min(k(10.5), pw / 4.4));
};
// untere Reihe wie CarPlay/CabPlay: Zufall und Wiederholen, beide ueber die Windows-Mediensteuerung (ohne Konto).
// Hervorgehoben = an; Wiederholen "Titel" mit kleiner 1; kann der Player es nicht, gedimmt und ohne Wirkung.
function musicRow(cx, cy, spIn) {
  var sp = spIn || k(10), s = k(3.6), pw = s * 2.4, ph = s * 1.5;
  function btn(x, name, cmd) {
    var p = box(scr, x - pw / 2, cy - ph / 2, pw, ph, "border-radius:" + Math.round(ph / 2) + "px;");
    var ic = box(p, (pw - s) / 2, (ph - s) / 2, s, s, "background-size:100% 100%;background-image:" + cpSvg(name, "#fff", 2.2) + ";");
    var one = txt(p, pw / 2 + s * 0.22, ph / 2 - s * 0.36, s * 0.6, s * 0.5, "display:none;color:#fff;text-align:center;font-weight:800;font-size:" + Math.round(s * 0.36) + "px;", "1");
    tap(p, function () { var m = API.shared.music; if (m && m[cmd] >= 0) API.send({ t: "media", cmd: cmd }); });
    return { p: p, ic: ic, one: one };
  }
  refs.shuf = btn(cx - sp * 0.75, "shuffle", "shuffle");
  refs.rep = btn(cx + sp * 0.75, "repeat", "repeat");
}
function paintRow() {
  if (!refs.shuf) return;
  var m = API.shared.music || {};
  [[refs.shuf, m.shuffle], [refs.rep, m.repeat]].forEach(function (b) {
    var v = typeof b[1] === "number" ? b[1] : -1, k2 = String(v);
    if (b[0].k === k2) return; b[0].k = k2;
    b[0].p.style.background = v > 0 ? "rgba(255,255,255,0.3)" : "transparent";
    b[0].p.style.opacity = v < 0 ? "0.32" : "1";
  });
  refs.rep.one.style.display = m.repeat === 1 ? "block" : "none";
}
// Fahrzeug-Uebersicht wie der Fahrzeugstatus im echten Auto, in drei Karten mit fester Ordnung:
//  Fahren (Tempo, Gang, Drehzahl, Fahrmodus und Fahrhilfen) – Reifen & Bremsen (Auto von oben, an jeder Ecke Temperatur,
//  Druck und Bremse) – Motor & Sprit (Tank, Reichweite, Wasser, Oel, Oeldruck, Schaden). Breit: links Fahren + Motor, rechts Reifen.
function carOverview(SX, SY, SW, SH) {
  var g = k(1.4), wide = SW > SH * 1.1, P = k(2), CAP = MUTEDR() + "font-weight:bold;letter-spacing:0.06em;font-size:" + k(2) + "px;";
  var rA, rB, rC;
  if (wide) { var lw = Math.round(SW * 0.46), ah = Math.round((SH - g) * 0.44); rA = [SX, SY, lw, ah]; rC = [SX, SY + ah + g, lw, SH - ah - g]; rB = [SX + lw + g, SY, SW - lw - g, SH]; }
  else { var ah2 = Math.round(SH * 0.24), bh = Math.round(SH * 0.43); rA = [SX, SY, SW, ah2]; rB = [SX, SY + ah2 + g, SW, bh]; rC = [SX, SY + ah2 + bh + 2 * g, SW, SH - ah2 - bh - 2 * g]; }
  function set(el, v) { if (el.__t !== v) { el.__t = v; el.textContent = tr(v); } }
  // --- Fahren
  var a = card(rA[0], rA[1], rA[2], rA[3]);
  txt(a, P, P * 0.8, rA[2] / 2, k(2.2), CAP, "FAHREN");
  var mode = txt(a, rA[2] * 0.35, P * 0.8, rA[2] * 0.65 - P, k(2.2), "text-align:right;font-weight:bold;font-size:" + k(2.1) + "px;");
  var big = Math.min(rA[3] * 0.42, rA[2] * 0.2, k(13)), spY = P + k(2.6);
  var spd = txt(a, P, spY, rA[2] * 0.45, big * 1.15, DARK + "font-weight:bold;letter-spacing:-0.03em;line-height:1;font-size:" + Math.round(big) + "px;");
  var spU = txt(a, P + k(0.3), spY + big * 1.05, rA[2] * 0.3, k(2.4), MUTEDR() + "font-size:" + k(2.2) + "px;", U_SPD);
  // Gang zwischen Tempo und Fahrhilfen, nie darueber
  var cw = Math.min(k(9), (rA[2] * 0.36 - 2 * k(0.8)) / 3), chx = rA[2] - P - 3 * cw - 2 * k(0.8);
  var gx = Math.max(P + big * 1.9, rA[2] * 0.42), gs = Math.max(k(5), Math.min(big * 1.05, k(11), chx - k(1.4) - gx));
  if (!wide) gx = (gx + chx - gs) / 2;
  var gb = box(a, gx, spY + (big * 1.15 - gs) / 2, gs, gs, "border-radius:" + Math.round(gs * 0.28) + "px;background:" + TRACK + ";");
  var gear = txt(gb, 0, gs * 0.14, gs, gs * 0.62, DARK + "text-align:center;font-weight:bold;line-height:1;font-size:" + Math.round(gs * 0.56) + "px;");
  txt(a, gx, spY + (big * 1.15 + gs) / 2 + k(0.4), gs, k(2), MUTEDR() + "text-align:center;font-size:" + k(1.9) + "px;", "Gang");
  // Fahrhilfen-Chips rechts
  var chips = [];
  ["TC", "ABS", "ESC"].forEach(function (n, i) {
    var b = box(a, chx + i * (cw + k(0.8)), spY + (big * 1.15 - k(6.4)) / 2, cw, k(6.4), "border-radius:" + k(1.4) + "px;background:" + TRACK + ";");
    txt(b, 0, k(0.8), cw, k(2), MUTEDR() + "text-align:center;font-weight:bold;font-size:" + k(1.8) + "px;", n);
    chips.push({ b: b, v: txt(b, 0, k(2.9), cw, k(2.8), DARK + "text-align:center;font-weight:bold;font-size:" + k(2.4) + "px;") });
  });
  // Drehzahl als Segmentband unten
  var segs = [], SN = 30, by = rA[3] - P - k(1.6), sw2 = (rA[2] - 2 * P) / SN;
  for (var i = 0; i < SN; i++) segs.push(box(a, P + i * sw2, by, sw2 - k(0.3), k(1.6), "border-radius:" + k(0.3) + "px;background:" + TRACK + ";"));
  var rpm = txt(a, P, by - k(2.8), rA[2] - 2 * P, k(2.2), MUTEDR() + "text-align:right;font-size:" + k(2) + "px;");
  // --- Reifen & Bremsen: Auto von oben in der Mitte
  var b2 = card(rB[0], rB[1], rB[2], rB[3]);
  txt(b2, P, P * 0.8, rB[2], k(2.2), CAP, "REIFEN & BREMSEN");
  var top = P + k(3.4), ih = rB[3] - top - P, carW = Math.min(rB[2] * 0.2, ih * 0.38), carH = Math.min(ih, carW * 2.3), cx = rB[2] / 2 - carW / 2, cy = top + (ih - carH) / 2;
  var body = box(b2, cx, cy, carW, carH, "border-radius:" + Math.round(carW * 0.42) + "px " + Math.round(carW * 0.42) + "px " + Math.round(carW * 0.3) + "px " + Math.round(carW * 0.3) + "px;background:linear-gradient(90deg,#8e8e93,#c7c7cc 50%,#8e8e93);");
  box(body, carW * 0.14, carH * 0.27, carW * 0.72, carH * 0.17, "border-radius:" + Math.round(carW * 0.12) + "px " + Math.round(carW * 0.12) + "px " + Math.round(carW * 0.04) + "px " + Math.round(carW * 0.04) + "px;background:#3a3a3c;");
  box(body, carW * 0.16, carH * 0.47, carW * 0.68, carH * 0.25, "border-radius:" + Math.round(carW * 0.06) + "px;background:rgba(0,0,0,0.12);");
  box(body, carW * 0.18, carH * 0.76, carW * 0.64, carH * 0.1, "border-radius:" + Math.round(carW * 0.04) + "px;background:#3a3a3c;");
  var wh = [], tiles = [], tw = (rB[2] - carW) / 2 - P - k(2.4), th = (ih - g) / 2;
  [[0, 0.17], [1, 0.17], [0, 0.73], [1, 0.73]].forEach(function (p, j) {
    // Rad am Auto (faerbt sich nach Temperatur)
    wh.push(box(b2, p[0] ? cx + carW - carW * 0.06 : cx - carW * 0.2, cy + carH * p[1] - carH * 0.08, carW * 0.26, carH * 0.16, "border-radius:" + Math.round(carW * 0.07) + "px;background:#8e8e93;"));
    var tx = p[0] ? cx + carW + k(2.4) : P, ty2 = top + (j < 2 ? 0 : th + g), t2 = box(b2, tx, ty2, tw, th, "border-radius:" + k(1.8) + "px;background:" + TRACK + ";"), al = p[0] ? "right" : "left";
    // unten zwei Spalten wie im Kombiinstrument: Druck und Bremse, jeweils Beschriftung und gut lesbarer Wert
    // schmale Kachel: Druck und Bremse untereinander (Beschriftung links, Wert rechts), sonst nebeneinander
    var pd = k(1.4), stack = (tw - 2 * pd - k(1)) / 2 < k(10.5), cwT = stack ? tw - 2 * pd : (tw - 2 * pd - k(1)) / 2;
    var vz2 = Math.round(Math.max(k(2), Math.min(k(3), stack ? (cwT * 0.55) / 3.9 : cwT / 4, th * 0.13))), rowH = vz2 * 1.25;
    var by2 = th - pd - vz2 * 1.2, ly2 = stack ? by2 - rowH : by2 - k(2.4), al2 = p[0] ? "right" : "left";
    var col1 = p[0] ? tw - pd - cwT : pd, col2 = p[0] ? pd : tw - pd - cwT, y1 = stack ? ly2 : by2, y2 = by2;
    if (stack) { col1 = col2 = pd; al2 = "right"; }
    var lz = stack ? Math.round(Math.min(k(2), vz2 * 0.75)) : k(1.8);
    txt(t2, stack ? pd : col1, stack ? y1 + (rowH - lz * 1.25) / 2 : ly2, stack ? cwT * 0.5 : cwT, k(2.4), MUTEDR() + "text-align:" + (stack ? "left" : al2) + ";font-size:" + lz + "px;", "Druck");
    txt(t2, stack ? pd : col2, stack ? y2 + (vz2 * 1.2 - lz * 1.25) / 2 : ly2, stack ? cwT * 0.5 : cwT, k(2.4), MUTEDR() + "text-align:" + (stack ? "left" : al2) + ";font-size:" + lz + "px;", "Bremse");
    if (stack) ly2 -= k(0.6);
    var tz = Math.min(k(5.4), (ly2 - k(3.6)) * 0.8, tw * 0.28);
    tiles.push({ b: t2, pos: txt(t2, pd, k(1.1), tw - 2 * pd, k(2.4), MUTEDR() + "text-align:" + al + ";font-weight:bold;letter-spacing:0.04em;font-size:" + k(1.8) + "px;", ["VORNE LINKS", "VORNE RECHTS", "HINTEN LINKS", "HINTEN RECHTS"][j]),
      t: txt(t2, pd, k(3.6) + (ly2 - k(3.6) - tz * 1.2) / 2, tw - 2 * pd, tz * 1.2, "text-align:" + al + ";font-weight:bold;letter-spacing:-0.02em;font-size:" + Math.round(tz) + "px;"),
      p: txt(t2, col1, y1, cwT, vz2 * 1.2, DARK + "text-align:" + al2 + ";font-weight:bold;white-space:nowrap;font-size:" + vz2 + "px;"),
      br: txt(t2, col2, by2, cwT, vz2 * 1.2, DARK + "text-align:" + al2 + ";font-weight:bold;white-space:nowrap;font-size:" + vz2 + "px;") });
  });
  // --- Motor & Sprit
  var c3 = card(rC[0], rC[1], rC[2], rC[3]);
  txt(c3, P, P * 0.8, rC[2], k(2.2), CAP, "MOTOR & SPRIT");
  var fy = P + k(3.4), fuelT = txt(c3, P, fy, rC[2] * 0.5, k(3.6), DARK + "font-weight:bold;font-size:" + k(3) + "px;");
  var fuelS = txt(c3, rC[2] * 0.4, fy + k(0.8), rC[2] * 0.6 - P, k(2.4), MUTEDR() + "text-align:right;font-size:" + k(2.1) + "px;");
  var fbg = box(c3, P, fy + k(4.4), rC[2] - 2 * P, k(1.2), "border-radius:" + k(0.6) + "px;background:" + TRACK + ";overflow:hidden;"), fbar = box(fbg, 0, 0, 0, k(1.2), "background:#30d158;");
  var gy = fy + k(7.2), cols = 3, rows = 2, cw3 = (rC[2] - 2 * P) / cols, rh3 = Math.min(k(11), (rC[3] - gy - P) / rows), cells = [], vz = Math.min(k(3.2), rh3 * 0.34, cw3 / 6.6);
  for (var ci = 0; ci < cols * rows; ci++) {
    var x3 = P + (ci % cols) * cw3, y3 = gy + Math.floor(ci / cols) * rh3;
    if (ci % cols) box(c3, x3, y3 + k(0.8), 1, rh3 - k(1.6), "background:" + SEPC + ";");
    if (ci >= cols) box(c3, x3 + k(0.6), y3, cw3 - k(1.2), 1, "background:" + SEPC + ";");
    var ly = y3 + (rh3 - k(2.4) - vz * 1.2) / 2;
    cells.push({ l: txt(c3, x3 + k(1.2), ly, cw3 - k(2.4), k(2.2), MUTEDR() + "font-size:" + k(2) + "px;"), v: txt(c3, x3 + k(1.2), ly + k(2.4), cw3 - k(2.4), vz * 1.2, DARK + "font-weight:bold;font-size:" + Math.round(vz) + "px;") });
  }
  function press(psi) { return !(psi > 0) ? "–" : IMP ? Math.round(psi) + " psi" : uDec(psi * 0.0689476, 1) + " bar"; }
  refs.wp = [function (t) {
    var C = t && t.car; if (!C) return;
    set(spd, String(uSpd(C.speed))); set(gear, gearText(C.gear));
    var shift = C.shiftUp || C.limiter, gt = C.gear < 0 ? "#ff9f0a" : shift ? "#0a84ff" : "";
    if (gb.__c !== gt) { gb.__c = gt; gb.style.background = gt || TRACK; gear.style.color = gt ? "#fff" : INK; }
    var M = C.mode, mc = M && M.idx >= 0 ? modeColor(M.name, M.idx) : null;
    set(mode, M && M.name ? M.name : ""); if (mc && mode.__c !== mc) { mode.__c = mc; mode.style.color = mc; }
    [M && M.tc, M && M.abs, M && M.esc].forEach(function (v, i) { var o = chips[i], has = v != null && v >= 0; o.b.style.display = has ? "block" : "none"; if (has) set(o.v, v === 0 ? "Aus" : String(v)); });
    var rp = C.maxRpm > 0 ? Math.min(1, C.rpm / C.maxRpm) : 0, rk = Math.round(rp * SN) + (shift ? 100 : 0);
    if (segs.__k !== rk) { segs.__k = rk; for (var i = 0; i < SN; i++) { var on = i < Math.round(rp * SN); segs[i].style.background = !on ? TRACK : shift ? "#0a84ff" : i / SN >= 0.86 ? "#ff453a" : i / SN >= 0.7 ? "#ff9f0a" : "#30d158"; } }
    set(rpm, (C.rpm || 0).toLocaleString(LANG === "de" ? "de-DE" : "en-US") + " U/min");
    var T = t.tyres || [];
    for (var j = 0; j < 4; j++) {
      var y = T[j], o = tiles[j]; if (!y) continue;
      var col = tyreCol(y.tempC);
      set(o.t, y.tempC > 0 ? uTemp(y.tempC) + " " + U_T : "–"); if (o.t.__c !== col) { o.t.__c = col; o.t.style.color = col; wh[j].style.background = col; }
      set(o.p, press(y.pressure));
      // Bremse farbig wie die Reifen: kalt blau, Arbeitsbereich normal, heiss orange, sehr heiss rot
      set(o.br, y.brakeC > 0 ? uTemp(y.brakeC) + " " + U_T : "–");
      var bc = !(y.brakeC > 0) ? INK : y.brakeC < 150 ? "#0a84ff" : y.brakeC > 800 ? "#ff453a" : y.brakeC > 650 ? "#ff9f0a" : INK;
      if (o.br.__c !== bc) { o.br.__c = bc; o.br.style.color = bc; }
    }
    set(fuelT, C.fuel != null ? uDec(uVol(C.fuel), 1) + " " + U_VOL : "–");
    var fp = fuelFrac(t) || 0; fbar.style.width = Math.round(fp * (rC[2] - 2 * P)) + "px"; fbar.style.background = fp < 0.12 ? "#ff453a" : "#30d158";
    set(fuelS, C.fuelLaps > 0 && !keep.gmap ? "reicht für " + String(Math.round(C.fuelLaps * 10) / 10).replace(".", DEC) + " Runden" : C.rangeKm > 0 ? "Reichweite " + Math.round(uKm(C.rangeKm)) + " " + U_KM : "");
    var dm = C.damage || 0;
    var V = [["Wasser", C.waterC > 0 ? uTemp(C.waterC) + " " + U_T : "–"], ["Öl", C.oilC > 0 ? uTemp(C.oilC) + " " + U_T : "–"], ["Öldruck", C.oilBar > 0 ? (IMP ? Math.round(C.oilBar * 14.5038) + " psi" : uDec(C.oilBar, 1) + " bar") : "–"],
      ["Verbrauch Ø", C.lp100 > 0 ? (IMP ? uDec(235.215 / C.lp100, 1) + " mpg" : uDec(C.lp100, 1) + " l/100 km") : "–"], ["Gesamt", C.odoKm > 0 ? Math.round(uKm(C.odoKm)).toLocaleString(LANG === "de" ? "de-DE" : "en-US") + " " + U_KM : "–"],
      ["Schaden", dm > 0.5 ? "Schwer" : dm > 0.02 ? "Leicht" : "Keiner"]];
    V.forEach(function (v, i) { set(cells[i].l, v[0]); set(cells[i].v, v[1]); });
    var dc = dm > 0.5 ? "#ff453a" : dm > 0.02 ? "#ff9f0a" : ""; if (cells[5].v.__c !== dc) { cells[5].v.__c = dc; cells[5].v.style.color = dc || INK; }
  }];
}
// Fahrzeug-App mit Seiten wie im echten Auto (MBUX / AMG Performance): oben ein Umschalter,
// Uebersicht (Fahren, Reifen & Bremsen, Motor & Sprit), Reifen (innen/mitte/aussen, Sturz, Schmutz), Leistung (PS und
// Drehmoment als Rundinstrumente, Ladedruck, Abgas, Druecke), Elektronik (Stufen) und Service (Belaege, Scheiben, Profil).
var CAR_TABS = [["over", "Übersicht"], ["tyres", "Reifen"], ["power", "Leistung"], ["elec", "Elektronik"], ["service", "Service"]];
screens.car = function () {
  var tab = keep.carTab || "over", g = k(1.4), n = CAR_TABS.length;
  var segW = Math.min(SW - k(2), k(86)), segH = k(5), seg = box(scr, SX + (SW - segW) / 2, SY, segW, segH, "border-radius:" + k(2.5) + "px;" + GLASS), sw1 = (segW - k(1)) / n;
  var fz = Math.round(Math.min(k(1.9), sw1 / 6.2));
  CAR_TABS.forEach(function (o, i) {
    var on = tab === o[0], b = box(seg, k(0.5) + i * sw1, k(0.5), sw1, segH - k(1), "border-radius:" + k(2) + "px;" + (on ? "background:#0a84ff;" : ""));
    txt(b, 0, (segH - k(1) - fz * 1.25) / 2, sw1, fz * 1.25, (on ? WHITE : DARK) + "text-align:center;font-weight:bold;white-space:nowrap;font-size:" + fz + "px;", o[1]);
    if (!on) tap(b, function () { keep.carTab = o[0]; go("car"); });
  });
  var y = SY + segH + g, F = { over: carOverview, tyres: carTyres, power: carPower, elec: carElec, service: carService }[tab] || carOverview;
  F(SX, y, SW, SY + SH - y);
};
function MUTEDR() { return TH === "dark" ? "color:rgba(235,235,245,0.78);" : "color:rgba(0,0,0,0.66);"; }
function mutedC() { return MUTEDR().replace(/^color:|;$/g, ""); }
// mittlere Spalte der Elektronik-Zeilen: nach der Beschriftung bis vor die Wert-Spalte (k(10) breit)
function carBarArea(o) { var vw = k(10), x = o.x + k(1); return { x: x, w: Math.max(k(6), o.w - vw - k(2.5) - k(1)) }; }
function carSet(el, v) { if (el.__t !== v) { el.__t = v; el.textContent = tr(v); } }
function carCol(el, c) { if (el.__c !== c) { el.__c = c; el.style.color = c; } }
function carCap() { return MUTEDR() + "font-weight:bold;letter-spacing:0.06em;font-size:" + k(2) + "px;"; }
function carNum(v, n) { return (v < 0 ? "−" : "") + uDec(Math.abs(v), n); }
// Anteil 0..1 aus einem Spielwert: 0..1 direkt; groesser als 1 (z. B. Millimeter) im Verhaeltnis zum hoechsten gesehenen Wert
function carFrac(v, key) {
  if (!(v > 0)) return null;
  if (v <= 1.001) return v;
  keep.carMx = keep.carMx || {}; if (!(keep.carMx[key] >= v)) keep.carMx[key] = v;
  return v / keep.carMx[key];
}

// ---------------------------------------------------------------- Reifen: wie die Reifenansicht im Rennwagen-Display
function carTyres(X, Y, W, H) {
  var g = k(1.4), cw = (W - g) / 2, ch = (H - g) / 2, P = k(2), cards = [];
  ["VORNE LINKS", "VORNE RECHTS", "HINTEN LINKS", "HINTEN RECHTS"].forEach(function (nm, j) {
    var c = card(X + (j % 2) * (cw + g), Y + Math.floor(j / 2) * (ch + g), cw, ch), right = j % 2 === 1;
    txt(c, P, P * 0.8, cw - 2 * P, k(2.6), carCap(), nm);
    var tz = Math.max(k(3.2), Math.min(k(6), ch * 0.17, cw * 0.17)), ty = P * 0.8 + k(2.8);
    var t = txt(c, P, ty, cw * 0.6, tz * 1.2, "font-weight:bold;letter-spacing:-0.02em;line-height:1.15;font-size:" + Math.round(tz) + "px;");
    var pr = txt(c, cw * 0.4, ty + (tz * 1.2 - k(2.6)) / 2, cw * 0.6 - P, k(2.6), DARK + "text-align:right;font-weight:bold;font-size:" + k(2.4) + "px;");
    // Lauffläche von hinten gesehen: aussen liegt beim linken Rad links, beim rechten Rad rechts
    var sy = ty + tz * 1.2 + k(1), foot = k(5.6), sh = Math.max(k(4.2), Math.min(ch * 0.3, ch - sy - foot - k(3) - P)), gap = k(0.5), zw = (cw - 2 * P - 2 * gap) / 3;
    var order = right ? ["I", "M", "O"] : ["O", "M", "I"], zones = {};
    order.forEach(function (z, i) {
      var zb = box(c, P + i * (zw + gap), sy, zw, sh, "border-radius:" + (i === 0 ? k(1.4) + "px " + k(0.4) + "px " + k(0.4) + "px " + k(1.4) + "px" : i === 2 ? k(0.4) + "px " + k(1.4) + "px " + k(1.4) + "px " + k(0.4) + "px" : k(0.4) + "px") + ";background:" + TRACK + ";");
      var vz = Math.round(Math.min(k(3.4), zw / 3.6, sh * 0.3));
      zones[z] = { b: zb, v: txt(zb, 0, (sh - vz * 1.2) / 2, zw, vz * 1.2, "color:#fff;text-align:center;font-weight:bold;font-size:" + vz + "px;") };
      txt(c, P + i * (zw + gap), sy + sh + k(0.3), zw, k(2), MUTEDR() + "text-align:center;font-size:" + k(1.8) + "px;", { I: "innen", M: "Mitte", O: "außen" }[z]);
    });
    var hy = ch - P - k(2.4) - k(2.8);
    cards.push({ t: t, pr: pr, z: zones,
      hint: txt(c, P, hy, cw * 0.6 - P, k(2.4), "font-weight:bold;font-size:" + k(2.1) + "px;"),
      dirt: txt(c, cw * 0.4, hy, cw * 0.6 - P, k(2.4), "text-align:right;font-weight:600;font-size:" + k(2.1) + "px;"),
      cam: txt(c, P, ch - P - k(2.4), cw * 0.5 - P, k(2.4), MUTEDR() + "font-size:" + k(2) + "px;"),
      wear: txt(c, cw * 0.5, ch - P - k(2.4), cw * 0.5 - P, k(2.4), MUTEDR() + "text-align:right;font-size:" + k(2) + "px;") });
  });
  function press(psi) { return !(psi > 0) ? "–" : IMP ? Math.round(psi) + " psi" : uDec(psi * 0.0689476, 1) + " bar"; }
  refs.wp = [function (tt) {
    var T = (tt && tt.tyres) || [];
    for (var j = 0; j < 4; j++) {
      var y = T[j], o = cards[j]; if (!y) continue;
      var col = tyreCol(y.tempC);
      carSet(o.t, y.tempC > 0 ? uTemp(y.tempC) + " " + U_T : "–"); carCol(o.t, col);
      carSet(o.pr, press(y.pressure));
      ["I", "M", "O"].forEach(function (z) {
        var v = y["t" + z], zc = v > 0 ? tyreCol(v) : "";
        if (o.z[z].b.__c !== zc) { o.z[z].b.__c = zc; o.z[z].b.style.background = zc || TRACK; }
        carSet(o.z[z].v, v > 0 ? String(uTemp(v)) + "°" : "–"); carCol(o.z[z].v, zc ? "#fff" : mutedC());
      });
      // Sturz-Hinweis aus innen minus aussen (warm gefahren): 3 bis 12 Grad innen waermer passt
      var d = y.tI - y.tO, hot = y.tI > 45 && y.tO > 45, hs = !(y.tI > 0) ? ["", ""] : !hot ? ["Noch kalt", "#0a84ff"] : d > 12 ? ["Zu viel Sturz", "#ff9f0a"] : d < 3 ? ["Zu wenig Sturz", "#ff9f0a"] : ["Sturz passt", "#30d158"];
      carSet(o.hint, hs[0]); carCol(o.hint, hs[1] || INK);
      var dt = y.dirt > 1 ? y.dirt / 5 : y.dirt || 0, ds = dt > 0.3 ? ["Verschmutzt", "#ff9f0a"] : dt > 0.05 ? ["Leicht verschmutzt", mutedC()] : ["Sauber", mutedC()];
      carSet(o.dirt, ds[0]); carCol(o.dirt, ds[1]);
      carSet(o.cam, y.camber ? tr("Sturz") + " " + carNum(y.camber, 1) + "°" : "");
      var wr = y.wear > 1 ? y.wear / 100 : 1 - (y.wear || 0);
      carSet(o.wear, tr("Profil") + " " + Math.round(Math.max(0, Math.min(1, wr)) * 100) + " %");
    }
  }];
}

// ---------------------------------------------------------------- Leistung: wie AMG Performance (Rundinstrumente)
// Ring aus Segmenten (Gameface kennt kein SVG): 240 Grad, unten offen; Spitzenwert als heller Strich
function carGauge(parent, cx, cy, R, col, cap) {
  var N = 30, sw = Math.max(2, R * 0.075), sl = R * 0.2, segs = [];
  for (var i = 0; i < N; i++) {
    var a = -120 + i * 240 / (N - 1);
    segs.push(box(parent, cx - sw / 2, cy - R, sw, sl, "border-radius:" + Math.round(sw / 2) + "px;background:" + TRACK + ";transform-origin:" + (sw / 2) + "px " + R + "px;transform:rotate(" + a + "deg);"));
  }
  var vz = Math.round(R * 0.46);
  txt(parent, cx - R, cy - R * 0.62, 2 * R, k(2.2), MUTEDR() + "text-align:center;font-weight:bold;letter-spacing:0.06em;font-size:" + Math.round(Math.min(k(2), R * 0.13)) + "px;", cap);
  var v = txt(parent, cx - R, cy - vz * 0.62, 2 * R, vz * 1.2, DARK + "text-align:center;font-weight:bold;letter-spacing:-0.03em;line-height:1.1;font-size:" + vz + "px;");
  var u = txt(parent, cx - R, cy + vz * 0.62, 2 * R, k(2.4), MUTEDR() + "text-align:center;font-size:" + Math.round(Math.min(k(2.2), R * 0.15)) + "px;");
  var pk = txt(parent, cx - R, cy + R * 0.62, 2 * R, k(2.2), MUTEDR() + "text-align:center;font-size:" + Math.round(Math.min(k(1.9), R * 0.13)) + "px;");
  return { segs: segs, col: col, v: v, u: u, pk: pk, last: -1 };
}
function carGaugePaint(G, val, max, peak, unit, peakTxt) {
  var N = G.segs.length, on = max > 0 ? Math.round(Math.max(0, Math.min(1, val / max)) * N) : 0, pi = max > 0 && peak > 0 ? Math.min(N - 1, Math.round(peak / max * N) - 1) : -1, key = on * 100 + pi;
  if (G.last !== key) { G.last = key; for (var i = 0; i < N; i++) G.segs[i].style.background = i < on ? G.col : i === pi ? mutedC() : TRACK; }
  carSet(G.v, val > 0 ? String(Math.round(val)) : "0"); carSet(G.u, unit); carSet(G.pk, peakTxt);
}
function carPower(X, Y, W, H) {
  var g = k(1.4), wide = W > H * 1.1, P = k(2), ga, ta;
  if (wide) { var lw = Math.round(W * 0.6); ga = [X, Y, lw, H]; ta = [X + lw + g, Y, W - lw - g, H]; }
  else { var gh = Math.round(H * 0.5); ga = [X, Y, W, gh]; ta = [X, Y + gh + g, W, H - gh - g]; }
  var c = card(ga[0], ga[1], ga[2], ga[3]);
  txt(c, P, P * 0.8, ga[2] - 2 * P, k(2.6), carCap(), "MOTORLEISTUNG");
  // zwei Ringe nebeneinander mit Abstand: Radius aus halber Breite abzueglich Raender
  var top = P + k(3), R = Math.min((ga[2] / 2 - 2 * P) / 2, (ga[3] - top - P) / 2.05);
  var cy = top + (ga[3] - top - P) / 2 + R * 0.06;
  var gP = carGauge(c, ga[2] * 0.25 + P * 0.25, cy, R, "#ff453a", "LEISTUNG"), gT = carGauge(c, ga[2] * 0.75 - P * 0.25, cy, R, "#0a84ff", "DREHMOMENT");
  // Motorwerte als 2x2 Kacheln
  var t = card(ta[0], ta[1], ta[2], ta[3]);
  txt(t, P, P * 0.8, ta[2] - 2 * P, k(2.6), carCap(), "MOTOR");
  var gy = P + k(3.4), cw = (ta[2] - 2 * P) / 2, rh = (ta[3] - gy - P) / 2, vz = Math.min(k(3.6), rh * 0.3, cw / 5.4), cells = [];
  for (var i = 0; i < 4; i++) {
    var x = P + (i % 2) * cw, y = gy + Math.floor(i / 2) * rh;
    if (i % 2) box(t, x, y + k(0.8), 1, rh - k(1.6), "background:" + SEPC + ";");
    if (i >= 2) box(t, x + k(0.6), y, cw - k(1.2), 1, "background:" + SEPC + ";");
    var ly = y + (rh - k(2.4) - vz * 1.2 - k(2.2)) / 2;
    cells.push({ l: txt(t, x + k(1.2), ly, cw - k(2.4), k(2.2), MUTEDR() + "font-size:" + k(2) + "px;"),
      v: txt(t, x + k(1.2), ly + k(2.4), cw - k(2.4), vz * 1.2, DARK + "font-weight:bold;font-size:" + Math.round(vz) + "px;"),
      s: txt(t, x + k(1.2), ly + k(2.4) + vz * 1.2, cw - k(2.4), k(2.2), MUTEDR() + "font-size:" + k(1.9) + "px;") });
  }
  function nice(v, step) { return Math.max(step, Math.ceil(v / step) * step); }
  function bar(v) { return IMP ? Math.round(v * 14.5038) + " psi" : uDec(v, 1) + " bar"; }
  refs.wp = [function (tt) {
    var C = tt && tt.car; if (!C) return;
    // Spitzenwerte je Auto (neues Auto = neu messen); Skala = naechster runder Wert ueber dem Spitzenwert
    var id = (C.model || "") + "|" + (tt.session && tt.session.track || "");
    if (keep.carPk !== id) { keep.carPk = id; keep.pkHp = 0; keep.pkNm = 0; }
    var hp = IMP || LANG === "en" ? C.bhp || 0 : (C.bhp || 0) * 1.01387, nm = IMP ? (C.nm || 0) * 0.737562 : C.nm || 0;
    if (hp > keep.pkHp) keep.pkHp = hp; if (nm > keep.pkNm) keep.pkNm = nm;
    var uP = IMP || LANG === "en" ? "hp" : "PS", uT = IMP ? "lb-ft" : "Nm";
    carGaugePaint(gP, hp, nice(keep.pkHp * 1.1, 100), keep.pkHp, uP, keep.pkHp > 0 ? "max " + Math.round(keep.pkHp) + " " + uP : "");
    carGaugePaint(gT, nm, nice(keep.pkNm * 1.1, 100), keep.pkNm, uT, keep.pkNm > 0 ? "max " + Math.round(keep.pkNm) + " " + uT : "");
    var turbo = C.boostMax > 0 || C.boost > 0;
    var V = [["Ladedruck", turbo ? bar(Math.max(0, C.boost || 0)) : "–", turbo && C.boostMax > 0 ? tr("max") + " " + bar(C.boostMax) : turbo ? "" : tr("ohne Turbo")],
      ["Abgas", C.egtC > 0 ? uTemp(C.egtC) + " " + U_T : "–", ""],
      ["Wasserdruck", C.waterBar > 0 ? bar(C.waterBar) : "–", C.waterC > 0 ? uTemp(C.waterC) + " " + U_T : ""],
      ["Kraftstoffdruck", C.fuelBar > 0 ? bar(C.fuelBar) : "–", ""]];
    V.forEach(function (v, i) { carSet(cells[i].l, v[0]); carSet(cells[i].v, v[1]); carSet(cells[i].s, v[2]); });
    carCol(cells[1].v, C.egtC > 900 ? "#ff453a" : C.egtC > 800 ? "#ff9f0a" : INK);
  }];
}

// ---------------------------------------------------------------- Elektronik: Stufen wie im Lenkrad-Display
function carElec(X, Y, W, H) {
  var g = k(1.4), wide = W > H * 1.1, P = k(2), A, B;
  if (wide) { var hw = Math.round((W - g) / 2); A = [X, Y, hw, H]; B = [X + hw + g, Y, W - hw - g, H]; }
  else { var hh = Math.round((H - g) * 0.45); A = [X, Y, W, hh]; B = [X, Y + hh + g, W, H - hh - g]; }
  function list(r, cap, keys) {
    var c = card(r[0], r[1], r[2], r[3]), top = P + k(3), rh = Math.min(k(13), (r[3] - top - P) / keys.length), rows = [];
    txt(c, P, P * 0.8, r[2] - 2 * P, k(2.6), carCap(), cap);
    keys.forEach(function (kk, i) {
      var y = top + i * rh;
      if (i) box(c, P, y, r[2] - 2 * P, 1, "background:" + SEPC + ";");
      var cy = y + rh / 2, lw = (r[2] - 2 * P) * 0.4;
      rows.push({ k: kk, el: c, y: cy, x: P + lw, w: r[2] - 2 * P - lw,
        l: txt(c, P, cy - k(1.3), lw, k(2.6), DARK + "font-weight:600;font-size:" + k(2.3) + "px;", kk[1]),
        v: txt(c, r[2] - P - k(10), cy - k(1.4), k(10), k(2.8), DARK + "text-align:right;font-weight:bold;white-space:nowrap;font-size:" + k(2.3) + "px;"),
        pips: null, n: -1 });
    });
    return rows;
  }
  var rows = list(A, "FAHRHILFEN", [["tc", "Traktion (TC)"], ["abs", "ABS"], ["esc", "ESC"], ["map", "Motorkennfeld"]])
    .concat(list(B, "BREMSE & ANTRIEB", [["bb", "Bremsbalance"], ["ebb", "Motorbremse"], ["turbo", "Turbo"], ["diffP", "Sperre Last"], ["diffC", "Sperre Schub"]]));
  // Stufen als Punkte-Leiste rechts vor dem Wert (so viele Punkte wie Stufen)
  function pips(o, n) {
    if (o.n === n) return; o.n = n;
    if (o.pips) o.pips.forEach(function (p) { p.parentNode.removeChild(p); });
    o.pips = [];
    if (!(n > 0) || n > 16) return;
    // Leiste ueber die ganze mittlere Spalte, in jeder Zeile gleich lang; Stufen teilen sie gleichmaessig auf
    var A = carBarArea(o), gp = n > 10 ? k(0.35) : k(0.5), pw = (A.w - (n - 1) * gp) / n;
    for (var i = 0; i < n; i++) o.pips.push(box(o.el, A.x + i * (pw + gp), o.y - k(0.6), pw, k(1.2), "border-radius:" + k(0.6) + "px;background:" + TRACK + ";"));
  }
  refs.wp = [function (tt) {
    var C = tt && tt.car; if (!C) return;
    var E = C.elec || {}, M = C.mode || {};
    rows.forEach(function (o) {
      var key = o.k[0], v, mx, txtv, col = "#0a84ff";
      if (key === "bb") {
        var bb = E.bb > 1 ? E.bb / 100 : E.bb;
        pips(o, 0);
        if (!o.bar) {
          var A = carBarArea(o), bw = A.w;
          o.bar = box(o.el, A.x, o.y - k(0.6), bw, k(1.2), "border-radius:" + k(0.6) + "px;background:" + TRACK + ";overflow:hidden;");
          o.fr = box(o.bar, 0, 0, 0, k(1.2), "background:#0a84ff;"); o.bw = bw;
          box(o.el, A.x + bw / 2 - 1, o.y - k(1.2), 2, k(2.4), "background:" + mutedC() + ";"); // Mitte 50 %
          txt(o.el, o.x + o.w - k(10), o.y + k(1.3), k(10), k(2.2), MUTEDR() + "text-align:right;font-size:" + k(1.8) + "px;", "vorne");
        }
        o.fr.style.width = bb > 0 ? Math.round(bb * o.bw) + "px" : "0px";
        carSet(o.v, bb > 0 ? uDec(bb * 100, 1) + " %" : "–");
        return;
      }
      v = key === "tc" || key === "abs" || key === "esc" || key === "map" ? M[key] : E[key];
      mx = E[key + "Max"] || 0;
      pips(o, mx > 0 && mx <= 16 ? mx : 0);
      if (v == null || v < 0) txtv = "–";
      else if (mx <= 0 && !(v > 0)) txtv = "fest";
      else if ((key === "tc" || key === "abs" || key === "esc") && v === 0) txtv = "Aus";
      else txtv = (Math.round(v * 10) / 10 + "").replace(".", DEC) + (mx > 0 ? " / " + mx : "");
      carSet(o.v, txtv); carCol(o.v, txtv === "fest" || txtv === "–" ? mutedC() : INK);
      if (o.pips) for (var i = 0; i < o.pips.length; i++) { var on = i < Math.round(v); if (o.pips[i].__on !== on) { o.pips[i].__on = on; o.pips[i].style.background = on ? col : TRACK; } }
    });
  }];
}

// ---------------------------------------------------------------- Service: wie die Wartungsanzeige im Kombiinstrument
function carService(X, Y, W, H) {
  var g = k(1.4), wide = W > H * 1.1, P = k(2), sh = k(8.4), A, B;
  var head = card(X, Y, W, sh), y0 = Y + sh + g, h0 = H - sh - g;
  if (wide) { var hw = Math.round((W - g) / 2); A = [X, y0, hw, h0]; B = [X + hw + g, y0, W - hw - g, h0]; }
  else { var hh = Math.round((h0 - g) / 2); A = [X, y0, W, hh]; B = [X, y0 + hh + g, W, h0 - hh - g]; }
  // Kopf: Zustand insgesamt mit rundem Symbol (Haken bzw. Ausrufezeichen aus CSS)
  var bs = k(5.2), badge = box(head, P, (sh - bs) / 2, bs, bs, "border-radius:50%;background:#30d158;");
  var chk = box(badge, bs * 0.34, bs * 0.2, bs * 0.28, bs * 0.46, "box-sizing:border-box;border-right:" + Math.round(bs * 0.11) + "px solid #fff;border-bottom:" + Math.round(bs * 0.11) + "px solid #fff;transform:rotate(45deg);");
  var exc = txt(badge, 0, bs * 0.1, bs, bs * 0.8, "display:none;color:#fff;text-align:center;font-weight:800;font-size:" + Math.round(bs * 0.62) + "px;", "!");
  var hT = txt(head, P + bs + k(1.6), sh / 2 - k(2.9), W - bs - 3 * P, k(3), DARK + "font-weight:bold;font-size:" + k(2.4) + "px;");
  var hS = txt(head, P + bs + k(1.6), sh / 2 + k(0.3), W - bs - 3 * P, k(2.4), MUTEDR() + "font-size:" + k(2.1) + "px;");
  function list(r, cap, items) {
    var c = card(r[0], r[1], r[2], r[3]), top = P + k(3), rh = Math.min(k(14), (r[3] - top - P) / items.length), out = [];
    txt(c, P, P * 0.8, r[2] - 2 * P, k(2.6), carCap(), cap);
    items.forEach(function (it, i) {
      var y = top + i * rh, by = y + rh / 2 + k(0.9);
      if (i) box(c, P, y, r[2] - 2 * P, 1, "background:" + SEPC + ";");
      var bg = box(c, P, by, r[2] - 2 * P, k(1), "border-radius:" + k(0.5) + "px;background:" + TRACK + ";overflow:hidden;");
      out.push({ name: it[1], key: it[0],
        l: txt(c, P, by - k(3.3), (r[2] - 2 * P) * 0.6, k(2.6), DARK + "font-weight:600;font-size:" + k(2.3) + "px;", it[1]),
        v: txt(c, P + (r[2] - 2 * P) * 0.4, by - k(3.3), (r[2] - 2 * P) * 0.6, k(2.6), "text-align:right;font-weight:bold;font-size:" + k(2.3) + "px;"),
        bar: box(bg, 0, 0, 0, k(1), "border-radius:" + k(0.5) + "px;background:#30d158;"), bw: r[2] - 2 * P });
    });
    return out;
  }
  var rows = list(A, "BREMSEN", [["padF", "Bremsbeläge vorne"], ["padR", "Bremsbeläge hinten"], ["discF", "Bremsscheiben vorne"], ["discR", "Bremsscheiben hinten"]])
    .concat(list(B, "REIFEN & KAROSSERIE", [["tyreF", "Reifenprofil vorne"], ["tyreR", "Reifenprofil hinten"], ["body", "Karosserie"]]));
  function axle(T, f, a, b) { var x = f(T[a]), y = f(T[b]); return x == null && y == null ? null : Math.min(x == null ? 1 : x, y == null ? 1 : y); }
  refs.wp = [function (tt) {
    var T = (tt && tt.tyres) || [], C = (tt && tt.car) || {};
    if (T.length < 4) return;
    var pad = function (y) { return y ? carFrac(y.pad, "pad") : null; }, disc = function (y) { return y ? carFrac(y.disc, "disc") : null; };
    var prof = function (y) { if (!y || y.wear == null) return null; var w = y.wear > 1 ? y.wear / 100 : 1 - y.wear; return Math.max(0, Math.min(1, w)); };
    var V = { padF: axle(T, pad, 0, 1), padR: axle(T, pad, 2, 3), discF: axle(T, disc, 0, 1), discR: axle(T, disc, 2, 3), tyreF: axle(T, prof, 0, 1), tyreR: axle(T, prof, 2, 3),
      body: C.damage != null ? Math.max(0, 1 - (C.damage || 0)) : null };
    var worst = null;
    rows.forEach(function (o) {
      var f = V[o.key], col = f == null ? mutedC() : f < 0.2 ? "#ff453a" : f < 0.4 ? "#ff9f0a" : "#30d158";
      var s = f == null ? "keine Daten" : o.key === "body" ? (f > 0.98 ? "Keine Schäden" : f > 0.5 ? "Leichte Schäden" : "Schwere Schäden") : Math.round(f * 100) + " %";
      carSet(o.v, s); carCol(o.v, f == null ? mutedC() : col);
      o.bar.style.width = f == null ? "0px" : Math.round(f * o.bw) + "px"; if (o.bar.__c !== col) { o.bar.__c = col; o.bar.style.background = col; }
      if (f != null && (o.key === "body" ? f <= 0.98 : f < 0.4) && (!worst || f < worst.f)) worst = { f: f, n: o.name, body: o.key === "body" };
    });
    var hc = !worst ? "#30d158" : worst.f < 0.2 || worst.body && worst.f <= 0.5 ? "#ff453a" : "#ff9f0a";
    if (badge.__c !== hc) { badge.__c = hc; badge.style.background = hc; chk.style.display = worst ? "none" : "block"; exc.style.display = worst ? "block" : "none"; }
    carSet(hT, !worst ? "Alles in Ordnung" : worst.body ? "Schaden am Fahrzeug" : worst.f < 0.2 ? "Service jetzt fällig" : "Service bald fällig");
    carSet(hS, !worst ? "Bremsen, Reifen und Karosserie ohne Befund" : worst.body ? "Boxenstopp zur Reparatur empfohlen" : tr(worst.n) + " " + tr(worst.f < 0.2 ? "wechseln" : "bald wechseln"));
  }];
}
// Runden: grosse laufende Zeit oben, darunter die Liste (sehr breit: nebeneinander)
screens.laps = function () {
  // links Rundenzeit mit Fortschrittsbalken (Sektorgrenzen) und darunter drei Sektor-Kacheln; rechts die Zeiten-Liste
  var g = k(1.2), rows = [["last", "Letzte Runde"], ["best", "Beste Runde"], ["ideal", "Ideal (Bestsektoren)"], ["pred", "Prognose"], ["lap", "Runde"], ["pos", "Position"]];
  var cx, cy, cw, ch, sx, sy, sw, sh, lx, ly, lw, lh;
  if (WIDE) { cw = Math.round(SW * 0.52); cx = SX; cy = SY; ch = Math.round(SH * 0.5); sx = SX; sy = SY + ch + g; sw = cw; sh = SH - ch - g; lx = SX + cw + g; ly = SY; lw = SW - cw - g; lh = SH; }
  else { cw = SW; ch = Math.round(SH * (PORT ? 0.24 : 0.3)); cx = SX; cy = SY; sx = SX; sy = SY + ch + g; sw = SW; sh = Math.round(SH * (PORT ? 0.17 : 0.22)); lx = SX; ly = sy + sh + g; lw = SW; lh = SH - ch - sh - 2 * g; }
  var c = card(cx, cy, cw, ch);
  refs.track = txt(c, k(2.4), k(1.6), cw * 0.62 - k(2.4), k(1.7), MUTED + "font-weight:bold;");
  refs.lapInv = txt(c, cw * 0.62, k(1.6), cw * 0.38 - k(2.4), k(1.7), "color:#ff453a;text-align:right;font-weight:bold;");
  var big = Math.min(ch * 0.36, cw * 0.15);
  refs.lapCur = txt(c, 0, ch * 0.2, cw, big, DARK + "text-align:center;font-weight:bold;");
  refs.lapDelta = txt(c, 0, ch * 0.2 + big * 1.15, cw, k(3), "text-align:center;font-weight:bold;");
  // Fortschritt auf der Runde, Striche an den Sektorgrenzen
  var bx = k(2.4), bw = cw - 2 * bx, by = ch - k(2.6), bh = Math.max(3, Math.round(k(0.7)));
  box(c, bx, by, bw, bh, "border-radius:" + bh + "px;background:" + SEPC + ";");
  refs.lapBar = box(c, bx, by, 0, bh, "border-radius:" + bh + "px;background:#ff9f0a;");
  refs.lapBarW = bw;
  var B = secBounds();
  for (var bi = 0; bi < 2; bi++) box(c, bx + bw * B[bi] - 1, by - bh, 2, bh * 3, "background:" + (TH === "dark" ? "rgba(255,255,255,0.55)" : "rgba(0,0,0,0.35)") + ";");
  // drei Sektor-Kacheln
  var sg = g, tw = (sw - 2 * sg) / 3;
  refs.secs = [];
  for (var i = 0; i < 3; i++) {
    var tb = box(scr, sx + i * (tw + sg), sy, tw, sh, "border-radius:" + k(2.6) + "px;background:" + TRACK + ";transition:background 0.25s;");
    var fs = Math.min(k(3.6), tw / 5.2, sh * 0.3);
    txt(tb, k(1.6), k(1.2), tw - k(3.2), k(2.2), "color:rgba(255,255,255,0.85);font-weight:bold;font-size:" + k(1.8) + "px;", "S" + (i + 1));
    refs.secs.push({ b: tb,
      t: txt(tb, 0, sh * 0.36, tw, fs * 1.2, "color:#fff;text-align:center;font-weight:bold;font-size:" + Math.round(fs) + "px;"),
      d: txt(tb, 0, sh * 0.36 + fs * 1.3, tw, k(2.4), "color:rgba(255,255,255,0.85);text-align:center;font-weight:bold;font-size:" + Math.round(Math.min(k(2), fs * 0.6)) + "px;"),
      bst: txt(tb, k(1.6), k(1.2), tw - k(3.2), k(2.2), "color:rgba(255,255,255,0.7);text-align:right;font-size:" + k(1.6) + "px;") });
  }
  var l = card(lx, ly, lw, lh), rh = (lh - k(2)) / rows.length;
  rows.forEach(function (r, i) {
    var y = k(1) + i * rh;
    if (i) box(l, k(2.4), y, lw - k(4.8), 1, "background:" + SEPC + ";");
    txt(l, k(2.4), y + (rh - k(2.6)) / 2, lw * 0.55, k(2.1), MUTED, r[1]);
    refs[r[0]] = txt(l, lw * 0.4, y + (rh - k(3.2)) / 2, lw * 0.6 - k(2.4), k(2.6), DARK + "text-align:right;font-weight:bold;");
  });
};
function paintSectors(L) {
  var S = keep.sec || {}, i;
  if (refs.lapBar) refs.lapBar.style.width = Math.round(refs.lapBarW * Math.max(0, Math.min(1, (L && L.npos) || 0))) + "px";
  if (refs.lapInv) refs.lapInv.textContent = tr(S.inv ? "Runde ungültig" : "");
  for (i = 0; i < 3; i++) {
    var R = refs.secs[i], v = S.cur && S.cur[i] != null ? S.cur[i] : null, run = v == null && i === (S.idx || 0) && L && L.current > 0 && S.start != null;
    var shown = v != null ? v : run ? L.current - (S.start || 0) : S.last ? S.last[i] : null;
    var col = v != null ? secColor(S, i, v) : run ? (S.inv ? "#8e8e93" : "#0a84ff") : null;
    R.b.style.background = col || TRACK;
    R.t.style.color = col === "#ffd60a" ? "#1c1c1e" : "#fff"; R.d.style.color = col === "#ffd60a" ? "rgba(28,28,30,0.75)" : "rgba(255,255,255,0.85)";
    R.bst.style.color = R.d.style.color;
    R.t.style.opacity = v != null || run ? "1" : "0.55";
    R.t.textContent = tr(secTime(shown));
    var ref = S.best && S.best[i] != null ? S.best[i] : null;
    R.bst.textContent = tr(ref != null ? "Beste " + secTime(ref) : "");
    R.d.textContent = tr(v != null && ref != null && v !== ref ? delta(v - ref) : v != null && ref != null ? "Bestzeit" : run ? "läuft" : S.last && S.last[i] != null ? "letzte Runde" : "");
  }
  var ideal = S.best && S.best[0] != null && S.best[1] != null && S.best[2] != null ? S.best[0] + S.best[1] + S.best[2] : 0;
  if (refs.ideal) refs.ideal.textContent = tr(ideal ? lapTime(ideal) : "–");
}
// Display aus wie CabPlay-Standby: dunkler Hintergrund, links Analoguhr, rechts Tankring mit Prozent
// Kalender wie CarPlay: grosses Datum oben, Termine als Pillen (Symbol, Titel, Uhrzeit/Ganztaegig);
// der naechste Termin ist hervorgehoben. Danach Morgen/Uebermorgen, soweit Platz ist.
var WD2 = ["So.", "Mo.", "Di.", "Mi.", "Do.", "Fr.", "Sa."], MO2 = ["Jan.", "Feb.", "März", "Apr.", "Mai", "Juni", "Juli", "Aug.", "Sep.", "Okt.", "Nov.", "Dez."];
// Fuenfzackiger Stern aus fuenf Dreiecken (CSS-Rahmen) und einem Kreis in der Mitte: die Schrift im Spiel hat kein ★/☆
function starShape(parent, x, y, S, col) {
  var c = box(parent, x, y, S, S, ""), R = S / 2, ri = R * 0.4, b = ri * Math.sin(Math.PI / 5), d = ri * Math.cos(Math.PI / 5), h = R - d;
  box(c, R - ri, R - ri, ri * 2, ri * 2, "border-radius:50%;background:" + col + ";");
  for (var i = 0; i < 5; i++)
    box(c, R - b, 0, 0, 0, "border-style:solid;border-color:transparent;border-bottom-color:" + col + ";border-width:0 " + b + "px " + h + "px " + b + "px;" +
      "transform-origin:" + b + "px " + R + "px;transform:rotate(" + i * 72 + "deg);");
  return c;
}
function calGlyph(parent, x, y, s, kind, hi) {
  var bg = kind === "event" ? (hi ? "rgba(0,0,0,0.14)" : "linear-gradient(180deg,#5ee07a,#28b84c)") : kind === "holiday" ? "linear-gradient(180deg,#ff6961,#ff3b30)" : "linear-gradient(180deg,#e08cf2,#bf5af2)";
  var c = box(parent, x, y, s, s, "border-radius:50%;background:" + bg + ";");
  var col = hi && kind === "event" ? "#1c1c1e" : "#fff";
  if (kind === "event") {
    var g = box(c, s * 0.27, s * 0.28, s * 0.46, s * 0.44, "box-sizing:border-box;border:" + Math.max(1, Math.round(s * 0.06)) + "px solid " + col + ";border-radius:" + Math.round(s * 0.08) + "px;");
    box(g, 0, 0, s * 0.46, s * 0.1, "background:" + col + ";");
    for (var i = 0; i < 6; i++) box(g, s * 0.06 + (i % 3) * s * 0.11, s * 0.17 + Math.floor(i / 3) * s * 0.1, s * 0.06, s * 0.06, "background:" + col + ";");
  } else {
    // Stern aus zwei Dreiecken
    var t = s * 0.5, h2 = t * 0.87, ox = (s - t) / 2, oy = (s - h2) / 2 - s * 0.04;
    box(c, ox, oy, 0, 0, "border-style:solid;border-color:transparent;border-bottom-color:" + col + ";border-width:0 " + Math.round(t / 2) + "px " + Math.round(h2) + "px " + Math.round(t / 2) + "px;");
    box(c, ox, oy + h2 * 0.33, 0, 0, "border-style:solid;border-color:transparent;border-top-color:" + col + ";border-width:" + Math.round(h2) + "px " + Math.round(t / 2) + "px 0 " + Math.round(t / 2) + "px;");
  }
}
screens.cal = function () {
  // Querformat wie CabPlay/CarPlay: links eine Tageskarte (Wochentag rot, grosse Uhr, Datum), rechts "Als Naechstes"
  var wide = SW > SH * 1.25, LW = wide ? Math.min(SW * 0.32, k(52)) : 0, CX = SX + (wide ? LW + k(2) : 0), CW = SW - (wide ? LW + k(2) : 0);
  if (wide) {
    var dn = new Date(), lc = box(scr, SX, SY + k(1.4), LW, SH - k(2.4), "border-radius:" + k(3.4) + "px;" + GLASS);
    var WDL = ["SONNTAG", "MONTAG", "DIENSTAG", "MITTWOCH", "DONNERSTAG", "FREITAG", "SAMSTAG"], MOL = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
    var ch = Math.min(k(13), LW * 0.3), cy = (SH - k(2.4)) / 2 - ch * 0.75;
    txt(lc, 0, cy - k(4.4), LW, k(3.2), "color:#ff453a;text-align:center;font-weight:bold;letter-spacing:" + k(0.15) + "px;font-size:" + k(2.5) + "px;", WDL[dn.getDay()]);
    refs.calClock = txt(lc, 0, cy, LW, ch * 1.2, DARK + "text-align:center;font-weight:200;letter-spacing:-" + k(0.2) + "px;font-size:" + Math.round(ch) + "px;");
    txt(lc, 0, cy + ch * 1.3, LW, k(3), MUTED + "text-align:center;font-size:" + k(2.4) + "px;", dn.getDate() + ". " + MOL[dn.getMonth()] + " " + dn.getFullYear());
  }
  var C = keep.cal, now = new Date(), nowT = now.getTime();
  var d0 = C && C.days && C.days[0] ? new Date(C.days[0].date) : now;
  var hs = Math.min(k(5.4), CW * 0.08), y = SY + k(1.4);
  txt(scr, CX + k(2), y, CW - k(4), hs * 1.25, DARK + "font-weight:bold;font-size:" + Math.round(hs) + "px;", wide ? "Als Nächstes" : WD2[d0.getDay()] + " " + d0.getDate() + ". " + MO2[d0.getMonth()]);
  // rechts oben: naechster Termin als Countdown (wie CarPlay "in 25 Min.")
  refs.calNext = txt(scr, CX + CW * 0.45, y + hs * 0.3, CW * 0.55 - k(2), k(3), MUTED + "text-align:right;font-size:" + k(2.4) + "px;");
  y += hs * 1.4 + k(1);
  var RH = k(8.4), RH2 = k(10.2), gap = k(1.2), bottom = SY + SH - k(1), hiDone = false;
  refs.calCd = [];
  function rowEv(e, today) {
    var hi = false, past = today && e.at && (e.until || e.at + 3600000) < nowT;
    if (today && !hiDone && !past && (e.allDay || e.at)) { hi = true; hiDone = true; }
    var h = e.loc ? RH2 : RH;
    var r = box(scr, CX, y, CW, h, "border-radius:" + Math.round(Math.min(h, RH) / 2) + "px;" + (hi ? "background:#34d399;box-shadow:0 " + k(0.6) + "px " + k(1.8) + "px rgba(0,0,0,0.2);" : GLASS) + (past ? "opacity:0.5;" : ""));
    var gs = RH - k(3), tw = Math.min(CW * 0.35, k(26)), tx = k(1.6) + gs + k(1.6);
    calGlyph(r, k(1.6), (h - gs) / 2, gs, e.kind, hi);
    var ink = hi ? "color:#1c1c1e;" : DARK, sub = "color:" + (hi ? "rgba(28,28,30,0.75)" : TH === "dark" ? "rgba(235,235,245,0.64)" : "rgba(0,0,0,0.6)") + ";";
    var ty = e.loc ? k(1.6) : (h - k(4)) / 2;
    txt(r, tx, ty, CW - tx - tw - k(3), k(3.4), ink + "font-weight:bold;font-size:" + k(3.1) + "px;", e.title);
    if (e.loc) txt(r, tx, ty + k(3.9), CW - tx - tw - k(3), k(2.8), sub + "font-size:" + k(2.3) + "px;", e.loc);
    // rechts: Uhrzeit, darunter (nur heute) der Countdown
    txt(r, CW - tw - k(2.6), e.at && today ? h / 2 - k(3.1) : (h - k(3.4)) / 2, tw, k(2.8), sub + "text-align:right;font-size:" + k(2.6) + "px;", e.time);
    if (e.at && today) refs.calCd.push({ el: txt(r, CW - tw - k(2.6), h / 2 + k(0.2), tw, k(2.8), ink + "text-align:right;font-weight:bold;font-size:" + k(2.4) + "px;"), at: e.at, until: e.until });
    y += h + gap;
  }
  var days = (C && C.days) || [{ date: nowT, events: [] }], shown = 0, cut = false;
  for (var di = 0; di < days.length; di++) {
    var evs = days[di].events || [];
    if (di > 0) {
      if (!evs.length) continue;
      // Tag mit Ueberschrift nur, wenn auch sein erster Termin noch passt (sonst Ueberschrift ohne Zeile)
      if (y + k(3.8) + (evs[0].loc ? RH2 : RH) > bottom) { cut = true; continue; }
      var dd = new Date(days[di].date);
      txt(scr, CX + k(2), y + k(0.6), CW, k(2.4), MUTED + "font-weight:bold;font-size:" + k(2.1) + "px;",
        (di === 1 ? "MORGEN" : WD2[dd.getDay()].replace(".", "").toUpperCase() + " " + dd.getDate() + ". " + MO2[dd.getMonth()].toUpperCase()));
      y += k(3.8);
    }
    if (di === 0 && !evs.length) { rowEv({ title: "Heute keine Termine", time: "", kind: "event" }, false); continue; }
    for (var ei = 0; ei < evs.length; ei++) { if (y + (evs[ei].loc ? RH2 : RH) > bottom) { cut = true; break; } rowEv(evs[ei], di === 0); if (di > 0) shown++; }
  }
  if (C && !shown && !cut && y + k(4) < bottom) {
    txt(scr, CX + k(2), y + k(1), CW - k(4), k(3), MUTED + "font-size:" + k(2.3) + "px;", "Keine weiteren Termine in den nächsten 7 Tagen");
    y += k(4);
  }
  if (C && !C.files && y + k(3) < bottom)
    txt(scr, CX + k(2), Math.max(y, bottom - k(3)), CW - k(4), k(2.4), MUTED + "font-size:" + k(1.8) + "px;",
      "Eigene Termine: .ics-Datei (Google, Outlook, Apple) nach Dokumente\\CorsaPlay\\kalender");
  calTick();
};
// Countdown aktualisieren ("in 25 Min.", "noch 40 Min.", "vorbei") und oben den naechsten Termin nennen
function calTick() {
  if (refs.calClock) { var dc = new Date(), ct = dc.getHours() + ":" + ("0" + dc.getMinutes()).slice(-2); if (refs.calClock.textContent !== ct) refs.calClock.textContent = tr(ct); }
  if (!refs.calCd) return;
  var n = Date.now(), next = null;
  refs.calCd.forEach(function (c) {
    var m = Math.round((c.at - n) / 60000), end = c.until || c.at + 3600000, t;
    if (m > 0) { t = m >= 60 ? "in " + Math.floor(m / 60) + " Std." + (m % 60 ? " " + (m % 60) + " Min." : "") : "in " + m + " Min."; if (!next || c.at < next.at) next = { at: c.at, t: t }; }
    else if (n < end) { var r = Math.round((end - n) / 60000); t = r > 1 ? "noch " + r + " Min." : "jetzt"; }
    else t = "vorbei";
    if (c.el.textContent !== t) c.el.textContent = tr(t);
  });
  if (refs.calNext) refs.calNext.textContent = tr(next ? "Nächster Termin " + next.t : "");
}
// Widget-Seite wie CarPlay (iOS 26) / CabPlay: zwei Widgets ohne Rahmen nebeneinander (hochkant untereinander), Inhalt waehlbar
// in der HUD-Leiste: Uhr, Tank, Runde & Sektoren, Termine, Jetzt laeuft
// Bordcomputer wie im Auto (z. B. MBUX "Fahrtdaten"): oben umschalten "Seit Start" / "Seit Reset", darunter sechs Kacheln
// (Strecke, Fahrzeit, Ø Tempo, Ø Verbrauch, Hoechsttempo, Reichweite). Der Server zaehlt mit (app/trip.js), damit alle Displays
// dasselbe zeigen; "Seit Reset" bleibt ueber Neustarts und laesst sich hier zuruecksetzen (fragt vorher nach).
function tripDur(sec) { sec = Math.round(sec || 0); var h = Math.floor(sec / 3600), m = Math.floor(sec / 60) % 60; return h ? h + " h " + ("0" + m).slice(-2) + " min" : m ? m + " min" : sec + " s"; }
function tripVals(T, C) {
  // Ø Verbrauch: selbst gemessen (ab 0,5 km), sonst der Schnitt aus dem Spiel
  var km = T ? T.km : 0, hrs = T ? T.s / 3600 : 0, lp = T && km > 0.5 && T.fuel > 0 ? T.fuel / km * 100 : C && C.lp100 > 0 ? C.lp100 : 0;
  return [
    ["Fahrstrecke", uDec(uKm(km), km < 100 ? 1 : 0), U_KM, "route", "blue"],
    ["Fahrzeit", tripDur(T && T.s), "", "update", "indigo"],
    ["Ø Tempo", hrs > 0.003 ? String(uSpd(km / hrs)) : "–", U_SPD, "ultra", "green"],
    ["Ø Verbrauch", lp > 0 ? (IMP ? uDec(235.215 / lp, 1) : uDec(lp, 1)) : "–", IMP ? "mpg" : "l/100 km", "warning", "orange"],
    ["Höchsttempo", T && T.max > 0 ? String(uSpd(T.max)) : "–", U_SPD, "flag", "red"],
    ["Reichweite", C && C.rangeKm > 0 ? String(Math.round(uKm(C.rangeKm))) : "–", U_KM, "car", "teal"]
  ];
}
screens.trip = function () {
  var tab = keep.tripTab === "reset" ? "reset" : "start", g = k(1.4), y = SY, wide = SW > SH * 1.1;
  // Umschalter wie iOS (Segmented Control)
  var segW = Math.min(SW * 0.6, k(52)), segH = k(5), sx = SX + (SW - segW) / 2, seg = box(scr, sx, y, segW, segH, "border-radius:" + k(2.5) + "px;" + GLASS);
  [["start", "Seit Start"], ["reset", "Seit Reset"]].forEach(function (o, i) {
    var on = tab === o[0], b = box(seg, k(0.5) + i * (segW - k(1)) / 2, k(0.5), (segW - k(1)) / 2, segH - k(1), "border-radius:" + k(2) + "px;" + (on ? "background:#0a84ff;" : ""));
    txt(b, 0, (segH - k(1) - k(2.4)) / 2, (segW - k(1)) / 2, k(2.4), (on ? WHITE : DARK) + "text-align:center;font-weight:bold;font-size:" + k(1.9) + "px;", o[1]);
    if (!on) tap(b, function () { keep.tripTab = o[0]; go("trip"); });
  });
  y += segH + g;
  var foot = k(5.2), H = SY + SH - foot - y, statH = Math.min(k(15), H * 0.26), r1, r2, r3;
  // Aufteilung: breit = oben Verbrauch | Diagramm nebeneinander, unten die Fahrdaten; hoch = alles untereinander
  if (wide) { var hw = Math.round(SW * 0.42); r1 = [SX, y, hw, H - statH - g]; r2 = [SX + hw + g, y, SW - hw - g, H - statH - g]; }
  else { var bg0 = Math.min(k(9.5), (H - statH - 2 * g) * 0.48 * 0.3, SW / 2 * 0.26), hh = Math.round(Math.min((H - statH - 2 * g) * 0.48, k(2.2) * 2 + k(2.8) + bg0 * 1.18 + k(8.6))); r1 = [SX, y, SW, hh]; r2 = [SX, y + hh + g, SW, H - statH - 2 * g - hh]; }
  r3 = [SX, y + H - statH, SW, statH];
  var CAP = MUTED + "font-weight:bold;letter-spacing:0.06em;font-size:" + k(1.7) + "px;";
  // 1) Verbrauch und Reichweite mit Tankanzeige (wie im Kombiinstrument)
  var c1 = card(r1[0], r1[1], r1[2], r1[3]), P = k(2.2), half = wide ? r1[2] : r1[2] / 2, big = wide ? Math.max(k(4), Math.min(k(9.5), (r1[3] - k(28)) / 2.4, half * 0.26)) : bg0;
  function block(x, yy, w, cap) {
    txt(c1, x, yy, w, k(2.2), CAP, cap);
    var v = txt(c1, x, yy + k(2.8), w, big * 1.2, DARK + "font-weight:bold;letter-spacing:-0.03em;font-size:" + Math.round(big) + "px;");
    var u = txt(c1, x, yy + k(2.8) + big * 1.18, w, k(2.4), MUTED + "font-size:" + k(1.9) + "px;");
    return { v: v, u: u };
  }
  // aktueller Verbrauch gut lesbar: eigene Pille, fett; gruen = sparsamer als der Schnitt, orange = mehr
  function curPill(x, yy, w0) {
    var pw = Math.min(w0, k(32)), pb = box(c1, x, yy, pw, k(4.2), "border-radius:" + k(2.1) + "px;background:" + TRACK + ";");
    var pt = txt(pb, k(1.6), k(0.85), pw - k(3.2), k(2.6), DARK + "font-weight:bold;font-size:" + k(2.3) + "px;");
    pt.__pill = pb; return pt;
  }
  var y1 = P, cons, range;
  if (wide) {
    cons = block(P, y1, half - 2 * P, "Ø VERBRAUCH");
    var cur = curPill(P, y1 + k(2.8) + big * 1.18 + k(3), half - 2 * P);
    var y2 = y1 + k(2.8) + big * 1.18 + k(9.4);
    box(c1, P, y2 - k(1.2), half - 2 * P, 1, "background:" + SEPC + ";");
    range = block(P, y2, half - 2 * P, "REICHWEITE");
    var gy = y2 + k(2.8) + big * 1.18 + k(3.4);
  } else {
    cons = block(P, y1, half - 2 * P, "Ø VERBRAUCH");
    var cur = curPill(P, y1 + k(2.8) + big * 1.18 + k(3), half - 2 * P);
    box(c1, half, P, 1, r1[3] - 2 * P, "background:" + SEPC + ";");
    range = block(half + P, y1, half - 2 * P, "REICHWEITE");
    var gy = y1 + k(2.8) + big * 1.18 + k(3.4);
  }
  // Tankanzeige: 10 Segmente zwischen E und F, rot unter 12 %
  var gx = wide ? P : half + P, gw = half - 2 * P - k(5), segs = [], sgw = (gw - 9 * k(0.5)) / 10;
  txt(c1, gx, gy - k(0.3), k(2), k(2), MUTED + "font-weight:bold;font-size:" + k(1.6) + "px;", "E");
  for (var si = 0; si < 10; si++) segs.push(box(c1, gx + k(2.4) + si * (sgw + k(0.5)), gy, sgw, k(1.6), "border-radius:" + k(0.4) + "px;background:" + TRACK + ";"));
  txt(c1, gx + k(2.4) + gw + k(0.4), gy - k(0.3), k(2), k(2), MUTED + "font-weight:bold;font-size:" + k(1.6) + "px;", "F");
  var tank = txt(c1, gx, gy + k(2.4), half - 2 * P, k(2.4), MUTED + "font-size:" + k(1.8) + "px;");
  // 2) Verbrauchsdiagramm: letzte 30 Minuten, Balken je Minute, Linie fuer den Schnitt
  var c2 = card(r2[0], r2[1], r2[2], r2[3]);
  txt(c2, P, P, r2[2] - 2 * P, k(2.2), CAP, IMP ? "VERBRAUCH · LETZTE 19 MI" : "VERBRAUCH · LETZTE 30 KM");
  var ax = k(6), cx0 = P, cy0 = P + k(4), cw2 = r2[2] - 2 * P - ax, ch2 = r2[3] - cy0 - P - k(2.6), N = 30, bw = cw2 / N;
  var scaleTxt = [];
  for (var gl = 0; gl < 3; gl++) {
    box(c2, cx0, cy0 + ch2 * gl / 2, cw2, 1, "background:" + SEPC + ";");
    scaleTxt.push(txt(c2, cx0 + cw2 + k(0.8), cy0 + ch2 * gl / 2 - k(1.1), ax - k(0.8), k(2), MUTED + "font-size:" + k(1.5) + "px;"));
  }
  var bars = [];
  for (var bi = 0; bi < N; bi++) bars.push(box(c2, cx0 + bi * bw + bw * 0.15, cy0 + ch2, bw * 0.7, 0, "border-radius:" + Math.round(Math.min(bw * 0.25, k(0.5))) + "px " + Math.round(Math.min(bw * 0.25, k(0.5))) + "px 0 0;background:#0a84ff;"));
  var avgL = box(c2, cx0, cy0, cw2, Math.max(1, Math.round(k(0.25))), "background:#ff9f0a;display:none;");
  var avgT = txt(c2, cx0, cy0, k(14), k(2), "color:#ff9f0a;font-weight:bold;font-size:" + k(1.5) + "px;display:none;");
  txt(c2, cx0, cy0 + ch2 + k(0.6), cw2 / 2, k(2), MUTED + "font-size:" + k(1.5) + "px;", IMP ? "−19 mi" : "−30 km");
  txt(c2, cx0 + cw2 / 2, cy0 + ch2 + k(0.6), cw2 / 2, k(2), MUTED + "text-align:right;font-size:" + k(1.5) + "px;", "jetzt");
  // 3) Fahrdaten: Strecke, Fahrzeit, Ø Tempo, Hoechsttempo
  var c3 = card(r3[0], r3[1], r3[2], r3[3]), sc = 4, sw3 = r3[2] / sc, stats = [];
  for (var s3 = 0; s3 < sc; s3++) {
    if (s3) box(c3, s3 * sw3, P, 1, r3[3] - 2 * P, "background:" + SEPC + ";");
    var lab = txt(c3, s3 * sw3 + k(1.4), P * 0.8, sw3 - k(2.8), k(2.2), CAP + "text-align:center;"), vsz = Math.min(k(5), r3[3] * 0.3, sw3 * 0.16);
    stats.push({ l: lab, v: txt(c3, s3 * sw3, r3[3] / 2 - vsz * 0.55, sw3, vsz * 1.2, DARK + "text-align:center;font-weight:bold;font-size:" + Math.round(vsz) + "px;"),
      u: txt(c3, s3 * sw3, r3[3] / 2 + vsz * 0.7, sw3, k(2.2), MUTED + "text-align:center;font-size:" + k(1.7) + "px;") });
  }
  // unten: seit wann, und beim Reset der Knopf (zweimal tippen = sicher)
  var fy = SY + SH - foot, since = txt(scr, SX + k(1), fy + (foot - k(2.4)) / 2 + k(0.4), SW * 0.6, k(2.4), MUTED + "font-size:" + k(1.8) + "px;"), rb = null, rbt = null;
  if (tab === "reset") {
    var rw = k(20);
    rb = box(scr, SX + SW - rw, fy + (foot - k(4.4)) / 2 + k(0.4), rw, k(4.4), "border-radius:" + k(2.2) + "px;" + GLASS);
    rbt = txt(rb, 0, k(1.05), rw, k(2.4), "color:#ff3b30;text-align:center;font-weight:bold;font-size:" + k(1.9) + "px;", "Zurücksetzen");
    tap(rb, function () {
      if (!rb.__arm) { rb.__arm = Date.now(); rbt.textContent = tr("Nochmal tippen"); setTimeout(function () { if (rb.__arm) { rb.__arm = 0; rbt.textContent = tr("Zurücksetzen"); } }, 3000); return; }
      rb.__arm = 0; rbt.textContent = tr("Zurücksetzen"); API.send({ t: "trip-reset" });
    });
  }
  function set(el, v) { if (el.__t !== v) { el.__t = v; el.textContent = tr(v); } }
  refs.wp = [function (t) {
    var TR = t && t.trip, T = TR && TR[tab], C = t && t.car, V = tripVals(T, C);
    set(cons.v, V[3][1]); set(cons.u, V[3][2]);
    var H2 = (TR && TR.hist) || [], now2 = TR ? TR.now : null;
    set(cur, now2 > 0 ? "Aktuell " + (IMP ? uDec(235.215 / Math.max(0.1, now2), 1) + " mpg" : uDec(now2, 1) + " l/100 km") : "Aktuell –");
    var avg0 = parseFloat(String(V[3][1]).replace(",", ".")), tint = now2 == null || !(avg0 > 0) ? TRACK : (IMP ? 235.215 / avg0 : avg0) * 1.12 < now2 ? "rgba(255,159,10,0.3)" : (IMP ? 235.215 / avg0 : avg0) * 0.9 > now2 ? "rgba(48,209,88,0.3)" : TRACK;
    if (cur.__pill.__c !== tint) { cur.__pill.__c = tint; cur.__pill.style.background = tint; }
    set(range.v, V[5][1]); set(range.u, V[5][2]);
    var ff = fuelFrac(t), fn = ff == null ? -1 : Math.ceil(ff * 10 - 0.001);
    if (segs.__n !== fn) { segs.__n = fn; for (var i = 0; i < 10; i++) segs[i].style.background = i < fn ? (ff < 0.12 ? "#ff453a" : INK) : TRACK; }
    set(tank, C && C.fuel != null ? uDec(uVol(C.fuel), 1) + " " + U_VOL + (C.fuelMax > 0 ? " von " + Math.round(uVol(C.fuelMax)) + " " + U_VOL : "") : "–");
    // Diagramm (nur bei Aenderung neu)
    var part = TR && TR.part || 0; H2 = H2.concat(part > 0.05 ? [now2] : []);
    var key = H2.join(",") + "|" + Math.round(part * 10) + "|" + V[3][1];
    if (bars.__k !== key) {
      bars.__k = key;
      // Imperial: Balken in mpg wie die Beschriftung (Verlauf kommt in l/100 km)
      var vals = H2.slice(-N).map(function (v) { return v == null ? null : IMP ? (v > 0 ? 235.215 / v : null) : v; }), mx = 10;
      vals.forEach(function (v) { if (v != null && v > mx) mx = v; });
      mx = Math.ceil(mx * 1.2 / 10) * 10;
      for (var b = 0; b < N; b++) {
        var v2 = vals[b - (N - vals.length)], hgt = v2 != null && b >= N - vals.length ? Math.max(k(0.3), Math.min(1, v2 / mx) * ch2) : 0;
        bars[b].style.height = Math.round(hgt) + "px"; bars[b].style.top = Math.round(cy0 + ch2 - hgt) + "px";
        bars[b].style.background = b === N - 1 && part > 0.05 ? "#64d2ff" : "#0a84ff";
        bars[b].style.opacity = b === N - 1 && part > 0.05 ? String(0.45 + 0.55 * Math.min(1, part)) : "1";
      }
      set(scaleTxt[0], String(mx)); set(scaleTxt[1], String(mx / 2)); set(scaleTxt[2], "0");
      var av = parseFloat(String(V[3][1]).replace(",", "."));
      if (av > 0) {
        var ay = cy0 + ch2 - Math.min(1, av / mx) * ch2;
        avgL.style.display = avgT.style.display = "block"; avgL.style.top = Math.round(ay) + "px"; avgT.style.top = Math.round(ay - k(2.2)) + "px";
        avgT.textContent = tr("Ø " + V[3][1]);
      } else avgL.style.display = avgT.style.display = "none";
    }
    [[0, "FAHRSTRECKE"], [1, "FAHRZEIT"], [2, "Ø TEMPO"], [4, "HÖCHSTTEMPO"]].forEach(function (p, i) {
      var vv = V[p[0]], tm = p[0] === 1 ? String(vv[1]).split(" ") : null;
      set(stats[i].l, p[1]);
      // Fahrzeit: Zahl gross, Einheit darunter ("1 h 05" / "min")
      if (tm) { var hm = /^(\d+) h (\d+) min$/.exec(vv[1]); set(stats[i].v, hm ? hm[1] + ":" + hm[2] : tm[0]); set(stats[i].u, hm ? "h" : tm[1]); }
      else { set(stats[i].v, vv[1]); set(stats[i].u, vv[2]); }
    });
    var d = T && T.since ? new Date(T.since) : null;
    var st2 = tab === "start" ? "Seit CorsaPlay läuft" + (d ? ", " + d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2) + " Uhr" : "") : d ? "Seit " + d.getDate() + "." + (d.getMonth() + 1) + "." + d.getFullYear() : "";
    set(since, st2);
  }];
};
screens.widgets = function () {
  var d = TH === "dark";
  box(scr, 0, 0, AW, AH, "background:" + (d ? "rgba(3,10,26,0.45)" : "rgba(255,255,255,0.08)") + ";");
  var two = SW > SH * 1.25, g = k(1.6), ws = [];
  if (two) { var cw = (SW - g) / 2; ws = [[SX, SY, cw, SH], [SX + cw + g, SY, cw, SH]]; }
  else { var ch = (SH - g) / 2; ws = [[SX, SY, SW, ch], [SX, SY + ch + g, SW, ch]]; }
  refs.wp = [];
  [cfg.widgetL || "clock", cfg.widgetR || "fuel"].forEach(function (kind, i) {
    // wie CarPlay/CabPlay: ohne Kasten, die Widgets stehen direkt auf dem Hintergrund
    var r = ws[i], c = box(scr, r[0], r[1], r[2], r[3], "");
    var fn = (WIDGET[kind] || WIDGET.clock)(c, r[2], r[3]);
    if (fn) refs.wp.push(fn);
    var to = { clock: "cal", cal: "cal", fuel: "car", laps: "laps", music: "music", trip: "trip", weather: "weather" }[kind];
    if (to) zone(scr, r[0], r[1], r[2], r[3], function () { go(to === "music" && radioOn() ? "radio" : to); });
  });
};
var WIDGET = {};
// Bordcomputer klein: "Seit Start" mit Strecke gross, darunter Fahrzeit, Ø Tempo, Ø Verbrauch, Reichweite
WIDGET.trip = function (c0, w, h0) {
  var IN = wInk(), P = k(2.4), big = Math.min(k(9), h0 * 0.2, w * 0.2);
  // Inhalt senkrecht mittig (wie die Uhr), nicht oben angeklebt
  var ch0 = 2 * P + k(4.6) + big * 1.3 + 4 * k(3.8), off = Math.max(0, (h0 - ch0) / 2), h = h0 - off, c = box(c0, 0, off, w, h, "");
  var head = txt(c, P, P, w - 2 * P, k(2.6), wSub() + "font-weight:bold;letter-spacing:0.06em;font-size:" + k(2) + "px;", "BORDCOMPUTER · SEIT START");
  var km = txt(c, P, P + k(3.6), w - 2 * P, big * 1.2, "color:" + IN + ";font-weight:bold;letter-spacing:-0.02em;font-size:" + Math.round(big) + "px;");
  var y0 = P + k(3.6) + big * 1.3 + k(1), rh = Math.min(k(3.8), (h - y0 - P) / 4), rows = [];
  for (var r = 0; r < 4; r++) {
    if (r) box(c, P, y0 + r * rh - k(0.4), w - 2 * P, 1, "background:" + SEPC + ";");
    rows.push([txt(c, P, y0 + r * rh, (w - 2 * P) * 0.55, k(2.6), wSub() + "font-size:" + k(2.1) + "px;"), txt(c, P + (w - 2 * P) * 0.4, y0 + r * rh, (w - 2 * P) * 0.6, k(2.6), "color:" + IN + ";text-align:right;font-weight:bold;font-size:" + k(2.1) + "px;")]);
  }
  function set(el, v) { if (el.__t !== v) { el.__t = v; el.textContent = tr(v); } }
  return function (t) {
    var V = tripVals(t && t.trip && t.trip.start, t && t.car);
    set(km, V[0][1] + " " + V[0][2]);
    [1, 2, 3, 5].forEach(function (vi, r) { set(rows[r][0], V[vi][0]); set(rows[r][1], V[vi][1] + (V[vi][2] && V[vi][1] !== "–" ? " " + V[vi][2] : "")); });
  };
};
// --- Wetter wie CabPlay (Himmel nach Wetter und Tageszeit, Ort, grosse Temperatur, Stuendlich, Liste), aber mit den Spieldaten:
// Luft und Asphalt, Regen aus Scheibenwischer/Regenlicht, Tageszeit im Spiel. Bewoelkung schaetzt CorsaPlay aus dem Abstand
// Asphalt zu Luft (Sonne heizt den Asphalt auf). Symbole aus CSS-Formen, weil Gameface keine SVG zeigt.
function wxNight(t) { var ck = t && t.session && t.session.clock, h = ck ? ck[0] : new Date().getHours(); return h < 6 || h >= 21; }
function wxKind(W, night) {
  if (!W) return "cloud";
  if (W.wiper > 0 || W.rainLights || W.rain) return night ? "night-rain" : "rain";
  var d = (W.roadC || 0) - (W.airC || 0);
  if (night) return "night";
  return d > 6 ? "clear" : d > 2 ? "partly" : "cloud";
}
var WX_TXT = { clear: "Sonnig", partly: "Teilweise bewölkt", cloud: "Bedeckt", rain: "Regen", night: "Klar", "night-rain": "Regen" };
var WX_SKY = { clear: ["#1c6bd4", "#4a9be8", "#8dc7f5"], partly: ["#2a72c8", "#66a3dd", "#9cc5ea"], cloud: ["#55677e", "#8395aa", "#a9b6c4"], rain: ["#343f4d", "#46546a", "#56657a"],
  night: ["#050a1c", "#13214a", "#2a3c6e"], "night-rain": ["#10151f", "#1d2330", "#29313f"] };
function wxTrack(S) { var n = S && S.track ? String(S.track) : ""; return !n ? "Wetter" : /eifel/i.test(n) ? "Eifel" : n.replace(/_/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }
// Symbol: Sonne/Mond, Wolke, Regentropfen (s = Kantenlaenge); gibt eine Funktion zum Umstellen zurueck
function wxIcon(parent, x, y, s) {
  var g = box(parent, x, y, s, s, "");
  var sun = box(g, s * 0.36, s * 0.04, s * 0.5, s * 0.5, "border-radius:50%;background:#ffd60a;box-shadow:0 0 " + Math.round(s * 0.18) + "px rgba(255,214,10,0.55);");
  var moon = box(g, s * 0.3, s * 0.02, s * 0.52, s * 0.52, "border-radius:50%;background:#ffe680;");
  var cut = box(g, s * 0.46, -s * 0.06, s * 0.44, s * 0.44, "border-radius:50%;background:#13214a;");
  var c1 = box(g, s * 0.06, s * 0.46, s * 0.8, s * 0.34, "border-radius:" + Math.round(s * 0.17) + "px;background:#f2f5fa;");
  var c2 = box(g, s * 0.2, s * 0.28, s * 0.4, s * 0.4, "border-radius:50%;background:#f2f5fa;");
  var c3 = box(g, s * 0.44, s * 0.36, s * 0.3, s * 0.3, "border-radius:50%;background:#f2f5fa;");
  var dr = [];
  for (var i = 0; i < 3; i++) dr.push(box(g, s * (0.24 + i * 0.2), s * 0.84, Math.max(2, s * 0.07), s * 0.16, "border-radius:" + Math.round(s * 0.035) + "px;background:#5ac8fa;transform:skewX(-16deg);"));
  return function (kind) {
    if (g.__k === kind) return; g.__k = kind;
    g.style.display = kind === "none" ? "none" : "block"; if (kind === "none") return;
    var night = /night/.test(kind), cl = kind !== "clear" && kind !== "night", rn = /rain/.test(kind), full = kind === "cloud" || rn;
    sun.style.display = !night && !full ? "block" : "none";
    moon.style.display = cut.style.display = night && !rn ? "block" : "none";
    c1.style.display = c2.style.display = c3.style.display = cl ? "block" : "none";
    var cc = rn || kind === "cloud" ? "#dfe4ec" : "#f2f5fa";
    c1.style.background = c2.style.background = c3.style.background = cc;
    for (var j = 0; j < 3; j++) dr[j].style.display = rn ? "block" : "none";
    // ohne Wolke: Sonne/Mond groesser und mittig
    var big = !cl, ss = big ? 0.62 : 0.5;
    sun.style.left = Math.round(s * (big ? 0.19 : 0.36)) + "px"; sun.style.top = Math.round(s * (big ? 0.19 : 0.04)) + "px";
    sun.style.width = sun.style.height = Math.round(s * ss) + "px";
  };
}
function wxGrip(W, rain) { return !W ? "–" : rain ? "Nass" : W.roadC > 0 && W.roadC < 12 ? "Kalt, wenig Grip" : W.roadC > 45 ? "Heiß, rutschig" : "Trocken, gut"; }
screens.weather = function () {
  var t0 = API.shared.telemetry, kind0 = wxKind(t0 && t0.wx, wxNight(t0)), sky = WX_SKY[kind0];
  // Himmel ueber die ganze App-Flaeche (wie CabPlay), Schein oben rechts
  var bg = box(scr, 0, 0, AW, AH, "background:linear-gradient(180deg," + sky[0] + " 0%," + sky[1] + " 60%," + sky[2] + " 100%);");
  var glow = box(scr, AW * 0.55, -AH * 0.25, AW * 0.6, AH * 0.6, "border-radius:50%;background:radial-gradient(ellipse at center,rgba(255,238,160,0.45) 0%,rgba(255,238,160,0) 70%);");
  var wide = SW > SH * 1.15, g = k(1.6), lw = wide ? SW * 0.4 : SW, lh = wide ? SH : SH * 0.36;
  var SH2 = "text-shadow:0 " + k(0.1) + "px " + k(0.6) + "px rgba(0,0,0,0.18);";
  // links (oder oben): Ort, Temperatur, Zustand, H/T, Hinweis
  var ty = SY + (wide ? lh * 0.18 : k(1)), big = Math.min(k(16), lh * (wide ? 0.26 : 0.42), lw * 0.32);
  var city = txt(scr, SX, ty, lw, k(4.2), WHITE + SH2 + "text-align:center;font-weight:500;font-size:" + k(3.4) + "px;");
  var temp = txt(scr, SX + k(2), ty + k(4.4), lw, big * 1.1, WHITE + SH2 + "text-align:center;font-weight:200;line-height:1;font-size:" + Math.round(big) + "px;");
  var cond = txt(scr, SX, ty + k(4.6) + big * 1.08, lw, k(3), WHITE + SH2 + "text-align:center;font-weight:500;opacity:0.9;font-size:" + k(2.4) + "px;");
  var hl = txt(scr, SX, ty + k(7.8) + big * 1.08, lw, k(3), WHITE + SH2 + "text-align:center;font-weight:500;font-size:" + k(2.2) + "px;");
  var note = txt(scr, SX + lw * 0.08, ty + k(11.4) + big * 1.08, lw * 0.84, k(4.6), WHITE + "text-align:center;white-space:normal;line-height:1.35;opacity:0.8;font-size:" + k(1.6) + "px;");
  // rechts (oder unten): Glas-Karten "Stuendlich" und "Strecke"
  var rx = wide ? SX + lw + g : SX, ry = wide ? SY : SY + lh + g, rw = wide ? SW - lw - g : SW, rh = wide ? SH : SH - lh - g;
  var GL = "background:rgba(255,255,255,0.14);border-radius:" + k(2.2) + "px;";
  var hH = Math.min(k(17), rh * 0.4), c1 = box(scr, rx, ry, rw, hH, GL), CAPW = WHITE + "font-weight:600;letter-spacing:0.06em;opacity:0.75;font-size:" + k(1.5) + "px;";
  txt(c1, k(1.8), k(1.4), rw - k(3.6), k(2.2), CAPW, "STÜNDLICH · SPIELZEIT");
  box(c1, k(1.8), k(4.2), rw - k(3.6), 1, "background:rgba(255,255,255,0.18);");
  var NH = 7, hw = (rw - k(3.6)) / NH, hrs = [], is = Math.min(k(4), hw * 0.55, (hH - k(13)) * 0.9);
  for (var i = 0; i < NH; i++) {
    var hx = k(1.8) + i * hw;
    hrs.push({ l: txt(c1, hx, k(5.4), hw, k(2.2), WHITE + "text-align:center;font-weight:600;font-size:" + k(1.6) + "px;"), ic: wxIcon(c1, hx + (hw - is) / 2, k(8.2), is),
      v: txt(c1, hx, k(8.8) + is, hw, k(2.6), WHITE + "text-align:center;font-size:" + k(2) + "px;") });
  }
  var c2y = ry + hH + g, c2h = Math.min(rh - hH - g, k(5.2) + 4 * k(5.2) + k(1)), c2 = box(scr, rx, c2y, rw, c2h, GL + "overflow:hidden;");
  txt(c2, k(1.8), k(1.4), rw - k(3.6), k(2.2), CAPW, "STRECKE");
  var rows = [], RN = 4, RH = Math.min(k(5.2), (c2h - k(5)) / RN);
  for (var r = 0; r < RN; r++) {
    var yy = k(4.6) + r * RH;
    box(c2, k(1.8), yy, rw - k(3.6), 1, "background:rgba(255,255,255,0.14);");
    var bar = box(c2, rw * 0.48, yy + RH / 2 - k(0.25), rw * 0.3, k(0.5), "border-radius:" + k(0.25) + "px;background:rgba(0,0,0,0.18);");
    rows.push({ l: txt(c2, k(1.8), yy + (RH - k(2.6)) / 2, rw * 0.28, k(2.6), WHITE + "font-weight:bold;font-size:" + k(1.9) + "px;"),
      a: txt(c2, rw * 0.28, yy + (RH - k(2.4)) / 2, rw * 0.18, k(2.4), WHITE + "text-align:right;opacity:0.75;font-size:" + k(1.8) + "px;"),
      bar: bar, fill: box(bar, 0, 0, 0, k(0.5), "border-radius:" + k(0.25) + "px;background:linear-gradient(90deg,#8fd6ff,#ffd60a);"), bw: rw * 0.3,
      b: txt(c2, rw * 0.8, yy + (RH - k(2.6)) / 2, rw * 0.2 - k(1.8), k(2.6), WHITE + "text-align:right;font-weight:bold;font-size:" + k(1.9) + "px;") });
  }
  function set(el, v) { if (el.__t !== v) { el.__t = v; el.textContent = tr(v); } }
  refs.wp = [function (t) {
    var W = t && t.wx, H = t && t.wxh, night = wxNight(t), kind = wxKind(W, night), sk = WX_SKY[kind];
    if (bg.__k !== kind) { bg.__k = kind; bg.style.background = "linear-gradient(180deg," + sk[0] + " 0%," + sk[1] + " 60%," + sk[2] + " 100%)"; glow.style.display = kind === "clear" || kind === "partly" ? "block" : "none"; }
    set(city, wxTrack(t && t.session));
    set(temp, W && W.airC != null ? uTemp(W.airC) + "°" : "–");
    var rain = /rain/.test(kind);
    set(cond, !W ? "Keine Wetterdaten" : rain && W.wiper > 1 ? "Starker Regen" : WX_TXT[kind]);
    set(hl, H && H.hi != null ? "H: " + uTemp(H.hi) + "°  T: " + uTemp(H.lo) + "°" : "");
    set(note, W ? "Asphalt " + uTemp(W.roadC) + "° · " + wxGrip(W, rain) + " · Wetter aus dem Spiel" : "Startet das Spiel, kommt hier das Wetter der Strecke.");
    // Stuendlich: die letzten Spielstunden bis jetzt (das Spiel hat keine Vorhersage)
    var hs = (H && H.hist || []).slice(-NH), off = NH - hs.length;
    for (var i = 0; i < NH; i++) {
      var s2 = hs[i - off], o = hrs[i];
      if (!s2) { set(o.l, ""); set(o.v, ""); o.ic("none"); continue; }
      set(o.l, i === NH - 1 ? "Jetzt" : String(s2.h)); set(o.v, uTemp(s2.airC) + "°");
      o.ic(wxKind({ airC: s2.airC, roadC: s2.roadC, rain: s2.rain }, s2.h < 6 || s2.h >= 21));
    }
    // Strecke: zu Beginn -> jetzt mit Verlaufsbalken wie die Tagesliste in CabPlay
    var lo = W ? Math.min(W.airC0 || W.airC, W.airC, W.roadC0 || W.roadC, W.roadC) - 2 : 0, hi = W ? Math.max(W.airC0 || W.airC, W.airC, W.roadC0 || W.roadC, W.roadC) + 2 : 1;
    var R = [["Luft", W && W.airC0, W && W.airC], ["Asphalt", W && W.roadC0, W && W.roadC], ["Regen", null, null], ["Grip", null, null]];
    R.forEach(function (q, j) {
      var o = rows[j]; set(o.l, q[0]);
      if (j < 2) {
        set(o.a, q[1] != null ? uTemp(q[1]) + "°" : ""); set(o.b, q[2] != null ? uTemp(q[2]) + "°" : "–");
        var a = q[1] != null ? q[1] : q[2], b = q[2];
        if (b != null) { var L = (Math.min(a, b) - lo) / (hi - lo), Rr = (Math.max(a, b) - lo) / (hi - lo); o.fill.style.left = Math.round(L * o.bw) + "px"; o.fill.style.width = Math.max(k(0.6), Math.round((Rr - L) * o.bw)) + "px"; }
        o.bar.style.display = "block";
      } else {
        o.bar.style.display = "none"; set(o.a, "");
        set(o.b, j === 2 ? (!W ? "–" : W.wiper > 1 ? "Stark" : rain ? "Leicht" : "Keiner") : wxGrip(W, rain));
      }
    });
  }];
};
// Widget wie CabPlay "Wetter – Details": Ort, grosse Temperatur, rechts Symbol und H/T, darunter Regen und Asphalt
WIDGET.weather = function (c0, w, h0) {
  var IN = wInk(), P = k(2.4), big = Math.min(k(12), h0 * 0.28, w * 0.26), ic = Math.min(k(7), w * 0.16);
  var ch0 = 2 * P + k(4.4) + big * 1.1 + 4 * k(3.2) + k(1), off = Math.max(0, (h0 - ch0) / 2), h = h0 - off, c = box(c0, 0, off, w, h, "");
  var city = txt(c, P, P, w * 0.65, k(3.6), "color:" + IN + ";font-weight:bold;letter-spacing:-0.01em;font-size:" + k(3) + "px;");
  var tmp = txt(c, P, P + k(4.2), w * 0.65, big * 1.1, "color:" + IN + ";font-weight:bold;letter-spacing:-0.03em;line-height:1;font-size:" + Math.round(big) + "px;");
  var icon2 = wxIcon(c, w - P - ic, P + k(0.6), ic);
  var hi = txt(c, w * 0.5, P + ic + k(1.6), w * 0.5 - P, k(2.8), wSub() + "text-align:right;font-weight:600;font-size:" + k(2.2) + "px;");
  var lo = txt(c, w * 0.5, P + ic + k(4.6), w * 0.5 - P, k(2.8), wSub() + "text-align:right;font-weight:600;font-size:" + k(2.2) + "px;");
  var y0 = P + k(4.4) + big * 1.1 + k(1.4), L = [];
  [["Niederschlag"], ["Asphalt"]].forEach(function (q, i) {
    txt(c, P, y0 + i * k(6.4), w - 2 * P, k(2.8), "color:" + IN + ";font-weight:bold;font-size:" + k(2.3) + "px;", q[0]);
    L.push(txt(c, P, y0 + i * k(6.4) + k(2.9), w - 2 * P, k(2.8), wSub() + "font-weight:500;font-size:" + k(2.3) + "px;"));
  });
  function set(el, v) { if (el.__t !== v) { el.__t = v; el.textContent = tr(v); } }
  return function (t) {
    var W = t && t.wx, H = t && t.wxh, kind = wxKind(W, wxNight(t)), rain = /rain/.test(kind);
    set(city, wxTrack(t && t.session)); set(tmp, W && W.airC != null ? uTemp(W.airC) + "°" : "–");
    icon2(W ? kind : "cloud");
    set(hi, H && H.hi != null ? "H: " + uTemp(H.hi) + "°" : ""); set(lo, H && H.lo != null ? "T: " + uTemp(H.lo) + "°" : "");
    set(L[0], !W ? "–" : rain ? (W.wiper > 1 ? "Starker Regen" : "Jetzt") : "Keiner");
    set(L[1], W ? uTemp(W.roadC) + " " + U_T + " · " + wxGrip(W, rain) : "–");
  };
};
function wInk() { return TH === "dark" ? "#fff" : "#1c1c1e"; }
function wSub() { return "color:" + (TH === "dark" ? "rgba(235,235,245,0.64)" : "rgba(60,60,67,0.7)") + ";"; }
var WD_LONG = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"], MO_LONG = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
// Analoguhr wie CarPlay "Uhr II": Ziffernblatt mit 60 Strichen, Ziffern 12/3/6/9, roter Sekundenzeiger
WIDGET.clock = function (c, w, h) {
  var IN = wInk(), R = Math.min(w, h - k(7)) * 0.4, cx = w / 2, cy = (h - k(5)) / 2;
  for (var i = 0; i < 60; i++) {
    var big = i % 5 === 0, tl = R * (big ? 0.13 : 0.06), tw = Math.max(1, R * (big ? 0.035 : 0.018));
    box(c, cx - tw / 2, cy - R, tw, tl, "background:" + IN + ";opacity:" + (big ? 0.9 : 0.45) + ";transform-origin:50% " + Math.round(R) + "px;transform:rotate(" + i * 6 + "deg);");
  }
  [["12", 0, -1], ["3", 1, 0], ["6", 0, 1], ["9", -1, 0]].forEach(function (n) {
    var fs = R * 0.22;
    txt(c, cx + n[1] * R * 0.7 - fs, cy + n[2] * R * 0.7 - fs * 0.62, fs * 2, fs * 1.25, "color:" + IN + ";text-align:center;font-weight:bold;font-size:" + Math.round(fs) + "px;", n[0]);
  });
  var hw = Math.max(3, R * 0.065), mw = Math.max(2, R * 0.045), sw = Math.max(1, R * 0.018);
  var hH = box(c, cx - hw / 2, cy - R * 0.5, hw, R * 0.5, "background:" + IN + ";border-radius:" + Math.round(hw / 2) + "px;transform-origin:50% 100%;");
  var hM = box(c, cx - mw / 2, cy - R * 0.8, mw, R * 0.8, "background:" + IN + ";border-radius:" + Math.round(mw / 2) + "px;transform-origin:50% 100%;");
  var hS = box(c, cx - sw / 2, cy - R * 0.86, sw, R * 1.02, "background:#ff9f0a;transform-origin:50% " + Math.round(R * 0.86) + "px;");
  var dot = R * 0.08;
  box(c, cx - dot / 2, cy - dot / 2, dot, dot, "background:#ff9f0a;border-radius:50%;");
  var sub = txt(c, 0, h - k(5.4), w, k(3), wSub() + "text-align:center;font-size:" + k(2.3) + "px;");
  return function (t, now) {
    var hr = now.getHours() % 12, mi = now.getMinutes(), se = now.getSeconds();
    hH.style.transform = "rotate(" + (hr * 30 + mi * 0.5) + "deg)";
    hM.style.transform = "rotate(" + (mi * 6 + se * 0.1) + "deg)";
    hS.style.transform = "rotate(" + se * 6 + "deg)";
    sub.textContent = tr(WD_LONG[now.getDay()] + ", " + now.getDate() + ". " + MO_LONG[now.getMonth()]);
  };
};
// Tank wie CabPlay "Tank": Ring aus 60 Strichen, Zapfsaeule, Prozent, Liter und Reichweite
WIDGET.fuel = function (c, w, h) {
  var IN = wInk(), R = Math.min(w, h - k(12)) * 0.36, cx = w / 2, cy = k(2.4) + R + (h - k(12) - 2 * R) / 2;
  var ring = [];
  for (var j = 0; j < 60; j++) {
    var sl = R * 0.14, s2 = Math.max(2, R * 0.05);
    ring.push(box(c, cx - s2 / 2, cy - R, s2, sl, "border-radius:" + Math.round(s2 / 2) + "px;transform-origin:50% " + Math.round(R) + "px;transform:rotate(" + j * 6 + "deg);background:" + TRACK + ";"));
  }
  var ps = R * 0.5, pu = box(c, cx - ps * 0.45, cy - ps * 0.5, ps * 0.62, ps, "box-sizing:border-box;border:" + Math.max(2, Math.round(ps * 0.09)) + "px solid " + IN + ";border-radius:" + Math.round(ps * 0.1) + "px " + Math.round(ps * 0.1) + "px 0 0;");
  box(pu, ps * 0.1, ps * 0.12, ps * 0.24, ps * 0.2, "background:" + IN + ";border-radius:" + Math.round(ps * 0.03) + "px;");
  box(c, cx + ps * 0.17, cy - ps * 0.05, ps * 0.2, Math.max(2, ps * 0.08), "background:" + IN + ";");
  box(c, cx + ps * 0.33, cy - ps * 0.2, Math.max(2, ps * 0.08), ps * 0.55, "background:" + IN + ";border-radius:" + Math.round(ps * 0.04) + "px;");
  var pct = txt(c, 0, h - k(10.6), w, k(5.4), "color:" + IN + ";text-align:center;font-weight:bold;font-size:" + k(4.4) + "px;");
  var sub = txt(c, k(1.6), h - k(5), w - k(3.2), k(3), wSub() + "text-align:center;font-size:" + k(2.2) + "px;");
  return function (t) {
    var C = t && t.car, ff = fuelFrac(t), fk = ff == null ? -1 : Math.round(ff * 60);
    if (ring.__k !== fk) { ring.__k = fk; for (var ri = 0; ri < 60; ri++) ring[ri].style.background = ri < fk ? (ff < 0.12 ? "#ff453a" : "#30d158") : TRACK; }
    pct.textContent = tr(ff == null ? "–" : Math.round(ff * 100) + " %");
    sub.textContent = tr(C && C.fuel != null ? (Math.round(uVol(C.fuel) * 10) / 10 + " " + U_VOL).replace(".", DEC) + (C.fuelLaps > 0 ? " · " + String(Math.round(C.fuelLaps * 10) / 10).replace(".", DEC) + " Runden" : "") : "kein Fahrzeug");
  };
};
// Runde & Sektoren: laufende Zeit, Delta, drei Sektoren (selbst gemessen an den echten Sektorgrenzen, sonst 1/3 und 2/3 der Runde) farbig wie im Rennsport:
// lila = beste, gruen = besser als letzte Runde, gelb = langsamer
WIDGET.laps = function (c, w, h) {
  var IN = wInk(), P = k(2.4), y = P;
  var head = txt(c, P, y, w - 2 * P, k(2.6), wSub() + "font-weight:bold;letter-spacing:0.06em;font-size:" + k(2) + "px;");
  y += k(3.4);
  var big = Math.min(k(9), (w - 2 * P) / 5.2, h * 0.17);
  var cur = txt(c, P, y, w - 2 * P, big * 1.2, "color:" + IN + ";font-weight:bold;letter-spacing:-0.02em;font-size:" + Math.round(big) + "px;");
  var dl = txt(c, P, y + big * 1.25, w - 2 * P, k(3), "font-weight:bold;font-size:" + k(2.5) + "px;");
  y += big * 1.25 + k(4.4);
  var sg = k(1), sw = (w - 2 * P - 2 * sg) / 3, sh = Math.min(k(14), (h - y - k(9)) * 0.9), secs = [];
  for (var i = 0; i < 3; i++) {
    var b = box(c, P + i * (sw + sg), y, sw, sh, "border-radius:" + k(1.4) + "px;background:" + TRACK + ";");
    txt(b, 0, k(0.9), sw, k(2), "color:rgba(255,255,255,0.85);text-align:center;font-weight:bold;font-size:" + k(1.6) + "px;", "S" + (i + 1));
    secs.push({ b: b, t: txt(b, 0, sh / 2 - k(0.9), sw, k(3.6), "color:#fff;text-align:center;font-weight:bold;font-size:" + Math.round(Math.min(k(3), sw / 5.5)) + "px;") });
  }
  y += sh + k(1.6);
  var lr = txt(c, P, y, w - 2 * P, k(2.8), wSub() + "font-size:" + k(2.2) + "px;");
  var br = txt(c, P, y + k(3.2), w - 2 * P, k(2.8), wSub() + "font-size:" + k(2.2) + "px;");
  return function (t) {
    var L = t && t.lap, S = keep.sec || {};
    head.textContent = tr(L ? "RUNDE " + (L.lap || "–") + (L.laps ? " / " + L.laps : "") + (L.pos ? "  ·  P" + L.pos : "") : "RUNDE");
    cur.textContent = tr(L && L.current > 0 ? lapTime(L.current) : "–:––.–––");
    if (L && L.delta != null && L.best > 0) { dl.textContent = tr(delta(L.delta)); dl.style.color = L.delta <= 0 ? "#30d158" : "#ff453a"; } else dl.textContent = "";
    for (var i = 0; i < 3; i++) {
      var v = S.cur && S.cur[i] != null ? S.cur[i] : null, cmp = v == null && S.last ? S.last[i] : null, val = v != null ? v : cmp;
      var bg = TRACK;
      if (v != null) bg = S.best && S.best[i] != null && v <= S.best[i] ? "#bf5af2" : S.last && S.last[i] != null && v < S.last[i] ? "#30d158" : S.last && S.last[i] != null ? "#ffd60a" : "#0a84ff";
      secs[i].b.style.background = bg;
      secs[i].t.style.color = bg === "#ffd60a" ? "#1c1c1e" : "#fff";
      secs[i].t.style.opacity = v != null ? "1" : "0.6";
      secs[i].t.textContent = tr(val != null ? (val / 1000).toFixed(3).replace(".", DEC) : "–");
    }
    lr.textContent = tr("Letzte  " + (L && L.last > 0 ? lapTime(L.last) : "–"));
    br.textContent = tr("Beste  " + (L && L.best > 0 ? lapTime(L.best) : "–"));
  };
};
// Sektoren selbst messen (das Spiel liefert keine): Grenzen aus den Zeitlinien der Strecke (Kartendaten), sonst 1/3 und 2/3
// der Rundenposition (npos). S.cur = Zeiten dieser Runde, S.last = letzte volle Runde, S.best = beste Zeit je Sektor (nur
// gueltige Runden), S.idx = laufender Sektor, S.start = Rundenzeit beim Einfahren in ihn, S.inv = Runde ungueltig.
function secBounds() {
  var SM = keep.map && keep.map.marks && keep.map.marks.sectors;
  if (SM && SM.length === 3 && SM[1].f > 0.05 && SM[2].f > SM[1].f && SM[2].f < 0.95) return [SM[1].f, SM[2].f];
  return [1 / 3, 2 / 3];
}
function secUpdate(t) {
  var L = t && t.lap; if (!L || L.npos == null || !(L.current >= 0)) return;
  var tk = t.session ? (t.session.track || "") + "/" + (t.session.layout || "") : "";
  if (keep.sec && keep.sec.tk !== tk) keep.sec = null; // andere Strecke: Bestsektoren nicht uebernehmen
  var S = keep.sec || (keep.sec = { tk: tk, cur: [], last: null, best: [], lap: L.lap, np: L.npos, t: L.current, idx: 0, start: null, full: false });
  var B = secBounds(); S.b = B;
  var newLap = L.lap !== S.lap || L.current + 2000 < S.t;
  if (newLap) {
    if (S.cur[0] != null && S.cur[1] != null && L.last > 0) {
      S.cur[2] = L.last - S.cur[0] - S.cur[1];
      if (S.cur[2] > 0) {
        if (!S.inv && S.full) for (var i = 0; i < 3; i++) if (S.best[i] == null || S.cur[i] < S.best[i]) S.best[i] = S.cur[i];
        S.last = S.cur.slice(); S.lastInv = !!S.inv;
      }
    }
    // volle Runde nur, wenn wir sie ab Start/Ziel gesehen haben (nicht mitten in der Runde eingestiegen)
    S.full = L.npos < 0.1; S.cur = []; S.lap = L.lap; S.idx = 0; S.start = 0; S.inv = false;
  } else {
    if (S.cur[0] == null && S.np < B[0] && L.npos >= B[0] && L.npos < B[0] + 0.15) { S.cur[0] = L.current; S.idx = 1; S.start = L.current; }
    if (S.cur[0] != null && S.cur[1] == null && S.np < B[1] && L.npos >= B[1] && L.npos < Math.min(0.99, B[1] + 0.15)) { S.cur[1] = L.current - S.cur[0]; S.idx = 2; S.start = L.current; }
    if (S.cur[0] == null && L.npos >= B[0] + 0.15) S.full = false; // mitten in der Runde eingestiegen
    // laufender Sektor nach Position; Startzeit unbekannt, wenn wir ihn nicht vom Anfang an gesehen haben
    var at = L.npos >= B[1] ? 2 : L.npos >= B[0] ? 1 : 0; if (at !== S.idx) { S.idx = at; if (S.cur[at - 1] == null) S.start = null; }
  }
  if (L.valid === false) S.inv = true;
  S.np = L.npos; S.t = L.current;
}
// Farbe je Sektor wie im Rennsport: lila = Bestzeit, gruen = schneller als letzte Runde, gelb = langsamer, blau = laeuft
function secColor(S, i, v) {
  if (v == null) return null;
  if (S.inv) return "#8e8e93";
  if (S.best && S.best[i] != null && v <= S.best[i]) return "#bf5af2";
  if (S.last && S.last[i] != null) return v < S.last[i] ? "#30d158" : "#ffd60a";
  return "#0a84ff";
}
function secTime(ms) { return ms == null || !(ms > 0) ? "–" : ms >= 60000 ? Math.floor(ms / 60000) + ":" + ("0" + (ms % 60000 / 1000).toFixed(3)).slice(-6) : (ms / 1000).toFixed(3); }
// Termine wie CarPlay "Kalender": Wochentag rot, grosses Datum, naechste Termine
WIDGET.cal = function (c, w, h) {
  var IN = wInk(), P = k(2.4), now = new Date();
  txt(c, P, P, w - 2 * P, k(2.6), "color:#ff453a;font-weight:bold;font-size:" + k(2.2) + "px;", WD_LONG[now.getDay()].toUpperCase());
  txt(c, P, P + k(2.6), w - 2 * P, k(7), "color:" + IN + ";font-size:" + k(6) + "px;font-weight:300;", String(now.getDate()));
  var y = P + k(10.4), C = keep.cal, list = [];
  ((C && C.days) || []).forEach(function (d, di) { (d.events || []).forEach(function (e) { if (!e.at || di > 0 || (e.until || e.at + 3600000) > now.getTime()) list.push({ e: e, di: di, date: d.date }); }); });
  if (!list.length) txt(c, P, y, w - 2 * P, k(3), wSub() + "font-size:" + k(2.4) + "px;", "Keine Termine");
  for (var i = 0; i < list.length && y + k(6) < h - P; i++) {
    var e = list[i].e, dd = new Date(list[i].date);
    box(c, P, y + k(0.3), k(0.6), k(5), "border-radius:" + k(0.3) + "px;background:" + (e.kind === "holiday" ? "#ff453a" : e.kind === "special" ? "#bf5af2" : "#30d158") + ";");
    txt(c, P + k(1.8), y, w - 2 * P - k(1.8), k(3), "color:" + IN + ";font-weight:bold;font-size:" + k(2.4) + "px;", e.title);
    txt(c, P + k(1.8), y + k(2.9), w - 2 * P - k(1.8), k(2.6), wSub() + "font-size:" + k(2) + "px;", (list[i].di === 0 ? "" : list[i].di === 1 ? "Morgen, " : WD2[dd.getDay()] + " " + dd.getDate() + ". ") + e.time);
    y += k(6.6);
  }
  return null;
};
// Jetzt laeuft (klein): Cover, Titel, Interpret, Fortschritt
WIDGET.music = function (c, w, h) {
  var P = k(2.4), cs = Math.min(w - 2 * P, h - k(14));
  refs.cover = box(c, (w - cs) / 2, P, cs, cs, "border-radius:" + k(1.4) + "px;background-color:rgba(127,127,127,0.25);background-size:cover;background-position:center;box-shadow:0 " + k(0.6) + "px " + k(2) + "px rgba(0,0,0,0.25);");
  refs.title = txt(c, P, P + cs + k(1.4), w - 2 * P, k(3.4), "color:" + wInk() + ";text-align:center;font-weight:bold;font-size:" + k(2.8) + "px;");
  refs.artist = txt(c, P, P + cs + k(4.8), w - 2 * P, k(3), wSub() + "text-align:center;font-size:" + k(2.3) + "px;");
  refs.barBg = box(c, P * 2, h - k(3.4), w - 4 * P, k(0.6), "background:" + TRACK + ";border-radius:" + k(0.3) + "px;overflow:hidden;");
  refs.bar = box(refs.barBg, 0, 0, 0, k(0.6), "background:" + wInk() + ";"); refs.barW = w - 4 * P;
  refs.mw = true; liveBadge(c, (w - k(7)) / 2, h - k(4.4), k(2.6));
  return function () { paintMusic(); };
};
// #rrggbb aus #rrggbb oder hsl(h,s%,l%) (Cover-Farbe)
function toHex(c) {
  var m = /^#([0-9a-f]{6})$/i.exec(c || ""); if (m) return "#" + m[1].toLowerCase();
  m = /hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/.exec(c || ""); if (!m) return "";
  var h = +m[1] / 360, sa = +m[2] / 100, l = +m[3] / 100, q = l < 0.5 ? l * (1 + sa) : l + sa - l * sa, p2 = 2 * l - q;
  function f(t) { t = (t + 1) % 1; return t < 1 / 6 ? p2 + (q - p2) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p2 + (q - p2) * (2 / 3 - t) * 6 : p2; }
  return "#" + [f(h + 1 / 3), f(h), f(h - 1 / 3)].map(function (v) { var x = Math.round(v * 255).toString(16); return x.length < 2 ? "0" + x : x; }).join("");
}
// Ambiente: Farbe waehlen (oder vom Cover), Staerke; wird in display-config.json gemerkt
var AMB_COLORS = [["off", "Aus"], ["cover", "Vom Cover"], ["#f5f5f7", "Weiß"], ["#ff3b30", "Rot"], ["#ff9f0a", "Orange"], ["#ffd60a", "Gelb"],
  ["#30d158", "Grün"], ["#64d2ff", "Türkis"], ["#0a84ff", "Blau"], ["#bf5af2", "Violett"], ["#ff375f", "Pink"]];
AMB_COLORS.splice(2, 0, ["custom", "Eigene"]);
function ambIsPreset(c) { for (var i = 0; i < AMB_COLORS.length; i++) if (AMB_COLORS[i][0] === c) return true; return false; }
// eigene Farbe setzen: als Ambiente-Farbe und als "zuletzt eigene" merken
function setCustom(hx) {
  var c = JSON.parse(JSON.stringify(API.cfg() || {})); c.ambient = hx; c.ambientCustom = hx;
  keep.ambCustom = true; API.send({ t: "display-config-set", cfg: c });
}
// "#ff9f0a", "ff9f0a", "#f90", "255,159,10" oder "rgb(255 159 10)" -> "#ff9f0a"
function parseColor(t) {
  t = String(t || "").trim().toLowerCase(); var m;
  if ((m = /^#?([0-9a-f]{6})$/.exec(t))) return "#" + m[1];
  if ((m = /^#?([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(t))) return "#" + m[1] + m[1] + m[2] + m[2] + m[3] + m[3];
  if ((m = /^(?:rgb\s*\()?\s*(\d{1,3})[\s,;]+(\d{1,3})[\s,;]+(\d{1,3})\s*\)?$/.exec(t))) {
    var v = [m[1], m[2], m[3]].map(function (x) { return Math.min(255, +x); });
    return "#" + v.map(function (x) { var h = x.toString(16); return h.length < 2 ? "0" + h : h; }).join("");
  }
  return null;
}
// eigene Farbe beim Ziehen: sofort im Display zeigen (ohne Umweg ueber den Server), beim Loslassen speichern
// Beim Ziehen nur Punkt, Regler, Zahlen und Farbfeld verschieben (ambLive); frueher baute jede Bewegung den ganzen
// Bildschirm neu auf (rund 25-mal je Sekunde). Ganz neu gezeichnet wird nur, wenn die Seite nicht offen ist.
function ambDrag(hx, end) {
  cfg.ambient = hx; cfg.ambientCustom = hx; keep.ambCustom = true; keep.ambGrab = !end;
  var show = function () { if (keep.app !== "ambient") return; if (refs.amb && document.body.contains(refs.amb.mk)) ambLive(cfg.ambient); else go("ambient"); };
  if (end) { clearTimeout(ambDrag.t); ambDrag.t = 0; setCustom(hx); show(); return; }
  if (!ambDrag.t) ambDrag.t = setTimeout(function () { ambDrag.t = 0; if (DRAG) show(); }, 20);
}
function ambHex(v3) { return "#" + v3.map(function (x) { var h = x.toString(16); return h.length < 2 ? "0" + h : h; }).join(""); }
function ambLive(hx) {
  var A = refs.amb, hsv = hex2hsv(hx); if (!A || !hsv) return;
  var mr = keep.ambGrab ? k(2.8) : k(2), ms = A.mk.style;
  ms.left = Math.round(hsv.h / 360 * A.pw - mr) + "px"; ms.top = Math.round((1 - hsv.s) * A.fh - mr) + "px";
  ms.width = ms.height = Math.round(2 * mr) + "px"; ms.background = hx;
  A.sw.style.background = hx; A.sw.style.boxShadow = "0 0 " + k(1.4) + "px " + rgba(hx, 0.6);
  if (document.activeElement !== A.inp) A.inp.value = hx.toUpperCase();
  if (A.cdot) A.cdot.style.background = hx;
  var v = [parseInt(hx.slice(1, 3), 16), parseInt(hx.slice(3, 5), 16), parseInt(hx.slice(5, 7), 16)];
  A.sl.forEach(function (S, i) {
    A.rgb[i] = v[i];
    var lo = v.slice(), hi = v.slice(); lo[i] = 0; hi[i] = 255;
    S.tr.style.background = "linear-gradient(90deg," + ambHex(lo) + "," + ambHex(hi) + ")";
    var kh = S.slH * 0.78 * (keep.ambGrab ? 1.18 : 1), kw = kh * 1.46, ks = S.kn.style;
    ks.left = Math.round(v[i] / 255 * S.w - kw / 2) + "px"; ks.top = Math.round(S.slH * 0.3 - kh / 2) + "px";
    ks.width = Math.round(kw) + "px"; ks.height = Math.round(kh) + "px"; ks.borderRadius = Math.round(kh / 2) + "px";
    if (S.val.__v !== v[i]) { S.val.__v = v[i]; S.val.textContent = String(v[i]); }
  });
}
function setAmbient(key, val) {
  var c = JSON.parse(JSON.stringify(API.cfg() || {})); c[key] = val;
  API.send({ t: "display-config-set", cfg: c });
}
// Farbraum wie der Farbwaehler im Spiel: waagerecht der Farbton, senkrecht die Saettigung (oben kraeftig, unten weiss);
// die Helligkeit ist die Staerke. hsv2hex/hex2hsv rechnen zwischen #rrggbb und Farbton/Saettigung um.
function hsv2hex(h, sa, v) {
  var f = function (n) { var kk = (n + h / 60) % 6; return v - v * sa * Math.max(0, Math.min(kk, 4 - kk, 1)); };
  return "#" + [f(5), f(3), f(1)].map(function (x) { var t = Math.round(x * 255).toString(16); return t.length < 2 ? "0" + t : t; }).join("");
}
function hex2hsv(hx) {
  var m = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hx || ""); if (!m) return null;
  var r = parseInt(m[1], 16) / 255, g = parseInt(m[2], 16) / 255, b2 = parseInt(m[3], 16) / 255, mx = Math.max(r, g, b2), d = mx - Math.min(r, g, b2), h = 0;
  if (d) h = mx === r ? ((g - b2) / d + 6) % 6 : mx === g ? (b2 - r) / d + 2 : (r - g) / d + 4;
  return { h: h * 60, s: mx ? d / mx : 0, v: mx };
}
screens.ambient = function () {
  var cur = cfg.ambient, hs = Math.min(k(5.4), SW * 0.07), y = SY + k(1.4), wide = SW > SH * 1.2, gap = k(1.6);
  // eigene Farbe offen: wenn "Eigene" angetippt wurde oder die Farbe keine Voreinstellung ist
  var custom = /^#/.test(cur) && (keep.ambCustom || !ambIsPreset(cur));
  if (!/^#/.test(cur)) keep.ambCustom = false;
  txt(scr, SX + k(2), y, SW * 0.6, hs * 1.25, DARK + "font-weight:bold;font-size:" + Math.round(hs) + "px;", "Ambiente");
  txt(scr, SX + k(2), y + hs * 1.3, SW - k(4), k(3), MUTED + "font-size:" + k(2.3) + "px;", "Innenbeleuchtung im Auto");
  y += hs * 1.3 + k(4.4);
  var RH = k(6), areaH = SY + SH - y - k(0.6);
  var split = custom && wide, LW = split ? Math.round(SW * 0.5) : SW, RX = split ? SX + LW + gap * 1.5 : SX, RW = split ? SW - LW - gap * 1.5 : SW;
  var stH = 0, cols = split ? 4 : 6, rows = Math.ceil(AMB_COLORS.length / cols);
  // --- Raster der Voreinstellungen (mit "Eigene") ---
  var py = y, presH = split ? areaH - stH - k(4) : custom ? Math.min(rows * k(13), areaH * 0.34) : Math.min(rows * k(22), areaH - stH - k(4));
  var panH = custom && !wide ? areaH - presH - stH - k(4.4) : 0;
  var cdot = null, cw = (RW - gap * (cols - 1)) / cols, ch = Math.max(k(6), (presH - gap * (rows - 1)) / rows), stroke = TH === "dark" ? "rgba(255,255,255,0.5)" : "rgba(0,0,0,0.3)";
  AMB_COLORS.forEach(function (a, i) {
    var x = RX + (i % cols) * (cw + gap), yy = py + Math.floor(i / cols) * (ch + gap), on = a[0] === "custom" ? custom : !custom && cur === a[0];
    var swc = a[0] === "cover" ? "linear-gradient(135deg,#ff375f,#ff9f0a,#30d158,#0a84ff,#bf5af2)" : a[0] === "custom" ? "conic-gradient(#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000)" : a[0] === "off" ? "transparent" : a[0];
    var t = box(scr, x, yy, cw, ch, "border-radius:" + k(2.2) + "px;box-sizing:border-box;" + GLASS + (on ? "border:" + Math.max(2, k(0.45)) + "px solid " + (TH === "dark" ? "#fff" : "#0a84ff") + ";" : ""));
    var d = Math.min(ch * 0.44, cw * 0.4);
    var dot = box(t, (cw - d) / 2, ch * 0.13, d, d, "border-radius:50%;box-sizing:border-box;background:" + swc + ";" +
      (a[0] === "off" ? "border:" + Math.max(2, k(0.3)) + "px solid " + stroke + ";" : "box-shadow:0 0 " + k(1.4) + "px " + (/^#/.test(a[0]) ? rgba(a[0], 0.7) : "rgba(255,255,255,0.35)") + ";"));
    // Strich durch den Kreis: Masse innerhalb des Rands, damit er genau in der Mitte sitzt
    if (a[0] === "off") { var bw = Math.max(2, k(0.3)), inn = d - 2 * bw; box(dot, inn * 0.06, (inn - bw) / 2, inn * 0.88, bw, "border-radius:" + bw + "px;background:" + stroke + ";transform:rotate(-45deg);"); }
    // eigene Farbe als Punkt in der Mitte des Farbkreises
    if (a[0] === "custom") { var di = d * 0.42; cdot = box(dot, (d - di) / 2, (d - di) / 2, di, di, "box-sizing:border-box;border-radius:50%;background:" + cfg.ambientCustom + ";border:" + Math.max(2, k(0.3)) + "px solid #fff;"); }
    txt(t, 0, ch * 0.66, cw, k(2.2), DARK + "text-align:center;font-weight:" + (on ? "bold" : "normal") + ";font-size:" + k(2) + "px;", a[1]);
    tap(t, function () {
      if (a[0] === "custom") { keep.ambCustom = true; if (cur === cfg.ambientCustom) go("ambient"); else setAmbient("ambient", cfg.ambientCustom); }
      else { keep.ambCustom = false; setAmbient("ambient", a[0]); }
    });
  });
  var sy = py + rows * (ch + gap) + k(0.6);
  // --- eigene Farbe: Farbfeld, Code zum Eingeben, R/G/B ---
  if (custom) {
    var fx = SX, fy = split ? y : sy + stH + k(2), pw = split ? LW : SW, ph = split ? areaH : panH;
    var rowH = k(5), slH = k(4.2), fieldH = ph - rowH - k(1.4) - 3 * (slH + k(1)) - k(2);
    var fld = box(scr, fx, fy, pw, fieldH, "border-radius:" + k(2.6) + "px;overflow:hidden;" + SHADOW);
    box(fld, 0, 0, pw, fieldH, "background:linear-gradient(90deg,#ff0000,#ffff00,#00ff00,#00ffff,#0000ff,#ff00ff,#ff0000);");
    box(fld, 0, 0, pw, fieldH, "background:linear-gradient(180deg,rgba(255,255,255,0),#ffffff);");
    var hsv = hex2hsv(cur), mr = k(2);
    if (hsv && keep.ambGrab) mr = k(2.8);
    var mk = box(fld, hsv ? hsv.h / 360 * pw - mr : -100, hsv ? (1 - hsv.s) * fieldH - mr : -100, 2 * mr, 2 * mr, "box-sizing:border-box;border-radius:50%;border:" + Math.max(2, k(0.45)) + "px solid #fff;background:" + cur + ";box-shadow:0 0 0 " + Math.max(1, k(0.15)) + "px rgba(0,0,0,0.45),0 " + k(0.4) + "px " + k(1.2) + "px rgba(0,0,0,0.35);");
    // Punkt ziehen oder irgendwo ins Feld tippen
    drag(fld, function (u, v, end) { ambDrag(hsv2hex(Math.max(0, Math.min(359.9, u * 360)), Math.max(0, Math.min(1, 1 - v)), 1), end); });
    // Farbe und Code (#rrggbb oder R,G,B eintippen bzw. einfuegen, Enter uebernimmt)
    var iy = fy + fieldH + k(1.4);
    var swEl = box(scr, fx, iy, rowH, rowH, "border-radius:" + k(1.4) + "px;background:" + cur + ";box-shadow:0 0 " + k(1.4) + "px " + rgba(cur, 0.6) + ";");
    var inW = Math.min(k(22), pw * 0.42), inp = document.createElement("input");
    inp.type = "text"; inp.value = cur.toUpperCase(); inp.spellcheck = false; inp.setAttribute("maxlength", "20");
    inp.style.cssText = "position:absolute;left:" + (fx + rowH + k(1.4)) + "px;top:" + iy + "px;width:" + inW + "px;height:" + rowH + "px;box-sizing:border-box;padding:0 " + k(1.4) + "px;border-radius:" + k(1.4) + "px;outline:none;font-family:inherit;font-weight:bold;font-size:" + k(2.5) + "px;" +
      (TH === "dark" ? "color:#fff;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.3);" : "color:#000;background:rgba(255,255,255,0.7);border:1px solid rgba(0,0,0,0.15);");
    var apply = function () { var hx = parseColor(inp.value); if (hx) { if (hx !== cur) setCustom(hx); } else inp.style.borderColor = "#ff453a"; };
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.keyCode === 13) apply(); });
    inp.addEventListener("change", apply);
    inp.addEventListener("paste", function () { setTimeout(apply, 0); });
    scr.appendChild(inp);
    txt(scr, fx + rowH + inW + k(2.6), iy + (rowH - k(2.6)) / 2, pw - rowH - inW - k(3), k(2.4), MUTED + "font-size:" + k(2) + "px;", "#RRGGBB oder R, G, B");
    // R/G/B wie die Regler in CabPlay/iOS: Spur mit weissem Kapsel-Knopf (beim Ziehen groesser); ziehen oder tippen
    var rgbv = [parseInt(cur.slice(1, 3), 16), parseInt(cur.slice(3, 5), 16), parseInt(cur.slice(5, 7), 16)], ly = iy + rowH + k(1.4), lab = k(4), valW = k(6);
    // fuer ambLive: beim Ziehen nur diese Teile aendern (rgbv wird dabei mitgefuehrt, die Regler rechnen damit)
    refs.amb = { mk: mk, pw: pw, fh: fieldH, sw: swEl, inp: inp, cdot: cdot, rgb: rgbv, sl: [] };
    ["R", "G", "B"].forEach(function (nm, i) {
      var yy = ly + i * (slH + k(1)), sw2 = pw - lab - valW - k(1.6), lo = rgbv.slice(), hi = rgbv.slice(); lo[i] = 0; hi[i] = 255;
      var hexOf = function (v3) { return "#" + v3.map(function (x) { var h = x.toString(16); return h.length < 2 ? "0" + h : h; }).join(""); };
      txt(scr, fx, yy + (slH - k(2.6)) / 2, lab, k(2.6), DARK + "font-weight:bold;font-size:" + k(2.3) + "px;", nm);
      var tr2 = box(scr, fx + lab, yy + slH * 0.2, sw2, slH * 0.6, "border-radius:" + slH + "px;background:linear-gradient(90deg," + hexOf(lo) + "," + hexOf(hi) + ");box-shadow:inset 0 0 0 1px rgba(127,127,127,0.35);");
      var big = keep.ambGrab ? 1.18 : 1, kh = slH * 0.78 * big, kw = kh * 1.46;
      var kn = box(tr2, rgbv[i] / 255 * sw2 - kw / 2, slH * 0.3 - kh / 2, kw, kh, "box-sizing:border-box;border-radius:" + Math.round(kh / 2) + "px;background:#fff;box-shadow:0 " + k(0.2) + "px " + k(0.6) + "px rgba(0,0,0,0.3),0 0 0 1px rgba(0,0,0,0.06);");
      // Trefferflaeche so hoch wie die Zeile, Werte von 0 (links) bis 255 (rechts) wie die Spur
      drag(box(scr, fx + lab, yy, sw2, slH, ""), function (u, v, end) { var v3 = rgbv.slice(); v3[i] = Math.round(Math.max(0, Math.min(1, u)) * 255); ambDrag(hexOf(v3), end); });
      var val = txt(scr, fx + pw - valW, yy + (slH - k(2.6)) / 2, valW, k(2.6), DARK + "text-align:right;font-size:" + k(2.3) + "px;", String(rgbv[i]));
      refs.amb.sl[i] = { tr: tr2, kn: kn, val: val, w: sw2, slH: slH };
    });
  }
};
// Einstellungen im Display wie in iOS und CabPlay (ui/src/02-einstellungen.js): Hauptseite mit farbigen Symbolen,
// Unterseiten mit Zurueck-Knopf, Auswahl als Liste mit Haekchen, Schalter fuer Ein/Aus, Helligkeit mit -/+.
// Gespeichert wird wie bei Ambiente (display-config-set); der Server schickt die neue Einstellung an alle Displays.
// Wert nur fuer dieses Auto (cars[auto][key])
function setCarKey(key, val) {
  var c = JSON.parse(JSON.stringify(API.cfg() || {})); c.cars = c.cars || {}; var m = c.cars[car] || (c.cars[car] = {});
  m[key] = val; API.send({ t: "display-config-set", cfg: c });
}
function setCfgKey(key, val) {
  var c = JSON.parse(JSON.stringify(API.cfg() || {})); c[key] = val;
  API.send({ t: "display-config-set", cfg: c });
}
// Symbole aus CabPlay (ui/icons.js, 24er-Raster): f = gefuellt, l = Linie (Strich 2,4 wie in .badge)
var CP_ICONS = {
  settings: ["f", "M13.7 2.5l.5 2.4a7.6 7.6 0 0 1 1.9 1.1l2.3-.8 1.7 3-1.8 1.6a7.7 7.7 0 0 1 0 2.2l1.8 1.6-1.7 3-2.3-.8a7.6 7.6 0 0 1-1.9 1.1l-.5 2.4h-3.4l-.5-2.4a7.6 7.6 0 0 1-1.9-1.1l-2.3.8-1.7-3 1.8-1.6a7.7 7.7 0 0 1 0-2.2L3.8 8.2l1.7-3 2.3.8a7.6 7.6 0 0 1 1.9-1.1l.5-2.4zM12 8.6a3.4 3.4 0 1 0 0 6.8 3.4 3.4 0 0 0 0-6.8z"],
  appearance: ["f", "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"],
  message: ["f", "M12 3.5c5 0 9 3.4 9 7.6s-4 7.6-9 7.6c-1 0-2-.1-2.9-.4L4.5 20l1.2-3.6C4 15 3 13.1 3 11.1 3 6.9 7 3.5 12 3.5z"],
  ultra: ["f", "M12 3.5a9.5 9.5 0 0 0-8.9 12.8 1.2 1.2 0 0 0 1.1.8h15.6a1.2 1.2 0 0 0 1.1-.8A9.5 9.5 0 0 0 12 3.5zm0 2.4a7.1 7.1 0 0 1 6.9 8.8H5.1A7.1 7.1 0 0 1 12 5.9z", '<path fill="#fff" d="M13.2 14.1a1.7 1.7 0 1 1-2.3-2.4l5.6-3.6z"/>'],
  home: ["r", '<rect fill="#fff" x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect fill="#fff" x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect fill="#fff" x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect fill="#fff" x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>'],
  widgets: ["r", '<rect fill="#fff" x="3" y="3" width="10" height="18" rx="2.5"/><rect fill="#fff" x="15" y="3" width="6" height="8" rx="2"/><rect fill="#fff" x="15" y="13" width="6" height="8" rx="2"/>'],
  sun: ["l", "M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4", '<circle cx="12" cy="12" r="4"/>'],
  cube: ["l", "M12 3 20 7.5v9L12 21l-8-4.5v-9zM4 7.5l8 4.5 8-4.5M12 12v9"],
  route: ["l", "M6 19.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM18 8.5a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM6 15.5V12a3 3 0 0 1 3-3h6M15 6.5l3 0"],
  plus: ["l", "M12 4.5v15M4.5 12h15"],
  heart: ["f", "M12 20.6l-1.4-1.3C5.4 14.6 2 11.5 2 7.7 2 4.6 4.4 2.2 7.5 2.2c1.7 0 3.4.8 4.5 2.1 1.1-1.3 2.8-2.1 4.5-2.1 3.1 0 5.5 2.4 5.5 5.5 0 3.8-3.4 6.9-8.6 11.6z"],
  phone: ["f", "M7.2 3.5c.6-.3 1.3-.1 1.7.4l2.3 3.1c.4.5.4 1.2 0 1.7l-1.3 1.6c1 2 2.6 3.6 4.6 4.6l1.6-1.3c.5-.4 1.2-.4 1.7 0l3.1 2.3c.5.4.7 1.1.4 1.7l-1 2.1c-.4.8-1.3 1.2-2.2 1-7.1-1.6-11.8-6.3-13.4-13.4-.2-.9.2-1.8 1-2.2z"],
  shuffle: ["l", "M3.5 7h3.2c2.3 0 3.6 1.2 5 3.6l1.4 2.6c1.4 2.4 2.7 3.8 5 3.8h2.4M3.5 17h3.2c1.4 0 2.4-.5 3.3-1.5M14.4 8.5c.9-1 1.9-1.5 3.3-1.5h2.8M18 4.5 20.5 7 18 9.5M18 14.5l2.5 2.5-2.5 2.5"],
  repeat: ["l", "M5 11V9.5A3 3 0 0 1 8 6.5h11M16 3.5l3 3-3 3M19 13v1.5a3 3 0 0 1-3 3H5M8 20.5l-3-3 3-3"],
  minus: ["l", "M4.5 12h15"],
  mute: ["f", "M4 9h3.5L12 5v14l-4.5-4H4z", '<path d="M15.5 9.5l5 5M20.5 9.5l-5 5" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>'],
  speaker: ["f", "M4 9h3.5L12 5v14l-4.5-4H4z", '<path d="M15 9a4 4 0 0 1 0 6M17.5 6.5a7.5 7.5 0 0 1 0 11" fill="none" stroke="#fff" stroke-width="1.8" stroke-linecap="round"/>'],
  layers: ["l", "M12 3.5 2.5 8.5 12 13.5l9.5-5zM2.5 13 12 18l9.5-5"],
  north: ["l", "M10 20.5 14.5 4l4.5 16.5-4.5-3zM3.5 9.5V3.5l4 6v-6"],
  warning: ["l", "M12 3.5 2.5 20h19zM12 9.5v5M12 17.3h.01"],
  wallpaper: ["l", "M3.5 16.5 9 11l4 4 2.5-2.5 5 5", '<rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="15.5" cy="8.8" r="1.6"/>'],
  sidebar: ["l", "M9 4v16", '<rect x="3" y="4" width="18" height="16" rx="3"/>'],
  display: ["l", "M8 20.5h8M12 16v4.5", '<rect x="3" y="4" width="18" height="12" rx="2"/>'],
  flag: ["r", '<rect fill="#fff" x="4.5" y="3" width="1.8" height="18" rx=".9"/><path fill="#fff" d="M7.2 4h12.3v9.5H7.2z"/><path fill="#0008" d="M7.2 4h3.1v3.2H7.2zm6.2 0h3v3.2h-3zm-3.1 3.2h3.1v3.1h-3.1zm6.1 0h3.1v3.1h-3.1zM7.2 10.3h3.1v3.2H7.2zm6.2 0h3v3.2h-3z"/>'],
  radio: ["l", "M4.5 9.5h15a1.5 1.5 0 0 1 1.5 1.5v7.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5V11a1.5 1.5 0 0 1 1.5-1.5zM6 9.5 17 4M7 13.5h5M7 16.5h5", '<circle cx="16.5" cy="15" r="2.3"/>'],
  play: ["f", "M7 4.5v15l12.5-7.5z"], next: ["f", "M3 5.5v13l8.5-6.5zM12 5.5v13l8.5-6.5z"], previous: ["f", "M21 5.5v13L12.5 12zM12 5.5v13L3.5 12z"],
  stop: ["r", '<rect fill="#fff" x="6" y="6" width="12" height="12" rx="2"/>'],
  globe: ["l", "M3 12h18M12 3c2.5 2.6 3.8 5.6 3.8 9s-1.3 6.4-3.8 9M12 3c-2.5 2.6-3.8 5.6-3.8 9s1.3 6.4 3.8 9", '<circle cx="12" cy="12" r="9"/>'],
  zoom: ["l", "M15.5 15.5 20.5 20.5M10.5 8v5M8 10.5h5", '<circle cx="10.5" cy="10.5" r="6.5"/>'],
  contrast: ["l", "M12 3v18", '<circle cx="12" cy="12" r="9"/><path d="M12 3a9 9 0 0 1 0 18z" fill="#fff" stroke="none"/>'],
  car: ["l", "M6 17v2.2M18 17v2.2M4.5 12l1.6-4.6A2 2 0 0 1 8 6h8a2 2 0 0 1 1.9 1.4l1.6 4.6M7.5 14.5h.01M16.5 14.5h.01", '<rect x="3.5" y="12" width="17" height="5" rx="1.6"/>'],
  curve: ["l", "M6 20.5V14a6 6 0 0 1 6-6h6.5M15 4.5 18.5 8 15 11.5"],
  update: ["l", "M19.5 12a7.5 7.5 0 0 1-13 5.1M4.5 12a7.5 7.5 0 0 1 13-5.1M17.5 3.5v3.4h-3.4M6.5 20.5v-3.4h3.4"],
  info: ["l", "M12 11v5.5M12 7.6h.01", '<circle cx="12" cy="12" r="9"/>'],
  wheel: ["l", "M3.5 12h5.4M15.1 12h5.4M12 15.1v5.4", '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="3.1"/>'],
  pointer: ["l", "M6 3.5 18.5 11l-5.6 1.6-3 5.4z"],
  target: ["l", "M12 2.5v4.5M12 17v4.5M2.5 12H7M17 12h4.5", '<circle cx="12" cy="12" r="6"/>'],
  crop: ["l", "M6.5 2.5v15h15M2.5 6.5h15v15"],
  grid: ["l", "M3.5 9.2h17M3.5 14.8h17M9.2 3.5v17M14.8 3.5v17", '<rect x="3.5" y="3.5" width="17" height="17" rx="2.5"/>'],
  mirror: ["l", "M12 3v18M9 7.5 4 17h5zM15 7.5l5 9.5h-5z"],
  handle: ["l", "M16.5 8.5v7", '<rect x="3" y="4" width="18" height="16" rx="3"/>'],
  updown: ["l", "M8 9.5 12 5.5l4 4M8 14.5l4 4 4-4"],
  pause: ["r", '<rect fill="#fff" x="6" y="4.5" width="4" height="15" rx="1.2"/><rect fill="#fff" x="14" y="4.5" width="4" height="15" rx="1.2"/>'],
  up: ["l", "m6 15 6-6 6 6"], down: ["l", "m6 9 6 6 6-6"],
  check: ["l", "m5 12.5 4.5 4.5L19 7.5"], back: ["l", "m15 5-7 7 7 7"], chevron: ["l", "m9 5 7 7-7 7"],
  // Suchen in den Karten-Apps: Lupe, Tastatur, Schliessen, Loeschen, Umschalt, Uhr (zuletzt), Stern (angepinnt), Kategorien
  search: ["l", "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.3 15.3 20 20"],
  keyboard: ["l", "M4 6.5h16a1.5 1.5 0 0 1 1.5 1.5v8a1.5 1.5 0 0 1-1.5 1.5H4A1.5 1.5 0 0 1 2.5 16V8A1.5 1.5 0 0 1 4 6.5zM6.5 10h.01M9.5 10h.01M12.5 10h.01M15.5 10h.01M18 10h.01M8 14h8"],
  close: ["l", "M6.5 6.5l11 11M17.5 6.5l-11 11"],
  backspace: ["l", "M9 5.5h10.5A1.5 1.5 0 0 1 21 7v10a1.5 1.5 0 0 1-1.5 1.5H9L3 12zM11.5 9.5l5 5M16.5 9.5l-5 5"],
  shift: ["l", "M12 4 4 12.5h4.5V20h7v-7.5H20z"],
  clock: ["l", "M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17zM12 7.5V12l3 2"],
  star: ["f", "M12 3.2l2.6 5.5 6 .7-4.4 4.1 1.2 5.9L12 16.4l-5.4 3 1.2-5.9-4.4-4.1 6-.7z"],
  fuel: ["l", "M5 20.5V5a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 14 5v15.5M3.5 20.5h12M5 10h9M14 8.5l3 2.5v6.5a1.5 1.5 0 0 0 3 0V9l-2.5-3"],
  food: ["l", "M7 3.5v17M4.5 3.5v5a2.5 2.5 0 0 0 5 0v-5M16.5 20.5v-17c-2 0-3.5 2.5-3.5 6.5 0 2 1 3.5 3.5 3.5"],
  bed: ["l", "M3 6v14M3 16.5h18V20M21 16.5V13a2.5 2.5 0 0 0-2.5-2.5H11v6M7 9.5a2 2 0 1 0 0 4 2 2 0 0 0 0-4z"],
  wrench: ["l", "M14.5 3.8a4.5 4.5 0 0 0-5.6 5.6l-5.4 5.4a1.8 1.8 0 0 0 2.6 2.6l5.4-5.4a4.5 4.5 0 0 0 5.6-5.6l-2.7 2.7-2.4-.6-.6-2.4z"],
  landmark: ["l", "M3.5 9.5 12 4l8.5 5.5zM5.5 9.5v8M9.5 9.5v8M14.5 9.5v8M18.5 9.5v8M3.5 20h17"],
  place: ["l", "M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11zM12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z"]
};
// Farben wie CabPlay (ui/defaults.js COLORS): oben hell, unten kraeftig
var CP_COLORS = { blue: ["#5ac8fa", "#0a84ff"], indigo: ["#8e8cff", "#4b44e0"], cyan: ["#7fe3ff", "#18a7d8"], green: ["#3ae374", "#1db954"], teal: ["#64e3d4", "#00a3a3"],
  orange: ["#ffb340", "#ff7a00"], red: ["#ff6b6b", "#e0312b"], pink: ["#ff8fb8", "#ff2d78"], purple: ["#c38bff", "#7d3cff"], gray: ["#a1a1a6", "#636366"] };
function cpSvg(name, col, sw) {
  var I = CP_ICONS[name]; if (!I) return "none"; col = col || "#fff";
  // im Spiel (Gameface) bleiben SVG-Bilder unsichtbar: vorgerendertes PNG vom Server nehmen, wenn es das gibt
  var G = keep.icons && keep.icons["g:" + name + "_" + col.replace("#", "").toLowerCase()];
  if (G) return "url('" + G + "')";
  var body = I[0] === "f" ? '<path fill="' + col + '" fill-rule="evenodd" d="' + I[1] + '"/>' + (I[2] || "") : I[0] === "r" ? I[1]
    : '<g fill="none" stroke="' + col + '" stroke-width="' + (sw || 2.4) + '" stroke-linecap="round" stroke-linejoin="round"><path d="' + I[1] + '"/>' + (I[2] || "") + '</g>';
  if (col !== "#fff") body = body.split('"#fff"').join('"' + col + '"');
  return svgUrl(24, 24, body);
}
function mixWhite(hx, f) { var n = parseInt(hx.slice(1), 16), c = [n >> 16, (n >> 8) & 255, n & 255].map(function (v) { return Math.round(v + (255 - v) * f); }); return "rgb(" + c.join(",") + ")"; }
// Farbiges Quadrat mit Symbol wie CabPlay .badge (3,6 rem, Radius 1 rem, Innenabstand 0,65 rem)
function cpBadge(parent, x, y, sz, name, color) {
  var C2 = CP_COLORS[color] || CP_COLORS.gray, pd = sz * 0.18;
  var b = box(parent, x, y, sz, sz, "border-radius:" + Math.round(sz * 0.28) + "px;background:linear-gradient(180deg," + mixWhite(C2[0], 0.22) + " 0%," + C2[0] + " 38%," + C2[1] + " 100%);");
  box(b, pd, pd, sz - 2 * pd, sz - 2 * pd, "background-size:100% 100%;background-image:" + cpSvg(name) + ";");
  return b;
}
screens.settings = function () {
  var all = API.cfg() || {}, st = keep.setStack || (keep.setStack = []), page = st[st.length - 1] || "main";
  var WG = [["clock", "Uhr"], ["fuel", "Tank"], ["laps", "Runde & Sektoren"], ["cal", "Termine"], ["music", "Jetzt läuft"], ["weather", "Wetter"], ["trip", "Bordcomputer"]];
  var OPT = {
    theme: ["Darstellung", [["auto", "Nach Uhrzeit"], ["lights", "Nach Scheinwerfer"], ["light", "Hell"], ["dark", "Dunkel"]], cfg.theme || "auto"],
    iconStyle: ["Symbole", [["color", "Standard"], ["dark", "Dunkel"], ["clear", "Klar"]], iconStyle()],
    units: ["Einheiten", [["metric", "Metrisch (km/h, km, °C, l)"], ["imperial", "Imperial (mph, mi, °F, gal)"]], IMP ? "imperial" : "metric"],
    lang: ["Sprache", [["de", "Deutsch"], ["en", "English"]], LANG],
    mapStyle: ["Stil", [["apple", "Apple Karten"], ["google", "Google Maps"]], cfg.mapStyle],
    mapZoom: ["Zoom", [["auto", "Automatisch"], ["near", "Nah"], ["mid", "Mittel"], ["far", "Weit"]], cfg.mapZoom],
    mapTheme: ["Farbe", [["auto", "Wie Darstellung"], ["light", "Hell"], ["dark", "Dunkel"]], cfg.mapTheme],
    musicIcon: ["Musik-Symbol", [["auto", "Automatisch (nach Player)"], ["apple", "Apple Music"], ["spotify", "Spotify"]], cfg.musicIcon],
    phoneBattery: ["Handy-Akku", [["off", "Aus"], ["on", "Anzeigen"], ["charging", "Lädt (Ladekabel)"], ["fuel", "Tankstand"]], cfg.phoneBattery || "charging"],
    phoneSignal: ["Mobilfunk", [["auto", "Dynamisch (nach Verbindung)"], ["5g", "Immer 5G"], ["lte", "Immer LTE"], ["off", "Aus"]], cfg.phoneSignal || "auto"],
    modeShow: ["Fahrmodus-Wechsel", [["corsa", "CorsaPlay-Seite"], ["game", "Spiel-Display (wie im echten Auto)"], ["off", "Aus"]], cfg.modeShow],
    bootLogo: ["Startbild", [["corsaplay", "CorsaPlay-Logo"], ["car", "Hersteller-Logo (vom Auto)"], ["off", "Keins"]], cfg.bootLogo],
    fps: ["Bildrate", [["normal", "Normal (10 Bilder/s)"], ["high", "Hoch (30 Bilder/s)"], ["max", "Maximal (60 Bilder/s)"]], cfg.fps],
    sidebar: ["Seitenleiste", [["auto", "Automatisch (Fahrerseite)"], ["left", "Links"], ["right", "Rechts"], ["bottom", "Unten"]], cfg.sidebar || "auto"],
    widgetL: ["Widget links", WG, all.widgetL || "clock"],
    dashLayout: ["Dashboard-Aufteilung", [["auto", "Automatisch"], ["stack", "Übereinander"], ["columns", "Nebeneinander"]], cfg.dashLayout],
    dashTop: ["Dashboard oben", [["car", "Fahrzeug"], ["weather", "Wetter"], ["cal", "Termine"], ["clock", "Uhr"], ["fuel", "Tank"], ["laps", "Runde & Sektoren"], ["trip", "Bordcomputer"]], cfg.dashTop],
    hudSide: ["Leiste im Spiel", [["right", "Rechts"], ["left", "Links"]], cfg.hudSide],
    widgetR: ["Widget rechts", WG, all.widgetR || "fuel"]
  };
  // Hintergruende: Liste vom Server (wie in der Seitenleiste), sonst die eingebauten Verlaeufe
  var WPL = keep.wpList || Object.keys(WPPAIR).map(function (n) { return [n, n]; }).concat(Object.keys(WPCSS).map(function (n) { return [n, n]; }));
  var wpName = cfg.wallpaper || "blue"; WPL.forEach(function (w) { if (w[0] === (cfg.wallpaper || "blue")) wpName = w[1]; });
  function optName(key) { var o = OPT[key], n = o[1][0][1]; o[1].forEach(function (x) { if (x[0] === o[2]) n = x[1]; }); return n.replace(/ \(.*\)$/, ""); }
  function open(p) { st.push(p); go("settings"); }
  // Zeilen: [Art, Symbol, Farbe, Text, ...] – link (Unterseite), choice (Auswahlseite), toggle, bright, app (eigene App oeffnen)
  var UP = keep.upd || {}, upNew = UP.status === "ready" || UP.status === "available";
  var tel0 = API.shared && API.shared.telemetry, connTxt = tel0 && tel0.source === "acevo" ? "Mit dem Spiel verbunden" : tel0 ? "Demo" : "Nicht verbunden";
  // Aufbau wie die Einstellungen in iOS/CarPlay und CabPlay: eine Spalte, Profilkarte, Systemgruppen, unten "Apps" (nur Apps mit eigenen Optionen)
  var P = {
    main: { title: "Einstellungen", groups: [
      (upNew ? [null, [["link", "update", "green", "Softwareupdate verfügbar", "update", UP.latest]]] : null),
      [null, [["link", "settings", "gray", "Allgemein", "general"], ["link", "sun", "blue", "Anzeige & Helligkeit", "display", optName("theme")],
              ["link", "home", "indigo", "Home-Bildschirm & App-Icons", "homeset", optName("iconStyle")], ["link", "wallpaper", "cyan", "Hintergrund", "wallpaper", wpName], ["link", "widgets", "indigo", "Widgets", "widgets"]]],
      [null, [["link", "message", "red", "Mitteilungen", "notify", cfg.notifyOn ? "" : "Aus"], ["link", "speaker", "red", "Töne", "sounds", cfg.speedWarn ? "Warnton ein" : ""]]],
      ["Apps", [["link", "@map", null, MS() === "google" ? "Google Maps" : "Karten", "maps", optName("mapStyle")],
                ["choice", "@music", null, "Musik", "musicIcon", optName("musicIcon")],
                ["link", "@radio", null, "Radio", "radioset", cfg.radioCar ? "Klang wie im Auto" : ""]]]].filter(Boolean) },
    radioset: { title: "Radio", groups: [[null, [["toggle", "car", "red", "Klang wie im Auto", "radioCar", !!cfg.radioCar]],
      "Das Radio klingt wie eine Auto-Anlage: Türlautsprecher links und rechts, Hochtöner vorne, leisere Lautsprecher hinten und Bass, alles räumlich um den Fahrerplatz mit Innenraum-Hall (mit Kopfhörern am deutlichsten). Mit dem Tempo wird es lauter, damit es den Motor übertönt. Der Ton läuft neben dem Spiel her, nicht über dessen Soundsystem."]] },
    general: { title: "Allgemein", groups: [[null, [["link", "info", "gray", "Info", "about"], ["link", "update", "gray", "Softwareupdate", "update", upNew ? "Neu: " + UP.latest : ""]]],
      [null, [["choice", "globe", "blue", "Sprache", "lang", optName("lang")], ["choice", "ultra", "orange", "Einheiten", "units", optName("units")]]],
      ["Lenkrad", [["toggle", "wheel", "gray", "Taste wechselt App", "pageCycle", cfg.pageCycle]], "Die Taste „Display Page Cycle“ wechselt die CorsaPlay-App. Im Spiel schaltet sie auch den Tacho um."]] },
    about: { title: "Info", groups: [[null, [["info", null, null, "Name", "", "CorsaPlay"], ["info", null, null, "Version", "", UP.current || "–"], ["info", null, null, "Verbindung", "", connTxt]]],
      [null, [["info", null, null, "Einheiten", "", optName("units")], ["info", null, null, "Kartenstil", "", optName("mapStyle")]], "CorsaPlay ist ein Fan-Projekt und nicht mit Apple, Google oder KUNOS Simulazioni verbunden."]] },
    notify: { title: "Mitteilungen", groups: [[null, [["toggle", "message", "red", "Mitteilungen zeigen", "notifyOn", cfg.notifyOn]],
        "Banner unten im Display wie bei CarPlay. Antippen schließt sie, beim Tank-Assistenten startet es die Route zur nächsten Tankstelle."],
      ["Fahrmodus", [["choice", "ultra", "red", "Fahrmodus-Wechsel", "modeShow", optName("modeShow")]],
        "Gilt nur für dieses Auto. „Spiel-Display“: CorsaPlay blendet sich beim Umschalten des Fahrmodus kurz aus, das echte Display des Autos zeigt den Modus. „Aus“: z. B. wenn der Tacho den Wechsel schon zeigt."]]
      .concat(cfg.notifyOn ? [["Was du bekommst", NOTIFY.map(function (n) { return ["toggle", n[3], n[4], n[1], "n_" + n[0], cfg.notify[n[0]]]; }),
        "Rundenzeiten, Sprit, Reifen, Boxengasse, Flaggen, Schaden und Wetter kommen aus dem Spiel. Tempolimit nur in der Eifel."]] : []) },
    sounds: { title: "Töne", groups: [[null, [["toggle", "speaker", "red", "Warnton bei zu schnell", "speedWarn", cfg.speedWarn]], "Wie CabPlay: zweimal Piep, wenn du mehr als 5 km/h über dem Tempolimit fährst, solange du zu schnell bist alle 8 Sekunden wieder."]] },
    display: { title: "Anzeige & Helligkeit", groups: [
      ["Darstellung", [["choice", "contrast", "blue", "Hell / Dunkel", "theme", optName("theme")]]],
      ["Bildrate", [["choice", "ultra", "orange", "Bildrate", "fps", optName("fps")]], "Höher wirkt flüssiger (Tacho, Karte), kostet aber etwas Leistung im Spiel."],
      ["Startbild", [["choice", "display", "green", "Startbild", "bootLogo", optName("bootLogo")]], "Beim Einschalten der Zündung. „Hersteller-Logo“: das Startbild des Autos aus dem Spiel, wie im echten Auto."],
      ["Hintergrund", [["link", "wallpaper", "cyan", "Hintergrund", "wallpaper", wpName]]],
      ["Helligkeit", [["bright", "sun", "blue", "Helligkeit"], ["toggle", "appearance", "indigo", "Nachts dunkler", "nightDim", cfg.nightDim]], "Nachts (Spielzeit 20 bis 6 Uhr) oder mit Licht zusätzlich dunkler."],
      ["Statusleiste", [["choice", "phone", "green", "Handy-Akku", "phoneBattery", optName("phoneBattery")], ["choice", "phone", "blue", "Mobilfunk", "phoneSignal", optName("phoneSignal")]],
        "Empfang und Akku des „Handys“ oben in der Seitenleiste, nur zur Optik (wie CabPlay). „Anzeigen“: der Akku wird langsam leerer, „Lädt“: am Ladekabel, grün mit Blitz. „Tankstand“ zeigt den Sprit."]] },
    homeset: { title: "Home-Bildschirm & App-Icons", groups: [[null, [["edit", "home", "indigo", "Symbole", "style", optName("iconStyle")], ["link", "wallpaper", "cyan", "Hintergrund", "wallpaper", wpName], ["edit", "widgets", "blue", "Home-Bildschirm bearbeiten", "move"]],
        "Beim Bearbeiten wackeln die Symbole: ziehen zum Verschieben."],
      ["Seitenleiste", [["choice", "sidebar", "gray", "Seitenleiste", "sidebar", optName("sidebar")], ["choice", "sidebar", "blue", "Leiste im Spiel", "hudSide", optName("hudSide")]],
        "„Automatisch“: auf der Fahrerseite, beim Rechtslenker rechts, bei hochkanten Displays unten."]] },
    wallpaper: { title: "Hintergrund", groups: [] },
    widgets: { title: "Widgets", groups: [[null, [["choice", "widgets", "indigo", "Widget links", "widgetL", optName("widgetL")], ["choice", "widgets", "indigo", "Widget rechts", "widgetR", optName("widgetR")]],
      "Die zwei kleinen Kacheln auf der Seite Widgets."],
      ["Dashboard", [["choice", "widgets", "blue", "Dashboard-Aufteilung", "dashLayout", optName("dashLayout")], ["choice", "widgets", "blue", "Dashboard oben", "dashTop", optName("dashTop")]], "Mit Navi-Ziel zeigt das Widget über der Musik immer die Abbiegehinweise."]] },
    update: { title: "Softwareupdate", groups: [] },
    maps: { title: MS() === "google" ? "Google Maps" : "Karten", groups: [
      [null, [["choice", "layers", "green", "Stil", "mapStyle", optName("mapStyle")], ["choice", "zoom", "blue", "Zoom", "mapZoom", optName("mapZoom")], ["choice", "contrast", "indigo", "Farbe", "mapTheme", optName("mapTheme")],
              ["toggle", "cube", "teal", "3D", "map3d", cfg.map3d]]],
      [null, [["toggle", "car", "orange", "Andere Fahrzeuge", "otherCars", cfg.otherCars]]],
      ["Rennstrecke", [["toggle", "curve", "red", "Kurvenhinweise", "trackTurns", cfg.trackTurns], ["toggle", "flag", "purple", "Sektoren & Bremspunkte", "trackMarks", cfg.trackMarks]],
        "Auf Rennstrecken: Hinweise wie „Haarnadel rechts“ und die Sektorgrenzen und Bremspunkte aus dem Spiel auf der Karte."]] }
  };
  var choice = /^choice:/.test(page) ? page.slice(7) : null, def = choice ? null : P[page] || P.main;
  var title = choice ? OPT[choice][0] : def.title, sub = page !== "main";
  // Kopf: Unterseite mit rundem Glas-Zurueck-Knopf und Titel daneben, Hauptseite mit grossem Titel wie iOS
  var hs = Math.min(k(5.4), SW * 0.07), y = SY + k(1.4), CW = Math.min(SW - k(8), k(130)), X = SX + (SW - k(8) - CW) / 2, RH = k(6.6), bz = k(3.6), gap = k(1.6);
  if (sub) {
    var bb = k(5.8), back = box(scr, SX + k(1), y, bb, bb, "border-radius:50%;" + GLASS);
    box(back, bb * 0.24, bb * 0.24, bb * 0.52, bb * 0.52, "background-size:100% 100%;background-image:" + cpSvg("back", INK, 2.6) + ";");
    tap(back, function () { st.pop(); go("settings"); });
    txt(scr, SX + bb + k(3), y + (bb - hs * 0.8) / 2 - k(0.2), SW - bb - k(4), hs, DARK + "font-weight:bold;font-size:" + Math.round(hs * 0.72) + "px;", title);
    y += bb + k(2.6);
  } else {
    txt(scr, SX + k(2), y, SW * 0.6, hs * 1.25, DARK + "font-weight:bold;font-size:" + Math.round(hs) + "px;", title);
    y += hs * 1.25 + k(2.2);
  }
  // Inhalt scrollt unter dem Kopf wie in iOS (Mausrad, senkrecht wischen oder die Pfeile rechts unten); Position je Seite gemerkt
  var top0 = y - k(0.6), clip = box(scr, SX, top0, SW, SY + SH - top0, "overflow:hidden;"), sKey = st.join(">") || "main", SS = keep.setScroll || (keep.setScroll = {});
  var cont = box(clip, -SX, -top0 - (SS[sKey] || 0), AW, 10, ""), scr0 = scr; scr = cont; keep.setKey = sKey; var tap0 = (TAPS || []).length;
  try {
  var SEPL = "background:" + SEPC + ";", LAB = DARK + "font-size:" + k(2.1) + "px;", VAL = MUTED + "text-align:right;font-size:" + k(2.1) + "px;";
  function chev(row, cw) { box(row, cw - k(2) - k(1.8), (RH - k(2.2)) / 2, k(1.8), k(2.2), "background-size:100% 100%;opacity:0.35;background-image:" + cpSvg("chevron", INK, 3) + ";"); }
  function groupAt(x, yy, cw, rows) {
    var card2 = box(scr, x, yy, cw, rows.length * RH, "border-radius:" + k(2.2) + "px;overflow:hidden;" + GLASS);
    rows.forEach(function (r, i) {
      var ry = i * RH, row = box(card2, 0, ry, cw, RH, ""), lx = k(2);
      if (r[1]) { lx = k(2) + bz + k(1.4); if (r[1].charAt(0) === "@") icon(row, r[1].slice(1), k(2), (RH - bz) / 2, bz); else cpBadge(row, k(2), (RH - bz) / 2, bz, r[1], r[2]); }
      if (i) box(card2, lx, ry, cw - lx, 1, SEPL);
      // Wert rechts so breit wie noetig, die Beschriftung bekommt den Rest
      var vw = r[5] && typeof r[5] === "string" ? Math.min(cw * 0.45, textW(tr(r[5]), k(2.1)) + k(1)) : 0, vx = cw - k(2) - k(2.8) - vw;
      txt(row, lx, (RH - k(2.6)) / 2, (r[0] === "toggle" ? cw - k(11) : r[0] === "bright" ? cw - k(26) : vx - k(1)) - lx, k(2.6), LAB, r[3]);
      if (r[0] === "info") txt(row, cw * 0.4, (RH - k(2.6)) / 2, cw * 0.6 - k(2), k(2.6), VAL, r[5]);
      else if (r[0] === "edit") {
        if (r[5]) txt(row, vx, (RH - k(2.6)) / 2, vw, k(2.6), VAL, r[5]);
        chev(row, cw); tap(row, function () { keep.editFrom = (keep.setStack || []).slice(); keep.editHome = r[4]; go("home"); });
      }
      else if (r[0] === "link" || r[0] === "choice" || r[0] === "app") {
        if (r[5]) txt(row, vx, (RH - k(2.6)) / 2, vw, k(2.6), VAL, r[5]);
        chev(row, cw);
        tap(row, function () { if (r[0] === "app") go(r[4]); else open(r[0] === "choice" ? "choice:" + r[4] : r[4]); });
      } else if (r[0] === "toggle") {
        var on = !!r[5], sw = k(7.2), sh = k(4.2), t = box(row, cw - k(2) - sw, (RH - sh) / 2, sw, sh, "border-radius:" + sh + "px;background:" + (on ? "#34c759" : TRACK) + ";");
        box(t, on ? sw - sh + k(0.3) : k(0.3), k(0.3), sh - k(0.6), sh - k(0.6), "border-radius:50%;background:#fff;box-shadow:0 " + k(0.2) + "px " + k(0.5) + "px rgba(0,0,0,0.25);");
        tap(row, function () { setCfgKey(r[4], !on); });
      } else if (r[0] === "bright") {
        var br = cfg.brightness, kb = k(4.4), bx = cw - k(2) - kb * 2 - k(9);
        [[bx, "−", -10], [bx + kb + k(9), "+", 10]].forEach(function (d) {
          var b2 = box(row, d[0], (RH - kb) / 2, kb, kb, "border-radius:50%;background:" + TRACK + ";");
          txt(b2, 0, (kb - k(3)) / 2 - k(0.1), kb, k(3), DARK + "text-align:center;font-weight:bold;font-size:" + k(2.8) + "px;", d[1]);
          tap(b2, function () { setCfgKey("brightness", Math.max(30, Math.min(100, br + d[2]))); });
        });
        txt(row, bx + kb, (RH - k(2.6)) / 2, k(9), k(2.6), DARK + "text-align:center;font-weight:600;font-size:" + k(2.1) + "px;", br + " %");
      }
    });
    return yy + rows.length * RH;
  }
  function note(x, yy, cw, t) { var n = txt(scr, x + k(2), yy + k(0.8), cw - k(4), k(4.8), MUTED + "white-space:normal;line-height:1.35;font-size:" + k(1.7) + "px;", t); return yy + k(5.4); }
  function gtitle(x, yy, cw, t) { txt(scr, x + k(2), yy, cw, k(2.4), MUTED + "font-weight:600;letter-spacing:0.04em;text-transform:uppercase;font-size:" + k(1.7) + "px;", t); return yy + k(3.4); }
  if (choice) {
    // Auswahl wie iOS: Liste mit blauem Haekchen beim gewaehlten Wert
    var o = OPT[choice], card3 = box(scr, X, y, CW, o[1].length * RH, "border-radius:" + k(2.2) + "px;overflow:hidden;" + GLASS);
    o[1].forEach(function (x2, i) {
      var row = box(card3, 0, i * RH, CW, RH, "");
      if (i) box(card3, k(2), i * RH, CW - k(2), 1, SEPL);
      txt(row, k(2), (RH - k(2.6)) / 2, CW - k(10), k(2.6), LAB, x2[1]);
      if (x2[0] === o[2]) box(row, CW - k(2) - k(2.6), (RH - k(2.6)) / 2, k(2.6), k(2.6), "background-size:100% 100%;background-image:" + cpSvg("check", "#0a84ff", 2.8) + ";");
      else tap(row, function () { if (choice === "modeShow" && car) setCarKey("modeShow", x2[0]); else setCfgKey(choice, x2[0]); });
    });
    return;
  }
  if (page === "wallpaper") {
    // Kacheln wie die Hintergrund-Auswahl in CabPlay: Vorschau im aktuellen Hell/Dunkel, Name darunter, gewaehlter mit blauem Rand
    var cols = SW > k(150) ? 5 : 4, tg = k(2), tw2 = (CW - (cols - 1) * tg) / cols, th2 = tw2 * 0.62, cur2 = cfg.wallpaper || "blue";
    WPL.forEach(function (w, i) {
      var cx = X + (i % cols) * (tw2 + tg), cy = y + Math.floor(i / cols) * (th2 + k(5.4));
      var css = WPCSS[w[0]] || (WPPAIR[w[0]] ? wpSoft(WPPAIR[w[0]][TH === "dark" ? 1 : 0]) : "#636366"), sel = w[0] === cur2, bw = Math.max(2, k(0.45));
      var t2 = box(scr, cx, cy, tw2, th2, "box-sizing:border-box;border-radius:" + k(1.8) + "px;overflow:hidden;background:" + css + ";" + (sel ? "border:" + bw + "px solid #0a84ff;" : "border:1px solid " + SEPC + ";"));
      if (sel) { var cb2 = k(3.2), ck = box(t2, tw2 - cb2 - k(0.9), th2 - cb2 - k(0.9), cb2, cb2, "border-radius:50%;background:#0a84ff;"); box(ck, cb2 * 0.2, cb2 * 0.2, cb2 * 0.6, cb2 * 0.6, "background-size:100% 100%;background-image:" + cpSvg("check", "#fff", 3) + ";"); }
      txt(scr, cx, cy + th2 + k(0.8), tw2, k(2.6), (sel ? DARK + "font-weight:600;" : MUTED) + "text-align:center;font-size:" + k(1.9) + "px;", w[1]);
      if (!sel) tap(t2, function () { setCfgKey("wallpaper", w[0]); });
    });
    note(X, y + Math.ceil(WPL.length / cols) * (th2 + k(5.4)) - k(1), CW, "Der Hintergrund folgt Hell und Dunkel.");
    return;
  }
  if (page === "update") {
    // Softwareupdate wie iOS: Karte mit Symbol, Version und Zustand, Neuerungen, darunter der Knopf (app/updater.js)
    var S2 = UP.status || "none", ready = S2 === "ready", uh = k(10.5), card4 = box(scr, X, y, CW, uh, "border-radius:" + k(2.2) + "px;" + GLASS), iz = k(6.4), ci = keep.icons && keep.icons.corsaplay;
    box(card4, k(2), (uh - iz) / 2, iz, iz, "border-radius:" + Math.round(iz * 0.24) + "px;" + (ci ? "background-size:100% 100%;background-image:url('" + ci + "');" : "background:#e0312b;"));
    var head = upNew ? "CorsaPlay " + UP.latest : "CorsaPlay " + (UP.current || "");
    var line = S2 === "checking" ? "Suche nach Updates …" : S2 === "downloading" ? "Wird geladen …" : ready ? (UP.pending ? "Wird installiert, sobald AC EVO beendet ist" : "Geladen und geprüft · bereit zur Installation")
      : S2 === "available" ? (UP.installed ? "Neue Version verfügbar" : "Neue Version auf GitHub (Releases)") : S2 === "installing" ? "Wird installiert …" : S2 === "current" ? "CorsaPlay ist auf dem neuesten Stand" : S2 === "error" ? "Prüfen nicht möglich" : "Noch nicht geprüft";
    txt(card4, k(2) + iz + k(1.6), uh / 2 - k(3.1), CW - iz - k(6), k(3), DARK + "font-weight:bold;font-size:" + k(2.5) + "px;", head);
    txt(card4, k(2) + iz + k(1.6), uh / 2 + k(0.3), CW - iz - k(6), k(2.4), MUTED + "font-size:" + k(1.8) + "px;", line);
    y += uh + gap;
    if (upNew && UP.notes) {
      var nl = UP.notes.split("\n").slice(0, 5), nh = k(2) + nl.length * k(3);
      var nc = box(scr, X, y, CW, nh, "border-radius:" + k(2.2) + "px;" + GLASS);
      nl.forEach(function (l, i) { txt(nc, k(2), k(1) + i * k(3), CW - k(4), k(2.6), DARK + "font-size:" + k(1.8) + "px;", "- " + l); });
      y += nh + gap;
    }
    var label = ready ? (UP.pending ? "Installation abbrechen" : "Nach dem Spielen installieren") : "Jetzt suchen", busy2 = S2 === "checking" || S2 === "downloading" || S2 === "installing";
    var btn = box(scr, X, y, CW, RH, "border-radius:" + k(2.2) + "px;" + GLASS + (busy2 ? "opacity:0.5;" : ""));
    txt(btn, 0, (RH - k(2.6)) / 2, CW, k(2.6), "text-align:center;font-weight:600;font-size:" + k(2.1) + "px;color:" + (UP.pending ? "#ff453a" : "#0a84ff") + ";", label);
    if (!busy2) tap(btn, function () { API.send({ t: "update", cmd: ready ? (UP.pending ? "cancel" : "install") : "check" }); });
    note(X, y + RH, CW, "CorsaPlay sucht alle 6 Stunden selbst. Der Installer wird geprüft (SHA-256) und erst nach dem Beenden von AC EVO still installiert, danach startet CorsaPlay neu.");
    return;
  }
  if (page === "main") {
    // Profilkarte wie die Apple-ID-Karte in iOS: CorsaPlay-Symbol, Name, Verbindung und Version; Tippen oeffnet Info
    var PH = k(9.6), pr = box(scr, X, y, CW, PH, "border-radius:" + k(2.2) + "px;" + GLASS), pz = k(6.4), cpi = keep.icons && keep.icons.corsaplay;
    box(pr, k(2), (PH - pz) / 2, pz, pz, "border-radius:" + Math.round(pz * 0.24) + "px;" + (cpi ? "background-size:100% 100%;background-image:url('" + cpi + "');" : "background:linear-gradient(180deg,#ff6b6b,#c8102e);"));
    txt(pr, k(2) + pz + k(1.6), PH / 2 - k(3), CW - pz - k(9), k(3), DARK + "font-weight:bold;font-size:" + k(2.5) + "px;", "CorsaPlay");
    refs.setStatus = txt(pr, k(2) + pz + k(1.6), PH / 2 + k(0.3), CW - pz - k(9), k(2.4), MUTED + "font-size:" + k(1.8) + "px;", connTxt);
    box(pr, CW - k(2) - k(1.8), (PH - k(2.2)) / 2, k(1.8), k(2.2), "background-size:100% 100%;opacity:0.35;background-image:" + cpSvg("chevron", INK, 3) + ";");
    tap(pr, function () { open("about"); });
    y += PH + gap * 1.6;
  }
  def.groups.forEach(function (g) {
    if (g[0]) y = gtitle(X, y, CW, g[0]);
    y = groupAt(X, y, CW, g[1]);
    y = g[2] ? note(X, y, CW, g[2]) + gap * 0.6 : y + gap * 1.6;
  });
  } finally {
    scr = scr0;
    for (var ti = tap0; ti < (TAPS || []).length; ti++) if (!TAPS[ti].__clip) TAPS[ti].__clip = clip; // weggescrollte Zeilen nicht antippbar
    var bot = 0;
    for (var ci = 0; ci < cont.children.length; ci++) { var ce = cont.children[ci]; bot = Math.max(bot, (parseFloat(ce.style.top) || 0) + (parseFloat(ce.style.height) || 0)); }
    var maxS = Math.max(0, bot + k(3) - (SY + SH));
    if ((SS[sKey] || 0) > maxS) SS[sKey] = maxS;
    cont.style.top = (-top0 - (SS[sKey] || 0)) + "px"; keep.setMax = maxS;
    if (maxS > 0) {
      // Pfeile wie CabPlay (.scroll-arrows): Glas-Knoepfe rechts unten, blaettern um 60 % der Hoehe
      var ab = k(5.4);
      [[-1, "up"], [1, "down"]].forEach(function (d, i) {
        var en = d[0] < 0 ? (SS[sKey] || 0) > 0 : (SS[sKey] || 0) < maxS;
        var b3 = box(scr, SX + SW - ab - k(1), SY + SH - (2 - i) * (ab + k(1)), ab, ab, "border-radius:50%;" + GLASS + (en ? "" : "opacity:0.35;"));
        box(b3, ab * 0.25, ab * 0.25, ab * 0.5, ab * 0.5, "background-size:100% 100%;background-image:" + cpSvg(d[1], INK, 2.6) + ";");
        if (en) tap(b3, function () { settingsScroll(d[0] * (SY + SH - top0) * 0.6); });
      });
    }
  }
};
function settingsScroll(d) {
  var SS = keep.setScroll || (keep.setScroll = {}), key = keep.setKey || "main", v = Math.max(0, Math.min(keep.setMax || 0, (SS[key] || 0) + d));
  if (v === (SS[key] || 0)) return false;
  SS[key] = v; go("settings"); return true;
}
// Radio wie CabPlay (ui/src/09b-radio.js, 04-radio.css): links "Jetzt laeuft" (Cover, sonst Senderlogo, sonst farbige
// Kachel mit Namen), Sender, Titel, Interpret, Zustand, Tasten und Lautstaerke; rechts Reiter und Senderkacheln (aktiv rot).
// Passen nicht alle Kacheln hin, blaettern Pfeile neben den Reitern. Abgespielt wird ausserhalb des Spiels (corsaplay-radio.exe).
var ST_COLORS = ["#e53935", "#1e88e5", "#43a047", "#fb8c00", "#8e24aa", "#00897b", "#3949ab", "#d81b60"];
function stationArt(parent, x, y, sz, st, rad) {
  var css = "border-radius:" + Math.round(rad) + "px;overflow:hidden;";
  if (!st) { var e = box(parent, x, y, sz, sz, css + "background:" + TRACK + ";"); box(e, sz * 0.25, sz * 0.25, sz * 0.5, sz * 0.5, "background-size:100% 100%;opacity:0.5;background-image:" + cpSvg("radio", INK, 1.6) + ";"); return e; }
  if (st.logo) return box(parent, x, y, sz, sz, css + "background-color:#fff;background-position:center;background-repeat:no-repeat;background-size:72%;background-image:url('" + st.logo + "');");
  var il = st.cat === "ilove", label = il ? (st.tag || st.name.replace(/^I LOVE\s*/, "") || "RADIO") : st.name, sum = 0;
  for (var i = 0; i < st.name.length; i++) sum += st.name.charCodeAt(i);
  var b = box(parent, x, y, sz, sz, css + "background:" + (il ? "#d4145a" : ST_COLORS[sum % ST_COLORS.length]) + ";");
  // Schrift so klein, dass das laengste Wort in die Kachel passt (wie CabPlay longestWord)
  var lw = Math.max(4, Math.max.apply(null, label.split(/\s+/).map(function (w) { return w.length; }))), fs2 = Math.min(sz * 0.2, sz * 0.84 / (lw * 0.74));
  // "I" und Herz: das Zeichen ♥ fehlt in der Schrift im Spiel (Kaestchen), daher das Herz als Bild (PNG-Zeichen)
  if (il) { var hs = sz * 0.27, hx = (sz - hs - sz * 0.2) / 2; txt(b, hx, sz * 0.14, sz * 0.14, sz * 0.36, "color:#fff;font-weight:800;font-size:" + Math.round(sz * 0.3) + "px;", "I"); box(b, hx + sz * 0.17, sz * 0.18, hs, hs, "background-size:100% 100%;background-image:" + cpSvg("heart", "#fff") + ";"); }
  // Zeilen schaetzen (Woerter, die nebeneinander passen), damit der Name senkrecht mittig steht
  var lines = 1, lw2 = 0; label.split(/\s+/).forEach(function (w) { var ww = (w.length + 1) * fs2 * 0.66; if (lw2 && lw2 + ww > sz * 0.9) { lines++; lw2 = ww; } else lw2 += ww; });
  var tl = txt(b, sz * 0.06, il ? sz * 0.52 : (sz - lines * fs2 * 1.15) / 2 - fs2 * 0.08, sz * 0.88, fs2 * 1.2 * lines + fs2, "color:#fff;text-align:center;font-weight:800;white-space:normal;line-height:1.15;font-size:" + Math.round(fs2) + "px;", label);
  return b;
}
screens.radio = function () {
  // Aufbau wie CabPlay (04-radio.css): oben grosses Bild (Cover als Slideshow, sonst Logo/Namenskachel) und rechts LIVE-Plakette,
  // Sender gross, Titel, Interpret, runde Tasten (Wiedergabe rot) und Lautstaerke als Balken; unten Reiter und Senderleiste.
  var R = keep.radio || {}, LIST = keep.radioSt || [], byId = {};
  LIST.forEach(function (x) { byId[x.id] = x; });
  var cur = byId[R.current], gap = k(2.4), RED = "#e53935", live = R.playing && !R.loading && !R.error;
  var CATS = [["de", "Deutschland"], ["en", "UK"], ["us", "USA"], ["ilove", "I LOVE"]].filter(function (c) { return LIST.some(function (x) { return x.cat === c[0]; }); });
  var tab = keep.radioTab || (cur && cur.cat) || (CATS[0] || ["de"])[0];
  var botH = Math.min(k(25), SH * 0.38), topH = SH - botH - gap;
  // --- Jetzt laeuft
  var A = Math.min(topH - k(2), SW * 0.34), ax = SX + k(1.2), ay = SY + (topH - A) / 2;
  // Cover des laufenden Titels wie die DAB-Slideshow (app/radio.js holt es als JPEG), sonst Logo/Namenskachel des Senders
  var ART = R.playing && R.cover ? box(scr, ax, ay, A, A, "border-radius:" + k(2.6) + "px;overflow:hidden;background-color:#2c2c2e;background-repeat:no-repeat;background-size:cover;background-position:center;background-image:url('" + R.cover + "');") : stationArt(scr, ax, ay, A, cur, k(2.6));
  ART.style.boxShadow = "0 " + k(1) + "px " + k(3) + "px rgba(0,0,0,0.28)";
  var ix = ax + A + k(4), iw = SX + SW - ix - k(1);
  var blockH = k(3) + k(1.4) + k(5.8) + k(0.8) + k(3.2) + k(3.2) + k(2.6) + k(9) + k(2.4) + k(4.6), y = SY + Math.max(0, (topH - blockH) / 2);
  var bx = ix;
  if (live || (R.playing && R.loading)) { var pl = box(scr, ix, y, k(7), k(3), "border-radius:" + k(0.7) + "px;background:" + RED + ";"); txt(pl, 0, k(0.55), k(7), k(2), "color:#fff;text-align:center;font-weight:bold;letter-spacing:0.06em;font-size:" + k(1.6) + "px;", "LIVE"); bx += k(8.2); }
  txt(scr, bx, y + k(0.35), iw - (bx - ix), k(2.6), (R.error ? "color:#ff453a;" : MUTED) + "font-size:" + k(2) + "px;", R.error ? R.error : R.loading && R.playing ? "Verbinde …" : R.playing ? "Internetradio" : "Radio aus");
  y += k(3) + k(1.4);
  txt(scr, ix, y, iw, k(6.4), DARK + "font-weight:800;font-size:" + k(4.8) + "px;", cur ? cur.name : "Radio");
  y += k(5.8) + k(0.8);
  txt(scr, ix, y, iw, k(3.2), DARK + "font-weight:600;font-size:" + k(2.6) + "px;", R.playing ? R.title || "" : "");
  txt(scr, ix, y + k(3.2), iw, k(3), MUTED + "font-size:" + k(2.2) + "px;", R.playing ? R.artist || "" : "");
  y += k(3.2) + k(3.2) + k(2.6);
  // Tasten: rund, Wiedergabe gross und rot mit Schatten
  var sb = k(7), bb2 = k(9), cxs = ix;
  [[-1, "previous", sb], [0, R.playing ? "stop" : "play", bb2], [1, "next", sb]].forEach(function (d) {
    var big = d[0] === 0, bt = box(scr, cxs, y + (bb2 - d[2]) / 2, d[2], d[2], "border-radius:50%;background:" + (big ? RED + ";box-shadow:0 " + k(0.6) + "px " + k(1.6) + "px rgba(229,57,53,0.4)" : TRACK) + ";");
    var gs = d[2] * (big ? 0.42 : 0.4);
    box(bt, (d[2] - gs) / 2 + (big && !R.playing ? d[2] * 0.03 : 0), (d[2] - gs) / 2, gs, gs, "background-size:100% 100%;background-image:" + cpSvg(d[1], big ? "#fff" : INK) + ";");
    tap(bt, function () { API.send(big ? { t: "radio", cmd: "toggle" } : { t: "radio", cmd: "step", dir: d[0] }); });
    cxs += d[2] + k(2.2);
  });
  y += bb2 + k(2.4);
  // Lautstaerke: − Balken + Prozent
  var vb = k(4.6), vol = R.volume != null ? R.volume : 60, barW = Math.max(k(10), Math.min(k(26), iw - 2 * vb - k(12))), vx = ix;
  [[-5, "−"], [5, "+"]].forEach(function (d, i) {
    var b2 = box(scr, i ? vx + vb + k(1.2) + barW + k(1.2) : vx, y, vb, vb, "border-radius:50%;background:" + TRACK + ";");
    txt(b2, 0, (vb - k(3)) / 2 - k(0.1), vb, k(3), DARK + "text-align:center;font-weight:bold;font-size:" + k(2.8) + "px;", d[1]);
    tap(b2, function () { API.send({ t: "radio", cmd: "vol", delta: d[0] }); });
  });
  var bar = box(scr, vx + vb + k(1.2), y + (vb - k(0.8)) / 2, barW, k(0.8), "border-radius:" + k(0.4) + "px;overflow:hidden;background:" + TRACK + ";");
  box(bar, 0, 0, barW * vol / 100, k(0.8), "background:" + RED + ";");
  txt(scr, vx + 2 * vb + barW + k(3.6), y + (vb - k(2.4)) / 2, k(8), k(2.4), MUTED + "font-size:" + k(1.9) + "px;", vol + " %");
  // --- Senderleiste unten: Reiter, Blaettern, Kacheln mit Namen (aktiver Sender rot hinterlegt)
  var gy = SY + topH + gap, segH = k(4.6), segW = Math.min(SW * 0.55, k(64));
  var seg = box(scr, SX + k(1.2), gy, segW, segH, "border-radius:" + segH / 2 + "px;" + GLASS), cw = (segW - k(0.8)) / Math.max(1, CATS.length);
  CATS.forEach(function (c, i) {
    var on = c[0] === tab, b = box(seg, k(0.4) + i * cw, k(0.4), cw, segH - k(0.8), "border-radius:" + (segH - k(0.8)) / 2 + "px;" + (on ? "background:" + (TH === "dark" ? "rgba(255,255,255,0.22)" : "#fff") + ";" : ""));
    txt(b, 0, (segH - k(0.8) - k(2.3)) / 2, cw, k(2.3), DARK + "text-align:center;font-size:" + k(1.8) + "px;" + (on ? "font-weight:bold;" : ""), c[1]);
    if (!on) tap(b, function () { keep.radioTab = c[0]; keep.radioPg = 0; go("radio"); });
  });
  var items = LIST.filter(function (x) { return x.cat === tab; });
  var py = gy + segH + k(1.4), ts = Math.max(k(7), Math.min(k(11.5), SY + SH - py - k(3.6))), cellW = ts + k(3), tx0 = SX + k(1.2);
  var per = Math.max(1, Math.floor((SW - k(2.4)) / cellW)), pages = Math.max(1, Math.ceil(items.length / per)), pg = Math.min(keep.radioPg || 0, pages - 1);
  var cgap = per > 1 ? (SW - k(2.4) - per * ts) / per : 0;
  [[-1, "back"], [1, "chevron"]].forEach(function (d, i) {
    var en = pg + d[0] >= 0 && pg + d[0] < pages, ab = segH, b = box(scr, SX + SW - k(1) - (2 - i) * (ab + k(1)), gy, ab, ab, "border-radius:50%;" + GLASS + (en ? "" : "opacity:0.35;"));
    box(b, ab * 0.3, ab * 0.3, ab * 0.4, ab * 0.4, "background-size:100% 100%;background-image:" + cpSvg(d[1], INK, 2.8) + ";");
    if (en) tap(b, function () { keep.radioPg = pg + d[0]; go("radio"); });
  });
  if (pages > 1) txt(scr, SX + SW - k(1) - 2 * (segH + k(1)) - k(12), gy + (segH - k(2.2)) / 2, k(11), k(2.2), MUTED + "text-align:right;font-size:" + k(1.7) + "px;", (pg + 1) + " / " + pages);
  if (!items.length) txt(scr, SX, py + k(4), SW, k(3), MUTED + "text-align:center;", "Senderliste wird geladen …");
  items.slice(pg * per, pg * per + per).forEach(function (st, i) {
    var x = tx0 + i * (ts + cgap), on = st.id === R.current;
    if (on) box(scr, x - cgap * 0.35, py - k(0.8), ts + cgap * 0.7, ts + k(4.4), "border-radius:" + k(1.8) + "px;background:rgba(229,57,53,0.16);");
    var t = stationArt(scr, x, py, ts, st, k(1.6)); t.style.boxShadow = "0 " + k(0.2) + "px " + k(0.8) + "px rgba(0,0,0,0.18)";
    txt(scr, x - cgap * 0.3, py + ts + k(0.7), ts + cgap * 0.6, k(2.4), (on ? "color:" + RED + ";font-weight:bold;" : DARK) + "text-align:center;font-size:" + k(1.6) + "px;", st.cat === "ilove" && st.name !== "I LOVE RADIO" ? st.name.replace(/^I LOVE\s*/, "") : st.name);
    tap(t, function () { API.send({ t: "radio", cmd: on && R.playing ? "stop" : "play", id: st.id }); });
  });
};
screens.standby = function () {
  box(scr, 0, 0, AW, AH, "background:#000;");
  var ts = Math.min(k(14), AW / 4.5);
  refs.sbTime = txt(scr, 0, AH * 0.38 - ts / 2, AW, ts, "color:#fff;text-align:center;font-weight:bold;");
  refs.sbSub = txt(scr, 0, AH * 0.38 + ts * 0.8, AW, k(2.6), "color:rgba(255,255,255,0.6);text-align:center;");
  side.el.style.display = "none";
  zone(scr, 0, 0, AW, AH, function () { go("home"); }); // Tippen weckt das Display
};
function fuelFrac(t) {
  var C = t && t.car; if (!C || C.fuel == null) return null;
  // Tankgroesse kommt als car.fuelMax (Telemetrie); 80 l nur, wenn das Spiel keine meldet
  var mx = C.fuelMax > 0 ? C.fuelMax : t.maxFuel > 0 ? t.maxFuel : 80;
  return Math.max(0, Math.min(1, C.fuel / mx));
}

// --- Meldungen wie CabPlay (.toast): Glas-Pille unten mittig mit rundem Symbol, Titel, Text; verschwindet nach 6 s ---
var toastEl = null, toastTimer = 0;
// Mitteilung wie CabPlay (style-src/03-ios-stil.css .toast.glass) und CarPlay: breite Glas-Pille unten mittig ueber
// dem App-Bereich (ohne Seitenleiste), gleitet von unten herein; rundes Symbol links (App-Symbol, Cover oder farbiges
// Badge), Titel gross und fett, Text darunter; mit Aktion ein Pfeil rechts (kein Knopf). Antippen: Aktion bzw. schliessen.
// Masse in CabPlay-rem (k): Breite 55 %, Innenabstand 1,3/2,2, Symbol 7,6, Titel 2,6, Text 2,4, Abstand unten 1,6.
// o.onTap: Aktion beim Antippen (z. B. Route zur Tankstelle); o.ms = Anzeigedauer
function toast(kind, title, text, o) {
  if (!root || keep.app === "standby") return;
  o = o || {};
  if (toastEl && toastEl.parentNode) toastEl.parentNode.removeChild(toastEl);
  var dk = TH === "dark", fg = dk ? "#fff" : "#000", act = !!o.onTap, areaW = AW - FREE - RFREE;
  // wie CabPlay/CarPlay: schwebt unten mittig ueber dem App-Bereich (auch auf dem Dashboard ueber den Kacheln), 55 % breit
  var w = Math.min(areaW - k(4), Math.max(k(56), AW * 0.55)), is = k(7.6), h = is + k(2.6);
  var x = FREE + (areaW - w) / 2, y = AH - BOT - k(1.6) - h, lift = h + k(1.6);
  // Glas: durchscheinend mit Unschaerfe (wo das Spiel sie kann), heller Lichtrand oben, weicher Schatten
  toastEl = box(root, x, y, w, h, "z-index:20;box-sizing:border-box;border-radius:" + Math.round(h / 2) + "px;overflow:hidden;" +
    (dk ? "background:rgba(44,44,50,0.78);border:1px solid rgba(255,255,255,0.16);"
        : "background:rgba(250,250,252,0.80);border:1px solid rgba(255,255,255,0.9);") +
    "backdrop-filter:blur(" + k(3.2) + "px) saturate(1.8);-webkit-backdrop-filter:blur(" + k(3.2) + "px) saturate(1.8);" +
    "box-shadow:inset 0 1px 1px rgba(255,255,255," + (dk ? "0.30" : "0.9") + "),0 " + k(1.2) + "px " + k(3.6) + "px rgba(0,0,0,0.32);transform:translateY(" + lift + "px);opacity:0;" +
    "transition:transform 0.42s cubic-bezier(0.32,0.72,0,1),opacity 0.3s;");
  // Symbol rund (CabPlay: .toast-app .icon / .toast .badge 7,6 rem, 50 %)
  var ix = k(1.3), iy = (h - is) / 2 - 1;
  if (kind === "music") { var cv = box(toastEl, ix, iy, is, is, "border-radius:50%;background-color:#888;background-size:cover;background-position:center;"); setCover(cv); }
  else if (o.badge) { var bd = cpBadge(toastEl, ix, iy, is, o.badge[0], o.badge[1]); bd.style.borderRadius = "50%"; var inr = bd.firstChild, pd = Math.round(is * 0.24); if (inr) { inr.style.left = inr.style.top = pd + "px"; inr.style.width = inr.style.height = (is - 2 * pd) + "px"; } }
  else { var cw2 = box(toastEl, ix, iy, is, is, "border-radius:50%;overflow:hidden;"); icon(cw2, kind, 0, 0, is); }
  var tx = ix + is + k(1.8), cw = act ? k(4.4) : 0, tw = w - tx - k(2.2) - (act ? cw + k(1) : 0);
  var th = k(2.6) * 1.25 + k(0.2) + (text ? k(2.4) * 1.25 : 0), ty = (h - th) / 2 - 1;
  var tEl = txt(toastEl, tx, ty, tw, k(2.6), "color:" + fg + ";font-weight:bold;"); fitT(tEl, title);
  if (text) { var bEl = txt(toastEl, tx, ty + k(2.6) * 1.25 + k(0.2), tw, k(2.4), "color:" + fg + ";opacity:0.85;"); fitT(bEl, text); }
  // Pfeil ohne Kreis wie CabPlay (.toast-go: 4,4 rem, Innenabstand 0,9, Deckkraft 0,8)
  if (act) box(toastEl, w - k(2.2) - cw + k(0.9), (h - cw) / 2 + k(0.9), cw - k(1.8), cw - k(1.8), "background-size:100% 100%;opacity:0.8;background-image:" + cpSvg("chevron", dk ? "#fff" : "#000", 3) + ";");
  var el = toastEl;
  setTimeout(function () { el.style.transform = "translateY(0px)"; el.style.opacity = "1"; }, 30);
  function close(anim) {
    if (toastEl === el) toastEl = null;
    el.__tap = null; TAPS = (TAPS || []).filter(function (e) { return e !== el; }); // beim Ausblenden nicht mehr antippbar
    if (!anim) { if (el.parentNode) el.parentNode.removeChild(el); return; }
    el.style.transform = "translateY(" + Math.round(lift * 0.7) + "px)"; el.style.opacity = "0";
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 260);
  }
  tap(toastEl, function () { close(false); if (act) o.onTap(); });
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { close(true); }, o.ms || 6000);
}
// Vorschau im Browser: ?toast=fuel|music|lap zeigt ein Beispiel-Banner (zum Pruefen des Aussehens; nie im Spiel)
if (!GAME && /[?&]toast=(fuel|music|lap)\b/.test(location.search || "")) (function (q) {
  clearTimeout(keep.toastDemo); keep.toastDemo = setTimeout(function () {
    if (q === "music") toast("music", "Santa, Can't You Hear Me", "Kelly Clarkson");
    else if (q === "lap") toast("laps", "Neue Bestzeit", "1:58,412  ·  −0,734");
    else toast(null, "Tank fast leer", "Noch 7 km Reichweite · Tankstelle in ca. 1,3 km", { badge: ["warning", "blue"], onTap: function () {}, ms: 600000 });
  }, 2500);
})(RegExp.$1);
// Mitteilung einer Art nur, wenn sie in den Einstellungen an ist (Mitteilungen); gleiche Art hoechstens alle gap Sekunden
var notifyAt = {};
function notify(type, kind, title, text, o) {
  if (!cfg.notifyOn || !cfg.notify[type]) return false;
  if (type !== "music" && Date.now() < (seen.quietUntil || 0)) return false;
  var gap = (o && o.gap) || 0, now = Date.now();
  if (gap && notifyAt[type + "|" + title] && now - notifyAt[type + "|" + title] < gap * 1000) return false;
  notifyAt[type + "|" + title] = now;
  var b = null; NOTIFY.forEach(function (n) { if (n[0] === type) b = [n[3], n[4]]; });
  toast(kind, title, text, Object.assign({ badge: kind ? null : b }, o || {}));
  return true;
}
// Tank-Assistent: naechste Tankstelle (Luftlinie) aus den Zielen der Spielkarte; Route per nav-nearest vom Server
function nearestGas(t) {
  var P = t && t.pos, best = null;
  if (!P || !keep.gmap) return null;
  (keep.pois || []).forEach(function (q) { if (q.cat !== "gas") return; var d = Math.sqrt((q.x - P.x) * (q.x - P.x) + (q.z - P.z) * (q.z - P.z)); if (!best || d < best.d) best = { q: q, d: d }; });
  return best;
}
function routeToGas() { API.send({ t: "nav-nearest", cat: "gas" }); go("map"); }

// --- Fahrmodus wie im echten Auto: beim Umschalten im Spiel (Performance Mode, z. B. AMG Dynamic Select) zeigt das Display
// kurz eine Vollbild-Seite mit dem Modus, allen Stufen und den Fahrhilfen; danach zurueck zur App (abschaltbar in der HUD-Leiste) ---
var modeEl = null, modeTimer = 0;
function modeColor(name, i) {
  var n = String(name || "").toLowerCase();
  if (/race|track|rennen/.test(n)) return "#ff2d55";
  if (/sport\s*\+|sport plus|dynamic/.test(n)) return "#ff453a";
  if (/sport/.test(n)) return "#ff9f0a";
  if (/eco|effic|slip|nass|wet|rain|regen|snow/.test(n)) return "#30d158";
  if (/comfort|komfort|normal|individual|indiv/.test(n)) return "#0a84ff";
  return ["#0a84ff", "#ff9f0a", "#ff453a", "#ff2d55", "#bf5af2"][i % 5];
}
// CorsaPlay kurz ausblenden: darunter liegt das echte Display des Spiels, das den neuen Modus selbst anzeigt
var peekTimer = 0;
function gameDisplayPeek(ms) {
  if (!root) return;
  root.style.visibility = "hidden";
  clearTimeout(peekTimer);
  peekTimer = setTimeout(function () { if (root) root.style.visibility = "visible"; }, ms);
}
function modeOverlay(M) {
  if (!root || keep.app === "standby" || cfg.modeShow === "off") return;
  if (cfg.modeShow === "game") { gameDisplayPeek(2000); return; }
  if (modeEl && modeEl.parentNode) modeEl.parentNode.removeChild(modeEl);
  var col = modeColor(M.name, M.idx), d = TH === "dark", name = M.name || ("Modus " + (M.idx + 1));
  modeEl = box(root, 0, 0, AW, AH, "z-index:25;background:" + (d ? "rgba(0,0,0,0.88)" : "rgba(10,12,18,0.86)") + ";");
  var x0 = FREE, w = AW - FREE, cy = (AH - BOT) * 0.42;
  // farbiger Schein hinter dem Namen
  box(modeEl, x0 + w / 2 - w * 0.4, cy - (AH - BOT) * 0.32, w * 0.8, (AH - BOT) * 0.64, "border-radius:50%;background:radial-gradient(ellipse at center," + col + " 0%,rgba(0,0,0,0) 70%);opacity:0.35;");
  txt(modeEl, x0, cy - k(11), w, k(3), "color:rgba(255,255,255,0.6);text-align:center;font-weight:bold;letter-spacing:0.12em;font-size:" + k(2.2) + "px;", "FAHRPROGRAMM");
  var fs = Math.min(k(11), w / Math.max(5, name.length) * 1.5);
  txt(modeEl, x0, cy - fs * 0.6, w, fs * 1.25, "color:#fff;text-align:center;font-weight:bold;letter-spacing:-0.02em;font-size:" + Math.round(fs) + "px;", name);
  // Stufen als Segmente (aktive farbig)
  var n = Math.max(1, Math.min(8, (M.max > 0 ? M.max : M.idx) + 1)), sw = Math.min(k(9), w * 0.6 / n), sg = k(0.8), sx = x0 + (w - n * sw - (n - 1) * sg) / 2, sy = cy + fs * 0.8;
  for (var i = 0; i < n; i++) box(modeEl, sx + i * (sw + sg), sy, sw, k(1), "border-radius:" + k(0.5) + "px;background:" + (i === M.idx ? col : i < M.idx ? "rgba(255,255,255,0.55)" : "rgba(255,255,255,0.18)") + ";");
  // Fahrhilfen-Chips (nur was das Auto hat)
  var chips = [["TC", M.tc], ["ABS", M.abs], ["ESC", M.esc], ["MAP", M.map]].filter(function (c) { return c[1] != null && c[1] >= 0; });
  var cw = k(11), cg = k(1.4), cx = x0 + (w - chips.length * cw - (chips.length - 1) * cg) / 2, chy = sy + k(4);
  chips.forEach(function (c, j) {
    var b = box(modeEl, cx + j * (cw + cg), chy, cw, k(6.4), "box-sizing:border-box;border-radius:" + k(1.6) + "px;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.16);");
    txt(b, 0, k(0.8), cw, k(2), "color:rgba(255,255,255,0.6);text-align:center;font-weight:bold;font-size:" + k(1.6) + "px;", c[0]);
    txt(b, 0, k(2.8), cw, k(3), "color:#fff;text-align:center;font-weight:bold;font-size:" + k(2.6) + "px;", c[1] === 0 && c[0] !== "MAP" ? "Aus" : String(c[1]));
  });
  clearTimeout(modeTimer);
  modeTimer = setTimeout(function () { if (modeEl && modeEl.parentNode) modeEl.parentNode.removeChild(modeEl); modeEl = null; }, 1800);
}
// Anlaesse: Titelwechsel, Runde beendet / neue Bestzeit, Sprit knapp
var seen = keep.seen || (keep.seen = {});
// Ruhezeit: nach dem Laden der Seite und nach Pause/ESC-Menue 3-4 s keine Meldungen (Werte springen dabei kurz auf 0 und zurueck)
seen.quietUntil = Date.now() + 4000; seen.fuelLowAt = 0; // nach Neustart der App die 5 s neu zaehlen
function events(t) {
  if (t && t.status && t.status !== "live") { seen.quietUntil = Date.now() + 3000; return; }
  var m = API.shared.music;
  if (m && m.available && m.title) {
    var key = m.title + "|" + m.artist;
    seen.track = key;
  }
  var L = t && t.lap, C = t && t.car;
  if (L && seen.last === undefined) seen.last = L.last > 0 ? L.last : 0; // Stand beim Start merken, die erste fertige Runde zaehlt
  if (L && L.last > 0) {
    if (seen.last !== undefined && seen.last !== L.last) {
      if (L.best > 0 && L.last <= L.best) notify("lap", "laps", "Neue Bestzeit", lapTime(L.last) + (seen.best > 0 ? "  ·  " + delta(L.last - seen.best) : ""));
      else notify("lap", "laps", "Runde " + Math.max(1, (L.lap || 1) - 1) + " beendet", lapTime(L.last) + (L.best > 0 ? "  ·  " + delta(L.last - L.best) + " zur Bestzeit" : ""));
    }
    seen.last = L.last; seen.best = L.best;
  }
  // Fahrmodus gewechselt (erster Wert nach dem Start zaehlt nicht)
  var MD = C && C.mode;
  if (MD && MD.idx != null && MD.idx >= 0) {
    var mk = MD.idx + "|" + MD.name;
    if (seen.mode != null && seen.mode !== mk) modeOverlay(MD);
    seen.mode = mk;
  }
  fuelEvents(t, C);
  moreEvents(t, C, L);
}
// Sprit knapp: auf der Strecke nach Runden, auf der Landstrasse (Eifel) nach Reichweite mit Tankstelle und Route
function fuelEvents(t, C) {
  if (!C) return;
  // Nur im laufenden Spiel und mit gueltigen Werten: im ESC-Menue/Pause und beim Laden meldet das Spiel kurz 0 l
  // (das gab "Tank fast leer" nach jedem ESC). Ein niedriger Stand muss 5 s bei Fahrt anliegen.
  var now = Date.now();
  if (t.status && t.status !== "live") { seen.fuelLowAt = 0; return; }
  if (!(C.fuel > 0.3) || (C.fuelMax != null && C.fuelMax <= 0 && !(C.fuelLaps > 0) && !(C.rangeKm > 0))) { seen.fuelLowAt = 0; return; }
  if (seen.fuelLv == null) { try { var sv = JSON.parse(window.localStorage.getItem("corsaplayFuelLv") || "null"); seen.fuelLv = sv && now - sv.at < 900000 && sv.car === (C.model || "") ? sv.lv : 0; } catch (e) { seen.fuelLv = 0; } }
  var road = !!keep.gmap, lv = 0;
  // Landstrasse: erst wenn der Tank in der Reserve ist (unter 12 %, fast leer unter 6 %) wie die Tankwarnung im Auto;
  // ohne Tankgroesse nach Reichweite. Wieder scharf, wenn nachgetankt (ueber 20 %)
  var fr = C.fuelMax > 0 ? C.fuel / C.fuelMax : null;
  if (road && fr != null) lv = fr < 0.06 ? 2 : fr < 0.12 ? 1 : fr > 0.2 ? -1 : 0;
  else if (road && C.rangeKm > 0) lv = C.rangeKm < 15 ? 2 : C.rangeKm < 40 ? 1 : C.rangeKm > 80 ? -1 : 0;
  else if (C.fuelLaps > 0) lv = C.fuelLaps < 1 ? 2 : C.fuelLaps < 2 ? 1 : C.fuelLaps > 3 ? -1 : 0;
  if (lv < 0) { if (seen.fuelLv) { try { window.localStorage.removeItem("corsaplayFuelLv"); } catch (e) {} } seen.fuelLv = 0; seen.fuelLowAt = 0; return; }
  if (lv <= (seen.fuelLv || 0)) { seen.fuelLowAt = 0; return; }
  if (!seen.fuelLowAt || !(C.speed > 3)) { if (!seen.fuelLowAt) seen.fuelLowAt = now; return; }
  if (now - seen.fuelLowAt < 5000) return;
  if (now < (seen.quietUntil || 0)) return; // Ruhezeit: spaeter melden statt die Meldung zu verlieren
  seen.fuelLowAt = 0; seen.fuelLv = lv;
  try { window.localStorage.setItem("corsaplayFuelLv", JSON.stringify({ lv: lv, at: now, car: C.model || "" })); } catch (e) {}
  if (road) {
    var g = nearestGas(t), rng = C.rangeKm > 0 ? "Noch " + Math.round(uKm(C.rangeKm)) + " " + U_KM + " Reichweite" : "Tank in der Reserve";
    notify("fuel", null, lv === 2 ? "Tank fast leer" : "Sprit wird knapp", rng + (g ? " · Tankstelle in ca. " + uDec(uKm(g.d * 1.1 / 1000), 1) + " " + U_KM : ""),
      g ? { onTap: routeToGas, btn: "Route", ms: 15000 } : { ms: 9000 });
  } else notify("fuel", null, lv === 2 ? "Tank fast leer" : "Sprit wird knapp", "reicht noch für " + String(C.fuelLaps).replace(".", DEC) + " Runden", { ms: 9000 });
}
var FLAG_TXT = { yellow: ["Gelbe Flagge", "Gefahr auf der Strecke, nicht überholen"], blue: ["Blaue Flagge", "Schnelleres Auto hinter dir, Platz machen"],
  black: ["Schwarze Flagge", "Disqualifiziert, in die Box"], black_white: ["Schwarz-weiße Flagge", "Verwarnung für unsportliches Fahren"],
  checkered: ["Zielflagge", "Rennen beendet"], red: ["Rote Flagge", "Session unterbrochen"], orange_circle: ["Technische Flagge", "Schaden, bitte an die Box"] };
var TYRE_POS = ["VL", "VR", "HL", "HR"];
function moreEvents(t, C, L) {
  var S = t && t.session, now = Date.now(), W = t && t.wx;
  // Musik: neuer Titel (ab Werk aus)
  var m = API.shared.music;
  if (m && m.available && m.title && m.playing) { var tk = m.title + "|" + m.artist; if (seen.ntrack && seen.ntrack !== tk) notify("music", "music", m.title, m.artist || ""); seen.ntrack = tk; }
  // Tempolimit geaendert (Eifel, ab Werk aus)
  var lv = keep.limit && keep.limit.v && keep.gmap ? keep.limit.v : 0;
  if (lv && seen.limitV && lv !== seen.limitV) notify("limit", null, "Tempolimit " + uLim(lv) + " " + U_SPD, lv > seen.limitV ? "Ab hier schneller erlaubt" : "Ab hier langsamer");
  seen.limitV = lv;
  if (!C) return;
  // Flaggen und letzte Runde
  var fl = S && S.flag || "none";
  if (fl !== seen.flag && FLAG_TXT[fl] && seen.flag != null) notify("flag", null, FLAG_TXT[fl][0], FLAG_TXT[fl][1], { gap: 20 });
  seen.flag = fl;
  if (S && S.lastLap && !seen.lastLap) notify("flag", null, "Letzte Runde", L && L.pos ? "Du liegst auf P" + L.pos : "Noch eine Runde");
  seen.lastLap = !!(S && S.lastLap);
  // Boxengasse: Begrenzer vergessen (schneller als 60 km/h in der Boxengasse)
  if (C.inPit && !C.pitLim && C.speed > 60) notify("pit", null, "Boxengassen-Begrenzer aus", "Zu schnell in der Boxengasse: Begrenzer einschalten", { gap: 15 });
  if (C.inPit && !seen.inPit && C.speed > 5) notify("pit", null, "Boxengasse", C.pitLim ? "Begrenzer ist an" : "Begrenzer einschalten");
  seen.inPit = !!C.inPit;
  // Schaden: deutlich mehr als vorher
  var dm = C.damage || 0;
  if (seen.damage != null && dm > seen.damage + 0.05) notify("damage", null, "Schaden am Auto", dm > 0.5 ? "Schwerer Schaden, besser an die Box" : "Leichter Schaden, Auto prüfen", { gap: 10 });
  seen.damage = dm;
  // Reifen: einer zu heiss (ueber 115 °C, 3 s lang) oder alle zu kalt (unter 50 °C bei Tempo, nach dem Losfahren)
  var T = t.tyres || [], hot = -1, cold = T.length === 4;
  for (var i = 0; i < T.length; i++) { if (T[i].tempC > 115 && (hot < 0 || T[i].tempC > T[hot].tempC)) hot = i; if (!(T[i].tempC > 0 && T[i].tempC < 50)) cold = false; }
  if (hot >= 0) { if (!seen.hotAt) seen.hotAt = now; else if (now - seen.hotAt > 3000) notify("tyres", null, "Reifen zu heiß", TYRE_POS[hot] + " " + uTemp(T[hot].tempC) + " " + U_T + " · etwas Tempo raus, weniger rutschen", { gap: 120 }); } else seen.hotAt = 0;
  if (cold && C.speed > 80) { if (!seen.coldAt) seen.coldAt = now; else if (now - seen.coldAt > 20000) notify("tyres", null, "Reifen kalt", "Weniger Grip, vorsichtig fahren", { gap: 300 }); } else seen.coldAt = 0;
  // Wetter: Regen setzt ein (Scheibenwischer oder Regenlicht an), Asphalt deutlich kuehler als zu Beginn
  if (W) {
    var rain = W.wiper > 0 || W.rainLights;
    if (rain && seen.rain === false) notify("weather", null, "Es regnet", "Asphalt nass, früher bremsen", { gap: 300 });
    seen.rain = rain;
    if (W.roadC > 0 && W.roadC0 > 0 && W.roadC < W.roadC0 - 8 && !seen.roadCool) { seen.roadCool = true; notify("weather", null, "Asphalt kühlt ab", "Jetzt " + uTemp(W.roadC) + " " + U_T + " statt " + uTemp(W.roadC0) + " " + U_T + ", weniger Grip"); }
  }
}

// Startbild des Autos auf dieser Display-Seite suchen (Hintergrund der Startseite oder ein Bild darin) und allen
// Displays melden: Das Mitteldisplay zeigt es dann selbst. Die Bilder kommen zur Laufzeit aus dem Spiel (coui://).
function carLogoProbe() {
  var st = document.getElementById("startup"), u = "", i;
  function bgOf(e) {
    var b = "";
    try { b = (window.getComputedStyle && getComputedStyle(e).backgroundImage) || ""; } catch (x) {}
    if (!b || b === "none") b = (e.style && e.style.backgroundImage) || "";
    return b && b !== "none" && b.indexOf("url(") >= 0 ? b : "";
  }
  if (st) {
    var all = [st].concat(Array.prototype.slice.call(st.getElementsByTagName("*")));
    for (i = 0; i < all.length && !u; i++) {
      if (root && root.contains && root.contains(all[i])) continue;
      if (all[i].tagName === "IMG" && all[i].src) u = 'url("' + all[i].src + '")'; else u = bgOf(all[i]);
    }
  }
  API.log("Startbild des Autos hier: " + (u ? u.slice(0, 140) : "keins"));
  if (u) { (API.shared.carLogo || (API.shared.carLogo = {}))[car] = u; API.send({ t: "display-ui", cmd: "carlogo", car: car, url: u }); }
}
// --- Zuendung: aus = Display schwarz, beim Einschalten kurz das Startlogo wie CabPlay (.power/.boot) ---
// Der Zuendungszustand liegt im Lader (API.shared), der ein Neuladen der App (Einstellung geaendert) ueberlebt: sonst
// ging ein Einschalten waehrend des Neuladens verloren. Erste Meldung der Display-Seite mit Zuendung an (Sitzung
// beginnt, Auto laeuft schon) zaehlt wie Einschalten -> das Startbild kommt jedes Mal, nicht nur nach aus -> an.
var bootEl = null, bootUntil = 0, carBootAt = 0;
function power() {
  if (!root) return;
  // Das Spiel meldet Zuendung aus ueber body data-page="off" (Original-Display schwarz), beim Einschalten "startup"
  var mode = API.shared.mode, off = mode === "off" || API.shared.page === "off", SH = API.shared;
  // Spielseite noch ohne Zustand (gerade geladen): abwarten, sonst zaehlt "leer" als Zuendung an
  if (!mode && !SH.page) return;
  var lastPower = SH.cpPower === undefined ? true : SH.cpPower; // noch nie gemeldet = war aus
  if (lastPower === true && !off) { // gerade eingeschaltet
    var bl = cfg.bootLogo || "off"; API.log("Zündung an: Start (" + bl + ")");
    if (bl === "corsaplay") { bootUntil = Date.now() + 2500; carBootAt = 0; }
    else if (bl === "car") { carBootAt = Date.now(); bootUntil = 0; }
  }
  else if (lastPower === false && off) API.log("Zündung aus: Display aus");
  SH.cpPower = off;
  // Hersteller-Startbild: das Bild, das das Spiel beim Start auf einem Display des Autos zeigt (oft nur am Tacho, das
  // Mitteldisplay ist dabei leer). Jede Display-Seite meldet es (carLogoProbe), hier wird es gross auf Schwarz gezeigt;
  // solange die Startseite laeuft (mind. 1,5 s, hoechstens 4 s). Kein Bild gefunden: CorsaPlay-Logo.
  var ce = carBootAt ? Date.now() - carBootAt : 0;
  if (carBootAt && (off || ce > 4000 || (ce > 1500 && SH.page !== "startup"))) carBootAt = 0;
  var cLogo = carBootAt && SH.carLogo ? SH.carLogo[car] : "";
  if (carBootAt && ce > 1000 && !cLogo && !SH.carLogoMiss) { SH.carLogoMiss = 1; API.log("Hersteller-Startbild: keins gemeldet, zeige CorsaPlay-Logo"); }
  var show = off || Date.now() < bootUntil || !!carBootAt;
  if (show && !bootEl) {
    bootEl = box(root, 0, 0, AW, AH, "z-index:30;background:#000;");
    // das echte CorsaPlay-Symbol (wie auf GitHub und im Installer)
    var bs = Math.min(k(14), AH * 0.42), lg = keep.icons && (keep.icons["corsaplay-256"] || keep.icons.corsaplay);
    var bi = box(bootEl, (AW - bs) / 2, AH / 2 - bs * 0.72, bs, bs, "background-size:100% 100%;" + (lg ? "background-image:url(" + lg + ");" : "border-radius:" + Math.round(bs * 0.22) + "px;background:#e4202a;"));
    bootEl.__logo = [bi, txt(bootEl, 0, AH / 2 + bs * 0.42, AW, k(3.6), "color:#fff;text-align:center;font-weight:bold;font-size:" + k(3) + "px;", "CorsaPlay")];
    bootEl.__car = box(bootEl, 0, 0, AW, AH, "display:none;background-repeat:no-repeat;background-position:center;background-size:contain;");
  }
  if (bootEl) {
    if (!show) { bootEl.parentNode.removeChild(bootEl); bootEl = null; return; }
    var lg2 = keep.icons && (keep.icons["corsaplay-256"] || keep.icons.corsaplay), b0 = bootEl.__logo[0];
    if (lg2 && b0.__lg !== lg2) { b0.__lg = lg2; b0.style.background = "url(" + lg2 + ")"; b0.style.backgroundSize = "100% 100%"; b0.style.borderRadius = "0"; }
    // Hersteller-Modus: erst schwarz (Bild kommt gleich von den anderen Displays), nach 1 s ohne Bild das CorsaPlay-Logo
    var cv = !off && carBootAt && cLogo, cpv = !off && !cv && (!carBootAt || ce > 1000);
    if (cv && bootEl.__car.__u !== cLogo) { bootEl.__car.__u = cLogo; bootEl.__car.style.backgroundImage = cLogo; }
    bootEl.__car.style.display = cv ? "block" : "none";
    for (var i = 0; i < 2; i++) bootEl.__logo[i].style.display = cpv ? "block" : "none";
  }
}

// --- Werte eintragen (nur was die sichtbare App hat) ---
// Radio laeuft (oder verbindet): dann zeigen Dashboard und Widget den Sender wie bei Spotify (Cover/Logo, Titel, LIVE statt Fortschritt)
// (spielt gleichzeitig Musik, z. B. Spotify wieder gestartet, gewinnt die Musik; beim Radio-Start pausiert der Server die Musik)
var calibStop = null;
function radioOn() { var R = keep.radio, m = API.shared.music; return !!(R && R.current && (R.playing || keep.lastAudio === "radio")) && !(m && m.available && m.playing); }
function liveBadge(p, x, y, h) {
  refs.live = box(p, x, y, k(7), h, "display:none;border-radius:" + k(0.6) + "px;background:#e53935;");
  txt(refs.live, 0, (h - k(1.9)) / 2, k(7), k(1.9), "color:#fff;text-align:center;font-weight:bold;letter-spacing:0.06em;font-size:" + k(1.5) + "px;", "LIVE");
}
function paintRadioW() {
  var R = keep.radio || {}, st = null;
  (keep.radioSt || []).forEach(function (x) { if (x.id === R.current) st = x; });
  var name = (st && st.name) || R.name || "Radio", cv = refs.cover;
  var img = R.cover || (st && st.logo) || "", logo = !R.cover && !!img;
  if (cv.__url !== "r:" + img) {
    if (cv.__bg0 == null) cv.__bg0 = cv.style.backgroundColor || "";
    cv.__url = "r:" + img;
    cv.style.backgroundImage = img ? "url('" + img + "')" : "none";
    cv.style.backgroundSize = logo ? "72%" : "cover"; cv.style.backgroundRepeat = "no-repeat";
    cv.style.backgroundColor = logo ? "#fff" : "#e53935";
  }
  if (refs.bg) { if (refs.bg.__u !== "r:" + (R.cover || "")) { refs.bg.__u = "r:" + (R.cover || ""); refs.bg.style.backgroundImage = R.cover ? "url('" + R.cover + "')" : "none"; } refs.bg.style.backgroundColor = "#6b1d1d"; }
  fitT(refs.title, R.title || name);
  refs.artist.textContent = tr(R.error ? R.error : !R.playing ? "Radio pausiert" : R.loading ? "Verbinde …" : R.title ? [R.artist, name].filter(Boolean).join(" · ") : "Internetradio");
  if (refs.barBg) refs.barBg.style.display = "none";
  if (refs.live) refs.live.style.display = !R.playing || R.loading || R.error ? "none" : "block";
  if (refs.tp) { refs.tp.play.style.display = R.playing ? "none" : "block"; refs.tp.pause.style.display = R.playing ? "block" : "none"; }
}
function paintMusic() {
  var m = API.shared.music;
  if (!refs.title) return;
  if (refs.mw && radioOn()) { paintRadioW(); return; }
  if (refs.barBg) refs.barBg.style.display = "block";
  if (refs.live) refs.live.style.display = "none";
  if (refs.cover && refs.cover.__url && refs.cover.__url.indexOf("r:") === 0) { refs.cover.__url = null; refs.cover.style.backgroundSize = "cover"; refs.cover.style.backgroundColor = refs.cover.__bg0 || ""; }
  if (refs.bg && refs.bg.__u && String(refs.bg.__u).indexOf("r:") === 0) refs.bg.__u = null;
  if (refs.bg) artBg(refs.bg);
  setCover(refs.cover);
  if (!m || !m.available) {
    refs.title.textContent = tr("Keine Wiedergabe"); refs.artist.textContent = tr("Spotify oder einen anderen Player starten");
    if (refs.album) refs.album.textContent = ""; refs.bar.style.width = "0"; if (refs.knob) refs.knob.style.left = -k(1.5) + "px";
    if (refs.tp) { refs.tp.play.style.display = "block"; refs.tp.pause.style.display = "none"; } paintLyrics(); paintRow(); return;
  }
  fitT(refs.title, m.title); fitT(refs.artist, m.artist);
  if (refs.album) fitT(refs.album, m.album || ""); // ohne Pfeil: eine Album-Ansicht gibt es nicht
  var pos = musicPos(m), dur = m.durationMs || 0, f = dur > 0 ? Math.min(1, pos / dur) : 0;
  refs.bar.style.width = Math.round(f * refs.barW) + "px";
  if (refs.knob) refs.knob.style.left = Math.round(f * refs.barW - k(1.5)) + "px";
  if (refs.tPos) { refs.tPos.textContent = tr(mm(pos)); refs.tLeft.textContent = tr("−" + mm(Math.max(0, dur - pos))); }
  if (refs.tp) { refs.tp.play.style.display = m.playing ? "none" : "block"; refs.tp.pause.style.display = m.playing ? "block" : "none"; }
  paintLyrics(); paintRow();
}
// Leistung: Malzeit je Aufruf messen und alle 30 s ins Server-Log (nur Auto-Display): Elemente, Mittel, Spitze
function paint() {
  var t0 = Date.now(); paintInner(); var dt = Date.now() - t0, PF = keep.perf || (keep.perf = { n: 0, sum: 0, max: 0, at: t0 });
  PF.n++; PF.sum += dt; if (dt > PF.max) PF.max = dt;
  if (isMedia && root && t0 - PF.at > 30000) {
    API.log("[leistung] " + (keep.app || "") + ": " + root.getElementsByTagName("div").length + " Elemente, Malen Ø " + (PF.sum / Math.max(1, PF.n)).toFixed(1) + " ms, Spitze " + PF.max + " ms, " + Math.round(PF.n / 30) + "/s");
    keep.perf = { n: 0, sum: 0, max: 0, at: t0 };
  }
}
function paintInner() {
  if (root && wantTheme() !== TH) { applyTheme(wantTheme()); restyle(); return; }
  var now = new Date(), t = T(), C = t && t.car, L = t && t.lap, a = keep.app;
  if (side.dim) { var da = dimAlpha(); if (da !== side.dimA) { side.dimA = da; side.dim.style.opacity = String(da); } }
  if (side.clock) {
    side.clock.textContent = tr(now.getHours() + ":" + ("0" + now.getMinutes()).slice(-2));
    var live = t && t.source === "acevo";
        // wie CabPlay/CarPlay: Balken in Schriftfarbe, freie Balken blass; Spiel = 4 Balken 5G, Demo = 3 Balken LTE, ohne Daten = 1 Balken
    var demo = t && t.source === "demo", sig = cfg.phoneSignal || "auto", nb = sig === "5g" ? 4 : sig === "lte" ? 3 : live ? 4 : demo ? 3 : 1, sk = nb + "|" + TH + "|" + sig;
    if (sig === "5g") live = true; else if (sig === "lte") { live = false; demo = true; }
    if (side.barsK !== sk) { side.barsK = sk; for (var bi = 0; bi < 4; bi++) { side.bars[bi].style.background = INK; side.bars[bi].style.opacity = bi < nb ? "1" : "0.3"; side.bars[bi].style.display = sig === "off" ? "none" : "block"; }
      if (side.net) side.net.textContent = sig === "off" ? "" : tr(live ? "5G" : demo ? "LTE" : ""); }
    if (side.bat) {
      var PB = phoneBat(t), bf = PB.f, chg = PB.mode === "charging", off = PB.mode === "off";
      (side.batEls || []).forEach(function (e2) { if (e2) e2.style.display = off ? "none" : "block"; });
      side.bat.style.width = Math.max(1, Math.round((bf == null ? 1 : bf) * side.batW)) + "px";
      side.bat.style.background = chg ? "#34c759" : bf != null && bf <= 0.2 ? "#ff3b30" : INK; side.bat.style.opacity = bf == null ? "0.35" : "1";
      if (side.bolt) side.bolt.style.display = chg ? "block" : "none";
    }
    if (side.spotify !== spotifyLook()) buildSide();
  }
  homeIcon(); power(); events(t);
  if (refs.calCd && now.getSeconds() % 5 === 0) calTick();
  if (refs.sbTime) {
    var WD0 = ["Sonntag", "Montag", "Dienstag", "Mittwoch", "Donnerstag", "Freitag", "Samstag"], MO0 = ["Januar", "Februar", "März", "April", "Mai", "Juni", "Juli", "August", "September", "Oktober", "November", "Dezember"];
    refs.sbTime.textContent = tr(now.getHours() + ":" + ("0" + now.getMinutes()).slice(-2));
    refs.sbSub.textContent = tr(WD0[now.getDay()] + ", " + now.getDate() + ". " + MO0[now.getMonth()]);
  }
  secUpdate(t);
  if (refs.wp) for (var wi = 0; wi < refs.wp.length; wi++) refs.wp[wi](t, now);
  if (refs.map) paintMap(refs.map, t);
  if (refs.setStatus) { var sst = tr(t && t.source === "acevo" ? "Mit dem Spiel verbunden" : t ? "Demo" : "Nicht verbunden"); if (refs.setStatus.textContent !== sst) refs.setStatus.textContent = sst; }
  if (C) {
    if (refs.speed) refs.speed.textContent = tr(uSpd(C.speed));
    if (refs.gear) refs.gear.textContent = tr(gearText(C.gear));
    paintSpeed(C); speedWarn(C);
    var rp = C.maxRpm > 0 ? Math.min(1, C.rpm / C.maxRpm) : (C.rpmPercent > 1 ? C.rpmPercent / 100 : C.rpmPercent) || 0;
    var shift = C.shiftUp || C.limiter;
    if (refs.rpm) { refs.rpm.style.width = Math.round(rp * refs.rpmW) + "px"; refs.rpm.style.background = shift ? "#0a84ff" : rp > 0.85 ? "#ff453a" : rp > 0.7 ? "#ff9f0a" : "#30d158"; }
    if (refs.info) refs.info.textContent = tr((C.rpm || 0).toLocaleString(LANG === "de" ? "de-DE" : "en-US") + " U/min");
    if (refs.gearSub) refs.gearSub.textContent = tr(C.gear < 0 ? "Rückwärts" : C.gear === 0 ? "Leerlauf" : C.maxGears ? "von " + C.maxGears : "");
    if (refs.speedSub) refs.speedSub.textContent = tr((t.lap && t.lap.pos ? "P" + t.lap.pos + (t.lap.drivers ? " von " + t.lap.drivers : "") : ""));
    if (refs.fuelSub) refs.fuelSub.textContent = tr(C.fuelLaps > 0 ? "reicht " + String(Math.round(C.fuelLaps * 10) / 10).replace(".", DEC) + " Runden" : "");
    if (refs.fuelC) {
      refs.fuelC.textContent = tr(C.fuel != null ? (IMP ? uDec(uVol(C.fuel), 1) : Math.round(C.fuel)) + " " + U_VOL : "–");
      var fq = fuelFrac(t);
      if (refs.fuelBar) { refs.fuelBar.style.width = Math.round((fq || 0) * refs.fuelBarW) + "px"; refs.fuelBar.style.background = fq != null && fq < 0.12 ? "#ff453a" : "#30d158"; }
    }
    // Gang-Pille: Rueckwaerts orange, am Schaltpunkt blau, sonst neutral
    if (refs.gearBox) {
      var gt = C.gear < 0 ? "#ff9f0a" : (C.shiftUp || C.limiter) ? "#0a84ff" : "";
      if (gt !== refs.gearTint) { refs.gearTint = gt; refs.gearBox.style.background = gt || TRACK; refs.gear.style.color = gt ? "#fff" : INK; refs.gearSub.style.color = gt ? "rgba(255,255,255,0.85)" : (TH === "dark" ? "rgba(235,235,245,0.64)" : "rgba(0,0,0,0.5)"); }
    }
    if (refs.seg) for (var i = 0; i < refs.seg.length; i++) {
      var on = (i + 0.5) / refs.seg.length <= rp;
      refs.seg[i].style.background = !on ? TRACK : shift ? "#0a84ff" : i / refs.seg.length >= 0.84 ? "#ff453a" : i / refs.seg.length >= 0.64 ? "#ff9f0a" : "#30d158";
    }
    if (refs.rpmTxt) refs.rpmTxt.textContent = tr(C.rpm + " U/min");
    if (refs.fuel) {
      refs.fuel.textContent = tr((IMP ? uDec(uVol(C.fuel), 1) : C.fuel) + " " + U_VOL);
      var fp = C.fuelMax > 0 ? C.fuel / C.fuelMax : t.maxFuel > 0 ? C.fuel / t.maxFuel : Math.min(1, C.fuel / 80);
      refs.fuelBar.style.width = Math.round(fp * refs.fuelW) + "px"; refs.fuelBar.style.background = fp < 0.12 ? "#ff453a" : "#30d158";
      refs.fuelLaps.textContent = tr(C.fuelLaps > 0 ? "reicht für " + C.fuelLaps + " Runden" + (C.fuelPerLap > 0 ? " · " + (IMP ? uDec(uVol(C.fuelPerLap), 2) + " gal" : C.fuelPerLap + " l") + "/Runde" : "") : "");
      if (refs.bc) {
        var de = function (v, n) { return (Math.round(v * Math.pow(10, n)) / Math.pow(10, n)).toFixed(n).replace(".", DEC); };
        var rows = [["Reichweite", C.rangeKm > 0 ? Math.round(uKm(C.rangeKm)) + " " + U_KM : "–"], ["Verbrauch Ø", C.lp100 > 0 ? (IMP ? de(235.215 / C.lp100, 1) + " mpg" : de(C.lp100, 1) + " l/100 km") : "–"],
          ["Fahrstrecke", de(uKm(C.tripKm || 0), 1) + " " + U_KM], ["Wasser · Öl", uTemp(C.waterC || 0) + " · " + uTemp(C.oilC || 0) + " " + U_T],
          ["Öldruck", C.oilBar > 0 ? (IMP ? Math.round(C.oilBar * 14.5038) + " psi" : de(C.oilBar, 1) + " bar") : "–"], ["Gesamt", Math.round(uKm(C.odoKm || 0)) + " " + U_KM]];
        refs.bc.forEach(function (b, i) { var rw = rows[i]; if (!rw) return; if (b.l.__t !== rw[0]) { b.l.__t = rw[0]; b.l.textContent = tr(rw[0]); } if (b.v.__t !== rw[1]) { b.v.__t = rw[1]; b.v.textContent = tr(rw[1]); } });
      }
    }
  }
  if (refs.ty && t && t.tyres) for (var j = 0; j < 4 && j < t.tyres.length; j++) {
    var y = t.tyres[j];
    refs.ty[j].b.style.background = tyreCol(y.tempC);
    refs.ty[j].t.textContent = tr((y.tempC > 0 ? uTemp(y.tempC) : "–") + " " + U_T);
    refs.ty[j].p.textContent = tr((y.pressure > 0 ? y.pressure + " psi" : "") + (y.brakeC > 0 ? "  ·  Bremse " + uTemp(y.brakeC) + " " + U_T : ""));
  }
  if (refs.barTime && !paintNavBar(t)) {
    refs.barTime.textContent = tr(lapTime(L && L.current));
    refs.barDelta.textContent = tr(delta(L && L.delta)); refs.barDelta.style.color = deltaCol(L && L.delta);
    refs.barLap.textContent = tr(L ? "Runde " + (L.lap || 0) + (L.laps ? " / " + L.laps : "") + "  ·  Beste " + lapTime(L.best) : "");
    refs.barPos.textContent = tr(L && L.pos ? "P" + L.pos : "");
  }
  if (a === "laps") {
    var S = t && t.session;
    refs.track.textContent = tr(S && S.track ? S.track + (S.layout ? " · " + S.layout : "") : "Runden");
    refs.lapCur.textContent = tr(lapTime(L && L.current));
    refs.lapDelta.textContent = tr(delta(L && L.delta)); refs.lapDelta.style.color = deltaCol(L && L.delta);
    refs.last.textContent = tr(lapTime(L && L.last)); refs.best.textContent = tr(lapTime(L && L.best)); refs.pred.textContent = tr(lapTime(L && L.predicted));
    refs.lap.textContent = tr(L ? (L.lap || 0) + (L.laps ? " / " + L.laps : "") : "–");
    refs.pos.textContent = tr(L && L.pos ? L.pos + " / " + (L.drivers || "–") : "–");
    paintSectors(L);
  }
  if (a === "dash" || a === "music") paintMusic();
}

// Touch per Maus (ueber die Seitenleisten-Ebene eingemessen): Elemente mit Tipp-Aktion; ein Tipp an (u, v) im
// CorsaPlay-Bereich trifft das kleinste Element, dessen Rechteck den Punkt enthaelt
var TAPS;
function tap(el, fn) { el.__tap = fn; (TAPS || (TAPS = [])).push(el); return el; }
// Ziehen wie Touch (Regler, Farbfeld): fn(u, v, fertig) laeuft beim Druecken und bei jeder Bewegung, fertig = true beim
// Loslassen (ein einfacher Tipp ruft fn einmal mit fertig = true). Die Rechtecke werden beim Druecken gemerkt, damit das
// Ziehen weiterlaeuft, auch wenn der Bildschirm dabei neu gezeichnet wird. Tippen/Wischen derselben Bewegung zaehlen nicht.
var DRAG = null;
function drag(el, fn) { el.__drag = fn; return tap(el, function (u, v) { fn(u, v, true); }); }
function dragStart(u, v) {
  DRAG = null; if (!root) return false;
  var t = findTap(u, v); if (!t || !t.__drag) return false;
  DRAG = { fn: t.__drag, rr: root.getBoundingClientRect(), b: t.getBoundingClientRect() };
  dragMove(u, v, false); return true;
}
function dragMove(u, v, end) {
  var d = DRAG; if (!d) return false;
  var x = d.rr.left + u * d.rr.width, y = d.rr.top + v * d.rr.height;
  if (end) { DRAG = null; keep.dragEnd = Date.now(); }
  d.fn(Math.max(0, Math.min(1, (x - d.b.left) / (d.b.width || 1))), Math.max(0, Math.min(1, (y - d.b.top) / (d.b.height || 1))), !!end);
  return true;
}
function afterDrag() { return Date.now() - (keep.dragEnd || 0) < 450; }
// unsichtbare Tippflaeche (nur auf dem Auto-Display); kleinere Ziele darin (Symbole, Tasten) gewinnen
function zone(parent, x, y, w, h, fn) { if (!isMedia) return null; return tap(box(parent, x, y, w, h, "pointer-events:none;"), fn); }
function setOverview(on) { API.send({ t: "display-ui", cmd: "overview", on: !!on }); }
// Im Browser (Vorschau): Maus direkt auf dem Display-Bild = Touch – Tippen, waagerecht Ziehen = Wischen, Mausrad,
// Zeiger-Rahmen. Wirkt nur auf diese Seite (nicht ueber den Server, das Spiel-Display bleibt unberuehrt). Im Spiel erreicht
// die Maus das 3D-Display nicht, dort laeuft Touch ueber die eingemessene Seitenleiste.
function localMouse() {
  if (GAME || !root || localMouse.on) return;
  localMouse.on = true;
  // alte Listener (vom Code vor dem letzten Neuladen) abmelden; sonst liegen sie nach jeder Einstellung doppelt
  (window.__lmH || []).forEach(function (h) { document.removeEventListener(h[0], h[1], h[2]); });
  var LMH = window.__lmH = [], on = function (ty, fn, op) { LMH.push([ty, fn, op || false]); document.addEventListener(ty, fn, op || false); };
  function uv(e) { var b = root.getBoundingClientRect(); return { u: (e.clientX - b.left) / b.width, v: (e.clientY - b.top) / b.height }; }
  function inside(p) { return p.u >= 0 && p.u <= 1 && p.v >= 0 && p.v <= 1; }
  var down = null, lastWheel = 0;
  var lastDrag = 0;
  on("mousedown", function (e) { var p = uv(e); down = e.button === 0 && inside(p) ? p : null; if (down) dragStart(p.u, p.v); });
  on("mousemove", function (e) {
    var p = uv(e); if (!inside(p)) { hoverHide(); return; }
    hoverAt(p.u, p.v);
    if (DRAG && down) { var nw = Date.now(); if (nw - lastDrag > 30) { lastDrag = nw; dragMove(p.u, p.v, false); } return; }
    if (down && (Math.abs(p.u - down.u) > 0.04 || Math.abs(p.v - down.v) > 0.04)) down.drag = true;
  });
  on("mouseup", function (e) {
    if (!down) return;
    var p = uv(e), d0 = down, du = p.u - d0.u, dv = p.v - d0.v; down = null;
    if (DRAG) { dragMove(p.u, p.v, true); return; }
    if (Math.abs(dv) > 0.06 && d0.drag && keep.app === "map" && mpScroll(-dv * AH)) return;
    if (Math.abs(du) > 0.1 && Math.abs(du) > Math.abs(dv) * 1.2) { swipeNav(du < 0 ? 1 : -1); wakeDots(); return; }
    if (Math.abs(dv) > 0.06 && keep.app === "settings") { settingsScroll(-dv * AH); return; }
    if (!d0.drag) tapAt(d0.u, d0.v);
  });
  on("wheel", function (e) {
    var p = uv(e); if (!inside(p)) return;
    if (e.preventDefault) e.preventDefault();
    var now = Date.now(); if (now - lastWheel < 220) return; lastWheel = now;
    var dir = e.deltaY > 0 ? 1 : -1;
    if (keep.app === "map" && mpHit(p.u, p.v)) mpScroll(dir * k(9));
    else if (keep.app === "map" || (keep.app === "dash" && hitMap(p.u, p.v))) {
      keep.zoomMul = Math.max(0.45, Math.min(2.6, (keep.zoomMul || 1) * (dir > 0 ? 0.85 : 1 / 0.85))); keep.zoomAt = now; paint();
    } else if (keep.app === "settings" && keep.setMax > 0) settingsScroll(dir * k(9));
    else { swipeNav(dir); wakeDots(); }
  }, { passive: false });
}
function findTap(u, v) {
  // knapp ausserhalb (Maus etwas ueber den Rand) zaehlt als Rand
  u = Math.max(0, Math.min(0.999, u)); v = Math.max(0, Math.min(0.999, v));
  var rr = root.getBoundingClientRect(), x = rr.left + u * rr.width, y = rr.top + v * rr.height, best = null, ba = 1e18, near = null, nd = k(3.2);
  TAPS = (TAPS || []).filter(function (e) { return document.body.contains(e); });
  // oberste Ebene zuerst: schwarzer Bildschirm (Zuendung aus) und Fahrprogramm-Seite schlucken Tipps,
  // ein Banner nimmt nur Ziele in sich selbst (sonst gewinnt eine kleinere Taste darunter)
  if (bootEl && bootEl.parentNode) return null;
  if (root.style.visibility === "hidden") return null; // Hersteller-Startbild bzw. Original-Display wird gerade gezeigt
  var top = modeEl && modeEl.parentNode ? modeEl : null;
  if (!top && toastEl && toastEl.parentNode) { var tb = toastEl.getBoundingClientRect(); if (x >= tb.left && x <= tb.right && y >= tb.top && y <= tb.bottom) top = toastEl; }
  var exact = null, ea = 1e18;
  function hidden(e) { for (var p = e; p && p !== root; p = p.parentNode) if (p.style && ((p.style.opacity === "0" && p !== dotsEl) || p.style.display === "none" || p.style.visibility === "hidden")) return true; return false; }
  TAPS.forEach(function (e) {
    if (top && e !== top && !top.contains(e)) return;
    var b = e.getBoundingClientRect(), pad = k(0.8); if (!b.width) return;
    if (e.__clip) { var cb = e.__clip.getBoundingClientRect(); if (x < cb.left || x > cb.right || y < cb.top || y > cb.bottom) return; }
    if (hidden(e)) return;
    // genau getroffen hat Vorrang: sonst nimmt bei Listen der obere Rand einer Zeile die Zeile darueber (gleich gross, zuerst eingetragen)
    if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom && b.width * b.height < ea) { ea = b.width * b.height; exact = e; }
    if (x >= b.left - pad && x <= b.right + pad && y >= b.top - pad && y <= b.bottom + pad && b.width * b.height < ba) { ba = b.width * b.height; best = e; }
    // knapp daneben (Maus ist ungenauer als ein Finger, v. a. am Rand): naechstes Ziel bis ~3 Einheiten Abstand
    var ddx = Math.max(b.left - x, 0, x - b.right), ddy = Math.max(b.top - y, 0, y - b.bottom), dd = Math.sqrt(ddx * ddx + ddy * ddy);
    if (dd < nd) { nd = dd; near = e; }
  });
  if (exact && best && ba < ea) return best;
  if (exact) return exact;
  if (best) return best;
  // Seitenleiste ohne tote Zonen: ein Klick in die Leiste (z. B. in die Luecke ueber dem App-Raster) trifft das naechste Symbol darin
  var se = side.el && side.el.parentNode && side.el.style.display !== "none" ? side.el : null;
  if (!top && se) {
    var sb = se.getBoundingClientRect();
    if (x >= sb.left && x <= sb.right && y >= sb.top && y <= sb.bottom) {
      var sn = null, sd = 1e18;
      TAPS.forEach(function (e) { if (!se.contains(e)) return; var b = e.getBoundingClientRect(); if (!b.width) return;
        var ddx = Math.max(b.left - x, 0, x - b.right), ddy = Math.max(b.top - y, 0, y - b.bottom), dd = ddx * ddx + ddy * ddy; if (dd < sd) { sd = dd; sn = e; } });
      if (sn) return sn;
    }
  }
  return near;
}
// Karte unter (u, v)? (Mausrad zoomt dann statt zu blaettern)
function hitMap(u, v) {
  var c = refs.mapCard; if (!c || !root || !document.body.contains(c)) return false;
  var rr = root.getBoundingClientRect(), b = c.getBoundingClientRect(), x = rr.left + u * rr.width, y = rr.top + v * rr.height;
  return x >= b.left && x <= b.right && y >= b.top && y <= b.bottom;
}
// Eigener Zeiger: das Spiel blendet den Windows-Mauszeiger aus. Die Seitenleiste meldet die Maus ueber dem eingemessenen
// Bereich (hover u/v, ~20/s); hier ein Punkt an der Stelle plus Rahmen um das Ziel, das ein Klick treffen wuerde.
// Nach 2,5 s ohne Bewegung ausgeblendet.
var hoverDot = null, hoverBox = null, hoverEl = null, hoverT = 0;
function hoverAt(u, v) {
  if (!root || keep.app === undefined) return;
  if (!(u >= -0.02 && u <= 1.02 && v >= -0.02 && v <= 1.02)) { hoverHide(); return; }
  var rd = k(1.1);
  if (!hoverDot || !document.body.contains(hoverDot)) {
    hoverDot = box(root, 0, 0, 2 * rd, 2 * rd, "z-index:3001;pointer-events:none;border-radius:50%;background:rgba(255,255,255,0.9);" +
      "border:" + Math.max(1, Math.round(k(0.25))) + "px solid rgba(0,0,0,0.55);box-shadow:0 0 " + k(0.8) + "px rgba(0,0,0,0.5);");
    hoverBox = box(root, 0, 0, 0, 0, "z-index:2999;pointer-events:none;display:none;border:" + Math.max(2, Math.round(k(0.3))) + "px solid rgba(10,132,255,0.95);" +
      "background:rgba(10,132,255,0.12);");
  }
  hoverDot.style.left = Math.round(u * AW - rd) + "px"; hoverDot.style.top = Math.round(v * AH - rd) + "px"; hoverDot.style.display = "block";
  var t = findTap(u, v);
  if (t) {
    var rr = root.getBoundingClientRect(), b = t.getBoundingClientRect(), sx = AW / (rr.width || AW), sy = AH / (rr.height || AH), p = k(0.4);
    var cs = t.style.borderRadius;
    hoverBox.style.left = Math.round((b.left - rr.left) * sx - p) + "px"; hoverBox.style.top = Math.round((b.top - rr.top) * sy - p) + "px";
    hoverBox.style.width = Math.round(b.width * sx + 2 * p) + "px"; hoverBox.style.height = Math.round(b.height * sy + 2 * p) + "px";
    hoverBox.style.borderRadius = cs ? "calc(" + cs + " + " + p + "px)" : k(1.2) + "px";
    hoverBox.style.display = "block";
  } else hoverBox.style.display = "none";
  hoverEl = t;
  wakeDots();
  clearTimeout(hoverT); hoverT = setTimeout(hoverHide, 2500);
}
function hoverHide() {
  if (hoverDot) hoverDot.style.display = "none";
  if (hoverBox) hoverBox.style.display = "none";
  hoverEl = null;
}
function tapAt(u, v) {
  if (!root) return;
  var best = findTap(u, v);
  var dotsOff = dotsEl && dotsEl.style.opacity === "0" && best && dotsEl.contains(best);
  wakeDots();
  if (dotsOff) best = null; // ausgeblendete Seitenpunkte: erster Tipp blendet sie nur ein
  // kurzer Kreis als Rueckmeldung
  var rd = k(2.4), ring = box(root, u * AW - rd, v * AH - rd, 2 * rd, 2 * rd, "z-index:3000;pointer-events:none;border-radius:50%;background:rgba(255,255,255,0.35);border:" + Math.max(1, Math.round(k(0.2))) + "px solid rgba(255,255,255,0.8);");
  setTimeout(function () { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 260);
  API.log("Tippen " + Math.round(u * 100) + "/" + Math.round(v * 100) + " % -> " + (best ? "Treffer" : "nichts"));
  if (best) { var rr0 = root.getBoundingClientRect(), bb0 = best.getBoundingClientRect(); best.__tap(Math.max(0, Math.min(1, (rr0.left + u * rr0.width - bb0.left) / (bb0.width || 1))), Math.max(0, Math.min(1, (rr0.top + v * rr0.height - bb0.top) / (bb0.height || 1)))); }
}
// "Jetzt läuft" wie CabPlay/CarPlay: kein eigener Bildschirm, oeffnet die laufende Audio-App (Radio oder Musik),
// laeuft nichts, die zuletzt benutzte Audio-App
function nowPlayingApp() { var m = API.shared.music; return radioOn() ? "radio" : m && m.available && m.playing ? "music" : REC.audio || "music"; }
function go(id, slide) {
  if (id === "nowplaying") id = nowPlayingApp();
  if (!root || !screens[id]) return;
  if (id !== "home") { keep.editHome = false; keep.editFrom = null; }
  keep.app = id;
  if (id !== "music") keep.musicTab = ""; // Songtext: beim naechsten Oeffnen wieder der Player
  if (rememberRecent(id) && side.el) buildSide();
  scr.innerHTML = ""; refs = {}; hoverEl = null;
  TAPS = (TAPS || []).filter(function (e) { return document.body.contains(e); }); // alte Ziele nicht ansammeln (Radio baut oft neu)
  if (side.el) side.el.style.display = "block";
  if (side.ambL) side.ambL.style.display = id === "standby" ? "none" : "block";
  screens[id]();
  pageDots(id);
  // Seite gleitet beim Wischen herein (slide 1 = kommt von rechts, -1 = von links)
  if (slide) {
    scr.style.transition = "none"; scr.style.transform = "translateX(" + Math.round(slide * k(9)) + "px)"; scr.style.opacity = "0.35";
    void scr.offsetWidth;
    scr.style.transition = "transform 0.26s ease-out, opacity 0.26s ease-out"; scr.style.transform = "translateX(0px)"; scr.style.opacity = "1";
  } else { scr.style.transition = "none"; scr.style.transform = ""; scr.style.opacity = ""; }
  paint();
}
// Anordnung wie CabPlay/CarPlay: Widgets | Dashboard | Apps (Home). Wischen nach links = eine Seite nach rechts.
// Gewischt wird nur auf diesen drei Seiten; in den Apps (Karte, Musik ...) bleibt Wischen ohne Wirkung.
var HUBS = ["widgets", "dash", "home"];
function swipeNav(dir) {
  var i = HUBS.indexOf(keep.app); if (i < 0) return false;
  var j = i + (dir > 0 ? 1 : -1); if (j < 0 || j >= HUBS.length) return false;
  go(HUBS[j], dir > 0 ? 1 : -1); return true;
}
// Seitenpunkte (Glas-Pille unten mittig) auf den drei Seiten; auf Widgets/Dashboard nach 3 s ausgeblendet, Home immer
var dotsEl = null, dotsT = 0;
function pageDots(id) {
  dotsEl = null; clearTimeout(dotsT);
  var i = HUBS.indexOf(id); if (i < 0 || (id === "home" && keep.editHome)) return; // beim Bearbeiten liegt dort die Leiste
  var d = k(1.1), g = k(1.3), pw = HUBS.length * d + (HUBS.length - 1) * g + k(2.4), ph = d + k(1.6);
  var dk = TH === "dark";
  dotsEl = box(scr, SX + (SW - pw) / 2, SY + SH - ph - k(0.6), pw, ph, "z-index:40;border-radius:" + Math.round(ph / 2) + "px;" +
    "background:" + (dk ? "rgba(60,60,67,0.55)" : "rgba(255,255,255,0.5)") + ";transition:opacity 0.4s;");
  HUBS.forEach(function (h, n) {
    var on = n === i, dot = box(dotsEl, k(1.2) + n * (d + g), k(0.8), d, d, "border-radius:50%;background:" + (dk ? "#fff" : "#000") + ";opacity:" + (on ? 0.95 : 0.3) + ";");
    // Tippflaeche um den Punkt etwas groesser
    var hit = zone(dotsEl, k(1.2) + n * (d + g) - g / 2, 0, d + g, ph, function () { if (h !== keep.app) go(h, n > i ? 1 : -1); });
  });
  wakeDots();
}
function wakeDots() {
  if (!dotsEl) return; dotsEl.style.opacity = "1"; clearTimeout(dotsT);
  if (keep.app !== "home") dotsT = setTimeout(function () { if (dotsEl) dotsEl.style.opacity = "0"; }, 3000);
}
// Lenkrad-Taste "Display Page Cycle": Widgets, Dashboard, Apps, dann die Apps der Reihe nach
function step(dir) {
  var order = ["widgets", "dash", "home", "map", "music", "car", "laps", "cal", "standby"], i = order.indexOf(keep.app);
  go(order[(i + dir + order.length) % order.length]);
}

// Bedienung: von der Einstell-/Vorschau-Seite ({t:"ui"}) und "Display-Seite wechseln" im Spiel (body data-page aendert sich)
var lastMode = API.shared.mode, lastPage = API.shared.page, modeAt = Date.now();
API.on(function (m) {
  if (m.t === "art") { keep.blur = m.blur ? "data:image/png;base64," + m.blur : ""; keep.color = m.color || ""; if (cfg.ambient === "cover") paintAmbient(); }
  // nur Einstellungen geaendert: Code neu holen (startet die App mit der neuen Einstellung), Bilder bleiben in keep
  if (m.t === "display-config" && API.name !== "hud.html") { API.send({ t: "code-only" }); return; }
  if (m.t === "map") keep.map = m;
  if (m.t === "gmap") keep.gmap = m.none ? null : m;
  if (m.t === "limit") keep.limit = m.v ? m : null;
  if (m.t === "nextlimit") keep.next = m.v ? m : null;
  if (m.t === "tile") {
    TILES.map[m.theme + "_" + m.x + "_" + m.y] = { n: (TILES.n = (TILES.n || 0) + 1), x: m.x, y: m.y, theme: m.theme, url: "data:image/png;base64," + m.data }; TILES.v++;
    // hoechstens 60 Kacheln behalten: die am weitesten vom Auto entfernte fliegt raus und wird dem Server gemeldet,
    // damit er sie wieder schickt, wenn man zurueckfaehrt (sonst Loecher in der Karte)
    var tk = Object.keys(TILES.map);
    if (tk.length > 60) {
      var tp = API.shared.telemetry && API.shared.telemetry.pos, far = tk[0], fd = -1;
      if (tp) tk.forEach(function (kk) { var o = TILES.map[kk], dx = (o.x + 0.5) * 512 - tp.x, dz = (o.y + 0.5) * 512 - tp.z, d = dx * dx + dz * dz; if (d > fd) { fd = d; far = kk; } });
      delete TILES.map[far]; API.send({ t: "tile-drop", k: far });
    }
  }
  if (m.t === "pois") { keep.pois = m.list; keep.gmap = keep.gmap && Object.assign({}, keep.gmap); }
  if (m.t === "route") { keep.route = m; if (m.arrived) keep.arrived = { name: m.arrived, at: Date.now() }; }
  // Radio (app/radio.js): Zustand und Senderliste; die Radio-App baut sich bei Aenderung neu auf
  if (m.t === "update") { keep.upd = m; if (root && keep.app === "settings") go("settings"); }
  if (m.t === "media" || m.t === "art") noteHist();
  if (m.t === "media" && API.shared.music && API.shared.music.playing) keep.lastAudio = "music"; // zuletzt gehoerte Quelle: Radio oder Musik
  if (m.t === "lyrics") { keep.lyrics = m; if (root && keep.app === "music" && keep.musicTab === "lyrics") paint(); }
  if (m.t === "radio") { keep.radio = m; if (m.playing) keep.lastAudio = "radio"; if (root && keep.app === "radio") go("radio"); else if (root && (keep.app === "dash" || keep.app === "widgets")) paintMusic(); }
  if (m.t === "radio-stations") { keep.radioSt = m.list; if (root && keep.app === "radio") go("radio"); else if (root && (keep.app === "dash" || keep.app === "widgets")) paintMusic(); }
  if (m.t === "icons") { keep.icons = m.map; if (root) { buildSide(); go(keep.app); } }
  if (m.t === "calendar") { keep.cal = m; if (root && keep.app === "cal") go("cal"); }
  if (m.t === "wallpapers" && m.list) { keep.wpList = m.list; return; }
  if (m.t === "wallpaper") { if (!m.css) (keep.wps || (keep.wps = {}))[(m.name || "blue") + "|" + m.theme] = "data:" + m.type + ";base64," + m.data; paintWallpaper(); }
  // "Display Page Cycle" schaltet im Spiel nur die Seiten am Tacho (display.html: gears/gmeter/odometer), nicht am
  // Mitteldisplay. Jede Display-Seite meldet daher einen Seitenwechsel (gleicher Fahrmodus) an den Server, der schickt
  // "naechste App" an CorsaPlay.
  if (m.t === "tick") {
    var mo = API.shared.mode, pg = API.shared.page;
    if (pg === "startup" && API.shared.cpProbed !== mo + "|" + pg) { API.shared.cpProbed = mo + "|" + pg; setTimeout(carLogoProbe, 300); }
    else if (pg !== "startup") API.shared.cpProbed = "";
    if (mo !== lastMode) { lastMode = mo; lastPage = pg; modeAt = Date.now(); }
    else if (pg !== lastPage) { var was = lastPage; lastPage = pg; if (cfg.pageCycle && was && pg && Date.now() - modeAt > 2000 && pg !== "startup" && was !== "startup" && pg !== "off" && was !== "off") API.send({ t: "page-cycle", page: pg }); }
  }
  if (m.t === "ui" && m.cmd === "carlogo") { if (m.car === car && typeof m.url === "string" && /^url\(/.test(m.url)) (API.shared.carLogo || (API.shared.carLogo = {}))[car] = m.url; return; }
  if (!root) return;
  if (m.t === "ui" && m.cmd === "edithome") { if (isMedia) { keep.editHome = "move"; keep.editFrom = null; go("home"); } return; }
  if (m.t === "ui" && m.cmd === "press") { if (isMedia) dragStart(+m.u, +m.v); return; }
  if (m.t === "ui" && m.cmd === "drag") { if (isMedia) dragMove(+m.u, +m.v, false); return; }
  if (m.t === "ui" && m.cmd === "release") { if (isMedia) dragMove(+m.u, +m.v, true); return; }
  if (m.t === "ui" && (m.cmd === "tap" || m.cmd === "swipe" || m.cmd === "vswipe") && afterDrag()) return;
  if (m.t === "ui" && m.cmd === "tap") { if (isMedia) tapAt(+m.u, +m.v); return; }
  // Wischen (Touch per Maus): links/rechts = naechste/vorige Seite wie "Display Page Cycle"
  if (m.t === "ui" && m.cmd === "swipe") { if (isMedia) { swipeNav(m.dir); wakeDots(); } return; }
  if (m.t === "ui" && m.cmd === "vswipe") { if (isMedia && keep.app === "settings") settingsScroll(-(+m.dv || 0) * AH); else if (isMedia && keep.app === "map") mpScroll(-(+m.dv || 0) * AH); return; }
  if (m.t === "ui" && m.cmd === "hover") { if (isMedia) hoverAt(+m.u, +m.v); return; }
  // Mausrad ueber dem Display: auf Widgets/Dashboard/Apps blaettern (wie CabPlay), auf der Karte zoomen
  if (m.t === "ui" && m.cmd === "wheel") {
    if (!isMedia) return;
    if (keep.app === "map" && m.v != null && mpHit(+m.u, +m.v)) mpScroll(m.dir * k(9));
    else if (keep.app === "map" || (keep.app === "dash" && m.v != null && hitMap(+m.u, +m.v))) {
      keep.zoomMul = Math.max(0.45, Math.min(2.6, (keep.zoomMul || 1) * (m.dir > 0 ? 0.85 : 1 / 0.85))); keep.zoomAt = Date.now(); paint();
    } else if (keep.app === "settings" && keep.setMax > 0) settingsScroll(m.dir * k(9));
    else { swipeNav(m.dir); wakeDots(); }
    return;
  }
  if (m.t === "ui" && m.cmd === "calib") {
    if (keep.calibEl && keep.calibEl.parentNode) keep.calibEl.parentNode.removeChild(keep.calibEl);
    keep.calibEl = null;
    if (isMedia && root && m.i >= 0 && m.i <= 4) {
      // Ziel als Kreuz mit Ring: 0-3 = (a, a) ... (Einmessen etwas innen), 4 = Mitte; ohne a (alte Seitenleiste) genau in die Ecke
      var ia = m.a != null ? +m.a : null, U0 = m.i === 4 ? 0.5 : ia == null ? null : (m.i === 1 || m.i === 2 ? 1 - ia : ia), V0 = m.i === 4 ? 0.5 : ia == null ? null : (m.i >= 2 ? 1 - ia : ia);
      if (U0 != null) {
        var R0 = k(3.4), lw = Math.max(2, Math.round(k(0.35))), g = box(root, U0 * AW - R0, V0 * AH - R0, 2 * R0, 2 * R0, "z-index:3001;pointer-events:none;");
        box(g, 0, 0, 2 * R0, 2 * R0, "border-radius:50%;border:" + lw + "px solid #0a84ff;background:rgba(10,132,255,0.18);");
        box(g, R0 - lw / 2, -R0 * 0.4, lw, R0 * 2.8, "background:#0a84ff;");
        box(g, -R0 * 0.4, R0 - lw / 2, R0 * 2.8, lw, "background:#0a84ff;");
        box(g, R0 - k(0.5), R0 - k(0.5), k(1), k(1), "border-radius:50%;background:#fff;");
        keep.calibEl = g; return;
      }
      var cr = k(3.2), cx = (m.i === 1 || m.i === 2) ? AW - cr : cr, cyy = m.i >= 2 ? AH - cr : cr;
      keep.calibEl = box(root, cx - cr, cyy - cr, 2 * cr, 2 * cr, "z-index:3001;pointer-events:none;border-radius:50%;background:#0a84ff;border:" + Math.max(2, Math.round(k(0.4))) + "px solid #fff;");
    }
    return;
  }
  if (m.t === "ui" && m.cmd === "overview") { keep.overview = !!m.on; if (m.on && keep.app !== "map") go("map"); paint(); return; }
  if (m.t === "route" && (!m.id || m.arrived)) keep.overview = false;
  mpSync();
  if (m.t === "ui") { if (m.app === "next") step(1); else if (m.app === "prev") step(-1); else if (m.app) go(m.app); return; }
  var now = Date.now();
  if (m.t === "media" || m.t === "art" || m.t === "map" || m.t === "gmap" || m.t === "route" || now - lastPaint > PAINT_MS) { lastPaint = now; paint(); }
});
if (root) {
  go(keep.app);
  setTimeout(function () { API.log("Oberflaeche: " + keep.app + " " + root.offsetWidth + "x" + root.offsetHeight + " @" + AX + "," + AY + " Einheit " + KU.toFixed(1) + " px"); }, 1500);
}
if (isMedia) API.send({ t: "seat", right: !!cfg.rhd }); // Radio-Raumklang: Fahrerplatz links oder rechts
if (isMedia) API.log("Display-App (" + car + "): Bereich " + JSON.stringify(cfg.area) + (cfg.grid ? ", Raster an" : ""));
// Video im Spiel-Display: getestet (Dez. 2026) – <video> ist da, spielt aber weder WebM (VP8/VP9) noch MP4 (H.264) ab
// (Fehler 4, Pfad per Bild aus demselben Ordner geprueft). Eine Video-App muesste Bilder vom Server schicken.

// --- Seitenleiste im Spiel (hud.html): klappt am rechten Bildschirmrand auf, wenn die Maus dorthin faehrt.
// Eigene Umsetzung, Aussehen wie die CabPlay-Einstellungen (helles Glas, Gruppen, Zeilen).
// Apps fuers Auto-Display, Musik-Tasten und die Display-Einstellungen (schreibt display-config.json ueber den Server).
if (API.name === "hud.html" && document.body) (function () {
  var u = Math.max(0.6, H / 1080);
  function U(v) { return Math.round(v * u); }
  // hudSide: Leiste rechts (ab Werk) oder links; wird bei jedem Aufbau neu gelesen
  function hudLeft() { return ((keep.hudCfg || API.cfg() || {}).hudSide) === "left"; }
  var PW = U(430), PX = hudLeft() ? U(16) : W - PW - U(16), PY = U(16), PH = H - U(32), PAD = U(20), IW = PW - 2 * PAD;
  var hud = keep.hud || (keep.hud = { open: false, car: "", files: [], app: "" });
  keep.hudCfg = null;
  var TXT = "color:#1c1c1e;", TXT2 = "color:rgba(60,60,67,0.6);", SEP = "background:rgba(60,60,67,0.18);";
  var panel = null, pc = null, handle = null, mref = {}, tapLayer = null, calibEl = null;
  API.send({ t: "display-ui", cmd: "calib", i: -1 }); // Leiste neu gestartet: ein haengengebliebenes Einmess-Ziel wegnehmen
  // --- Touch per Maus: die vier Ecken des CorsaPlay-Bildes im Auto werden einmal angeklickt (Bildschirm-Anteile),
  // danach rechnet eine Projektion (Quadrat -> Viereck, umgekehrt) jeden Klick in die Stelle auf dem Display um.
  // Gilt fuer eine feste Kopfposition: Kopfbewegung/G-Kraefte verschieben das Bild etwas.
  function sqToQuad(q) {
    var x0 = q[0][0], y0 = q[0][1], x1 = q[1][0], y1 = q[1][1], x2 = q[2][0], y2 = q[2][1], x3 = q[3][0], y3 = q[3][1];
    var dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    var den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, h = (dx1 * sy - sx * dy1) / den;
    // Punkt (u, v): Ecke 0 = (0,0) oben links, 1 = (1,0), 2 = (1,1), 3 = (0,1)
    return [x1 - x0 + g * x1, x3 - x0 + h * x3, x0, y1 - y0 + g * y1, y3 - y0 + h * y3, y0, g, h, 1];
  }
  function inv3(m) {
    var a = m[0], b = m[1], c = m[2], d = m[3], e = m[4], f = m[5], g = m[6], h = m[7], i = m[8];
    var A = e * i - f * h, B = -(d * i - f * g), C = d * h - e * g, det = a * A + b * B + c * C;
    return [A / det, -(b * i - c * h) / det, (b * f - c * e) / det, B / det, (a * i - c * g) / det, -(a * f - c * d) / det, C / det, -(a * h - b * g) / det, (a * e - b * d) / det];
  }
  function quadUV(q, x, y) {
    var M = inv3(sqToQuad(q)), w = M[6] * x + M[7] * y + M[8];
    return { u: (M[0] * x + M[1] * y + M[2]) / w, v: (M[3] * x + M[4] * y + M[5]) / w };
  }
  function mapQ(q, u, v) {
    var M = sqToQuad(q), w = M[6] * u + M[7] * v + M[8];
    return [(M[0] * u + M[1] * v + M[2]) / w, (M[3] * u + M[4] * v + M[5]) / w];
  }
  // Bereich aendern und das eingemessene Touch mitnehmen: die Ecken gehoeren zum alten Bereich (Projektion Bereich -> Bildschirm),
  // die Ecken des neuen Bereichs liegen darin bei (u,v) und lassen sich genau umrechnen. Sonst waere Touch nach jeder Aenderung verschoben.
  function setArea(m, na) {
    var oa = m.area, q = m.touch;
    if (q && q.length === 4 && oa && oa.width > 0 && oa.height > 0) {
      var u0 = (na.left - oa.left) / oa.width, v0 = (na.top - oa.top) / oa.height, u1 = (na.left + na.width - oa.left) / oa.width, v1 = (na.top + na.height - oa.top) / oa.height;
      m.touch = [mapQ(q, u0, v0), mapQ(q, u1, v0), mapQ(q, u1, v1), mapQ(q, u0, v1)].map(function (p) { return [Math.round(p[0] * 10000) / 10000, Math.round(p[1] * 10000) / 10000]; });
    }
    m.area = na;
  }
  // Bereich in einem Seitenverhaeltnis, mittig auf der Display-Seite (W x H Pixel)
  function areaFor(ratio, wh) {
    var P = wh[0] / wh[1];
    if (!ratio || Math.abs(ratio - P) < 0.01) return { left: 0, top: 0, width: 100, height: 100 };
    if (ratio > P) { var hh = Math.round(P / ratio * 1000) / 10; return { left: 0, top: Math.round((100 - hh) * 5) / 10, width: 100, height: hh }; }
    var ww = Math.round(ratio / P * 1000) / 10; return { left: Math.round((100 - ww) * 5) / 10, top: 0, width: ww, height: 100 };
  }
  var CORNER = ["oben links", "oben rechts", "unten rechts", "unten links"];
  // Einmessen: Ziele etwas innen (INSET vom Rand) statt der genauen Ecken – die Ecken sind abgerundet, verdeckt oder liegen
  // schraeg im Bild und sind schwer genau zu treffen. Aus den 4 Klicks werden die echten Ecken hochgerechnet. Danach ein
  // fuenfter Klick in die Mitte schiebt alles nach (Rechtsklick dort = ohne Mitte speichern).
  // mode "center": nur die Mitte nachjustieren (vorhandene Ecken bleiben, werden verschoben)
  var INSET = 0.1;
  // vier Klicks oben links, oben rechts, unten rechts, unten links: Viereck muss konvex sein, gleiche Drehrichtung und eine Mindestgroesse haben
  function quadOk(p) {
    var sgn = 0;
    for (var i = 0; i < 4; i++) {
      var a = p[i], b = p[(i + 1) % 4], c = p[(i + 2) % 4], cr0 = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
      if (Math.abs(cr0) < 1e-6) return false;
      var sg = cr0 > 0 ? 1 : -1; if (!sgn) sgn = sg; else if (sg !== sgn) return false;
    }
    if (sgn < 0) return false; // Bildschirm: y nach unten, im Uhrzeigersinn = positiv
    return Math.abs(p[1][0] - p[0][0]) * W > U(40) && Math.abs(p[3][1] - p[0][1]) * H > U(20);
  }
  function calibrate(mode) {
    if (calibStop) calibStop(); // ein altes Einmessen (Zeitgeber, Tasten) zuerst beenden
    var pts = [], q = null, onlyCenter = mode === "center";
    if (onlyCenter) { q = carCfg(hudCfg()).touch; if (!q) return; }
    setOpen(false);
    if (calibEl && calibEl.parentNode) calibEl.parentNode.removeChild(calibEl);
    calibEl = el("div", "position:absolute;left:0;top:0;width:" + W + "px;height:" + H + "px;z-index:99999;background:rgba(0,0,0,0.05);cursor:crosshair;");
    var tb = el("div", "position:absolute;left:" + Math.round(W / 2 - U(380)) + "px;top:" + U(40) + "px;width:" + U(760) + "px;height:" + U(64) + "px;border-radius:" + U(20) + "px;" +
      "background:rgba(28,28,30,0.88);" + FONT + "color:#fff;font-size:" + U(20) + "px;text-align:center;line-height:" + U(64) + "px;", calibEl);
    // eigenes Fadenkreuz: das Spiel blendet den Mauszeiger aus
    var cr = el("div", "position:absolute;left:-100px;top:0;width:" + U(30) + "px;height:" + U(30) + "px;pointer-events:none;", calibEl);
    box(cr, U(14), 0, U(2), U(30), "background:#fff;box-shadow:0 0 2px #000;");
    box(cr, 0, U(14), U(30), U(2), "background:#fff;box-shadow:0 0 2px #000;");
    calibEl.addEventListener("mousemove", function (e) { cr.style.left = (e.clientX - U(15)) + "px"; cr.style.top = (e.clientY - U(15)) + "px"; });
    function say() {
      if (q) { tb.textContent = tr("Klick genau auf die Mitte des blauen Kreuzes im Display · Rechtsklick: " + (onlyCenter ? "abbrechen" : "ohne Mitte speichern")); API.send({ t: "display-ui", cmd: "calib", i: 4 }); return; }
      tb.textContent = tr("Klick auf das blaue Kreuz " + CORNER[pts.length].toUpperCase() + " im Display (" + (pts.length + 1) + "/4) · Rechtsklick bricht ab");
      API.send({ t: "display-ui", cmd: "calib", i: pts.length, a: INSET });
    }
    var idleT = null;
    function idle() { clearTimeout(idleT); idleT = setTimeout(function () { API.log("Einmessen abgebrochen (60 s ohne Klick)"); end(); }, 60000); }
    function onKey(e) { if (e.key === "Escape" || e.keyCode === 27) { API.log("Einmessen abgebrochen (Esc)"); end(); } }
    function end() {
      clearTimeout(idleT); document.removeEventListener("keydown", onKey, true); if (calibStop === end) calibStop = null;
      if (calibEl && calibEl.parentNode) calibEl.parentNode.removeChild(calibEl); calibEl = null; API.send({ t: "display-ui", cmd: "calib", i: -1 });
    }
    document.addEventListener("keydown", onKey, true); calibStop = end; idle();
    function save(qq, why) {
      var out = qq.map(function (p) { return [Math.round(p[0] * 10000) / 10000, Math.round(p[1] * 10000) / 10000]; });
      API.log("Touch eingemessen (" + why + "): " + JSON.stringify(out));
      setCfg(function (cc, m) { m.touch = out; cc.touchMouse = true; });
    }
    calibEl.addEventListener("mousedown", function (e) {
      if (e.stopPropagation) e.stopPropagation();
      if (e.button === 2) {
        end();
        if (q && !onlyCenter) save(q, "4 Punkte"); else API.log("Einmessen abgebrochen");
        return;
      }
      idle();
      var p = [e.clientX / W, e.clientY / H];
      box(calibEl, e.clientX - U(6), e.clientY - U(6), U(12), U(12), "border-radius:50%;background:#0a84ff;border:2px solid #fff;");
      if (q) {
        // Mitte: die eingemessene Flaeche so verschieben, dass ihre Mitte unter dem Klick liegt
        var c = mapQ(q, 0.5, 0.5), dx = p[0] - c[0], dy = p[1] - c[1];
        // weit daneben (mehr als ein Viertel der Display-Groesse): vermutlich nicht aufs Kreuz geklickt -> nicht uebernehmen
        var qw = Math.sqrt(Math.pow(q[1][0] - q[0][0], 2) + Math.pow(q[1][1] - q[0][1], 2)), qh = Math.sqrt(Math.pow(q[3][0] - q[0][0], 2) + Math.pow(q[3][1] - q[0][1], 2));
        if (Math.abs(dx) > qw * 0.25 || Math.abs(dy) > qh * 0.25) {
          API.log("Mitte nicht übernommen: " + Math.round(dx * W) + "/" + Math.round(dy * H) + " px daneben");
          tb.textContent = tr("Zu weit von der Mitte entfernt – bitte genau auf das blaue Kreuz im Display klicken");
          if (calibEl.lastChild && calibEl.lastChild !== tb && calibEl.lastChild !== cr) calibEl.removeChild(calibEl.lastChild);
          return;
        }
        end();
        save(q.map(function (pt) { return [pt[0] + dx, pt[1] + dy]; }), "Mitte " + Math.round(dx * W) + "/" + Math.round(dy * H) + " px");
        return;
      }
      pts.push(p);
      if (pts.length < 4) { say(); return; }
      if (!quadOk(pts)) {
        API.log("Einmessen: Ecken ergeben kein Viereck, neu " + JSON.stringify(pts));
        pts = []; while (calibEl.lastChild && calibEl.lastChild !== tb && calibEl.lastChild !== cr) calibEl.removeChild(calibEl.lastChild);
        say(); tb.textContent = tr("Die Klicks passen nicht zusammen – bitte nochmal: das blaue Kreuz OBEN LINKS (1/4)"); return;
      }
      // die 4 Klicks liegen bei (a,a) (1-a,a) (1-a,1-a) (a,1-a): auf die echten Ecken hochrechnen
      var e0 = -INSET / (1 - 2 * INSET), e1 = 1 - e0;
      q = [mapQ(pts, e0, e0), mapQ(pts, e1, e0), mapQ(pts, e1, e1), mapQ(pts, e0, e1)];
      say();
    });
    calibEl.addEventListener("contextmenu", function (e) { if (e.preventDefault) e.preventDefault(); });
    say();
  }
  function buildTapLayer() {
    var c = hudCfg(), q = carCfg(c).touch;
    if (!q || c.touchMouse !== true) return;
    var xs = q.map(function (p) { return p[0] * W; }), ys = q.map(function (p) { return p[1] * H; });
    var L = Math.min.apply(null, xs), T = Math.min.apply(null, ys), R = Math.max.apply(null, xs), B = Math.max.apply(null, ys);
    tapLayer = el("div", "position:absolute;z-index:99990;left:" + Math.round(L) + "px;top:" + Math.round(T) + "px;width:" + Math.round(R - L) + "px;height:" + Math.round(B - T) + "px;background:rgba(0,0,0,0.004);");
    var pointer = c.touchPointer !== false;
    // eigener Zeiger in der Seitenleisten-Ebene (das Spiel blendet den Windows-Zeiger aus)
    var dot = pointer ? el("div", "position:absolute;left:-100px;top:0;width:" + U(14) + "px;height:" + U(14) + "px;border-radius:50%;pointer-events:none;" +
      "background:rgba(255,255,255,0.9);border:2px solid rgba(0,0,0,0.6);display:none;", tapLayer) : null;
    var cl = function (x) { return Math.round(Math.max(-0.05, Math.min(1.05, x)) * 1000) / 1000; };
    var lastHover = 0, lastDrag = 0, hideT = 0, inside = false;
    function hover(e) {
      var p = quadUV(q, e.clientX / W, e.clientY / H), now = Date.now();
      inside = p.u >= -0.02 && p.u <= 1.02 && p.v >= -0.02 && p.v <= 1.02;
      if (dot) {
        dot.style.display = inside ? "block" : "none";
        dot.style.left = Math.round(e.clientX - L - U(7)) + "px"; dot.style.top = Math.round(e.clientY - T - U(7)) + "px";
        clearTimeout(hideT); hideT = setTimeout(function () { dot.style.display = "none"; }, 2500);
      }
      if (pointer && now - lastHover > 50) { lastHover = now; API.send({ t: "display-ui", cmd: "hover", u: cl(p.u), v: cl(p.v) }); }
      if (hud.down && now - lastDrag > 40) { lastDrag = now; API.send({ t: "display-ui", cmd: "drag", u: cl(p.u), v: cl(p.v) }); }
      if (hud.down && !hud.down.drag && (Math.abs(p.u - hud.down.u) > 0.04 || Math.abs(p.v - hud.down.v) > 0.04)) hud.down.drag = true;
    }
    tapLayer.addEventListener("mousemove", hover);
    // Maustaste runter merken, beim Loslassen: kurz bewegt = Tippen, waagerecht gezogen = Wischen (wie CabPlay: ab
    // ~1/10 der Breite und deutlich mehr waagerecht als senkrecht)
    // Druck liegt in hud.down: ein Neuaufbau der Leiste mitten im Ziehen verliert das Loslassen nicht
    tapLayer.addEventListener("mousedown", function (e) {
      if (e.button === 2) return;
      var p = quadUV(q, e.clientX / W, e.clientY / H);
      if (p.u < -0.02 || p.u > 1.02 || p.v < -0.02 || p.v > 1.02) { hud.down = null; return; }
      if (e.stopPropagation) e.stopPropagation();
      hud.down = p; lastDrag = 0;
      API.send({ t: "display-ui", cmd: "press", u: cl(p.u), v: cl(p.v) });
    });
    function up(e) {
      if (!hud.down) return;
      var p = quadUV(q, e.clientX / W, e.clientY / H), d0 = hud.down; hud.down = null;
      var du = p.u - d0.u, dv = p.v - d0.v;
      API.send({ t: "display-ui", cmd: "release", u: cl(p.u), v: cl(p.v) });
      if (Math.abs(du) > 0.1 && Math.abs(du) > Math.abs(dv) * 1.2) { API.send({ t: "display-ui", cmd: "swipe", dir: du < 0 ? 1 : -1 }); return; }
      if (Math.abs(dv) > 0.06 && d0.drag) { API.send({ t: "display-ui", cmd: "vswipe", dv: dv }); return; } // senkrecht: Listen scrollen
      if (d0.drag) return; // gezogen, aber kein Wischen: nichts ausloesen
      API.send({ t: "display-ui", cmd: "tap", u: cl(d0.u), v: cl(d0.v) });
    }
    tapLayer.addEventListener("mouseup", up);
    tapLayer.addEventListener("mouseleave", function (e) { if (hud.down) up(e); if (dot) dot.style.display = "none"; });
    // Mausrad: auf Widgets/Dashboard/Apps blaettern, auf der Karte zoomen (entscheidet das Display)
    var lastWheel = 0;
    function wheel(e) {
      var p = quadUV(q, e.clientX / W, e.clientY / H);
      if (p.u < -0.02 || p.u > 1.02 || p.v < -0.02 || p.v > 1.02) return; // neben dem Display (Ecken des Rahmens): nicht blaettern
      var now = Date.now(); if (e.preventDefault) e.preventDefault(); if (e.stopPropagation) e.stopPropagation();
      if (now - lastWheel < 220) return; lastWheel = now;
      var dy = e.deltaY != null ? e.deltaY : -(e.wheelDelta || 0); if (!dy) return;
      API.send({ t: "display-ui", cmd: "wheel", dir: ((dy > 0) !== GAME) ? 1 : -1, u: cl(p.u), v: cl(p.v) });
    }
    tapLayer.addEventListener("wheel", wheel);
  }
  function onClick(d, fn) { d.style.cursor = "pointer"; d.addEventListener("click", function (e) { if (e && e.stopPropagation) e.stopPropagation(); fn(); }); return d; }
  function hudCfg() { return keep.hudCfg || (keep.hudCfg = JSON.parse(JSON.stringify(API.cfg() || {}))); }
  function carCfg(c) {
    var d = c["default"] || {}, m = hud.car ? ((c.cars || {})[hud.car] || {}) : d;
    return { media: m.media || d.media || "display_3.html", area: m.area || d.area || { left: 0, top: 0, width: 100, height: 100 }, mapMirror: !!(m.mapMirror || d.mapMirror), rhd: !!(m.rhd || d.rhd), touch: m.touch || null };
  }
  function setCfg(fn) {
    var c = hudCfg(), cur = carCfg(c), m;
    if (hud.car) { c.cars = c.cars || {}; m = c.cars[hud.car] || (c.cars[hud.car] = {}); }
    else m = c["default"] || (c["default"] = {});
    // Display und Bereich nur zum Bearbeiten vorbelegen; unveraendert wieder weg (sonst ist jedes Auto nach
    // einer beliebigen Einstellung "eingerichtet" und folgt dem Standardbereich nicht mehr)
    var seedM = !m.media, seedA = !m.area;
    if (seedM) m.media = cur.media;
    if (seedA) m.area = JSON.parse(JSON.stringify(cur.area));
    fn(c, m);
    if (seedM && m.media === cur.media) delete m.media;
    if (seedA && m.area && JSON.stringify(m.area) === JSON.stringify(cur.area)) delete m.area;
    API.send({ t: "display-config-set", cfg: c });
    build();
  }
  function prettyCar(id) { return id ? id.replace(/^ks_/, "").replace(/_/g, " ").replace(/\b\w/g, function (s) { return s.toUpperCase(); }) : "alle Autos"; }

  // Griff am Rand (zeigt, wo die Leiste ist) und Panel
  // Neuaufbau ohne Flackern: Gameface zeichnet neue Schrift/Bilder erst im naechsten Bild -> die alte Leiste bleibt
  // ~2 Bilder obenauf, darunter wird die neue fertig gezeichnet, dann erst kommt die alte weg
  var oldPanels = [];
  function build() {
    if (panel) { panel.style.zIndex = 99997; oldPanels.push(panel); }
    if (handle) oldPanels.push(handle);
    if (tapLayer) oldPanels.push(tapLayer);
    tapLayer = null;
    build2();
    clearTimeout(build.t);
    build.t = setTimeout(function () {
      oldPanels.forEach(function (e) { if (e.parentNode) e.parentNode.removeChild(e); }); oldPanels = [];
    }, 120);
  }
  function build2() {
    PX = hudLeft() ? U(16) : W - PW - U(16);
    buildTapLayer();
    handle = el("div", "position:absolute;z-index:99995;" + (hudLeft() ? "left:" : "right:") + U(4) + "px;top:" + Math.round(H / 2 - U(45)) + "px;width:" + U(7) + "px;height:" + U(90) + "px;" +
      "border-radius:" + U(4) + "px;background:rgba(255,255,255,0.55);box-shadow:0 0 " + U(6) + "px rgba(0,0,0,0.35);display:" + (hud.open ? "none" : "block") + ";" +
      // "Griff am Rand" aus: unsichtbar, oeffnet die Leiste aber weiter mit der Maus
      (hudCfg().edgeHandle === false ? "opacity:0;" : ""));
    onClick(handle, function () { setOpen(true); });
    handle.addEventListener("mouseover", function () { setOpen(true); });
    panel = el("div", "position:absolute;z-index:99996;overflow:hidden;" + FONT + "left:" + PX + "px;top:" + PY + "px;width:" + PW + "px;height:" + PH + "px;" +
      "border-radius:" + U(32) + "px;background:rgba(242,242,247,0.93);border:1px solid rgba(255,255,255,0.9);box-shadow:0 " + U(10) + "px " + U(40) + "px rgba(0,0,0,0.35);" +
      "display:" + (hud.open ? "block" : "none") + ";");
    // Inhalt verschiebbar (Mausrad), falls er hoeher ist als die Leiste
    pc = box(panel, 0, 0, PW, PH, "");
    hud.scroll = hud.scroll || 0;
    var y = PAD;
    txt(pc, PAD, y, IW * 0.6, U(28), TXT + "font-weight:bold;", "CorsaPlay");
    mref.conn = box(pc, PW - PAD - U(118), y + U(4), U(118), U(28), "border-radius:" + U(14) + "px;background:rgba(255,255,255,0.8);");
    mref.connDot = box(mref.conn, U(12), U(10), U(9), U(9), "border-radius:50%;background:#ff9f0a;");
    mref.connTxt = txt(mref.conn, U(28), U(4), U(86), U(15), TXT + "font-weight:bold;", "Demo");
    y += U(48);
    // Reiter wie ein iOS-Segment: Auto-Display / Navi / Einstellungen (statt einer langen Liste)
    var TABS = [["auto", "Start"], ["nav", "Navi"], ["set", "Einstellungen"], ["setup", "Einrichtung"]], tab = hud.wiz && hud.wiz.car === hud.car ? "wiz" : hud.tab || "auto";
    var seg = box(pc, PAD, y, IW, U(36), "border-radius:" + U(10) + "px;background:rgba(118,118,128,0.14);"), sw3 = (IW - U(4)) / TABS.length;
    TABS.forEach(function (t2, i) {
      var on = t2[0] === tab || (tab === "wiz" && t2[0] === "setup"), b = box(seg, U(2) + i * sw3, U(2), sw3, U(32), "border-radius:" + U(8) + "px;" + (on ? "background:#fff;box-shadow:0 " + U(2) + "px " + U(6) + "px rgba(0,0,0,0.12);" : ""));
      txt(b, 0, U(8), sw3, U(16), TXT + "text-align:center;font-size:" + U(13) + "px;" + (on ? "font-weight:bold;" : ""), t2[1]);
      if (!on || tab === "wiz") onClick(b, function () { hud.wiz = null; hud.tab = t2[0]; hud.scroll = 0; build(); });
    });
    y += U(36) + U(16);
    // Hinweis nach Updates (Spiel, Spieldaten): orange Karte mit dem Problem
    var probs = [];
    if (hud.install && hud.install.installed && hud.install.issues) probs = probs.concat(hud.install.issues);
    if (hud.mapInfo && hud.mapInfo.stale) probs.push("Spieldaten nach einem Update nicht lesbar – die Karte ist vom letzten Stand.");
    if (probs.length) {
      var ph2 = U(30) + probs.length * U(36), pg2 = box(pc, PAD, y, IW, ph2, "border-radius:" + U(18) + "px;background:rgba(255,159,10,0.16);");
      txt(pg2, U(14), U(10), IW - U(28), U(16), "color:#c46a00;font-weight:bold;", "Nach Update prüfen");
      probs.forEach(function (p, i) { txt(pg2, U(14), U(32) + i * U(36), IW - U(28), U(34), TXT + "white-space:normal;line-height:1.3;font-size:" + U(12) + "px;", p); });
      y += ph2 + U(14);
    }
    mref.navInfo = null; mref.title = null;
    // Neues Auto (noch nie eingerichtet): Karte mit dem Einrichtungs-Assistenten
    var ce0 = ((hudCfg().cars || {})[hud.car]) || {};
    if (tab === "auto" && hud.car && !ce0.setupDone && !ce0.area && !ce0.touch && hud.wizLater !== hud.car) {
      var nc = box(pc, PAD, y, IW, U(124), "border-radius:" + U(18) + "px;background:rgba(10,132,255,0.12);");
      cpBadge(nc, U(14), U(14), U(28), "car", "blue");
      txt(nc, U(54), U(18), IW - U(70), U(18), TXT + "font-weight:bold;", "Neues Auto: " + prettyCar(hud.car));
      txt(nc, U(14), U(50), IW - U(28), U(34), TXT2 + "white-space:normal;line-height:1.3;font-size:" + U(12) + "px;", "In vier kurzen Schritten einrichten: Display, Format, Touch und Lenkrad.");
      var nb1 = box(nc, U(14), U(84), U(150), U(30), "border-radius:" + U(15) + "px;background:#0a84ff;");
      txt(nb1, 0, U(6), U(150), U(16), "color:#fff;text-align:center;font-weight:bold;", "Einrichten");
      onClick(nb1, function () { hud.wiz = { car: hud.car, step: 0 }; hud.scroll = 0; build(); });
      var nb2 = box(nc, U(174), U(84), U(100), U(30), "border-radius:" + U(15) + "px;background:rgba(120,120,128,0.16);");
      txt(nb2, 0, U(6), U(100), U(16), TXT + "text-align:center;font-weight:bold;", "Später");
      onClick(nb2, function () { hud.wizLater = hud.car; build(); });
      y += U(124) + U(14);
    }
    if (tab === "auto") {

    // CorsaPlay ein/aus: aus = das Auto-Display zeigt wieder die Original-Anzeige des Spiels
    var offNow = hudCfg().off === true, og = group(y, U(52));
    txt(og, U(16), U(16), IW - U(90), U(20), TXT + "font-weight:bold;", "CorsaPlay verwenden");
    var ot = box(og, IW - U(16) - U(50), U(11), U(50), U(30), "border-radius:" + U(15) + "px;background:" + (!offNow ? "#34c759" : "rgba(120,120,128,0.32)") + ";");
    box(ot, !offNow ? U(22) : U(2), U(2), U(26), U(26), "border-radius:50%;background:#fff;box-shadow:0 " + U(1) + "px " + U(3) + "px rgba(0,0,0,0.25);");
    onClick(ot, function () { setCfg(function (cc) { cc.off = !offNow; }); });
    y += U(52) + U(14);
    if (offNow) txt(pc, PAD, y, IW, U(34), TXT2 + "white-space:normal;line-height:1.35;font-size:" + U(13) + "px;", "Aus: Das Auto zeigt seine Original-Anzeige aus dem Spiel."), y += U(30);

    if (!offNow) {
    // ganz oben, weil man es beim Fahren am haeufigsten braucht; zeigt Musik oder das laufende Radio
    // Musik wie die Jetzt-laeuft-Karte in CarPlay: Cover, Titel, Fortschritt, darunter drei grosse Tasten (gut mit der Maus zu treffen);
    // Tippen auf Cover/Titel oeffnet die Musik-App im Auto-Display
    y = title("JETZT LÄUFT", y);
    var MH = U(186), mg = group(y, MH), cs = U(76);
    var openM = box(mg, 0, 0, IW, U(104), "");
    onClick(openM, function () { var to = radioOn() ? "radio" : "music"; hud.app = to; API.send({ t: "display-ui", app: to }); build(); });
    mref.cover = box(mg, U(16), U(16), cs, cs, "border-radius:" + U(12) + "px;background-color:#d1d1d6;background-size:cover;background-position:center;pointer-events:none;");
    var tx = U(16) + cs + U(14), tw = IW - tx - U(16);
    mref.title = txt(mg, tx, U(24), tw, U(20), TXT + "font-weight:bold;font-size:" + U(16) + "px;pointer-events:none;");
    mref.artist = txt(mg, tx, U(50), tw, U(16), TXT2 + "pointer-events:none;");
    mref.pbBg = box(mg, U(16), U(106), IW - U(32), U(4), "border-radius:" + U(2) + "px;background:rgba(60,60,67,0.14);");
    mref.pb = box(mref.pbBg, 0, 0, 0, U(4), "border-radius:" + U(2) + "px;background:#1c1c1e;");
    mref.pbW = IW - U(32);
    var bgap = U(10), bw = (IW - U(32) - 2 * bgap) / 3, bh = U(52), by = U(120);
    mref.tp = {};
    [["previous", "previous"], ["toggle", "play"], ["next", "next"]].forEach(function (b, i) {
      var mid = i === 1, hit = box(mg, U(16) + i * (bw + bgap), by, bw, bh, "border-radius:" + U(14) + "px;background:" + (mid ? "#1c1c1e" : "rgba(120,120,128,0.14)") + ";");
      var ic = U(24), col = mid ? "#fff" : "#1c1c1e";
      var a1 = box(hit, (bw - ic) / 2, (bh - ic) / 2, ic, ic, "background-size:100% 100%;background-image:" + cpSvg(b[1], col) + ";");
      if (mid) { mref.tp.play = a1; mref.tp.pause = box(hit, (bw - ic) / 2, (bh - ic) / 2, ic, ic, "display:none;background-size:100% 100%;background-image:" + cpSvg("pause", col) + ";"); }
      onClick(hit, function () {
        if (radioOn()) API.send(b[0] === "toggle" ? { t: "radio", cmd: "toggle" } : { t: "radio", cmd: "step", dir: b[0] === "next" ? 1 : -1 });
        else API.send({ t: "media", cmd: b[0] });
      });
    });
    y += MH + U(16);
    }

    // Apps fuer das Auto-Display
    y = title("AUTO-DISPLAY", y);
    // rechts neben der Ueberschrift: "Bearbeiten" startet wie in CabPlay den Bearbeiten-Modus auf dem Auto-Display
    // (Symbole wackeln: ziehen zum Verschieben, antippen fuer die Farbe; "Fertig" unten im Display)
    var aw2 = U(92), abt = box(pc, PAD + IW - aw2 - U(8), y - U(26), aw2, U(22), "border-radius:" + U(11) + "px;background:rgba(120,120,128,0.14);");
    txt(abt, 0, U(4), aw2, U(14), "color:#0a84ff;text-align:center;font-weight:bold;", "Bearbeiten");
    onClick(abt, function () { hud.app = "home"; API.send({ t: "display-ui", cmd: "edithome" }); build(); });
    var apps = orderedApps(hudCfg().appOrder), cols = 4, cw = IW / cols, is = U(56), rowH = is + U(32);
    var g = group(y, Math.ceil(apps.length / cols) * rowH + U(14));
    apps.forEach(function (a, i) {
      var cx = (i % cols) * cw + cw / 2, cy = U(10) + Math.floor(i / cols) * rowH;
      var hit = box(g, cx - cw / 2, cy, cw, rowH, "");
      if (a.id === "home") {
        var hb = box(hit, (cw - is) / 2, 0, is, is, "border-radius:" + Math.round(is * 0.24) + "px;background:linear-gradient(180deg,#aeb4bf,#6e7582);box-shadow:0 " + U(3) + "px " + U(7) + "px rgba(0,0,0,0.25);");
        for (var di = 0; di < 9; di++) box(hb, is * 0.27 + (di % 3) * is * 0.17, is * 0.27 + Math.floor(di / 3) * is * 0.17, is * 0.12, is * 0.12, "background:#fff;border-radius:" + U(2) + "px;");
      } else icon(hit, a.id, (cw - is) / 2, 0, is);
      txt(hit, 0, is + U(5), cw, U(14), (hud.app === a.id ? "color:#0a84ff;font-weight:bold;" : TXT) + "text-align:center;", appName(a.id) || a.name);
      onClick(hit, function () { hud.app = a.id === "nowplaying" ? nowPlayingApp() : a.id; API.send({ t: "display-ui", app: a.id }); build(); });
    });
    y += Math.ceil(apps.length / cols) * rowH + U(14) + U(8);
    // Seiten wie Wischen in CarPlay: Home / Dashboard / Widgets
    var pg = group(y, U(46)), pw = (IW - U(32)) / 3;
    [["widgets", "Widgets"], ["dash", "Dashboard"], ["home", "Apps"]].forEach(function (p, i) {
      var on = hud.app === p[0], b = box(pg, U(16) + i * pw + U(3), U(7), pw - U(6), U(32), "border-radius:" + U(16) + "px;background:" + (on ? "#0a84ff" : "rgba(120,120,128,0.14)") + ";");
      txt(b, 0, U(8), pw - U(6), U(16), (on ? "color:#fff;" : TXT) + "text-align:center;font-weight:bold;", p[1]);
      onClick(b, function () { hud.app = p[0]; API.send({ t: "display-ui", app: p[0] }); build(); });
    });
    y += U(46) + U(16);
    // Status wie CabPlay (STATUS): farbiger Punkt, Text, Wert rechts; Tippen auf "Touch" fuehrt zur Einrichtung
    if (!offNow) {
      y = title("STATUS", y);
      var tch = !!carCfg(hudCfg()).touch, SRH = U(40), stg = group(y, 2 * SRH);
      [["Auto", hud.car ? prettyCar(hud.car) : "kein Fahrzeug", hud.car ? "#34c759" : "#ff9f0a"], ["Touch per Maus", tch ? "Mitte nachjustieren  ›" : "Nicht eingemessen  ›", tch ? "#34c759" : "#ff9f0a"]].forEach(function (sr, i) {
        var ry = i * SRH; if (i) box(stg, U(36), ry, IW - U(36), 1, SEP);
        box(stg, U(16), ry + (SRH - U(9)) / 2, U(9), U(9), "border-radius:50%;background:" + sr[2] + ";");
        txt(stg, U(36), ry + (SRH - U(19)) / 2, IW * 0.45, U(17), TXT, sr[0]);
        txt(stg, IW * 0.4, ry + (SRH - U(19)) / 2, IW * 0.6 - U(16), U(17), TXT2 + "text-align:right;", sr[1]);
        // eingemessen: ein Tipp startet direkt "Mitte nachjustieren" (Kamera/Sitz verstellt -> Klickpunkt verrutscht)
        if (i === 1) onClick(box(stg, 0, ry, IW, SRH, ""), tch ? function () { calibrate("center"); } : function () { hud.tab = "setup"; hud.scroll = 0; build(); });
      });
      y += 2 * SRH + U(14);
    }

    }
    if (tab === "nav") {

    // Navi: Ziele aus den Spieldaten (Eifel), nach Art sortiert; Tippen startet die Route, ohne Abbiegehinweise
    y = title("NAVI · EIFEL", y);
    var NV = hud.nav, NRH = U(42);
    if (!NV || !NV.ready || !NV.pois.length) {
      var ng0 = group(y, U(58));
      txt(ng0, U(16), U(19), IW - U(32), U(18), TXT2, NV ? "Karte aus den Spieldaten nicht verfügbar" : "Karte wird geladen …");
      y += U(58) + U(16);
    } else {
      var NC = [["meet", "Treffpunkte"], ["gas", "Tankstellen"], ["garage", "Garagen"], ["label", "Orte"], ["landmark", "Sehenswertes"], ["restaurant", "Restaurants"], ["hotel", "Hotels"]];
      var nci = 0; NC.forEach(function (x, i) { if (x[0] === hud.navCat) nci = i; });
      var items = NV.pois.filter(function (p) { return p[1] === NC[nci][0] || (NC[nci][0] === "landmark" && p[1] === "statue"); })
        .sort(function (a, b) { return a[2] < b[2] ? -1 : 1; });
      var destP = null, byId = {}; NV.pois.forEach(function (p) { byId[p[0]] = p; if (p[0] === NV.dest) destP = p; });
      // Schnell: Tankstelle in der Naehe, Favoriten (Stern), zuletzt gewaehlte Ziele
      var hc = hudCfg(), favs = (hc.navFavs || []).filter(function (id) { return byId[id]; });
      var recent = (hc.navRecent || []).filter(function (id) { return byId[id] && favs.indexOf(id) < 0; }).slice(0, 3);
      var star = function (grp, ry, id) {
        var on = favs.indexOf(id) >= 0, sb2 = box(grp, IW - U(16) - U(40), ry + (NRH - U(30)) / 2, U(40), U(30), "border-radius:" + U(15) + "px;background:" + (on ? "rgba(255,204,0,0.22)" : "rgba(120,120,128,0.12)") + ";");
        starShape(sb2, (U(40) - U(17)) / 2, (U(30) - U(17)) / 2 - U(0.5), U(17), on ? "#ff9f0a" : "rgba(60,60,67,0.32)");
        onClick(sb2, function () { setCfg(function (cc) { var f = (cc.navFavs || []).filter(function (x) { return x !== id; }); if (!on) f.unshift(id); cc.navFavs = f.slice(0, 8); }); });
      };
      var qn = 1 + favs.length + recent.length, qg = group(y, qn * NRH), qr = 0;
      var qrow = function (label, sub) { var ry = qr * NRH; if (qr) box(qg, U(16), ry, IW - U(16), 1, SEP); txt(qg, U(16), ry + (NRH - U(21)) / 2, IW - U(140), U(18), TXT, label);
        if (sub) txt(qg, IW - U(16) - U(40) - U(90), ry + (NRH - U(17)) / 2, U(84), U(14), TXT2 + "text-align:right;font-size:" + U(12) + "px;", sub); qr++; return ry; };
      var gy = qrow("Tankstelle in der Nähe");
      var gb2 = box(qg, IW - U(16) - U(96), gy + (NRH - U(30)) / 2, U(96), U(30), "border-radius:" + U(15) + "px;background:rgba(10,132,255,0.14);");
      txt(gb2, 0, U(6), U(96), U(16), "color:#0a84ff;text-align:center;font-weight:bold;", "Los");
      onClick(gb2, function () { API.send({ t: "nav-nearest", cat: "gas" }); });
      favs.concat(recent).forEach(function (id, i) {
        var p = byId[id], ry = qrow(p[2], i < favs.length ? "Favorit" : "Zuletzt");
        var hit = box(qg, 0, ry, IW - U(60), NRH, ""); onClick(hit, function () { API.send({ t: "nav-dest", id: id }); });
        star(qg, ry, id);
      });
      y += qn * NRH + U(16);
      var nExtra = destP ? 1 : 0, ng = group(y, (2 + nExtra + items.length) * NRH), nr = 0; hc = hudCfg();
      var nrow = function (label, bold) { var ry = nr * NRH; if (nr) box(ng, U(16), ry, IW - U(16), 1, SEP); var tt = txt(ng, U(16), ry + (NRH - U(21)) / 2, IW - U(140), U(18), (bold ? "font-weight:bold;" : "") + TXT, label); nr++; return { y: ry, t: tt }; };
      var d0 = nrow(destP ? destP[2] : "Kein Ziel", true);
      if (destP) {
        d0.t.style.color = "#0a84ff"; d0.t.style.top = (d0.y + U(5)) + "px";
        // Restweg und Ankunft wie in der ETA-Karte
        mref.navInfo = txt(ng, U(16), d0.y + U(23), IW - U(140), U(14), TXT2 + "font-size:" + U(12) + "px;");
        var eb = box(ng, IW - U(16) - U(96), d0.y + (NRH - U(30)) / 2, U(96), U(30), "border-radius:" + U(15) + "px;background:rgba(255,59,48,0.14);");
        txt(eb, 0, U(6), U(96), U(16), "color:#ff3b30;text-align:center;font-weight:bold;", "Beenden");
        onClick(eb, function () { API.send({ t: "nav-dest", id: null }); });
        // Routenuebersicht auf dem Auto-Display ein/aus (wie "Übersicht" in Apple Karten)
        var ovOn = !!keep.overview, o1 = nrow("Routenübersicht");
        var ob = box(ng, IW - U(16) - U(96), o1.y + (NRH - U(30)) / 2, U(96), U(30), "border-radius:" + U(15) + "px;background:" + (ovOn ? "#0a84ff" : "rgba(10,132,255,0.14)") + ";");
        txt(ob, 0, U(6), U(96), U(16), "color:" + (ovOn ? "#fff" : "#0a84ff") + ";text-align:center;font-weight:bold;", ovOn ? "Zurück" : "Anzeigen");
        onClick(ob, function () { keep.overview = !ovOn; API.send({ t: "display-ui", cmd: "overview", on: !ovOn }); build(); });
      }
      var c1 = nrow("Art");
      menuPill(ng, c1.y, NRH, NC, NC[nci][0], function (v) { hud.navCat = v; });
      items.forEach(function (p) {
        var it = nrow(p[2]); if (p[0] === NV.dest) it.t.style.color = "#0a84ff";
        var hit = box(ng, 0, it.y, IW - U(60), NRH, "");
        star(ng, it.y, p[0]);
        onClick(hit, function () { API.send({ t: "nav-dest", id: p[0] }); });
      });
      y += (2 + nExtra + items.length) * NRH + U(16);
    }
    }
    if (tab === "set" || tab === "setup" || tab === "wiz") {

    // Einstellungen wie CabPlay, in Abschnitte gegliedert; Zeilen mit farbigem Symbol (CabPlay .badge) und Erklaerung unter dem Abschnitt.
    // Reiter Einstellungen: Darstellung, Karte, Widgets. Reiter Einrichtung (je Auto): Touch per Maus, Bildschirm, Lenkrad.
    var c = hudCfg(), cur = carCfg(c), RH = U(46), sg = null, r = 0, secN = 0, secNote = "";
    // Symbole passend zum Inhalt (wie CabPlay/iOS): Sprache = Globus, Zoom = Lupe, Fahrzeuge = Auto, Einmessen = Fadenkreuz ...
    var HIC = { "Sprache": ["globe", "blue"], "Einheiten": ["ultra", "orange"], "Hell / Dunkel": ["contrast", "blue"], "Symbole": ["home", "indigo"], "Hintergrund": ["wallpaper", "cyan"],
      "Seitenleiste": ["sidebar", "gray"], "Leiste im Spiel": ["sidebar", "blue"], "Einrichtungs-Assistent": ["car", "blue"], "Touch eingemessen": ["target", "green"], "Noch nicht eingemessen": ["target", "gray"], "Ganze Seite": ["crop", "purple"], "16:9": ["crop", "purple"], "2:1": ["crop", "purple"], "8:3": ["crop", "purple"], "3:1": ["crop", "purple"], "4:3": ["crop", "purple"], "Bildrate": ["ultra", "orange"], "Startbild": ["display", "green"], "Fahrmodus": ["ultra", "red"], "Übernehmen von": ["car", "green"], "Dashboard oben": ["widgets", "blue"], "Dashboard-Aufteilung": ["grid", "blue"], "Handy-Akku": ["phone", "green"], "Musik-Symbol": ["play", "red"], "Mobilfunk": ["phone", "blue"], "Helligkeit": ["sun", "blue"], "Nachts dunkler": ["appearance", "indigo"], "Griff am Rand": ["handle", "gray"], "Fahrmodus zeigen": ["ultra", "red"], "Fahrmodus-Wechsel": ["ultra", "red"],
      "Zoom": ["zoom", "blue"], "Stil": ["layers", "green"], "Farbe": ["contrast", "indigo"], "3D": ["cube", "teal"], "Andere Fahrzeuge": ["car", "orange"], "Warnton bei zu schnell": ["speaker", "red"], "Klang wie im Auto": ["car", "red"],
      "Kurvenhinweise": ["curve", "red"], "Sektoren & Bremspunkte": ["flag", "purple"], "Spiegeln": ["mirror", "gray"], "Widget links": ["widgets", "indigo"], "Widget rechts": ["widgets", "indigo"],
      "Taste wechselt App": ["wheel", "gray"], "Klicks aufs Display": ["pointer", "blue"], "Zeiger anzeigen": ["pointer", "gray"], "Einmessen": ["target", "green"], "Neu einmessen": ["target", "green"],
      "Mitte nachjustieren": ["target", "orange"], "Rechtslenker": ["wheel", "orange"], "Display": ["display", "teal"], "Bereich anpassen": ["crop", "purple"], "Raster zum Einstellen": ["grid", "gray"], "Mitteilungen zeigen": ["message", "red"] };
    NOTIFY.forEach(function (n) { HIC[n[1]] = [n[3], n[4]]; });
    // Abschnitt schliessen: Hoehe der Gruppe, darunter die Erklaerung (grau, wie CabPlay .group-note)
    function endSec(gapAfter) {
      if (!sg) return; y += secN * RH;
      if (secNote) { var nt = txt(pc, PAD + U(16), y + U(6), IW - U(32), U(40), TXT2 + "white-space:normal;line-height:1.35;font-size:" + U(12) + "px;", secNote); y += U(6) + Math.ceil(secNote.length / 62) * U(16) + U(2); }
      y += gapAfter; secNote = "";
    }
    function sec(t, n, note) { endSec(U(18)); y = title(t, y); sg = group(y, n * RH); r = 0; secN = n; secNote = note || ""; }
    function row(label) {
      var ry = r * RH, ic = HIC[label] || HIC[String(label).replace(/ \(.*\)$/, "")] || (/^Display /.test(label) ? HIC["Display"] : null), lx = U(16), bz = U(28);
      if (ic) { cpBadge(sg, U(14), ry + (RH - bz) / 2, bz, ic[0], ic[1]); lx = U(14) + bz + U(12); }
      if (r) box(sg, lx, ry, IW - lx, 1, SEP);
      lastLbl = txt(sg, lx, ry + (RH - U(23)) / 2, IW * 0.64 - lx + U(16), U(18), TXT + "overflow:hidden;text-overflow:ellipsis;white-space:nowrap;", label); lastLx = lx; r++; return ry;
    }
    function stepper(ry, val, minus, plus) {
      var bx = IW - U(16) - U(36);
      [[bx, "+", plus], [bx - U(36) - U(78), "−", minus]].forEach(function (b) {
        var d = box(sg, b[0], ry + (RH - U(32)) / 2, U(36), U(32), "border-radius:" + U(16) + "px;background:rgba(120,120,128,0.16);");
        txt(d, 0, U(2), U(36), U(22), TXT + "text-align:center;font-weight:bold;", b[1]);
        onClick(d, b[2]);
      });
      txt(sg, bx - U(78), ry + (RH - U(23)) / 2, U(78), U(17), TXT + "text-align:center;font-weight:bold;", val);
    }
    function sw(ry, on, fn) {
      var t = box(sg, IW - U(16) - U(50), ry + (RH - U(30)) / 2, U(50), U(30), "border-radius:" + U(15) + "px;background:" + (on ? "#34c759" : "rgba(120,120,128,0.32)") + ";");
      box(t, on ? U(22) : U(2), U(2), U(26), U(26), "border-radius:50%;background:#fff;box-shadow:0 " + U(1) + "px " + U(3) + "px rgba(0,0,0,0.25);");
      onClick(t, fn);
    }
    // Auswahl wie ein iOS-Aufklappmenue: Pille mit Wert und Pfeilen, Tippen oeffnet die Liste (Haekchen beim gewaehlten)
    var lastLbl = null, lastLx = 0;
    function dropdown(label, list, curv, pick) { var pl = menuPill(sg, row(label), RH, list, curv, pick); if (lastLbl) lastLbl.style.width = Math.max(U(40), pl - lastLx - U(10)) + "px"; }
    function cycle(label, list, curv, key) { dropdown(label, list, curv, function (v) { setCfg(function (cc) { cc[key] = v; }); }); }
    var tg2 = function (label, key, defOn) { var on = defOn ? c[key] !== false : c[key] === true; sw(row(label), on, function () { setCfg(function (cc) { cc[key] = !on; }); }); };
    if (tab === "set") {
    // Aufbau wie die Einstellungen in iOS/CabPlay: kleine Gruppen mit klarer Ueberschrift statt langer Listen (gilt fuer alle Autos)
    sec("ALLGEMEIN", 2);
    cycle("Sprache", [["en", "English"], ["de", "Deutsch"]], LANG, "lang");
    cycle("Einheiten", [["metric", "km/h · km"], ["imperial", "mph · mi"]], c.units === "imperial" ? "imperial" : "metric", "units");
    sec("ANZEIGE", 6, "„Nachts dunkler“: Spielzeit 20 bis 6 Uhr oder mit Licht zusätzlich dunkler. Startbild: beim Einschalten der Zündung.");
    cycle("Startbild", [["corsaplay", "CorsaPlay-Logo"], ["car", "Hersteller-Logo"], ["off", "Keins"]], c.bootLogo || "off", "bootLogo");
    cycle("Bildrate", [["normal", "Normal (10/s)"], ["high", "Hoch (30/s)"], ["max", "Maximal (60/s)"]], c.fps || "normal", "fps");
    cycle("Hell / Dunkel", [["auto", "Nach Uhrzeit"], ["lights", "Nach Scheinwerfer"], ["light", "Hell"], ["dark", "Dunkel"]], c.theme || (c["default"] || {}).theme || "auto", "theme");
    var br = Math.max(30, Math.min(100, +c.brightness || 100));
    stepper(row("Helligkeit"), br + " %", function () { setCfg(function (cc) { cc.brightness = Math.max(30, br - 10); }); }, function () { setCfg(function (cc) { cc.brightness = Math.min(100, br + 10); }); });
    tg2("Nachts dunkler", "nightDim", false);
    cycle("Hintergrund", (hud.wallpapers && hud.wallpapers.length ? hud.wallpapers : [["blue", "Blau"]]), c.wallpaper || "blue", "wallpaper");
    sec("HOME-BILDSCHIRM", 3);
    cycle("Symbole", [["color", "Standard"], ["dark", "Dunkel"], ["clear", "Klar"]], c.iconStyle || "color", "iconStyle");
    cycle("Musik-Symbol", [["auto", "Automatisch"], ["apple", "Apple Music"], ["spotify", "Spotify"]], c.musicIcon || "auto", "musicIcon");
    cycle("Seitenleiste", [["auto", "Automatisch"], ["left", "Links"], ["right", "Rechts"], ["bottom", "Unten"]], c.sidebar || "auto", "sidebar");
    sec("STATUSLEISTE", 2, "Akku und Empfang oben in der Leiste, nur zur Optik wie CabPlay.");
    cycle("Handy-Akku", [["off", "Aus"], ["on", "Anzeigen"], ["charging", "Lädt"], ["fuel", "Tankstand"]], c.phoneBattery || "charging", "phoneBattery");
    cycle("Mobilfunk", [["auto", "Dynamisch"], ["5g", "Immer 5G"], ["lte", "Immer LTE"], ["off", "Aus"]], c.phoneSignal || "auto", "phoneSignal");
    // Karte
    sec("KARTE", 6);
    cycle("Stil", [["apple", "Apple Karten"], ["google", "Google Maps"]], c.mapStyle || "apple", "mapStyle");
    cycle("Farbe", [["auto", "Wie Darstellung"], ["light", "Hell"], ["dark", "Dunkel"]], c.mapTheme || "auto", "mapTheme");
    cycle("Zoom", [["auto", "Automatisch"], ["near", "Nah"], ["mid", "Mittel"], ["far", "Weit"]], c.mapZoom || "auto", "mapZoom");
    tg2("3D", "map3d", true);
    tg2("Andere Fahrzeuge", "otherCars", false);
    sw(row("Spiegeln"), cur.mapMirror, function () { setCfg(function (cc, m) { m.mapMirror = !cur.mapMirror; }); });
    sec("FAHRHILFEN", 4, "Warnton: zweimal Piep ab 5 km/h über dem Limit. Kurven, Sektoren und Bremspunkte gibt es auf Rennstrecken. Fahrmodus-Wechsel gilt nur für dieses Auto.");
    tg2("Warnton bei zu schnell", "speedWarn", false);
    tg2("Kurvenhinweise", "trackTurns", false);
    tg2("Sektoren & Bremspunkte", "trackMarks", false);
    // je Auto (wie Display-Wahl): Wert in cars[auto]; der Hinweis steht unter der Gruppe (Zeile sonst zu lang)
    dropdown("Fahrmodus", [["corsa", "CorsaPlay-Seite"], ["game", "Spiel-Display"], ["off", "Aus"]],
      ((c.cars || {})[hud.car] || {}).modeShow || c.modeShow || (c.modePopup === false ? "off" : "corsa"), function (v) { setCfg(function (cc, m) { if (hud.car) m.modeShow = v; else cc.modeShow = v; }); });
    // Widgets und Radio
    sec("WIDGETS", 4, "Die zwei Kacheln auf der Seite Widgets. Mit Navi-Ziel zeigt das Widget über der Musik immer die Abbiegehinweise.");
    cycle("Dashboard-Aufteilung", [["auto", "Automatisch"], ["stack", "Übereinander"], ["columns", "Nebeneinander"]], c.dashLayout || "auto", "dashLayout");
    cycle("Dashboard oben", [["car", "Fahrzeug"], ["weather", "Wetter"], ["cal", "Termine"], ["clock", "Uhr"], ["fuel", "Tank"], ["laps", "Runde & Sektoren"], ["trip", "Bordcomputer"]], c.dashTop || "car", "dashTop");
    var WG = [["clock", "Uhr"], ["fuel", "Tank"], ["laps", "Runde & Sektoren"], ["cal", "Termine"], ["music", "Jetzt läuft"], ["weather", "Wetter"], ["trip", "Bordcomputer"]];
    cycle("Widget links", WG, c.widgetL || "clock", "widgetL");
    cycle("Widget rechts", WG, c.widgetR || "fuel", "widgetR");
    sec("MITTEILUNGEN", 1 + NOTIFY.length, "Banner unten im Display wie bei CarPlay. Der Tank-Assistent zeigt in der Eifel die nächste Tankstelle, Antippen startet die Route.");
    tg2("Mitteilungen zeigen", "notifyOn", true);
    NOTIFY.forEach(function (n) { tg2(n[1], "n_" + n[0], n[2]); });
    sec("RADIO", 1, "Klingt wie aus den Autolautsprechern, mit Kopfhörern am deutlichsten.");
    tg2("Klang wie im Auto", "radioCar", false);
    sec("BEDIENUNG", 2, "Die Leiste geht am gewählten Bildschirmrand auf, wenn die Maus dorthin fährt; ein schmaler Griff zeigt, wo. Alles hier gibt es auch in der App Einstellungen im Auto-Display.");
    cycle("Leiste im Spiel", [["right", "Rechts"], ["left", "Links"]], c.hudSide === "left" ? "left" : "right", "hudSide");
    tg2("Griff am Rand", "edgeHandle", true);
    }
    function startBtn(label, fn) {
      var cy2 = row(label);
      var cb = box(sg, IW - U(16) - U(110), cy2 + (RH - U(32)) / 2, U(110), U(32), "border-radius:" + U(16) + "px;background:rgba(10,132,255,0.14);");
      txt(cb, 0, U(7), U(110), U(16), "color:#0a84ff;text-align:center;font-weight:bold;", "Start");
      onClick(cb, fn);
    }
    if (tab === "wiz") {
    // Einrichtungs-Assistent fuer ein neues Auto: ein Schritt je Seite, unten Zurueck / Weiter; speichert sofort (wie sonst auch)
    var W2 = hud.wiz, st3 = W2.step, whz = (hud.sizes || {})[cur.media], NAMES = ["DISPLAY", "FORMAT", "TOUCH", "LENKRAD"];
    function pick(ry, on) { if (on) box(sg, IW - U(16) - U(20), ry + (RH - U(20)) / 2, U(20), U(20), "background-size:100% 100%;background-image:" + cpSvg("check", "#0a84ff", 3) + ";"); }
    var headT = "SCHRITT " + (st3 + 1) + " VON 4 · " + NAMES[st3];
    if (st3 === 0) {
      var fl2 = hud.files.length ? hud.files : [cur.media];
      sec(headT, fl2.length, "Welche Seite des Auto-Displays CorsaPlay zeigt. Ist das Display im Auto leer oder sitzt CorsaPlay an der falschen Stelle, eine andere wählen.");
      fl2.forEach(function (fl) {
        var wh2 = (hud.sizes || {})[fl], ry = row(fl.replace(".html", "").replace(/^display/, "Display ").replace(/_/g, " ") + (wh2 ? "  ·  " + wh2[0] + "×" + wh2[1] : ""));
        pick(ry, fl === cur.media);
        if (fl !== cur.media) onClick(box(sg, 0, ry, IW, RH, ""), function () { setCfg(function (cc, m) { m.media = fl; delete m.mediaAuto; delete m.touch; }); });
      });
    } else if (st3 === 1) {
      var FM = [["Ganze Seite", 0], ["16:9", 16 / 9], ["2:1", 2], ["8:3", 8 / 3], ["3:1", 3], ["4:3", 4 / 3]];
      if (!whz) FM = FM.slice(0, 1);
      var gridOn2 = !!(c.setup && c.setup.grid && c.setup.car === hud.car);
      sec(headT, FM.length + 1, "Das Format wählen, bei dem CorsaPlay das Display genau ausfüllt (das Raster zeigt die Ränder). Feinschliff später unter Einrichtung › Bereich anpassen.");
      FM.forEach(function (f2) {
        var a2 = f2[1] ? areaFor(f2[1], whz) : { left: 0, top: 0, width: 100, height: 100 }, ry = row(f2[0]);
        var on2 = JSON.stringify(a2) === JSON.stringify(cur.area); pick(ry, on2);
        if (!on2) onClick(box(sg, 0, ry, IW, RH, ""), function () { setCfg(function (cc, m) { setArea(m, a2); }); });
      });
      sw(row("Raster zum Einstellen"), gridOn2, function () { setCfg(function (cc) { cc.setup = { car: hud.car, grid: !gridOn2 }; }); });
    } else if (st3 === 2) {
      sec(headT, 2, "Damit Mausklicks aufs Auto-Display gehen: die vier Kreuze im Display nacheinander anklicken, zum Schluss die Mitte. Kann man auch überspringen.");
      var tr2 = row(cur.touch ? "Touch eingemessen" : "Noch nicht eingemessen"); pick(tr2, !!cur.touch);
      startBtn(cur.touch ? "Neu einmessen" : "Einmessen", function () { calibrate(); });
    } else {
      sec(headT, 2, "Rechtslenker legt die Leiste auf die Fahrerseite. Fahrmodus: was beim Umschalten des Fahrprogramms passiert (gilt für dieses Auto).");
      sw(row("Rechtslenker"), cur.rhd, function () { setCfg(function (cc, m) { m.rhd = !cur.rhd; }); });
      dropdown("Fahrmodus", [["corsa", "CorsaPlay-Seite"], ["game", "Spiel-Display"], ["off", "Aus"]],
        ((c.cars || {})[hud.car] || {}).modeShow || c.modeShow || "corsa", function (v) { setCfg(function (cc, m) { m.modeShow = v; }); });
    }
    endSec(U(16));
    // Zurueck / Weiter (Fertig) / Spaeter
    function wbtn(x, w, label, prim, fn) {
      var b3 = box(pc, x, y, w, U(40), "border-radius:" + U(20) + "px;background:" + (prim ? "#0a84ff" : "rgba(120,120,128,0.16)") + ";");
      txt(b3, 0, U(11), w, U(18), (prim ? "color:#fff;" : TXT) + "text-align:center;font-weight:bold;", label); onClick(b3, fn);
    }
    var bwid = (IW - U(10)) / 2;
    if (st3 > 0) wbtn(PAD, bwid, "Zurück", false, function () { W2.step--; hud.scroll = 0; build(); });
    else wbtn(PAD, bwid, "Später", false, function () { hud.wiz = null; hud.wizLater = hud.car; build(); });
    wbtn(PAD + bwid + U(10), bwid, st3 < 3 ? "Weiter" : "Fertig", true, function () {
      if (st3 < 3) { W2.step++; hud.scroll = 0; build(); return; }
      hud.wiz = null; hud.tab = "auto";
      setCfg(function (cc, m) { m.setupDone = true; if (!m.area) m.area = JSON.parse(JSON.stringify(cur.area)); if (cc.setup && cc.setup.car === hud.car) cc.setup = null; });
      API.log("Einrichtung fertig: " + hud.car);
    });
    y += U(40) + U(16);
    }
    if (tab === "setup") {
    // Assistent jederzeit wieder starten
    sec("ASSISTENT", 1, "Führt Schritt für Schritt durch Display, Format, Touch und Lenkrad für dieses Auto.");
    (function () { var ry = row("Einrichtungs-Assistent"); var cb = box(sg, IW - U(16) - U(110), ry + (RH - U(32)) / 2, U(110), U(32), "border-radius:" + U(16) + "px;background:rgba(10,132,255,0.14);");
      txt(cb, 0, U(7), U(110), U(16), "color:#0a84ff;text-align:center;font-weight:bold;", "Start"); onClick(cb, function () { hud.wiz = { car: hud.car, step: 0 }; hud.scroll = 0; build(); }); })();
    // Touch per Maus: Klick aufs Auto-Display (nach dem Einmessen der vier Ecken, je Auto)
    sec("TOUCH PER MAUS", cur.touch ? 4 : 3, cur.touch ? "Verrutscht der Klickpunkt, reicht meist „Mitte nachjustieren“: einmal auf die Mitte des Kreuzes klicken." : "Einmal je Auto die vier Ecken des Displays anklicken. Danach wirken Mausklicks aufs Display wie Touch.");
    tg2("Klicks aufs Display", "touchMouse", false);
    tg2("Zeiger anzeigen", "touchPointer", true);
    startBtn(cur.touch ? "Neu einmessen" : "Einmessen", function () { calibrate(); });
    if (cur.touch) startBtn("Mitte nachjustieren", function () { calibrate("center"); });
    // Bildschirm (je Auto): welche Display-Seite CorsaPlay zeigt und welcher Bereich davon
    // Bereich in Prozent nur auf Wunsch aufklappen (braucht man nur einmal je Auto)
    var areaOpen = !!hud.areaOpen, wh = (hud.sizes || {})[cur.media];
    // andere Autos mit Einrichtung: Bereich, Rechtslenker usw. mit einem Tipp uebernehmen
    var others = hud.car ? Object.keys(c.cars || {}).filter(function (k2) { return k2 !== hud.car && c.cars[k2] && c.cars[k2].area; }) : [];
    sec("BILDSCHIRM · " + prettyCar(hud.car).toUpperCase(), (areaOpen ? 9 + (wh ? 1 : 0) : 3) + (others.length ? 1 : 0),
      "Nur nötig, wenn CorsaPlay nicht genau im Display sitzt. Gilt nur für dieses Auto. Touch passt sich beim Ändern des Bereichs selbst an.");
    if (others.length) dropdown("Übernehmen von", [["", "Auto wählen"]].concat(others.map(function (k2) { return [k2, prettyCar(k2)]; })), "", function (v) {
      if (!v) return;
      setCfg(function (cc, m) {
        var o = cc.cars[v];
        ["rhd", "mapMirror", "modeShow"].forEach(function (kk) { if (o[kk] != null) m[kk] = o[kk]; });
        if (o.media && hud.files.indexOf(o.media) >= 0) { if (o.media !== m.media) delete m.touch; m.media = o.media; }
        setArea(m, JSON.parse(JSON.stringify(o.area)));
      });
      API.log("Einrichtung von " + v + " uebernommen");
    });
    sw(row("Rechtslenker"), cur.rhd, function () { setCfg(function (cc, m) { m.rhd = !cur.rhd; }); });
    var files = hud.files.length ? hud.files : [cur.media], fi = Math.max(0, files.indexOf(cur.media));
    dropdown("Display", files.map(function (fl) { return [fl, fl.replace(".html", "").replace(/^display/, "Display ").replace(/_/g, " ")]; }), cur.media, function (v) { setCfg(function (cc, m) { if (v !== m.media) delete m.touch; m.media = v; }); }); // anderes Display: neu einmessen
    sw(row("Bereich anpassen"), areaOpen, function () { hud.areaOpen = !areaOpen; build(); });
    if (areaOpen) {
    [["left", "Links"], ["top", "Oben"], ["width", "Breite"], ["height", "Höhe"]].forEach(function (p) {
      var v = cur.area[p[0]];
      function chg(dv) {
        return function () {
          setCfg(function (cc, m) {
            var a = m.area, nv = Math.round((a[p[0]] + dv) * 10) / 10;
            var lim = p[0] === "left" ? 100 - a.width : p[0] === "top" ? 100 - a.height : p[0] === "width" ? 100 - a.left : 100 - a.top;
            var na = JSON.parse(JSON.stringify(a));
            na[p[0]] = Math.max(p[0] === "width" || p[0] === "height" ? 5 : 0, Math.min(lim, nv));
            setArea(m, na);
          });
        };
      }
      stepper(row(p[1]), String(v).replace(".", DEC) + " %", chg(-1), chg(1));
    });
    var fy = row("Ganze Seite");
    var fb = box(sg, IW - U(16) - U(110), fy + (RH - U(32)) / 2, U(110), U(32), "border-radius:" + U(16) + "px;background:rgba(10,132,255,0.14);");
    txt(fb, 0, U(7), U(110), U(16), "color:#0a84ff;text-align:center;font-weight:bold;", "Übernehmen");
    onClick(fb, function () { setCfg(function (cc, m) { setArea(m, { left: 0, top: 0, width: 100, height: 100 }); }); });
    // fertige Formate (mittig auf der Seite), z. B. 8:3 beim Porsche statt vieler 1-%-Schritte
    if (wh) {
      var FMT = [["16:9", 16 / 9], ["2:1", 2], ["8:3", 8 / 3], ["3:1", 3], ["4:3", 4 / 3]], fcur = "";
      FMT.forEach(function (f2) { var a2 = areaFor(f2[1], wh); if (JSON.stringify(a2) === JSON.stringify(cur.area)) fcur = f2[0]; });
      dropdown("Format (" + wh[0] + "×" + wh[1] + ")", [["", fcur ? fcur : "Eigenes"]].concat(FMT.filter(function (f2) { return f2[0] !== fcur; }).map(function (f2) { return [f2[0], f2[0]]; })), "", function (v) {
        var f3 = FMT.filter(function (f2) { return f2[0] === v; })[0]; if (!f3) return;
        setCfg(function (cc, m) { setArea(m, areaFor(f3[1], wh)); });
      });
    }
    var gridOn = !!(c.setup && c.setup.grid && (!c.setup.car || c.setup.car === hud.car));
    sw(row("Raster zum Einstellen"), gridOn, function () { setCfg(function (cc) { cc.setup = { car: hud.car, grid: !gridOn }; }); });
    }
    // Lenkrad: "Display Page Cycle" schaltet im Spiel auch den Tacho um -> nur auf Wunsch
    sec("LENKRAD", 1, "Die Taste „Display Page Cycle“ schaltet im Spiel auch den Tacho um.");
    tg2("Taste wechselt App", "pageCycle", false);
    }
    endSec(U(12));
    }
    var hint = txt(pc, PAD, y, IW, U(13), TXT2 + "white-space:normal;line-height:1.35;", "Maus vom Rand weg schließt die Leiste. Ein Ziel aus der Spielkarte (M) übernimmt CorsaPlay automatisch.");
    hint.style.height = U(56) + "px";
    var full = y + U(96);
    drawMenu(y);
    pc.style.height = full + "px";
    var maxS = Math.max(0, full - PH);
    hud.scroll = Math.min(hud.scroll, maxS); pc.style.top = -hud.scroll + "px";
    panel.addEventListener("wheel", function (e) { hud.scroll = Math.max(0, Math.min(maxS, hud.scroll + ((e.deltaY > 0) !== GAME ? U(60) : -U(60)))); pc.style.top = -hud.scroll + "px"; if (e.preventDefault) e.preventDefault(); });
    paintHud();
  }
  function menuPill(grp, ry, rh, list, curv, pick) {
    var i0 = 0; list.forEach(function (x, i) { if (x[0] === curv) i0 = i; });
    var vt = tr(String(list[i0][1])), pw = Math.max(U(96), Math.min(U(186), Math.round(vt.length * U(9.4)) + U(50))), bb = box(grp, IW - U(16) - pw, ry + (rh - U(32)) / 2, pw, U(32), "border-radius:" + U(16) + "px;background:rgba(120,120,128,0.16);");
    txt(bb, U(10), U(7), pw - U(40), U(16), TXT + "text-align:right;font-weight:bold;", list[i0][1]);
    box(bb, pw - U(27), U(7), U(17), U(18), "background-size:100% 100%;opacity:0.55;background-image:" + cpSvg("updown", "#1c1c1e", 2.6) + ";");
    var top = parseFloat(grp.style.top) + ry + (rh + U(32)) / 2 + U(6);
    onClick(bb, function () { hud.menu = { list: list, cur: list[i0][0], top: top, pick: pick }; build(); });
    return IW - U(16) - pw;
  }
  // offenes Aufklappmenue ueber allem; Tippen daneben schliesst es
  function drawMenu(endY) {
    var M = hud.menu; if (!M) return;
    var mrh = U(42), mh = M.list.length * mrh, mw = U(250), mt = M.top;
    if (mt + mh > endY + U(60)) mt = Math.max(U(8), M.top - U(44) - mh - U(6));
    onClick(box(pc, 0, 0, PW, Math.max(endY, mt + mh) + U(200), "z-index:60;"), function () { hud.menu = null; build(); });
    var mc = box(pc, PAD + IW - U(16) - mw, mt, mw, mh, "z-index:61;border-radius:" + U(14) + "px;background:rgba(250,250,252,0.98);box-shadow:0 " + U(10) + "px " + U(34) + "px rgba(0,0,0,0.28);overflow:hidden;");
    M.list.forEach(function (x, i) {
      var r2 = box(mc, 0, i * mrh, mw, mrh, i ? "border-top:1px solid rgba(60,60,67,0.12);" : "");
      if (x[0] === M.cur) box(r2, U(12), (mrh - U(16)) / 2, U(16), U(16), "background-size:100% 100%;background-image:" + cpSvg("check", "#1c1c1e", 3) + ";");
      txt(r2, U(38), (mrh - U(19)) / 2, mw - U(50), U(18), TXT + (x[0] === M.cur ? "font-weight:bold;" : ""), x[1]);
      onClick(r2, function () { var p = M.pick; hud.menu = null; p(x[0]); build(); });
    });
  }
  function title(t, y) { txt(pc, PAD + U(16), y, IW, U(13), TXT2 + "font-weight:bold;letter-spacing:" + U(0.6) + "px;", t); return y + U(22); }
  function group(y, h) { return box(pc, PAD, y, IW, h, "border-radius:" + U(22) + "px;background:rgba(255,255,255,0.8);overflow:hidden;"); }

  function paintHud() {
    if (!mref.connDot) return;
    var m = API.shared.music, t = API.shared.telemetry, live = t && t.source === "acevo";
    mref.connDot.style.background = live ? "#34c759" : "#ff9f0a";
    mref.connTxt.textContent = tr(live ? "AC EVO" : (t ? "Demo" : "getrennt"));
    if (mref.navInfo) {
      var lf = t && t.pos ? routeLeft(t.pos) : null;
      if (lf == null) mref.navInfo.textContent = tr("Route wird berechnet …");
      else {
        var mins = Math.max(1, Math.round(lf / ((typeof NAVV !== "undefined" && NAVV.v > 5 ? NAVV.v : 60) / 3.6) / 60)), at = new Date(Date.now() + mins * 60000);
        mref.navInfo.textContent = tr(fmtDist(lf) + " · " + mins + " Min. · Ankunft " + at.getHours() + ":" + ("0" + at.getMinutes()).slice(-2));
      }
    }
    if (!mref.title) return;
    if (mref.pb) {
      var dur = m && m.durationMs || 0, f = dur > 0 ? Math.min(1, musicPos(m) / dur) : 0;
      mref.pb.style.width = Math.round(f * mref.pbW) + "px"; mref.pb.style.background = isSpotify() ? "#1db954" : "#1c1c1e";
    }
    if (radioOn()) {
      var R = keep.radio || {}, stn = null; (keep.radioSt || []).forEach(function (x2) { if (x2.id === R.current) stn = x2; });
      var nm = (stn && stn.name) || R.name || "Radio", img = R.cover || (stn && stn.logo) || "", cv = mref.cover;
      if (cv.__url !== "r:" + img) { cv.__url = "r:" + img; cv.style.backgroundImage = img ? "url('" + img + "')" : "none"; cv.style.backgroundSize = R.cover ? "cover" : "72%"; cv.style.backgroundRepeat = "no-repeat"; cv.style.backgroundColor = R.cover ? "#d1d1d6" : "#fff"; }
      fitT(mref.title, R.title || nm); mref.artist.textContent = tr(R.loading ? "Verbinde …" : R.title ? [R.artist, nm].filter(Boolean).join(" · ") : "Internetradio · LIVE");
      if (mref.pb) { mref.pb.style.width = mref.pbW + "px"; mref.pb.style.background = "#e53935"; }
      mref.tp.play.style.display = R.playing ? "none" : "block"; mref.tp.pause.style.display = R.playing ? "block" : "none";
      if (!R.playing) mref.artist.textContent = tr("Radio pausiert");
      return;
    }
    if (mref.cover.__url && String(mref.cover.__url).indexOf("r:") === 0) { mref.cover.__url = null; mref.cover.style.backgroundSize = "cover"; mref.cover.style.backgroundColor = "#d1d1d6"; }
    setCover(mref.cover);
    if (!m || !m.available) { mref.title.textContent = tr("Keine Wiedergabe"); mref.artist.textContent = tr("Musik oder Radio starten"); }
    else { fitT(mref.title, m.title); fitT(mref.artist, m.artist); }
    var pl = !!(m && m.playing);
    mref.tp.play.style.display = pl ? "none" : "block"; mref.tp.pause.style.display = pl ? "block" : "none";
  }

  var closeT = 0, seenMove = false;
  function setOpen(o) {
    clearTimeout(closeT);
    if (hud.open === o) return;
    hud.open = o;
    if (panel) panel.style.display = o ? "block" : "none";
    if (handle) handle.style.display = o ? "none" : "block";
    if (o) API.log("HUD-Leiste offen");
  }
  function onMove(e) {
    var x = e.clientX, yy = e.clientY;
    if (!seenMove) { seenMove = true; API.log("HUD-Leiste: Maus erkannt bei " + x + "," + yy); }
    var L2 = hudLeft();
    if (L2 ? x <= Math.max(6, U(10)) : x >= W - Math.max(6, U(10))) setOpen(true);
    else if (hud.open && (L2 ? x > PX + PW + U(50) : x < PX - U(50))) { clearTimeout(closeT); closeT = setTimeout(function () { setOpen(false); }, 450); }
    else if (hud.open) clearTimeout(closeT);
  }
  document.addEventListener("mousemove", onMove);
  nodes.push({ parentNode: { removeChild: function () { document.removeEventListener("mousemove", onMove); } } });

  var lastHud = 0;
  API.on(function (m) {
    if (m.t === "display-config") {
      // Sprache geaendert: die Leiste ganz neu starten (Uebersetzung und Texte haengen am Start), sonst nur neu zeichnen
      if (((m.cfg || {}).lang === "de" ? "de" : "en") !== LANG) { API.send({ t: "code-only" }); return; }
      keep.hudCfg = null; build(); return;
    }
    if (m.t === "icons") { build(); return; }
    if (m.t === "ui" && m.cmd === "overview") { if (!!keep.overview !== !!m.on) { keep.overview = !!m.on; } if (hud.tab === "nav") build(); return; } // echte Symbole (wie auf dem Display) statt der gezeichneten Ersatzsymbole
    if (m.t === "displays") {
      var list = m.list || [], carSeen = "", files = {};
      list.forEach(function (d) { if (d.car && !carSeen) carSeen = d.car; });
      hud.sizes = {};
      list.forEach(function (d) { if (d.car === carSeen && /^display/.test(d.file)) { files[d.file] = 1; if (d.w > 0 && d.h > 0) hud.sizes[d.file] = [d.w, d.h]; } });
      var fl = Object.keys(files).sort();
      if (m.nav) { var nk = JSON.stringify([m.nav.ready, m.nav.dest, (m.nav.pois || []).length]); if (nk !== hud.navk) { hud.navk = nk; hud.nav = m.nav; build(); } }
      // Update-Check vom Server: Probleme oben in der Leiste zeigen
      var ik = JSON.stringify([m.install, m.mapInfo]); if (ik !== hud.ik) { hud.ik = ik; hud.install = m.install; hud.mapInfo = m.mapInfo; build(); }
      if (m.wallpapers) { var wk = JSON.stringify(m.wallpapers); if (wk !== hud.wpk) { hud.wpk = wk; hud.wallpapers = m.wallpapers; build(); } }
      if (carSeen !== hud.car || fl.join() !== hud.files.join()) { hud.car = carSeen; hud.files = fl; keep.hudCfg = null; build(); }
      return;
    }
    var now = Date.now();
    if (m.t === "media" || m.t === "art" || now - lastHud > 500) { lastHud = now; paintHud(); }
  });
  build();
  API.send({ t: "displays" });
  API.log("HUD-Leiste bereit (" + W + "x" + H + ", Auto " + (hud.car || "?") + ")");
})();

// --- HUD (hud.html): wie zeigt das Spiel seine Minimap? Ereignisse, Datenmodelle und Kachel-Elemente mitschreiben ---
if (API.name === "hud.html" && !window.__hudProbe) {
  window.__hudProbe = true;
  var J = function (v, n) { try { return String(JSON.stringify(v)).slice(0, n || 1500); } catch (e) { return String(v); } };
  setTimeout(function () {
    var L = window.__corsaplayLog || [], names = [];
    L.forEach(function (x) { if (x.indexOf("on ") === 0) names.push(x.slice(3)); });
    API.log("HUD Ereignisse (" + names.length + "): " + names.join(" "));
    L.forEach(function (x) { if (x.indexOf("ev ") === 0 && /map|chart|radar|track|nav|pos|coord/i.test(x)) API.log("HUD " + x); });
    var keys = [];
    for (var kk in window) { try { if (/^model|map|chart|track|radar/i.test(kk) && window[kk] && typeof window[kk] === "object") keys.push(kk); } catch (e) {} }
    API.log("HUD Globale: " + keys.join(" "));
    keys.forEach(function (kk) { API.log("HUD Modell " + kk + " = " + J(window[kk], 2500)); });
    // Ereignisse mit Karten-Bezug vollstaendig mitlesen (je 3 Mal)
    names.filter(function (n) { return /map|chart|radar|track|nav|pos|coord|world/i.test(n); }).forEach(function (n) {
      var c = 0;
      try { window.engine.on(n, function () { if (c++ < 3) API.log("HUD ev " + n + " " + J(Array.prototype.slice.call(arguments), 3000)); }); } catch (e) {}
    });
  }, 8000);
  // Kachel-Elemente: wo und wie gross setzt das HUD die Karte? (3 Proben im Abstand von 15 s)
  var probeN = 0, hudTiles = function () {
    var all = document.getElementsByTagName("*"), out = [], par = null;
    for (var i = 0; i < all.length && out.length < 12; i++) {
      var e = all[i], src = (e.getAttribute && (e.getAttribute("src") || "")) + " " + (e.style ? e.style.backgroundImage || "" : "");
      if (/chart|roads_/.test(src)) { out.push(e.tagName + " " + src.replace(/.*roads_/, "roads_").slice(0, 40) + " style=" + (e.getAttribute("style") || "").slice(0, 300)); par = par || e.parentNode; }
    }
    var t = API.shared.telemetry, P = t && t.pos;
    API.log("HUD Kacheln (Pos " + (P ? P.x + "," + P.z : "?") + "): " + out.join(" | "));
    if (par) API.log("HUD Karten-Container: " + String(par.outerHTML || "").slice(0, 2500));
    if (par && par.parentNode) API.log("HUD Karten-Eltern: " + String((par.parentNode.getAttribute && par.parentNode.getAttribute("style")) || "") + " class=" + par.parentNode.className);
    if (++probeN < 4) setTimeout(hudTiles, 15000);
  };
  setTimeout(hudTiles, 10000);
}

// --- HUD: Ziel aus der Spielkarte (M) uebernehmen. Das Spiel meldet es in ModelUIFreeRoamState.navigation:
// state "OnRoute", destination_name = POI-Kennung (wie in unseren Spieldaten, z. B. poi_gas_nordschleife) und die Route
// als SVG in Weltkoordinaten (x z). Bei Aenderung an den Server: id, Name und beide Enden der Route (fuer freie Ziele).
if (API.name === "hud.html") {
  if (window.__gameNavT) clearInterval(window.__gameNavT);
  var gnLast = null;
  window.__gameNavT = setInterval(function () {
    var fr = window.ModelUIFreeRoamState, nv = null;
    try { nv = fr && fr.navigation; } catch (e) {}
    var on = !!(nv && nv.state === "OnRoute" && nv.svg_content), id = "", name = "", ends = null;
    if (on) {
      id = String(nv.destination_name || ""); try { name = String(nv.poi && nv.poi.name || ""); } catch (e) {}
      var d = /\sd="([^"]+)"/.exec(String(nv.svg_content)), nums = d ? d[1].match(/-?\d+(\.\d+)?/g) : null;
      if (nums && nums.length >= 4) ends = [+nums[0], +nums[1], +nums[nums.length - 2], +nums[nums.length - 1]];
    }
    var key = on ? id + "|" + name + "|" + (ends ? Math.round(ends[2]) + "," + Math.round(ends[3]) : "") : "off";
    if (key === gnLast) return;
    gnLast = key;
    API.send({ t: "game-nav", on: on, id: id, name: name, ends: ends });
  }, 1000);
  nodes.push({ parentNode: { removeChild: function () { clearInterval(window.__gameNavT); } } });
}

// --- Test (einmalig): welche Kartenkacheln des Spiels gibt es, wie gross sind sie, laedt Gameface sie hier? ---
if (isMedia && !window.__chartProbe) {
  window.__chartProbe = true;
  var probeRes = [], probeImgs = [];
  [0, 1, 2, 3].forEach(function (lv) {
    for (var q = 0; q < 26; q++) {
      [[q, 8 >> lv], [8 >> lv, q]].forEach(function (xy) {
        var im = document.createElement("img");
        im.style.cssText = "position:absolute;left:-5000px;top:0;width:8px;height:8px;";
        im.__k = lv + "_" + xy[0] + "_" + xy[1];
        im.onload = function () { probeRes.push(this.__k + "=" + (this.naturalWidth || "?") + "x" + (this.naturalHeight || "?")); };
        im.src = "coui://uiresources/content/tracks/eifel/generated/chart/roads_" + im.__k + ".texture";
        document.body.appendChild(im); probeImgs.push(im);
      });
    }
  });
  setTimeout(function () {
    var u = {}; probeRes.forEach(function (r) { u[r] = 1; });
    API.log("Kacheln geladen: " + Object.keys(u).sort().join(" "));
    probeImgs.forEach(function (im) { if (im.parentNode) im.parentNode.removeChild(im); });
  }, 6000);
}

keep.dbg = { turnArrow: function () { return turnArrow.apply(null, arguments); }, box: function () { return box.apply(null, arguments); } }; // fuer Tests in der Vorschau
return {
  destroy: function () {
    if (calibStop) calibStop(); // Leiste startet neu: Zeitgeber und Esc-Abfrage des Einmessens nicht weiterlaufen lassen
    for (var i = 0; i < nodes.length; i++) if (nodes[i].parentNode) nodes[i].parentNode.removeChild(nodes[i]);
    nodes = [];
  }
};
