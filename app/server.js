// CorsaPlay Prototyp: WebSocket-Server fuer die Seiten im Spiel (ueber die native Bruecke) und im Browser.
//
//   http://127.0.0.1:47811/test.html  liefert client/ aus (Entwicklung im Browser)
//   node server.js [--port 47811] [--hz 60] [--demo] [--frames <ordner mit .jpg>] [--fps 30]
//
// Protokoll (JSON-Text, Sub-Protokoll "corsaplay.v1"):
//   App -> Seite   {t:"hello"}  {t:"state", seq, ts, source:"acevo"|"demo", status, car, g, tyres, lap, session}  {t:"pong", ts, srv}
//                  {t:"media", available, app, title, artist, album, playing, positionMs, durationMs, artId, at}
//                  {t:"art", artId, type, data(base64)}   (Cover, einmal pro Titel)
//   Seite -> App   {t:"pingback", ts}  {t:"log", msg}  {t:"media", cmd:"toggle"|"next"|"previous"}  ""  (Takt, ignoriert)
//   Binaer         App -> Seite: Bilder (JPEG) bei --frames; sonst spiegelt die App Binaeres (fuer Tests)
"use strict";
const fs = require("fs");
const path = require("path");
const http = require("http");
const { WebSocketServer } = require("ws");

function arg(name, def) {
  const i = process.argv.indexOf("--" + name);
  return i > 0 && process.argv[i + 1] ? process.argv[i + 1] : def;
}
const PORT = Number(arg("port", 47811));
const HZ = Number(arg("hz", 60));
const FRAMES_DIR = arg("frames", "");
const FPS = Number(arg("fps", 30));

let frames = [];
if (FRAMES_DIR) {
  frames = fs.readdirSync(FRAMES_DIR).filter((f) => /\.jpe?g$/i.test(f)).sort()
    .map((f) => fs.readFileSync(path.join(FRAMES_DIR, f)));
  console.log(`[frames] ${frames.length} Bilder aus ${FRAMES_DIR}, ${FPS} fps`);
}

// HTTP fuer client/ (nur lesen, nur Dateien direkt in client/)
const CLIENT_DIR = path.join(__dirname, "..", "client");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css", ".jpg": "image/jpeg", ".woff2": "font/woff2", ".ttf": "font/ttf" };
// App-Symbole (PNG, Stil wie CabPlay): die im Paket (client/icons); Dokumente\CorsaPlay\icons ergaenzt nur fehlende
const ICON_DIRS = [path.join(__dirname, "..", "client", "icons"), path.join(require("./datadir").dataDir(), "icons")];
const ICON_RE = /^(corsaplay(-256)?|[bcd]-(settings|radio|nowplaying|trip|weather)|a-maps|b-maps|bd-maps|b-music|bd-music|a-music|b-ultra|b-dashboard|b-standby|b-laps|[dc]-(maps|amaps|music|amusic|ultra|standby|dashboard|laps))\.png$/;
const GLYPH_DIR = path.join(__dirname, "..", "client", "glyphs");
function iconsMsg() {
  const map = {};
  for (const dir of ICON_DIRS) {
    try { for (const f of fs.readdirSync(dir)) { const k = f.replace(/\.png$/, ""); if (ICON_RE.test(f) && !map[k]) map[k] = "data:image/png;base64," + fs.readFileSync(path.join(dir, f)).toString("base64"); } } catch (e) {}
  }
  // Zeichen als PNG (tools/render-glyphs.js): Gameface zeigt keine SVG-data-URLs; Schluessel "g:<name>_<farbe>"
  try { for (const f of fs.readdirSync(GLYPH_DIR)) if (/^[a-z0-9]+_[0-9a-f]{3,6}\.png$/.test(f)) map["g:" + f.slice(0, -4)] = "data:image/png;base64," + fs.readFileSync(path.join(GLYPH_DIR, f)).toString("base64"); } catch (e) {}
  return { t: "icons", map };
}
const server = http.createServer((req, res) => {
  let urlPath; try { urlPath = decodeURIComponent((req.url || "/").split("?")[0]); } catch (e) { res.writeHead(400); res.end(); return; }
  if (urlPath === "/save-icon") {
    res.setHeader("Access-Control-Allow-Origin", "http://127.0.0.1:47812");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    if (req.method === "OPTIONS") { res.writeHead(204); res.end(); return; }
    const nm = (/[?&]name=([a-z0-9-]+)/.exec(req.url) || [])[1];
    let body = "";
    req.on("data", (d) => { body += d; if (body.length > 2e6) req.destroy(); });
    req.on("end", () => {
      if (!nm || req.method !== "POST") { res.writeHead(400); res.end("?"); return; }
      try {
        fs.mkdirSync(ICON_DIRS[1], { recursive: true });
        fs.writeFileSync(path.join(ICON_DIRS[1], nm + ".png"), Buffer.from(body.replace(/^data:image\/png;base64,/, ""), "base64"));
        res.writeHead(200); res.end("ok");
      } catch (e) { console.log("[symbol] speichern: " + e.message); res.writeHead(500); res.end("fehler"); }
    });
    return;
  }
  // Sauber beenden (CorsaPlay.exe nach dem Spiel): Fahrtdaten und Karte speichern, dann aus. Nur POST mit eigenem
  // Kopf: Webseiten koennen den ohne Freigabe (CORS) nicht schicken
  if (urlPath === "/quit") {
    if (req.method !== "POST" || req.headers["x-corsaplay"] !== "quit") { res.writeHead(403); res.end(); return; }
    console.log("[server] beenden auf Wunsch von CorsaPlay.exe");
    res.writeHead(200, { "Content-Type": "text/plain", "Connection": "close" }); res.end("ok");
    // vorgemerktes Update jetzt installieren (das Skript beendet CorsaPlay ohnehin); erst nach dessen Start beenden
    let upd = null; try { upd = updater.quitting(); } catch (e) { console.log("[update] " + e.message); }
    const bye = () => setTimeout(() => process.emit("SIGINT"), 50); // SIGINT-Ablauf: Musik/Radio stoppen, Karte speichern, exit -> trip.json
    if (upd) { upd.on("exit", bye); setTimeout(bye, 3000); } else bye();
    return;
  }
  // Zustand fuer das CorsaPlay-Fenster (CorsaPlay.exe): Spieldaten, verbundene Displays, Update
  if (urlPath === "/status.json") {
    let displays = 0, previews = 0;
    for (const c of clients) if (c.display) { if (c.native) displays++; else previews++; }
    const u = updater.stateMsg();
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    res.end(JSON.stringify({ version: require("./package.json").version, game: source === "acevo", displays, previews,
      update: { status: u.status, latest: u.latest || "" }, uptimeS: Math.round((Date.now() - t0) / 1000) }));
    return;
  }
  let name = path.basename(urlPath) || "test.html";
  // Vorschau im Browser: /preview/cars/<auto>/displays/display_3.html verhaelt sich wie die Display-Seite im Spiel
  if (/\/preview\/cars\/[^/]+\/displays\/[^/]+\.html$/.test(urlPath)) name = "preview-display.html";
  const file = path.join(CLIENT_DIR, name);
  fs.readFile(file, (err, data) => {
    if (err) { res.writeHead(404); res.end("nicht gefunden"); return; }
    res.writeHead(200, { "Content-Type": TYPES[path.extname(name)] || "application/octet-stream", "Cache-Control": "no-store" });
    res.end(data);
  });
});
server.listen(PORT, "127.0.0.1");

const wss = new WebSocketServer({
  server,
  perMessageDeflate: false, // die native Bruecke kann keine Kompression (und lokal bringt sie nichts)
  handleProtocols: (protocols) => (protocols.has("corsaplay.v1") ? "corsaplay.v1" : false),
  // Webseiten im normalen Browser duerfen den Server nicht steuern (sonst koennte jede Seite die Einstellungen leeren oder
  // Touch senden): nur ohne Origin (Werkzeuge), coui:// (Spiel) und Seiten von diesem Rechner (Vorschau, Setup)
  verifyClient: ({ origin }) => !origin || /^coui:\/\//i.test(origin) || /^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/i.test(origin),
});

const t0 = Date.now();

// Musik (Windows Media Session)
const media = new (require("./media").Media)();
media.on("media", (m) => { for (const c of clients) send(c, m); });
media.on("art", (a) => { for (const c of clients) send(c, a); sendCarLight(); });
if (!process.argv.includes("--no-media") && process.platform === "win32") media.start();
// --demo-media: Musik ohne Windows Media Session (fuer Vorschau und Screenshots): eigener Titel und eigenes Cover (app/demo)
if (process.argv.includes("--demo-media")) {
  const DUR = 214000, covers = [1, 2, 3].map((i) => fs.readFileSync(path.join(__dirname, "demo", "cover-" + i + ".png")).toString("base64"));
  let playing = true, pos = 64000, at = Date.now(), track = 0, shuffle = 1, repeat = 0;
  const TR = [["Night Drive", "CorsaPlay Demo", "Synthwave Laps"], ["Apex", "CorsaPlay Demo", "Synthwave Laps"], ["Pit Lane", "CorsaPlay Demo", "Synthwave Laps"]];
  const state = () => { const t = TR[track % TR.length]; return { t: "media", available: true, app: "Demo", title: t[0], artist: t[1], album: t[2], playing, positionMs: playing ? pos + Date.now() - at : pos, durationMs: DUR, artId: (track % TR.length) + 1, shuffle, repeat, seek: true, at: Date.now() }; };
  const art = () => ({ t: "art", artId: (track % TR.length) + 1, type: "image/png", data: covers[track % TR.length] });
  media.state = state(); media.art = art();
  media.command = (cmd) => {
    pos = playing ? pos + Date.now() - at : pos; at = Date.now();
    if (cmd === "shuffle") shuffle = shuffle ? 0 : 1; else if (cmd === "repeat") repeat = (repeat + 1) % 3; else if (/^seek \d+$/.test(cmd)) pos = Math.min(DUR, +cmd.slice(5));
    else if (cmd === "toggle") playing = !playing; else if (cmd === "play") playing = true; else if (cmd === "pause") playing = false;
    else if (cmd === "next" || cmd === "previous") { track += cmd === "next" ? 1 : TR.length - 1; pos = 0; media.art = art(); media.emit("art", media.art); }
    media.state = state(); media.emit("media", media.state);
  };
  setInterval(() => { if (playing && pos + Date.now() - at > DUR) { track++; pos = 0; at = Date.now(); media.art = art(); media.emit("art", media.art); } media.state = state(); media.emit("media", media.state); }, 5000);
}
// Kalender: Termine von heute; bei Aenderung (neue .ics, neuer Tag) an die Displays
const calendar = new (require("./calendar").Calendar)();
try { fs.mkdirSync(require("./calendar").DIR, { recursive: true }); } catch (e) {}
calendar.changed();
setInterval(() => { const m = calendar.changed(); if (m) for (const c of clients) if (c.display) send(c, m); }, 60000);
// Radio (wie CabPlay): Sender, Lauftext und Cover hier, Ton ueber corsaplay-radio.exe; Musik und Radio schliessen sich aus
// Bordcomputer (Seit Start / Seit Reset), fuer alle Displays gleich
// Vorschau/Screenshots (--demo): Demo-Kilometer nicht in den echten Bordcomputer (trip.json) schreiben
const trip = require("./trip").createTrip({ dataDir: process.argv.includes("--demo") ? path.join(require("os").tmpdir(), "corsaplay-demo") : require("./datadir").dataDir() });
// Wetter-Verlauf je Spielstunde (Wetter-App)
const weather = require("./weather").createWeather({ demo: process.argv.includes("--demo") });
const radio = require("./radio").createRadio({ dataDir: require("./datadir").dataDir(), toDisplays: (m) => toDisplays(m), pauseMedia: () => media.command("pause"), demo: process.argv.includes("--demo-media") });
media.on("media", (m) => radio.onMedia(m));
// Songtexte (wie CabPlay, LRCLIB): beim Titelwechsel holen und an die Displays
const lyrics = require("./lyrics").createLyrics({ toDisplays: (m) => toDisplays(m), demo: process.argv.includes("--demo-media") });
media.on("media", (m) => lyrics.onMedia(m));
setImmediate(() => { if (media.state) lyrics.onMedia(media.state); }); // erst wenn die Clients-Liste steht
setImmediate(() => radio.setCar(!!displayConfig().radioCar)); // Einstellung "Klang wie im Auto" (DISPLAY_CFG steht erst weiter unten)
if (!process.argv.includes("--demo")) radio.start(); // Senderverzeichnis nicht fuer Vorschau und Screenshots abfragen
process.on("SIGINT", () => { media.stop(); radio.stop(); }); // beenden erst unten, nach dem Speichern der Karte
// Fehler in einer Nachricht oder einem Takt sollen nicht den ganzen Server beenden
process.on("uncaughtException", (e) => console.log("[fehler] " + (e && e.stack || e)));
// Updates (wie CabPlay): GitHub-Release pruefen, Installer laden und pruefen, nach dem Spielen still installieren
const updater = require("./updater").createUpdater({ version: require("./package.json").version, toDisplays: (m) => toDisplays(m), gameRunning: () => source === "acevo",
  enabled: !process.argv.includes("--demo") && !process.argv.includes("--no-update") });
updater.start();
setInterval(() => updater.tick(), 1000);
let nextId = 1;
const clients = new Set();
let calibBy = null, lastCalib = null; // Client (Seitenleiste), der gerade einmisst; letztes Kreuz (fuer neu geladene Seiten)
function endCalib(why) { calibBy = null; lastCalib = null; for (const d of clients) if (d.display) send(d, { t: "ui", cmd: "calib", i: -1 }); console.log("[touch] Einmessen beendet (" + why + ")"); }

// Display-App: der sichtbare Teil auf den Auto-Bildschirmen kommt live vom Server (client/display-app.js) samt
// Einstellungen (client/display-config.json). Aenderungen an beiden Dateien gehen sofort an alle Display-Seiten,
// ohne Neustart des Spiels (das Spiel speichert corsaplay-display.js bis zum Neustart zwischen).
const DISPLAY_APP = path.join(__dirname, "..", "client", "display-app.js");
// --config <Datei>: andere Einstellungen (z. B. Screenshots mit Werkseinstellungen), sonst client/display-config.json
const DISPLAY_CFG = path.resolve(arg("config", path.join(__dirname, "..", "client", "display-config.json")));
function displayCode() { try { return fs.readFileSync(DISPLAY_APP, "utf8"); } catch (e) { return ""; } }
// Erster Start (frisch aus dem Paket/Repo): Einstellungen aus der Vorlage anlegen; die eigene Datei bleibt aus Git heraus
try { if (!fs.existsSync(DISPLAY_CFG)) fs.copyFileSync(path.join(__dirname, "..", "client", "display-config.example.json"), DISPLAY_CFG); } catch (e) {}
// Einstellungen sicher schreiben: erst Nebendatei, dann umbenennen (ein Absturz mitten im Schreiben liesse eine halbe Datei zurueck)
function writeCfgAtomic(obj) { const tmp = DISPLAY_CFG + ".tmp"; fs.writeFileSync(tmp, JSON.stringify(obj, null, 2) + "\n"); fs.renameSync(tmp, DISPLAY_CFG); }
function displayConfig() { try { return JSON.parse(fs.readFileSync(DISPLAY_CFG, "utf8")); } catch (e) { return {}; } }
let displayTimer = null;
let pushCode = false;
function pushDisplay(withCode) {
  if (withCode) pushCode = true;
  clearTimeout(displayTimer);
  displayTimer = setTimeout(() => {
    // nur Einstellungen geaendert: nur die Einstellung schicken; die Displays holen sich den Code selbst (code-only),
    // die Seitenleiste baut sich ohne Neustart neu auf (kein Flackern)
    const code = pushCode ? { t: "code", name: "display", src: displayCode() } : null, cfg = { t: "display-config", cfg: displayConfig() };
    pushCode = false;
    const wpNow = currentWallpaper(), wps = wpNow !== wpSent ? wallpaperMsgs(wpNow) : [];
    wpSent = wpNow;
    let n = 0;
    for (const c of clients) if (c.display) { for (const w of wps) send(c, w); send(c, cfg); if (code) send(c, code); n++; }
    broadcastDisplays();
    console.log(`[display] neu verteilt an ${n} Display-Seite(n)`);
  }, 150);
}
function displaysMsg() {
  const list = [];
  for (const c of clients) if (c.displayInfo) list.push(Object.assign({ id: c.id }, c.displayInfo));
  return { t: "displays", list, cfg: displayConfig(), wallpapers: wallpaperList(),
    nav: { ready: gameMap.ready, dest: nav.dest, fromGame: !!nav.fromGame, pois: gameMap.pois.concat(gameMap.custom && nav.dest === gameMap.custom.id ? [gameMap.custom] : []).map((p) => [p.id, p.cat, p.name]) }, install: installState,
    mapInfo: { ready: gameMap.ready, error: gameMap.error || "", stale: !!gameMap.stale } };
}
// Nach Spiel-Updates: Einbindung pruefen und eigene Dateien reparieren (installcheck.js); beim Start und alle 5 Min.
let installState = null;
function runInstallCheck() {
  try {
    const s = require("./installcheck").checkInstall(require("./gamemap").findGame());
    for (const f of s.fixed) console.log("[update-check] " + f);
    for (const i of s.issues) console.log("[update-check] PROBLEM: " + i);
    const k = JSON.stringify([s.ok, s.issues]), changed = !installState || JSON.stringify([installState.ok, installState.issues]) !== k;
    installState = { ok: s.ok, installed: s.installed, issues: s.issues };
    if (changed) broadcastDisplays();
  } catch (e) { console.log("[update-check] " + e.message); }
}
// Ideallinien der Rennstrecken: mit passendem Zwischenspeicher sofort, sonst in einem eigenen Thread lesen
// (das Spielpaket durchsuchen dauert Sekunden; direkt im Takt froren dabei Server und Displays ein).
// Gibt die Linien zurueck oder null, solange sie noch geladen werden.
let idealWorker = null;
function idealReady() {
  if (global.__ideal) return global.__ideal;
  const GM = require("./gamemap");
  if (GM.idealCacheFresh()) { global.__ideal = GM.idealLines(); return global.__ideal; }
  if (idealWorker) return null;
  console.log("[strecken] Ideallinien werden im Hintergrund gelesen");
  const { Worker } = require("worker_threads");
  const w = idealWorker = new Worker(path.join(__dirname, "ideal-worker.js"));
  let done = false;
  const finish = (ok) => {
    if (done) return; done = true; idealWorker = null;
    // Ergebnis steht im Zwischenspeicher; einlesen geht schnell. Fehlgeschlagen: leer (kein endloser Neuversuch)
    try { global.__ideal = ok ? GM.idealLines() : (GM.idealCacheFresh() ? GM.idealLines() : {}); } catch (e) { global.__ideal = {}; }
    trackMap.seedTried = null; // gleich passende Linie suchen
  };
  w.on("message", (m) => { if (!m.ok) console.log("[strecken] Ideallinien: " + m.err); finish(m.ok); });
  w.on("error", (e) => { console.log("[strecken] Ideallinien: " + e.message); finish(false); });
  w.on("exit", () => finish(false));
  return null;
}
// Spiel-Update waehrend der Server laeuft (content.kspkg geaendert): Karte, Ziele, Schilder und Ideallinien neu lesen
let pkgStamp = null;
function checkGameUpdate() {
  try {
    const dir = require("./gamemap").findGame(); if (!dir) return;
    const st = fs.statSync(path.join(dir, "content.kspkg")), s = st.size + ":" + Math.round(st.mtimeMs);
    if (pkgStamp && s !== pkgStamp) {
      console.log("[update-check] Spiel-Update erkannt: Karte und Strecken werden neu gelesen");
      global.__ideal = null; trackMap.seedTried = null; trackMap.fixed = false;
      gameMap.closePkg(); tiles.reset(); for (const c of clients) c.tilesSent = new Set(); // Kacheln aus dem neuen Paket
      setTimeout(idealReady, 3000); // neue Ideallinien schon vor der naechsten Rennstrecke lesen
      gameMap.load(); if (gameMap.ready) { for (const c of clients) if (c.display) send(c, { t: "pois", list: gameMap.pois }); broadcastDisplays(); }
    }
    pkgStamp = s;
  } catch (e) {}
}
if (!process.argv.includes("--demo")) setTimeout(idealReady, 4000); // erster Start/nach Spiel-Update: schon vor der ersten Rennstrecke lesen
setTimeout(runInstallCheck, 1500); setInterval(() => { runInstallCheck(); checkGameUpdate(); }, 5 * 60 * 1000); setTimeout(checkGameUpdate, 2000);
// Alles, was eine Display-App zum Start braucht (Hintergrund, Symbole, Cover, Karte, Kalender, Navi, Tempolimit)
function sendDisplayState(c) {
  for (const w of wallpaperMsgs(currentWallpaper())) send(c, w);
  send(c, { t: "wallpapers", list: wallpaperList() }); // Auswahl in der App Einstellungen
  send(c, iconsMsg());
  if (media.art) send(c, media.art);
  send(c, radio.stationsMsg()); send(c, radio.stateMsg()); send(c, lyrics.stateMsg()); send(c, updater.stateMsg());
  if (trackMap.key) send(c, trackMap.message());
  send(c, calendar.message());
  if (gameMap.ready) send(c, { t: "pois", list: gameMap.pois });
  if (nav.gm) send(c, nav.gm);
  if (nav.route) send(c, nav.route);
  if (nav.limit) send(c, nav.limit);
  if (nav.next) send(c, nav.next);
  if (nav.ov) send(c, { t: "ui", cmd: "overview", on: true }); // Routenuebersicht war an (Seite nach ESC neu geladen)
  if (calibBy && lastCalib) send(c, lastCalib); // Einmessen laeuft: Kreuz wieder zeigen
  c.tilesSent = new Set(); nav.tileAt = 0; // Kartenkacheln neu
}
function broadcastDisplays() { const m = displaysMsg(); for (const c of clients) if (c.wantsDisplays) send(c, m); }
try { fs.watch(DISPLAY_APP, () => pushDisplay(true)); } catch (e) {}
// Bildrate (Einstellungen › Anzeige): Abstand der Daten an die Auto-Displays; normal 10/s, high 30/s, max 60/s
let dispMs = 95;
function readFps() { const f = displayConfig().fps; dispMs = f === "max" ? 15 : f === "high" ? 31 : 95; }
readFps();
try { fs.watch(DISPLAY_CFG, () => { readFps(); pushDisplay(false); sendCarLight(); radio.setCar(!!displayConfig().radioCar); }); } catch (e) {}

// Ambientebeleuchtung im Auto: die native Schicht (version.dll) verbindet sich mit /carlight und faerbt die LED-Leisten.
// "Aus" = LEDs aus. Nie gewaehlt (kein "ambient" in den Einstellungen) = Farbe aus dem Konfigurator. "Vom Cover" folgt der Musik.
function hslToRgb(h, s, l) {
  s /= 100; l /= 100; const a = s * Math.min(l, 1 - l), f = (n) => { const k = (n + h / 30) % 12; return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); };
  return [f(0), f(8), f(4)];
}
function carLightMsg() {
  const cfg = displayConfig();
  if (cfg.ambient === undefined) return { t: "carlight", on: false };
  const amb = String(cfg.ambient);
  let rgb = null;
  const hx = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(amb);
  if (hx) rgb = [parseInt(hx[1], 16), parseInt(hx[2], 16), parseInt(hx[3], 16)];
  else if (amb === "cover") {
    const hm = /hsl\((\d+),\s*(\d+)%,\s*(\d+)%\)/.exec((media.art && media.art.color) || "");
    rgb = hm ? hslToRgb(+hm[1], Math.max(70, +hm[2]), 60) : [191, 90, 242];
  }
  return rgb ? { t: "carlight", on: true, rgb } : { t: "carlight", on: false, off: true };
}
let carLightLast = "";
function sendCarLight(force) {
  const m = carLightMsg(), key = JSON.stringify(m);
  if (key === carLightLast && !force) return;
  carLightLast = key;
  let n = 0;
  for (const c of clients) if (c.carLight) { send(c, m); n++; }
  if (n) console.log("[licht] Innenbeleuchtung: " + (m.on ? "rgb(" + m.rgb.join(",") + ")" : m.off ? "aus" : "Konfigurator-Farbe"));
}

// Display fuer CorsaPlay je Auto: fehlt das eingestellte (ab Werk display_3.html) in diesem Auto, z. B. im Porsche
// 992 GT3 RS (nur display.html und display_2.html), blieb alles leer, bis man es in der Seitenleiste umstellte.
// Jetzt waehlt der Server selbst: das groesste Display des Autos, bei gleicher Groesse das mit der hoechsten Nummer,
// und speichert es wie eine Auswahl in der Seitenleiste. Ein eingestelltes Display, das es im Auto gibt, bleibt.
const autoMediaT = {}, autoMiss = {};
function autoMediaSoon(car) { clearTimeout(autoMediaT[car]); autoMediaT[car] = setTimeout(() => autoMedia(car), 2500); } // warten, bis alle Seiten des Autos da sind
function autoMedia(car) {
  const pages = [...clients].filter((x) => x.native && x.displayInfo && x.displayInfo.car === car && x.ws.readyState === 1).map((x) => x.displayInfo);
  if (!pages.length) { delete autoMiss[car]; return; } // Auto verlassen: naechstes Mal wieder zweimal pruefen
  let dc; try { dc = JSON.parse(fs.readFileSync(DISPLAY_CFG, "utf8")); } catch (e) { return; } // kaputte Datei nicht anfassen
  const mine = (dc.cars && dc.cars[car]) || {}, def = (dc.default && dc.default.media) || "display_3.html", want = mine.media || def;
  const disp = pages.filter((p) => /^display(_\d+)?\.html$/.test(p.file)); // nur Seiten, die man in der Seitenleiste waehlen kann
  if (!disp.length) { delete autoMiss[car]; return; }
  // automatisch gewaehlt, und die eigentlich eingestellte Seite (eigene Wahl oder Standard) kam spaeter doch: wieder die nehmen
  const back = mine.mediaWant || def;
  if (mine.mediaAuto && mine.media !== back && disp.some((p) => p.file === back)) {
    dc.cars[car] = Object.assign({}, mine, { media: back }); delete dc.cars[car].mediaAuto; delete dc.cars[car].mediaWant;
    console.log("[display] " + car + ": " + back + " ist jetzt da, nehme wieder " + back);
    try { writeCfgAtomic(dc); } catch (e) { console.log("[display] speichern: " + e.message); }
    return;
  }
  if (disp.some((p) => p.file === want)) { delete autoMiss[car]; return; }
  // erst beim zweiten Mal (ein paar Sekunden spaeter) umstellen: nach ESC laden die Seiten verschieden schnell neu
  if (!autoMiss[car]) { autoMiss[car] = 1; clearTimeout(autoMediaT[car]); autoMediaT[car] = setTimeout(() => autoMedia(car), 4000); return; }
  delete autoMiss[car];
  const num = (f) => +((/display_?(\d*)\.html$/.exec(f) || [])[1] || 1);
  const best = disp.slice().sort((a, b) => b.w * b.h - a.w * a.h || num(b.file) - num(a.file))[0];
  dc.cars = dc.cars || {}; dc.cars[car] = Object.assign({}, mine, { media: best.file, mediaAuto: true, mediaWant: mine.mediaAuto ? mine.mediaWant : (mine.media || undefined) });
  console.log(`[display] ${car}: ${want} gibt es nicht, nehme ${best.file} (${best.w}x${best.h}; Seiten: ${pages.map((p) => p.file).join(", ")})`);
  try { writeCfgAtomic(dc); } catch (e) { console.log("[display] speichern: " + e.message); }
}

wss.on("connection", (ws, req) => {
  const c = { id: nextId++, ws, in: 0, out: 0, rtt: [], url: req.url, agent: req.headers["user-agent"] || "" };
  clients.add(c);
  const native = /CorsaPlay native/.test(c.agent);
  c.native = native;
  console.log(`[+${c.id}] ${req.url} ${native ? "(Spiel, native Bruecke)" : "(" + c.agent.slice(0, 40) + ")"} protocol='${ws.protocol}'`);
  send(c, { t: "hello", id: c.id, native, srv: Date.now() });
  if (media.art) send(c, media.art);
  send(c, radio.stationsMsg()); send(c, radio.stateMsg()); send(c, lyrics.stateMsg()); send(c, updater.stateMsg());
  if (media.state) send(c, Object.assign({}, media.state, { positionMs: media.state.positionMs + (media.state.playing ? Date.now() - media.state.at : 0), at: Date.now() }));

  if (/^\/carlight\b/.test(req.url)) { c.carLight = true; send(c, carLightMsg()); }
  if (/[?&]close=1/.test(req.url)) setTimeout(() => ws.close(4000, "test"), 150); // fuer bridge_test

  ws.on("message", (data, isBinary) => {
    c.in++;
    if (isBinary) {
      if (!FRAMES_DIR) ws.send(data, { binary: true }); // spiegeln
      return;
    }
    const text = data.toString();
    if (!text) return; // Takt der Seite
    let m;
    try { m = JSON.parse(text); } catch (e) { console.log(`[${c.id}] kein JSON: ${text.slice(0, 80)}`); return; }
    if (!m || typeof m !== "object") return;
    if (m.t === "pingback") send(c, { t: "pong", ts: m.ts, srv: Date.now() });
    else if (m.t === "rtt") { if (typeof m.ms === "number" && isFinite(m.ms)) c.rtt.push(m.ms); if (c.rtt.length > 200) c.rtt.shift(); }
    else if (m.t === "log") {
      // Display-Seiten melden sich mit "[display <datei>] laeuft: <url> <b>x<h>": fuer die Einstell-Seite merken
      const d = /^\[display (\S+)\] laeuft: (\S+) (\d+)x(\d+)/.exec(m.msg || "");
      if (d) {
        const car = (/\/cars\/([^/]+)\//.exec(d[2]) || [])[1] || "";
        c.displayInfo = { file: d[1], url: d[2], car, w: +d[3], h: +d[4] };
        broadcastDisplays();
        if (car && c.native) autoMediaSoon(car);
      }
      if (!/Modell display_speed/.test(m.msg || "")) console.log(`[${c.id}] ${m.msg}`);
    }
    else if (m.t === "displays") { c.wantsDisplays = true; send(c, displaysMsg()); }
    else if (m.t === "display-ui" && m.cmd === "overview") {
      // Routenuebersicht: Strassen fuer den ganzen Routen-Ausschnitt (vereinfacht, Punkte mind. 25 m auseinander)
      nav.ov = !!m.on && !!(nav.route && nav.route.pts && nav.route.id);
      if (nav.ov) {
        const p = nav.route.pts; let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
        for (let i = 0; i + 1 < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
        const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, R = Math.min(7000, Math.max(x1 - x0, z1 - z0) * 0.75 + 400);
        const roads = gameMap.near(cx, cz, R).map((rd) => { const o = [rd[0]]; let lx = null, lz = null;
          for (let i = 1; i + 1 < rd.length; i += 2) { const last = i + 2 >= rd.length; if (lx === null || last || Math.hypot(rd[i] - lx, rd[i + 1] - lz) > 25) { o.push(Math.round(rd[i]), Math.round(rd[i + 1])); lx = rd[i]; lz = rd[i + 1]; } }
          return o; }).filter((o) => o.length >= 5);
        nav.gm = { t: "gmap", cx: Math.round(cx), cz: Math.round(cz), R, roads, bridges: [], ov: true };
        toDisplays(nav.gm);
        console.log("[navi] Routenuebersicht: " + roads.length + " Strassen");
      } else { nav.gm = null; }
      for (const d of clients) if (d.display) send(d, { t: "ui", cmd: "overview", on: nav.ov });
    }
    else if (m.t === "display-ui" && m.cmd === "calib") { if (m.i >= 0) calibBy = c; else if (calibBy) calibBy = null; const u2 = Object.assign({}, m, { t: "ui" }); lastCalib = m.i >= 0 ? u2 : null; for (const d of clients) if (d.display) send(d, u2); }
    else if (m.t === "display-ui") { const u = Object.assign({}, m, { t: "ui" }); for (const d of clients) if (d.display) send(d, u); if (!/^(hover|press|drag|release)$/.test(m.cmd)) console.log(`[${c.id}] Display-Bedienung: ${m.app || m.cmd || ""}`); }
    else if (m.t === "display-config-set" && m.cfg && typeof m.cfg === "object" && !Array.isArray(m.cfg)) {
      // eigene Wahl in der Seitenleiste: die automatische Display-Wahl dieses Autos nicht mehr anfassen
      if (m.cfg.cars && typeof m.cfg.cars === "object") { const oc = displayConfig().cars || {}; for (const k of Object.keys(m.cfg.cars)) { const e = m.cfg.cars[k]; if (e && e.mediaAuto && (oc[k] || {}).media !== e.media) delete e.mediaAuto; } }
      // Seiten schicken ihre ganze (evtl. alte) Kopie: was der Server inzwischen selbst geschrieben hat, bleibt
      // (zuletzt gewaehlte Ziele; automatische Display-Wahl, solange die Seite nicht selbst ein anderes Display gewaehlt hat)
      const disk = displayConfig() || {};
      if (disk.navRecent) m.cfg.navRecent = disk.navRecent;
      if (disk.cars && typeof disk.cars === "object") {
        m.cfg.cars = m.cfg.cars && typeof m.cfg.cars === "object" ? m.cfg.cars : {};
        for (const k of Object.keys(disk.cars)) {
          const dk = disk.cars[k], inc = m.cfg.cars[k];
          if (!inc) { m.cfg.cars[k] = dk; continue; }
          if (dk && dk.mediaAuto && (!inc.media || inc.media === dk.media || inc.media === dk.mediaWant)) {
            inc.media = dk.media; inc.mediaAuto = true; if (dk.mediaWant) inc.mediaWant = dk.mediaWant;
          }
        }
      }
      try { writeCfgAtomic(m.cfg); } catch (e) { console.log("[display] speichern: " + e.message); } // fs.watch verteilt es an die Displays
    }
    else if (m.t === "code" && m.name === "display") {
      c.display = true;
      send(c, { t: "display-config", cfg: displayConfig() });
      send(c, { t: "code", name: "display", src: displayCode() });
      sendDisplayState(c);
    }
    // Display-App ohne Daten gestartet (z. B. Code kam vor dem <body>, die Daten danach gingen verloren): alles neu schicken
    else if (m.t === "display-state") { c.display = true; sendDisplayState(c); console.log(`[${c.id}] Display-Daten neu geschickt`); }
    else if (m.t === "map-theme" && /^(apple|google)-(light|dark)$/.test(m.theme)) { if (c.mapTheme !== m.theme) { c.mapTheme = m.theme; c.tilesSent = new Set(); nav.tileAt = 0; } }
    else if (m.t === "page-cycle") {
      // Lenkrad-Taste: mehrere Seiten melden denselben Druck evtl. gleichzeitig -> 600 ms entprellen
      if (Date.now() - (global.__pageCycleAt || 0) > 600) {
        global.__pageCycleAt = Date.now();
        console.log("[" + c.id + "] Display Page Cycle (" + (m.page || "?") + "): naechste App");
        for (const d of clients) if (d.display) send(d, { t: "ui", app: "next" });
      }
    }
    else if (m.t === "tile-drop" && typeof m.k === "string") { if (c.tilesSent) c.tilesSent.delete(m.k); }
    else if (m.t === "code-only") { send(c, { t: "code", name: "display", src: displayCode() }); }
    // Ziel aus der Spielkarte (M): POI-Kennung wie in unseren Spieldaten; sonst freies Ziel am Ende der Spiel-Route
    // (das Ende, das weiter vom Auto weg ist). Beendet das Spiel die Route, endet auch unsere (nur wenn sie vom Spiel kam).
    else if (m.t === "game-nav" && gameMap.ready) {
      if (m.on) {
        let p = m.id ? gameMap.pois.find((q) => q.id === m.id) : null;
        if (!p && Array.isArray(m.ends) && m.ends.length === 4) {
          const P = nav.lastP || { x: m.ends[0], z: m.ends[1] }, e = m.ends;
          const far = Math.hypot(e[2] - P.x, e[3] - P.z) >= Math.hypot(e[0] - P.x, e[1] - P.z) ? [e[2], e[3]] : [e[0], e[1]];
          const old = gameMap.custom;
          // das Auto-Ende der Spiel-Route wandert beim Fahren mit: dasselbe Ziel (unter 30 m) nicht neu setzen
          if (old && nav.dest === old.id && Math.hypot(old.x - far[0], old.z - far[1]) < 30) return;
          gameMap.custom = { id: "game-target", cat: "pin", name: m.name || "Ziel aus der Karte", x: far[0], z: far[1] };
          p = gameMap.custom;
        }
        // schon angekommen (Spiel zeigt die Route evtl. noch): nicht erneut starten
        const la = nav.lastArrived;
        if (p && la && Math.hypot(p.x - la.x, p.z - la.z) < 30) return;
        if (p && (nav.dest !== p.id || p.id === "game-target")) {
          nav.dest = p.id; nav.at = 0; nav.fromGame = true;
          console.log("[navi] Ziel aus der Spielkarte: " + p.name + (p.id === "game-target" ? " (" + Math.round(p.x) + "," + Math.round(p.z) + ")" : ""));
          broadcastDisplays();
        }
      } else if (nav.fromGame) {
        nav.fromGame = false; nav.dest = null; nav.route = { t: "route", id: null }; toDisplays(nav.route);
        console.log("[navi] Spielkarte: Route beendet"); broadcastDisplays();
      }
    }
    else if (m.t === "nav-nearest" && typeof m.cat === "string") {
      // naechstes Ziel einer Art (z. B. Tankstelle): 5 naechste Luftlinie, davon die kuerzeste Route
      const P = nav.lastP; let best = null;
      if (P && gameMap.ready) {
        const cand = gameMap.pois.filter((q) => q.cat === m.cat).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z)).slice(0, 5);
        for (const q of cand) { const rt = gameMap.routeTo(P.x, P.z, q.id, 0, 0); const d = rt ? rt.dist : Math.hypot(q.x - P.x, q.z - P.z) * 1.6; if (!best || d < best.d) best = { q, d }; }
      }
      console.log("[navi] naechste " + m.cat + ": " + (best ? best.q.name + " (" + Math.round(best.d) + " m)" : "keine"));
      if (best) ws.emit("message", Buffer.from(JSON.stringify({ t: "nav-dest", id: best.q.id })), false);
    }
    else if (m.t === "nav-dest") {
      const p = m.id ? gameMap.poi(m.id) : null;
      // zuletzt gewaehlte Ziele merken (hoechstens 5, neuestes zuerst)
      if (p && p.id !== "game-target" && fs.existsSync(DISPLAY_CFG)) { let dc = null; try { dc = JSON.parse(fs.readFileSync(DISPLAY_CFG, "utf8")); } catch (e) {} if (dc) try { // kaputte Datei nicht mit nur navRecent ueberschreiben
        dc.navRecent = [p.id].concat((dc.navRecent || []).filter((x) => x !== p.id)).slice(0, 5); writeCfgAtomic(dc);
      } catch (e) { console.log("[navi] zuletzt-Liste: " + e.message); } }
      nav.dest = p ? p.id : null; nav.at = 0; nav.fromGame = false; nav.lastArrived = null;
      console.log("[navi] Ziel: " + (p ? p.name : "keins"));
      if (!p) { nav.route = { t: "route", id: null }; toDisplays(nav.route); }
      broadcastDisplays();
    }
    else if (m.t === "update" && m.cmd) { console.log(`[${c.id}] Update: ${m.cmd}`); updater.command(m); }
    else if (m.t === "seat") radio.setSeat(m.right === true); // Auto-Display meldet Rechtslenker (Radio-Raumklang)
    else if (m.t === "trip-reset") { console.log(`[${c.id}] Bordcomputer zurueckgesetzt`); trip.reset(); }
    else if (m.t === "radio" && m.cmd) { console.log(`[${c.id}] Radio: ${m.cmd}${m.id ? " " + m.id : ""}`); radio.command(m); }
    else if (m.t === "media" && m.cmd) { console.log(`[${c.id}] Musik: ${m.cmd}`); media.command(m.cmd); }
    else console.log(`[${c.id}] ${text.slice(0, 200)}`);
  });
  ws.on("close", (code, reason) => {
    clients.delete(c);
    if (calibBy === c) endCalib("Seitenleiste getrennt");
    if (c.displayInfo) broadcastDisplays();
    console.log(`[-${c.id}] geschlossen ${code} ${reason}`);
  });
  ws.on("error", (e) => console.log(`[${c.id}] Fehler ${e.message}`));
});

function send(c, obj) {
  if (c.ws.readyState !== 1) return;
  // Seite liest nicht mehr (Ladebildschirm, haengt): laufende Daten verwerfen statt Speicher zu fuellen; Einmaliges geht trotzdem
  if (c.ws.bufferedAmount > 1e6 && obj.t === "state") return; // nur laufende Daten; Karte, Kacheln usw. kommen nur einmal
  c.out++;
  c.ws.send(JSON.stringify(obj));
}

// Zustand: echte Telemetrie aus dem Shared Memory von AC EVO, sonst (Spiel aus, --demo) eine Demo-Runde
let telemetry = null;
if (!process.argv.includes("--demo") && process.platform === "win32") {
  try { telemetry = new (require("./telemetry/acevo").AcEvoTelemetry)(); }
  catch (e) { console.log("[telemetrie] nicht verfuegbar: " + e.message); }
}
let source = "";
const DEMO_LOW = process.argv.includes("--demo-lowfuel");
const DEMO_ARG = process.argv.includes("--demo");
const demoFuel = { l: DEMO_LOW ? 4.2 : 42.5, at: 0 };
const DEMO_TRACK = (() => { const i = process.argv.indexOf("--demo-track"); return i > 0 ? process.argv[i + 1] : ""; })();
function demoState() {
  const t = (Date.now() - t0) / 1000;
  const phase = (t % 20) / 20;
  const speed = phase < 0.7 ? 40 + 220 * Math.sin((phase / 0.7) * Math.PI / 2) : 260 - 220 * ((phase - 0.7) / 0.3);
  const gear = Math.max(1, Math.min(7, Math.ceil(speed / 38)));
  const rpm = Math.round(3000 + ((speed % 38) / 38) * 5000);
  // Demo-Strecke (geschlossene Kurve, ca. 3,5 km) fuer die Karte
  const a = (t / 90) * Math.PI * 2;
  const pos = { x: Math.round((420 * Math.cos(a) + 120 * Math.cos(3 * a)) * 100) / 100, y: 0,
    z: Math.round((300 * Math.sin(a) - 90 * Math.sin(2 * a)) * 100) / 100, heading: 0 };
  // --demo-track <strecke/layout>: Demo-Auto faehrt die Ideallinie aus den Spieldaten ab (zum Testen der Strecken-Karte)
  let session = { track: "demo", layout: "" }, npos = null;
  if (DEMO_TRACK) {
    global.__ideal = global.__ideal || require("./gamemap").idealLines();
    const p = global.__ideal[DEMO_TRACK];
    if (p) {
      if (!p.cum) { p.cum = [0]; for (let i = 2; i + 1 < p.length; i += 2) p.cum.push(p.cum[p.cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); }
      const tot = p.cum[p.cum.length - 1], d = (t * 45) % tot; let i = 0; while (i < p.cum.length - 2 && p.cum[i + 1] < d) i++;
      const f = (d - p.cum[i]) / ((p.cum[i + 1] - p.cum[i]) || 1);
      pos.x = Math.round((p[i * 2] + (p[i * 2 + 2] - p[i * 2]) * f) * 100) / 100; pos.z = Math.round((p[i * 2 + 1] + (p[i * 2 + 3] - p[i * 2 + 1]) * f) * 100) / 100;
      const [tr, ly] = DEMO_TRACK.split("/"); session = { track: tr, layout: ly.replace(/^layout_/, "") }; npos = Math.round(d / tot * 1000) / 1000;
    }
  }
  // Demo-Sprit: Verbrauch nach Tempo (ca. 7 bis 16 l/100 km), beim Leerwerden wieder voll
  const dts = demoFuel.at ? Math.min(0.5, (Date.now() - demoFuel.at) / 1000) : 0; demoFuel.at = Date.now();
  const vs = DEMO_EIFEL ? 68 : speed, lpk = (6.5 + vs / 28 + Math.max(0, Math.sin(t / 3)) * 3) / 100;
  demoFuel.l -= vs * dts / 3600 * lpk; if (demoFuel.l < 1) demoFuel.l = DEMO_LOW ? 4.2 : 42.5;
  return { source: "demo", moving: true, pos, session,
    // --demo-lowfuel: Tank fast leer (Tank-Assistent testen)
    car: { speed: Math.round(speed), rpm, maxRpm: 8000, gear, fuel: Math.round(demoFuel.l * 100) / 100, fuelLaps: DEMO_LOW ? 0.8 : 7.3, fuelPerLap: 5.8, waterC: 88, oilC: 102,
      fuelMax: 70, lp100: 9.8, rangeKm: Math.round(demoFuel.l / 0.098), oilBar: 4.1, damage: 0, odoKm: 12480,
      // Demo-Motor: Leistung und Drehmoment aus Drehzahl und Gas (V8 Biturbo, 585 PS / 800 Nm)
      ...(() => { const x = Math.min(1, rpm / 8000), gas = 0.55 + Math.max(0, Math.sin(t / 2.3)) * 0.45, nm = Math.round(800 * gas * Math.min(1, 0.55 + x * 1.2) * (x > 0.8 ? 1 - (x - 0.8) * 1.5 : 1));
        return { nm, bhp: Math.round(nm * rpm / 7121), egtC: Math.round(520 + gas * 380), waterBar: 1.4, fuelBar: 5.2, boost: Math.round(gas * 1.25 * 10) / 10, boostMax: 1.3,
          elec: { bb: 0.565, turbo: 0, turboMax: 0, diffP: 4, diffPMax: 8, diffC: 3, diffCMax: 8, ebb: 2, ebbMax: 4, tcMax: 5, absMax: 4, escMax: 3, mapMax: 5 } }; })(),
      // Demo: alle 30 s anderer Fahrmodus, damit die Einblendung in der Vorschau zu sehen ist
      mode: (() => { const i = Math.floor(t / 30) % 4; return { idx: i, name: ["Comfort", "Sport", "Sport+", "Race"][i], max: 3, tc: [3, 2, 2, 1][i], abs: [3, 3, 2, 2][i], esc: [2, 2, 1, 0][i], map: [1, 2, 3, 4][i] }; })() },
    lap: { npos: npos != null ? npos : Math.round((t % 92) / 92 * 1000) / 1000, current: Math.round((t % 92) * 1000), last: 91873, best: 90512, predicted: 91200, delta: Math.round(Math.sin(t / 7) * 900), lap: 3, laps: 12, pos: 4, drivers: 16 },
    wx: { airC: 14.5, roadC: 19.8, wiper: 0, rainLights: false, grip: 1, fixed: false, airC0: 13.9, roadC0: 18.2 },
    tyres: [82, 85, 79, 81].map((c, i) => { const T = c + Math.round(Math.sin(t / 5 + i) * 6), sp = i % 2 ? 1 : -1; return {
      tempC: T, pressure: 27.4, wear: 0.06, brakeC: 340, tI: T + (i < 2 ? 7 : 4), tM: T, tO: T - (i < 2 ? 5 : 3), camber: i < 2 ? -3.2 : -2.1, dirt: i === 1 ? 0.35 : 0.04,
      pad: [0.62, 0.64, 0.81, 0.8][i], disc: [0.88, 0.89, 0.94, 0.94][i] }; }) };
}
// Hintergruende wie CabPlay (GitHub-Version): Farbpaare hell/dunkel als Verlauf plus die reinen Verlaeufe aus dem Katalog
const WP_NAMES = { blue: "Blau", lavender: "Lavendel", rose: "Rosé", aqua: "Aqua", green: "Grün", gold: "Gold", silver: "Silber", mauve: "Mauve" };
const WP_CSS = [["liquid", "Fluss"], ["aurora", "Polarlicht"], ["ocean", "Ozean"], ["sunset", "Abendrot"], ["dune", "Düne"], ["forest", "Wald"], ["graphite", "Graphit"], ["night", "Nacht"], ["dawn", "Morgen"]];
// Seit CabPlays GitHub-Stand: keine Apple-Bilder mehr, die Farbpaare zeichnet das Display als eigene Verlaeufe
function wallpaperList() { return Object.keys(WP_NAMES).map((k) => [k, WP_NAMES[k]]).concat(WP_CSS); }
function wallpaperMsgs(name) { return [{ t: "wallpaper", theme: "light", name, css: true }, { t: "wallpaper", theme: "dark", name, css: true }]; }
function currentWallpaper() { return displayConfig().wallpaper || "blue"; }
let wpSent = currentWallpaper();
const trackMap = new (require("./telemetry/trackmap").TrackMap)();
// Navi aus den Spieldaten (Eifel): Strassen rund ums Auto, Ziele, Route mit Restentfernung (ohne Abbiegehinweise)
const gameMap = new (require("./gamemap").GameMap)();
setTimeout(() => { gameMap.load(); if (gameMap.ready) { for (const c of clients) if (c.display) send(c, { t: "pois", list: gameMap.pois }); broadcastDisplays(); } }, 300);
const nav = { dest: null, route: null, at: 0, gm: null };
// Kartenkacheln (Ingame-Minimap, umgefaerbt): je Display die Kacheln bis 750 m ums Auto, im Farbschema des Displays
const tiles = new (require("./charttiles").ChartTiles)(() => gameMap.pkg());
function sendTiles(P) {
  const S = 512, R2 = 1100, x0 = Math.floor((P.x - R2) / S), x1 = Math.floor((P.x + R2) / S), y0 = Math.floor((P.z - R2) / S), y1 = Math.floor((P.z + R2) / S);
  for (const c of clients) {
    if (!c.display || !c.mapTheme) continue;
    c.tilesSent = c.tilesSent || new Set();
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = c.mapTheme + "_" + x + "_" + y; if (c.tilesSent.has(k)) continue;
      c.tilesSent.add(k);
      const th = c.mapTheme;
      tiles.get(x, y, th, (png) => { if (png && c.mapTheme === th) send(c, { t: "tile", x, y, theme: th, data: png.toString("base64") }); else if (!png && !tiles.mem.has(k)) c.tilesSent.delete(k); }); // Fehler: spaeter nochmal
    }
  }
}
const DEMO_EIFEL = process.argv.includes("--demo-eifel");
function toDisplays(m) { for (const c of clients) if (c.display) send(c, m); }
function inEifel(st) { return st.source === "acevo" ? /eifel/i.test((st.session && st.session.track) || "") : DEMO_EIFEL; }
function navTick(st) {
  if (!gameMap.ready || !st.pos || !inEifel(st)) {
    if (nav.gm) { nav.gm = null; toDisplays({ t: "gmap", none: true }); }
    if (nav.limit) { nav.limit = null; gameMap.lim = null; toDisplays({ t: "limit", v: 0 }); }
    if (nav.next) { nav.next = null; toDisplays({ t: "nextlimit", v: 0 }); }
    return;
  }
  const P = st.pos;
  // Tempolimit aus den Verkehrsschildern des Spiels; Richtung aus der Bewegung (mind. 2 m seit dem letzten Mal)
  const lp = nav.lastP;
  if (!lp || Math.hypot(P.x - lp.x, P.z - lp.z) > 2) {
    if (lp) { const L = Math.hypot(P.x - lp.x, P.z - lp.z); if (L < 80) { const hx = (P.x - lp.x) / L, hz = (P.z - lp.z) / L, c = gameMap.speedLimit(P, hx, hz); if (c) { if (c.at) console.log("[tempo] " + c.v + " (Schild bei " + c.at.join(",") + ")"); nav.limit = { t: "limit", v: c.v, town: c.town }; toDisplays(nav.limit); }
      // Vorschau naechstes Tempolimit (auf 50 m gerundet, mind. 50 m); nur bei Aenderung schicken
      const R = nav.route && nav.route.id && !nav.route.none ? nav.route : null;
      const n = gameMap.nextLimit(P, hx, hz, (st.car && st.car.speed) || 0, R, nav.limit && nav.limit.v);
      const nm = n ? { t: "nextlimit", v: n.v, d: Math.max(50, Math.round(n.d / 50) * 50) } : { t: "nextlimit", v: 0 };
      if (!nav.next || nav.next.v !== nm.v || nav.next.d !== nm.d) { nav.next = nm; toDisplays(nm); } } else gameMap.lim = null; }
    else { const c = gameMap.speedLimit(P, 0, 0); if (c) { nav.limit = { t: "limit", v: c.v, town: c.town }; toDisplays(nav.limit); } }
    nav.lastP = { x: P.x, z: P.z };
  }
  if (Date.now() - (nav.tileAt || 0) > 1000) { nav.tileAt = Date.now(); sendTiles(P); }
  if (nav.ov && (!nav.route || !nav.route.id)) { nav.ov = false; nav.gm = null; }
  if (!nav.ov && (!nav.gm || Math.hypot(P.x - nav.gm.cx, P.z - nav.gm.cz) > 450)) {
    nav.gm = { t: "gmap", cx: Math.round(P.x), cz: Math.round(P.z), R: 1400, roads: gameMap.near(P.x, P.z, 1400), bridges: (gameMap.overpasses || []).filter((b) => Math.abs(b[0] - P.x) < 1400 && Math.abs(b[1] - P.z) < 1400) };
    toDisplays(nav.gm);
  }
  if (nav.dest && Date.now() - nav.at > 2000) {
    nav.at = Date.now();
    const p = gameMap.poi(nav.dest);
    if (!p) { nav.dest = null; nav.route = { t: "route", id: null }; toDisplays(nav.route); broadcastDisplays(); return; } // Ziel nach Kartenwechsel weg
    if (Math.hypot(P.x - p.x, P.z - p.z) < 60) {
      console.log("[navi] angekommen: " + p.name);
      nav.lastArrived = { x: p.x, z: p.z };
      nav.dest = null; nav.route = { t: "route", id: null, arrived: p.name }; toDisplays(nav.route); broadcastDisplays();
      return;
    }
    // Fahrtrichtung fuer den Routenstart (Bruecken/Unterfuehrungen: Strasse in Fahrtrichtung nehmen)
    const hp = nav.headP, hL = hp ? Math.hypot(P.x - hp.x, P.z - hp.z) : 0;
    const r = gameMap.routeTo(P.x, P.z, nav.dest, hL > 3 && hL < 200 ? (P.x - hp.x) / hL : 0, hL > 3 && hL < 200 ? (P.z - hp.z) / hL : 0);
    nav.headP = { x: P.x, z: P.z };
    if (r) r.signs = gameMap.routeSigns(r.pts);
    nav.route = r ? Object.assign({ t: "route" }, r) : { t: "route", id: p.id, name: p.name, cat: p.cat, none: true, pts: [P.x, P.z, p.x, p.z], dist: Math.round(Math.hypot(P.x - p.x, P.z - p.z)) };
    toDisplays(nav.route);
  }
}
// Demo in der Eifel (--demo-eifel): faehrt die Route Adenau -> Nuerburg -> Adenau ab
let demoPath = null;
function demoEifelPos(t) {
  if (!demoPath) {
    const a = gameMap.routeTo(1838.9, 920.2, "poi_landmark_nurburg_castle"), b = a && gameMap.routeTo(3099.5, 4813.4, "poi_garage_adenau");
    if (!a || !b) return null;
    const pts = []; for (const r of [a, b]) for (let i = 0; i < r.pts.length; i += 2) pts.push([r.pts[i], r.pts[i + 1]]);
    const cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    demoPath = { pts, cum };
  }
  const L = demoPath.cum[demoPath.cum.length - 1], d = (t * 19) % L, c = demoPath.cum;
  let i = 1; while (i < c.length - 1 && c[i] < d) i++;
  const f = (d - c[i - 1]) / Math.max(0.01, c[i] - c[i - 1]), A = demoPath.pts[i - 1], B = demoPath.pts[i];
  return { x: Math.round((A[0] + (B[0] - A[0]) * f) * 100) / 100, y: 0, z: Math.round((A[1] + (B[1] - A[1]) * f) * 100) / 100, heading: 0 };
}
let mapSent = -1, mapSentAt = 0;
setInterval(() => trackMap.save(), 30000);
process.on("SIGINT", () => { try { trackMap.save(); } catch (e) {} process.exit(0); }); // trip.json speichert bei "exit"
let seq = 0, lastProbe = 0;
setInterval(() => {
  let st = null;
  // ohne Spiel nur jede Sekunde nachsehen, ob es inzwischen laeuft
  if (telemetry && (source === "acevo" || Date.now() - lastProbe > 1000)) {
    lastProbe = Date.now();
    try { st = telemetry.poll(); } catch (e) { st = null; }
  }
  if (!st) st = demoState();
  if (st.source === "demo" && DEMO_EIFEL && gameMap.ready) { const dp = demoEifelPos((Date.now() - t0) / 1000); if (dp) { st.pos = dp; st.session = { track: "eifel", layout: "demo" }; st.car.speed = 68; } }
  radio.setSpeed(st.car && st.car.speed || 0);
  if (st.source !== source) {
    console.log(st.source === "acevo" ? `[telemetrie] AC EVO verbunden (${st.session.version || "?"}, SM ${st.session.sm || "?"})` : "[telemetrie] Demo-Werte (AC EVO nicht gefunden)");
    source = st.source;
  }
  // Ersatzwerte ohne Spiel (Spielstart, kurz nach dem Beenden) nicht aufzeichnen: sonst bekaeme der Bordcomputer erfundene
  // Kilometer und Hoechstgeschwindigkeit und die Karte einen Weg "demo". Nur mit --demo (Vorschau) wird auch Demo aufgezeichnet.
  const real = st.source === "acevo" || DEMO_ARG;
  // Karte: Weg aufzeichnen, Fahrtrichtung ergaenzen, geaenderte Karte hoechstens alle 3 s an die Displays
  if (st.pos) {
    const key = st.session && st.session.track ? st.session.track + (st.session.layout ? "-" + st.session.layout : "") : "freies-fahren";
    const b = trackMap.update(key, st.pos, real && st.moving !== false && st.car && st.car.speed > 3);
    // Rennstrecke ohne Strassendaten: Ideallinie aus den Spieldaten als Karte, wenn noch kaum aufgezeichnet
    // (neuer Versuch alle 10 s, solange keine passt – z. B. Start in der Box, weit weg von der Linie)
    if (st.session && st.session.track && !/eifel|freeroam/i.test(key) && !trackMap.fixed && st.pos.x && !(trackMap.seedTried === key && Date.now() - (trackMap.seedAt || 0) < 10000) && idealReady()) {
      const firstTry = trackMap.seedTried !== key; trackMap.seedTried = key; trackMap.seedAt = Date.now();
      try {
        const GM = require("./gamemap"); const best = GM.idealNear(global.__ideal, st.pos.x, st.pos.z, key);
        if (best) {
          trackMap.seed(best.pts, best.id);
          const mk = GM.idealMarks(best.id);
          trackMap.marks = mk ? { src: best.id, sectors: mk.sectors, brakes: mk.brakes, pit: mk.pit || null } : null; trackMap.version++;
          if (mk) console.log("[karte] " + key + ": " + mk.sectors.length + " Zeitlinien, " + mk.brakes.length + " Bremspunkte (" + best.id + ")");
        } else if (firstTry) console.log("[karte] " + key + ": keine passende Ideallinie (zeichnet den Weg auf)");
      }
      catch (e) { console.log("[karte] Ideallinie: " + e.message); }
    }
    if (b != null) st.pos.bearing = Math.round(b * 10) / 10;
    // beim Aufzeichnen waechst die Karte staendig: grosse Karten seltener schicken (ganze Liste je Nachricht)
    if (trackMap.version !== mapSent && Date.now() - mapSentAt > (trackMap.pts.length > 3000 ? 15000 : 3000)) {
      mapSent = trackMap.version; mapSentAt = Date.now();
      const mm = trackMap.message();
      for (const c of clients) if (c.display || c.wantsMap) send(c, mm);
    }
  }
  navTick(st);
  if (real) trip.update(st); st.trip = trip.msg();
  // Reichweite wie der Bordcomputer im Auto: aus dem Durchschnittsverbrauch (diese Fahrt, sonst seit Reset), nicht aus dem
  // Augenblicksverbrauch des Spiels (der ist beim Anfahren riesig: dann zeigte CorsaPlay 49 km, der Tacho 240 km)
  if (st.car && st.car.fuel > 0) {
    const T = st.trip, avg = T.start.km >= 5 ? T.start.fuel / T.start.km * 100 : T.reset.km >= 5 ? T.reset.fuel / T.reset.km * 100 : 0;
    if (avg >= 3 && avg <= 60) st.car.rangeKm = Math.round(st.car.fuel / avg * 100);
  }
  weather.update(st); st.wxh = weather.msg();
  const msg = Object.assign({ t: "state", seq: ++seq, ts: Date.now() }, st);
  let msgS = null; // einmal umwandeln statt je Client
  const now = Date.now();
  for (const c of clients) {
    // Auto-Displays: im Takt der eingestellten Bildrate (ab Werk 10 Hz; die Bruecke liefert pro Takt alles Aufgelaufene)
    if (c.display) { if (now - (c.lastState || 0) < dispMs) continue; c.lastState = now; }
    if (c.carLight) continue; // Ambientebeleuchtung braucht nur "carlight"
    if (c.ws.readyState !== 1 || c.ws.bufferedAmount > 1e6) continue; // haengende Seite nicht weiter fuellen
    c.out++; c.ws.send(msgS || (msgS = JSON.stringify(msg)));
  }
}, 1000 / HZ);

// Bilder (binaer)
if (frames.length) {
  let f = 0;
  setInterval(() => {
    const buf = frames[f++ % frames.length];
    for (const c of clients) if (c.ws.readyState === 1) { c.out++; c.ws.send(buf, { binary: true }); }
  }, 1000 / FPS);
}

// Uebersicht alle 5 s
setInterval(() => {
  for (const c of clients) {
    const r = c.rtt.slice().sort((a, b) => a - b);
    const med = r.length ? r[Math.floor(r.length / 2)].toFixed(1) + " ms" : "-";
    console.log(`[${c.id}] rein ${c.in} raus ${c.out} Rundlauf (Median) ${med}`);
  }
}, 5000);

server.on("listening", () => console.log(`CorsaPlay Prototyp: ws://127.0.0.1:${PORT}  (Zustand ${HZ} Hz), Browser-Test: http://127.0.0.1:${PORT}/test.html`));
server.on("error", (e) => { console.error("Server-Fehler:", e.message); process.exit(1); });
