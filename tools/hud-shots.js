// Screenshots der Seitenleiste (hud.html) fuer README und Anleitung: oeffnet die Vorschau als hud.html, faehrt mit der
// Maus an den rechten Rand (Leiste klappt auf), klickt die Reiter und schneidet die Leiste aus. Demo-Server wie bei
// tools/screenshots.js starten, dann:
//   node tools/hud-shots.js <Zielordner> [de|en] [Port]
"use strict";
const { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const OUT = path.resolve(process.argv[2] || "docs/bilder/de"), LANG = process.argv[3] === "en" ? "en" : "de", PORT = process.argv[4] || 47899;
const CHROME = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
const W = 1920, H = 1080, CLIP = { x: W - 486, y: 0, width: 486, height: H, scale: 1 };
// [Datei, Reiter (de), Reiter (en)]
const TABS = [["hud-car", "Auto-Display", "Car display"], ["hud-nav", "Navi", "Nav"], ["hud-settings", "Einstellungen", "Settings"]];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), "corsaplay-hud-"));
  const ch = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--remote-debugging-port=9334", "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
  try {
    let ver; for (let i = 0; i < 40 && !ver; i++) { await sleep(250); try { ver = await (await fetch("http://127.0.0.1:9334/json/version")).json(); } catch (e) {} }
    const tab = await (await fetch("http://127.0.0.1:9334/json/new?about:blank", { method: "PUT" })).json();
    const ws = new WebSocket(tab.webSocketDebuggerUrl); let id = 0; const wait4 = {};
    ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && wait4[m.id]) { wait4[m.id](m.result); delete wait4[m.id]; } };
    await new Promise((r) => (ws.onopen = r));
    const cmd = (method, params) => new Promise((r) => { const i = ++id; wait4[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
    const mouse = (type, x, y) => cmd("Input.dispatchMouseEvent", { type, x, y, button: type === "mouseMoved" ? "none" : "left", clickCount: 1 });
    await cmd("Emulation.setDeviceMetricsOverride", { width: W, height: H, deviceScaleFactor: 1, mobile: false });
    await cmd("Page.navigate", { url: `http://127.0.0.1:${PORT}/preview/cars/ks_mercedes_amg_gt_63/displays/hud.html?lang=${LANG}` });
    await sleep(5000);
    await mouse("mouseMoved", W - 600, H / 2); await mouse("mouseMoved", W - 2, H / 2); await sleep(800);
    for (const [name, de, en] of TABS) {
      const label = LANG === "en" ? en : de;
      // Reiter suchen: kleinstes Element mit genau diesem Text, rechts im Bild
      const r = await cmd("Runtime.evaluate", { returnByValue: true, expression: `(function(){var b=null;[].forEach.call(document.querySelectorAll("div"),function(d){if(d.textContent===${JSON.stringify(label)}&&d.getBoundingClientRect().left>${W - 500}){var q=d.getBoundingClientRect();if(q.width>0&&(!b||q.width*q.height<b.width*b.height))b=q;}});return b&&{x:b.left+b.width/2,y:b.top+b.height/2};})()` });
      const p = r && r.result && r.result.value;
      if (!p) { console.log("Reiter nicht gefunden: " + label); continue; }
      await mouse("mouseMoved", p.x, p.y); await mouse("mousePressed", p.x, p.y); await mouse("mouseReleased", p.x, p.y); await sleep(1200);
      const s = await cmd("Page.captureScreenshot", { format: "png", clip: CLIP });
      fs.writeFileSync(path.join(OUT, name + ".png"), Buffer.from(s.data, "base64"));
      console.log(name + ".png");
    }
    ws.close();
  } finally { ch.kill(); await sleep(500); try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {} }
})();
