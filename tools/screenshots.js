// Screenshots fuer README und Projektseite: startet Chrome headless (eigenes, leeres Profil), oeffnet die Display-Vorschau
// eines laufenden Demo-Servers und speichert PNGs. Server vorher so starten:
//   node app/server.js --port 47899 --no-media --demo-media --demo-eifel
//   node tools/screenshots.js <Zielordner> [Port]
"use strict";
const { spawn } = require("child_process"), fs = require("fs"), path = require("path"), os = require("os");
const OUT = path.resolve(process.argv[2] || "docs/bilder"), PORT = process.argv[3] || 47899;
const CHROME = ["C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe", "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe"].find((p) => fs.existsSync(p));
// [Datei, Breite, Hoehe, Parameter, Wartezeit ms]
const SHOTS = [
  ["dashboard-dark", 1920, 1080, "app=dash&theme=dark", 7000],
  ["dashboard-light", 1920, 1080, "app=dash&theme=light", 7000],
  ["home", 1920, 1080, "app=home&theme=dark", 5000],
  ["widgets", 1920, 1080, "app=widgets&theme=dark", 5000],
  ["map", 1920, 1080, "app=map&theme=light&ctl=1", 8000],
  ["music", 1920, 1080, "app=music&theme=dark", 5000],
  ["lyrics", 1920, 1080, "app=music&theme=dark&lyrics=1", 6000],
  ["history", 1920, 1080, "app=music&theme=dark&hist=1", 6000],
  ["car", 1920, 1080, "app=car&theme=dark", 5000],
  ["laps", 1920, 1080, "app=laps&theme=dark", 205000],
  ["calendar", 1920, 1080, "app=cal&theme=light", 5000],
  ["ambient", 1920, 1080, "app=ambient&theme=dark&ambient=3fa9ff", 5000],
  ["radio", 1920, 1080, "app=radio&theme=dark", 5000],
  ["settings", 1920, 1080, "app=settings&theme=dark", 5000],
  ["settings-display", 1920, 1080, "app=settings&theme=dark&setpage=display", 5000],
  ["settings-update", 1920, 1080, "app=settings&theme=dark&setpage=general,update", 5000],
  ["settings-choice", 1920, 1080, "app=settings&theme=light&setpage=display,choice:theme", 5000],
  ["settings-maps", 1920, 1080, "app=settings&theme=light&setpage=maps", 5000],
  ["settings-radio", 1920, 1080, "app=settings&theme=dark&setpage=radioset", 5000],
  ["map-google", 1920, 1080, "app=map&theme=dark&mapstyle=google", 8000],
  ["icons-dark", 1920, 1080, "app=home&theme=dark&icons=dark", 5000],
  ["icons-clear", 1920, 1080, "app=home&theme=dark&icons=clear", 5000],
  ["track", 1920, 1080, "app=map&theme=dark", 8000, 47898],
  ["amg-portrait", 1080, 1440, "app=dash&theme=dark", 7000],
  ["ultrawide", 2560, 1080, "app=dash&theme=dark", 7000],
];
const only = process.env.SHOTS ? process.env.SHOTS.split(",") : null;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  fs.mkdirSync(OUT, { recursive: true });
  const prof = fs.mkdtempSync(path.join(os.tmpdir(), "corsaplay-shots-"));
  const ch = spawn(CHROME, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--remote-debugging-port=9333", "--user-data-dir=" + prof, "about:blank"], { stdio: "ignore" });
  try {
    let ver; for (let i = 0; i < 40 && !ver; i++) { await sleep(250); try { ver = await (await fetch("http://127.0.0.1:9333/json/version")).json(); } catch (e) {} }
    for (const [name, w, h, q, wait, port] of SHOTS) {
      if (only && !only.includes(name)) continue;
      const lang = "&lang=" + (process.env.LANG_SHOT === "en" ? "en" : "de") + (process.env.UNITS_SHOT === "imperial" ? "&units=imperial" : "");
      const tab = await (await fetch("http://127.0.0.1:9333/json/new?about:blank", { method: "PUT" })).json();
      const ws = new WebSocket(tab.webSocketDebuggerUrl); let id = 0; const wait4 = {};
      ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id && wait4[m.id]) { wait4[m.id](m.result); delete wait4[m.id]; } };
      await new Promise((r) => (ws.onopen = r));
      const cmd = (method, params) => new Promise((r) => { const i = ++id; wait4[i] = r; ws.send(JSON.stringify({ id: i, method, params })); });
      await cmd("Emulation.setDeviceMetricsOverride", { width: w, height: h, deviceScaleFactor: 1, mobile: false });
      await cmd("Page.navigate", { url: `http://127.0.0.1:${port || PORT}/preview/cars/ks_mercedes_amg_gt_63/displays/display_3.html?media=1&grid=0&area=0,0,100,100&${q}${lang}` });
      await sleep(wait);
      const r = await cmd("Page.captureScreenshot", { format: "png" });
      fs.writeFileSync(path.join(OUT, name + ".png"), Buffer.from(r.data, "base64"));
      console.log(name + ".png");
      ws.close(); await fetch("http://127.0.0.1:9333/json/close/" + tab.id).catch(() => {});
    }
  } finally { ch.kill(); await sleep(500); try { fs.rmSync(prof, { recursive: true, force: true }); } catch (e) {} }
})();
