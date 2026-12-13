/* CorsaPlay: Grundgeruest fuer die Display-Seiten im Auto (die version.dll setzt es direkt nach <head> in jede
 * Display-Seite). Das Spiel speichert diese Datei bis zum Neustart zwischen, deshalb steht hier nur das Feste:
 *  - Verbindung zur App (WebSocket ueber die native Bruecke), Takt per Timer (die Seiten haben kein requestAnimationFrame)
 *  - Mitschrift fuer die App: welche Seite, body data-mode/data-page (Display Page Cycle), Eingaben (Maus/Touch?)
 *  - laedt den sichtbaren Teil (client/display-app.js) live vom Server und tauscht ihn bei jeder Aenderung aus
 * ES5 (Gameface). */
(function () {
  "use strict";
  if (window.__corsaplayDisplayRunning) return;
  window.__corsaplayDisplayRunning = true;

  // Browser-Vorschau: derselbe Server, der die Seite liefert (auch ein Test-Server auf anderem Port); im Spiel 47811
  var HREF = String(location.href || "");
  var URL_WS = /^http:\/\/(127\.0\.0\.1|localhost):\d+\//.test(HREF) ? "ws://" + HREF.split("/")[2] + "/corsaplay" : "ws://127.0.0.1:47811/corsaplay";
  var page = String(location.href).split("?")[0];
  var name = page.substring(page.lastIndexOf("/") + 1);
  var ws = null, open = false, backoff = 500, outbox = [];
  var app = null, cfg = {}, listeners = [];
  var shared = { music: null, coverUrl: "", coverId: 0, mode: "", page: "", telemetry: null };

  function send(o) {
    var s = typeof o === "string" ? o : JSON.stringify(o);
    if (open) { try { ws.send(s); } catch (e) {} } else if (outbox.length < 200) outbox.push(s);
  }
  function log(msg) { send({ t: "log", msg: "[display " + name + "] " + msg }); }

  // --- Eingaben mitschreiben (kommt Maus/Touch auf der Display-Seite an?) ---
  var seenInput = {};
  function onInput(ev) {
    var k = ev.type + (ev.key ? ":" + ev.key : "") + (ev.keyCode ? ":" + ev.keyCode : "");
    seenInput[k] = (seenInput[k] || 0) + 1;
    if (seenInput[k] <= 3) log("Eingabe " + k + (ev.clientX !== undefined ? " @" + ev.clientX + "," + ev.clientY : ""));
  }
  ["keydown", "keyup", "mousedown", "mouseup", "click", "wheel", "touchstart", "pointerdown"].forEach(function (t) {
    try { window.addEventListener(t, onInput, true); } catch (e) {}
  });

  // --- body data-mode / data-page: so schaltet das Spiel die Seiten (Display Page Cycle) ---
  var watchedBody = false;
  function watchBody() {
    if (!document.body) return;
    var mode = document.body.getAttribute("data-mode") || "", pg = document.body.getAttribute("data-page") || "";
    if (mode !== shared.mode || pg !== shared.page) {
      shared.mode = mode; shared.page = pg;
      log("body mode=" + mode + " page=" + pg);
      emit({ t: "body", mode: mode, page: pg });
    }
    if (!watchedBody && window.MutationObserver) {
      watchedBody = true;
      try { new MutationObserver(watchBody).observe(document.body, { attributes: true, attributeFilter: ["data-mode", "data-page"] }); } catch (e) {}
    }
  }

  // --- Display-App (live vom Server) ---
  function emit(m) {
    for (var i = 0; i < listeners.length; i++) { try { listeners[i](m); } catch (e) { log("App-Fehler: " + e + (e && e.stack ? " | " + String(e.stack).split("\n").slice(1, 4).join(" <- ").replace(/\s+/g, " ") : "")); } }
  }
  function startApp(src) {
    if (app && app.destroy) { try { app.destroy(); } catch (e) { log("App-Fehler beim Beenden: " + e); } }
    app = null; listeners = [];
    if (!src) return;
    var api = {
      name: name, page: page, send: send, log: log, shared: shared,
      cfg: function () { return cfg; },
      on: function (fn) { listeners.push(fn); }
    };
    try {
      app = new Function("API", src)(api) || {};
      log("App geladen (" + src.length + " Zeichen)");
    } catch (e) { log("App-Fehler beim Laden: " + e); }
  }

  // --- Verbindung ---
  // Waechter: im Spiel meldet die WebSocket-Bruecke einen fehlgeschlagenen Aufbau oft nicht (kein onclose) -> ohne
  // Waechter bliebe das Display nach einem Server-Neustart fuer immer getrennt. Siehe tick().
  var connAt = 0, pending = false;
  function connect() {
    connAt = Date.now(); pending = false;
    if (ws) { try { ws.onclose = ws.onopen = ws.onmessage = null; ws.close(); } catch (e) {} }
    try { ws = new WebSocket(URL_WS, "corsaplay.v1"); } catch (e) { retry(); return; }
    ws.onopen = function () {
      open = true; backoff = 500;
      while (outbox.length) { try { ws.send(outbox.shift()); } catch (e) {} }
      log("laeuft: " + page + " " + window.innerWidth + "x" + window.innerHeight);
      send({ t: "code", name: "display" });
    };
    ws.onmessage = function (ev) {
      if (typeof ev.data !== "string" || !ev.data) return;
      var m;
      try { m = JSON.parse(ev.data); } catch (e) { return; }
      if (m.t === "code" && m.name === "display") { startApp(m.src); return; }
      if (m.t === "display-config") { cfg = m.cfg || {}; }
      else if (m.t === "media") { m.recv = Date.now(); shared.music = m; }
      else if (m.t === "art") { shared.coverId = m.artId; shared.coverUrl = "data:" + m.type + ";base64," + m.data; }
      else if (m.t === "state") { shared.telemetry = m; }
      emit(m);
    };
    ws.onclose = function () { open = false; retry(); };
    ws.onerror = function () {};
  }
  function retry() { if (pending) return; pending = true; setTimeout(connect, backoff); backoff = Math.min(backoff * 2, 8000); }

  var last = 0;
  function tick() {
    if (open) { try { ws.send(""); } catch (e) {} } // Takt fuer die Bruecke (deliver=pump)
    else if (!pending && Date.now() - connAt > 6000) connect(); // Aufbau haengt ohne Rueckmeldung: neu versuchen
    var now = Date.now();
    if (now - last > 250) { last = now; watchBody(); emit({ t: "tick" }); }
  }

  connect();
  setInterval(tick, 33);
  window.CORSAPLAY_DISPLAY = { send: send, log: log, page: name, shared: shared };
})();
