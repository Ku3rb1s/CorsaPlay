// CorsaPlay Prototyp: Client fuer Seiten im Spiel (Gameface) und im normalen Browser.
// Verbindet per WebSocket mit der App (app/server.js) und zeigt eine kleine Messtafel:
// Verbindung, Nachrichten/s, Rundlauf, Bilder/s und die Demo-Werte.
//
// Im Spiel gibt erst die native Bruecke (version.dll) der Seite echte WebSockets; ohne sie meldet
// das Skript "keine WebSockets im Spiel" (das Spiel liefert von sich aus keinen Socket).
//
// Einstellbar vor dem Laden: window.CORSAPLAY_WS = { url, panel: true|false, onState: fn, onFrame: fn }
(function () {
  "use strict";
  if (window.__corsaplayWs) return;
  window.__corsaplayWs = true;

  var CFG = window.CORSAPLAY_WS || {};
  var URL_ = CFG.url || "ws://127.0.0.1:47811/corsaplay";
  var ws = null, open = false, retry = 500;
  var now = window.performance && performance.now ? function () { return performance.now(); } : function () { return Date.now(); };
  var stats = { msgs: 0, frames: 0, rtt: -1, msgsPerSec: 0, fps: 0, lastSeq: 0, lost: 0 };
  var state = null;
  var music = null, coverUrl = "", coverId = 0;
  var blobOk = typeof Blob !== "undefined" && window.URL && typeof window.URL.createObjectURL === "function";
  var frameUrl = null;

  function log(m) {
    try { console.log("[CORSAPLAY-WS] " + m); } catch (e) {}
    if (open) send({ t: "log", msg: String(m) });
  }
  function send(obj) {
    if (!open) return;
    try { ws.send(typeof obj === "string" ? obj : JSON.stringify(obj)); } catch (e) {}
  }

  // ------------------------------------------------------------------ Tafel
  var panel = null, img = null, cover = null, rows = {};
  function buildPanel() {
    if (CFG.panel === false || panel || !document.body) return;
    panel = document.createElement("div");
    panel.id = "corsaplay-ws";
    panel.style.cssText = "position:absolute;left:24px;bottom:24px;z-index:99999;width:340px;padding:12px 14px;" +
      "background-color:rgba(10,12,18,0.82);border-radius:12px;color:#f2f3f5;font-family:Arial,sans-serif;font-size:15px;" +
      "line-height:1.45;pointer-events:none;";
    var title = document.createElement("div");
    title.textContent = "CorsaPlay · WebSocket-Prototyp";
    title.style.cssText = "font-weight:bold;font-size:16px;margin-bottom:6px;color:#F0B429;";
    panel.appendChild(title);
    ["status", "msgs", "rtt", "frames", "src", "car", "lap", "track", "music"].forEach(function (k) {
      var d = document.createElement("div");
      panel.appendChild(d);
      rows[k] = d;
    });
    cover = document.createElement("div");
    cover.style.cssText = "margin-top:6px;width:72px;height:72px;border-radius:8px;background-color:#222;background-size:cover;" +
      "background-position:center;display:none;";
    panel.appendChild(cover);
    img = document.createElement("div");
    img.style.cssText = "margin-top:8px;width:312px;height:176px;background-color:#000;background-size:contain;" +
      "background-repeat:no-repeat;background-position:center;border-radius:6px;display:none;";
    panel.appendChild(img);
    document.body.appendChild(panel);
  }
  function gearLabel(g) { return g < 0 ? "R" : g === 0 ? "N" : String(g); }
  function lapTime(ms) {
    if (!(ms > 0)) return "–:––.–––";
    var m = Math.floor(ms / 60000), sec = Math.floor(ms / 1000) % 60, t = ms % 1000;
    return m + ":" + (sec < 10 ? "0" : "") + sec + "." + ("00" + t).slice(-3);
  }
  function setRow(k, text) { if (rows[k] && rows[k].textContent !== text) rows[k].textContent = text; }
  function mmss(ms) { var s2 = Math.max(0, Math.floor(ms / 1000)); return Math.floor(s2 / 60) + ":" + ((s2 % 60) < 10 ? "0" : "") + (s2 % 60); }
  function paintMusic() {
    if (!panel) return;
    if (!music || !music.available) { setRow("music", "♪ –"); cover.style.display = "none"; return; }
    var pos = music.positionMs + (music.playing ? Date.now() - music.recv : 0);
    if (music.durationMs > 0) pos = Math.min(pos, music.durationMs);
    setRow("music", (music.playing ? "▶ " : "❚❚ ") + music.artist + " – " + music.title +
      (music.durationMs > 0 ? "  " + mmss(pos) + " / " + mmss(music.durationMs) : ""));
    var want = coverUrl && music.artId === coverId ? coverUrl : "";
    if (cover.__url !== want) {
      cover.__url = want;
      cover.style.display = want ? "block" : "none";
      cover.style.backgroundImage = want ? "url('" + want + "')" : "none";
    }
  }
  function paint() {
    buildPanel();
    if (!panel) return;
    paintMusic();
    setRow("status", open ? "● verbunden " + URL_ : "○ " + (window.WebSocket ? "verbinde …" : "keine WebSockets"));
    setRow("msgs", "Nachrichten: " + stats.msgsPerSec + "/s  verloren: " + stats.lost);
    setRow("rtt", "Rundlauf: " + (stats.rtt >= 0 ? stats.rtt.toFixed(2) + " ms" : "–"));
    setRow("frames", "Bilder: " + stats.fps + "/s" + (blobOk ? " (Blob)" : " (data-URL)"));
    if (!state || !state.car) return;
    var c = state.car;
    setRow("src", state.source === "acevo" ? "Telemetrie: AC EVO (" + state.status + (state.moving === false ? ", steht" : "") + ")" : "Telemetrie: Demo");
    setRow("car", c.speed + " km/h · " + c.rpm + (c.maxRpm ? "/" + c.maxRpm : "") + " U/min · Gang " + gearLabel(c.gear) +
      (c.gas != null ? " · Gas " + Math.round(c.gas * 100) + "% Bremse " + Math.round(c.brake * 100) + "%" : ""));
    var l = state.lap;
    setRow("lap", l ? "Runde " + l.lap + " · " + lapTime(l.current) + " · Beste " + lapTime(l.best) +
      " · Δ " + (l.delta >= 0 ? "+" : "") + (l.delta / 1000).toFixed(2) + (l.drivers ? " · P" + l.pos + "/" + l.drivers : "") : "");
    var se = state.session;
    setRow("track", se && se.track ? se.track + (se.layout ? " / " + se.layout : "") + (c.model ? " · " + c.model : "") : "");
  }

  // ------------------------------------------------------------------ Bilder
  function toBase64(buf) {
    var bytes = new Uint8Array(buf), s = "", CH = 0x8000;
    for (var i = 0; i < bytes.length; i += CH) s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    return btoa(s);
  }
  function showFrame(buf) {
    stats.frames++;
    var url;
    if (blobOk) {
      try {
        url = window.URL.createObjectURL(new Blob([buf], { type: "image/jpeg" }));
      } catch (e) { blobOk = false; }
    }
    if (!url) url = "data:image/jpeg;base64," + toBase64(buf);
    if (img) {
      img.style.display = "block";
      img.style.backgroundImage = "url('" + url + "')";
    }
    if (frameUrl && frameUrl.indexOf("blob:") === 0) { try { window.URL.revokeObjectURL(frameUrl); } catch (e) {} }
    frameUrl = url;
    if (CFG.onFrame) try { CFG.onFrame(url); } catch (e) {}
  }

  // ------------------------------------------------------------------ Verbindung
  // Waechter wie in corsaplay-display.js: fehlgeschlagener Aufbau ohne onclose -> nach 6 s neu versuchen (siehe tick)
  var connAt = 0, pending = false;
  function connect() {
    if (!window.WebSocket) { paint(); return; }
    connAt = Date.now(); pending = false;
    if (ws) { try { ws.onclose = ws.onopen = ws.onmessage = null; ws.close(); } catch (e) {} ws = null; }
    try {
      ws = new WebSocket(URL_, ["corsaplay.v1"]);
    } catch (e) {
      log("WebSocket nicht moeglich: " + e);
      return later();
    }
    ws.binaryType = "arraybuffer";
    ws.onopen = function () {
      open = true;
      retry = 500;
      log("offen in " + location.pathname.split("/").pop() + " (" + (navigator.userAgent || "").slice(0, 60) + ")");
      paint();
    };
    ws.onmessage = function (ev) {
      stats.msgs++;
      if (typeof ev.data !== "string") { showFrame(ev.data); return; }
      var m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === "state") {
        if (stats.lastSeq && m.seq > stats.lastSeq + 1) stats.lost += m.seq - stats.lastSeq - 1;
        stats.lastSeq = m.seq;
        state = m;
        if (CFG.onState) try { CFG.onState(m); } catch (e) {}
      } else if (m.t === "media") {
        m.recv = Date.now();
        music = m;
        paintMusic();
      } else if (m.t === "art") {
        coverId = m.artId;
        coverUrl = "data:" + m.type + ";base64," + m.data;
        paintMusic();
      } else if (m.t === "pong") {
        stats.rtt = now() - m.ts;
        send({ t: "rtt", ms: stats.rtt });
      }
    };
    ws.onerror = function () { log("Fehler"); };
    ws.onclose = function (ev) {
      if (open) log("geschlossen " + ev.code);
      open = false;
      ws = null;
      paint();
      later();
    };
  }
  function later() {
    if (pending) return; pending = true;
    setTimeout(connect, retry);
    retry = Math.min(retry * 2, 8000);
  }

  // Takt: im Spiel holt die Bruecke eingegangene Nachrichten ab, wenn die Seite sendet (deliver=pump).
  // Ein leeres "" kostet fast nichts und wird von der App ignoriert.
  function tick() {
    if (open) try { ws.send(""); } catch (e) {}
    else if (!pending && Date.now() - connAt > 6000 && window.WebSocket) connect();
    (window.requestAnimationFrame || function (f) { setTimeout(f, 16); })(tick);
  }
  tick();

  var lastMsgs = 0, lastFrames = 0;
  setInterval(function () {
    stats.msgsPerSec = stats.msgs - lastMsgs; lastMsgs = stats.msgs;
    stats.fps = stats.frames - lastFrames; lastFrames = stats.frames;
    paint();
  }, 1000);
  setInterval(function () { send({ t: "pingback", ts: now() }); }, 500);

  if (document.body) connect();
  else document.addEventListener("DOMContentLoaded", connect);
  window.CORSAPLAY_WS_API = {
    send: send, stats: stats,
    state: function () { return state; },
    music: function () { return music; },
    media: function (cmd) { send({ t: "media", cmd: cmd }); } // "toggle" | "next" | "previous" | "play" | "pause"
  };
})();
