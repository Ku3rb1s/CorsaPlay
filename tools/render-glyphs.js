// Zeichen (CP_ICONS aus client/display-app.js) als PNG vorrendern: Gameface (die Oberflaeche im Spiel) zeigt keine
// SVG-data-URLs, PNG aber schon. Ergebnis: client/glyphs/<name>_<farbe>.png (96 px), der Server schickt sie mit den
// App-Symbolen, cpSvg() nimmt dann das PNG. Nach jeder Aenderung an CP_ICONS neu laufen lassen:
//   node tools/render-glyphs.js
"use strict";
const { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os"), vm = require("vm");
const ROOT = path.join(__dirname, ".."), OUT = path.join(ROOT, "client", "glyphs"), PX = 96;
// Farben, mit denen cpSvg im Code aufgerufen wird (Weiss, Schwarz/INK, Leisten-Grau, Rot fuer Radio dunkel, Blau fuer Haken)
const COLORS = ["#fff", "#000", "#1c1c1e", "#ff6b6b", "#0a84ff"];
const CHROME = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
const src = fs.readFileSync(path.join(ROOT, "client", "display-app.js"), "utf8");
function grab(start) { const a = src.indexOf(start); if (a < 0) throw new Error("fehlt: " + start); const b = src.indexOf("\n}", a); return src.slice(a, b + 2) + (start.startsWith("var") ? ";" : ""); }
const ctx = { keep: {} }; // ohne PNG-Liste: cpSvg liefert das SVG
vm.runInNewContext(grab("var CP_ICONS = {").replace(/\n};?$/, "\n};") + "\n" + grab("function svgUrl(") + "\n" + grab("function cpSvg(") + "\nthis.CP_ICONS = CP_ICONS; this.cpSvg = cpSvg;", ctx);
const jobs = [];
for (const name of Object.keys(ctx.CP_ICONS)) for (const c of COLORS) jobs.push({ file: name + "_" + c.slice(1) + ".png", url: ctx.cpSvg(name, c).replace(/^url\('/, "").replace(/'\)$/, "") });
// "App anpassen" (eigene Symbolfarbe wie CabPlay): im Stil Dunkel ist die Glyphe in der hellen Farbe des Paars
const CUST = ["#5ac8fa", "#8e8cff", "#7fe3ff", "#3ae374", "#8ff0d0", "#64e3d4", "#ffe066", "#ffb340", "#ff6b6b", "#ff8fb8", "#c38bff", "#5b5b60", "#a1a1a6"];
for (const name of ["radio", "settings", "route", "sun"]) for (const c of CUST) if (!COLORS.includes(c)) jobs.push({ file: name + "_" + c.slice(1) + ".png", url: ctx.cpSvg(name, c).replace(/^url\('/, "").replace(/'\)$/, "") });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), "corsaplay-glyph-"));
  const ch = spawn(CHROME, ["--headless=new", "--disable-gpu", "--remote-debugging-port=9335", "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
  try {
    let ver; for (let i = 0; i < 40 && !ver; i++) { await sleep(250); try { ver = await (await fetch("http://127.0.0.1:9335/json/version")).json(); } catch (e) {} }
    const tab = await (await fetch("http://127.0.0.1:9335/json/new?about:blank", { method: "PUT" })).json();
    const ws = new WebSocket(tab.webSocketDebuggerUrl); let id = 0; const wait4 = {};
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && wait4[m.id]) { wait4[m.id](m.result); delete wait4[m.id]; } };
    await new Promise((r) => (ws.onopen = r));
    const cmd = (method, params) => new Promise((r) => { const i = ++id; wait4[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
    const fn = `async function(list, px){var c=document.createElement("canvas");c.width=c.height=px;var g=c.getContext("2d"),out=[];
      for(var i=0;i<list.length;i++){var im=new Image();im.src=list[i];await im.decode();g.clearRect(0,0,px,px);g.drawImage(im,0,0,px,px);out.push(c.toDataURL("image/png"));}return out;}`;
    const r = await cmd("Runtime.evaluate", { expression: `(${fn})(${JSON.stringify(jobs.map((j) => j.url))}, ${PX})`, awaitPromise: true, returnByValue: true });
    const out = r && r.result && r.result.value;
    if (!out) throw new Error("Rendern fehlgeschlagen: " + JSON.stringify(r).slice(0, 300));
    for (const f of fs.readdirSync(OUT)) if (f.endsWith(".png")) fs.unlinkSync(path.join(OUT, f));
    let bytes = 0;
    jobs.forEach((j, i) => { const b = Buffer.from(out[i].split(",")[1], "base64"); bytes += b.length; fs.writeFileSync(path.join(OUT, j.file), b); });
    console.log(jobs.length + " Zeichen, " + Math.round(bytes / 1024) + " KB -> " + OUT);
    ws.close();
  } finally { ch.kill(); await sleep(500); try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {} }
})();
