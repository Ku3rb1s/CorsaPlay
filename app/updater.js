"use strict";
// Automatische Updates wie in CabPlay (app/updater.js): eine Minute nach dem Start und dann alle 6 Stunden fragt der
// Server bei GitHub nach dem neuesten Release. Ist es neuer, laedt er den Installer (CorsaPlay-Setup-<v>.exe) in
// %TEMP%\CorsaPlay-update und prueft ihn gegen SHA256SUMS.txt des Releases (sonst gegen die Pruefsumme von GitHub);
// ohne passende Pruefsumme wird nichts angeboten.
// Installiert wird erst, wenn AC EVO zu ist: version.dll im Spielordner ist sonst gesperrt. Tippt man im Display auf
// "Installieren", merkt sich der Server das und startet den Installer, sobald das Spiel beendet ist (wie CabPlay
// "beim Beenden"). Ein kleines PowerShell-Skript beendet CorsaPlay, installiert still (/VERYSILENT) und startet neu.
//   createUpdater({ version, toDisplays, gameRunning, enabled })  ->  { start, stateMsg, command, tick }
const fs = require("fs");
const os = require("os");
const path = require("path");
const crypto = require("crypto");
const { spawn, execFileSync } = require("child_process");

const REPO = "Ku3rb1s/CorsaPlay";
const UA = "CorsaPlay-Updater";
const DIR = path.join(os.tmpdir(), "CorsaPlay-update");
const EVERY = 6 * 3600 * 1000;

// "0.1.10" > "0.1.9" (Vorabversionen liefert releases/latest ohnehin nicht)
function newer(a, b) {
  const pa = String(a).replace(/^v/, "").split("-")[0].split(".").map(Number), pb = String(b).replace(/^v/, "").split("-")[0].split(".").map(Number);
  for (let i = 0; i < 3; i++) { const x = pa[i] || 0, y = pb[i] || 0; if (x !== y) return x > y; }
  return false;
}
// Laeuft CorsaPlay aus der Installation (%LOCALAPPDATA%\Programs\CorsaPlay)? Nur dann installiert der Updater selbst.
const appDir = path.resolve(__dirname, "..");
const installed = () => fs.existsSync(path.join(appDir, "unins000.exe"));

// Laeuft AC EVO gerade? (Prozessliste; version.dll ist sonst gesperrt). Im Zweifel ja.
function gameProcess() {
  try { return /AssettoCorsaEVO\.exe/i.test(execFileSync("tasklist.exe", ["/FI", "IMAGENAME eq AssettoCorsaEVO.exe", "/NH"], { encoding: "utf8", windowsHide: true, timeout: 3000 })); }
  catch (e) { return true; }
}

function createUpdater({ version, toDisplays, gameRunning, enabled = true }) {
  const state = { t: "update", current: version, latest: "", status: "none", notes: "", error: "", pending: false, installed: installed() };
  let file = "", lastCheck = 0, busy = false;
  const push = () => toDisplays(stateMsg());
  const stateMsg = () => Object.assign({}, state);
  let procAt = 0;

  async function gh(url, ms) {
    const r = await fetch(url, { signal: AbortSignal.timeout(ms || 15000), headers: { "User-Agent": UA, Accept: "application/vnd.github+json" } });
    if (!r.ok) throw new Error("GitHub " + r.status);
    return r;
  }
  async function check(manual) {
    if (busy || (!enabled && !manual)) return;
    busy = true; lastCheck = Date.now();
    try {
      if (manual) { state.status = "checking"; push(); }
      const rel = await (await gh(`https://api.github.com/repos/${REPO}/releases/latest`)).json();
      const latest = String(rel.tag_name || "").replace(/^v/, "");
      state.latest = latest; state.error = "";
      state.notes = String(rel.body || "").replace(/\r/g, "").split("\n").filter((l) => /^\s*[-*]\s/.test(l) && !/\.(exe|zip)\b/i.test(l)).slice(0, 8).map((l) => l.replace(/^\s*[-*]\s+/, "").replace(/\*\*|`/g, "")).join("\n");
      if (!latest || !newer(latest, version)) { state.status = "current"; push(); return; }
      if (!state.installed) { state.status = "available"; push(); return; } // aus dem ZIP gestartet: nur Hinweis
      const asset = (rel.assets || []).find((a) => /^CorsaPlay-Setup-.*\.exe$/i.test(a.name));
      if (!asset) { state.status = "available"; push(); return; }
      // erwartete Pruefsumme: SHA256SUMS.txt des Releases, sonst GitHubs eigene ("sha256:…")
      let want = "";
      const sums = (rel.assets || []).find((a) => a.name === "SHA256SUMS.txt");
      if (sums) { const txt = await (await gh(sums.browser_download_url)).text(); const m = txt.split("\n").map((l) => l.trim().split(/\s+/)).find((p) => p[1] === asset.name); if (m) want = m[0].toLowerCase(); }
      if (!want && /^sha256:/.test(asset.digest || "")) want = asset.digest.slice(7).toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(want)) throw new Error("keine Prüfsumme im Release");
      fs.mkdirSync(DIR, { recursive: true });
      const target = path.join(DIR, asset.name);
      const hashOf = (f) => crypto.createHash("sha256").update(fs.readFileSync(f)).digest("hex");
      if (!(fs.existsSync(target) && hashOf(target) === want)) {
        state.status = "downloading"; push();
        const buf = Buffer.from(await (await gh(asset.browser_download_url, 15 * 60000)).arrayBuffer() /* ~30 MB: auch bei langsamer Leitung */);
        if (crypto.createHash("sha256").update(buf).digest("hex") !== want) throw new Error("Prüfsumme stimmt nicht");
        fs.writeFileSync(target, buf);
      }
      file = target; state.status = "ready";
      console.log(`[update] CorsaPlay ${latest} bereit (${asset.name})`);
      push();
    } catch (e) {
      state.status = state.latest && newer(state.latest, version) ? "available" : "error"; state.error = String(e.message || e);
      console.log("[update] " + state.error);
      push();
    } finally { busy = false; }
  }

  function install() {
    if (!file || !fs.existsSync(file)) return null;
    state.status = "installing"; push();
    console.log("[update] installiere " + path.basename(file));
    // CorsaPlay beenden (Launcher zuerst, er wuerde den Server sonst neu starten), still installieren, neu starten
    const ps = path.join(DIR, "install.ps1"), q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
    fs.writeFileSync(ps, [
      "$ErrorActionPreference = 'SilentlyContinue'",
      `$app = ${q(appDir)}`,
      "Start-Sleep -Seconds 1",
      "Get-Process CorsaPlay | Where-Object { $_.Path -like \"$app*\" } | Stop-Process -Force",
      "Get-Process node, corsaplay-media, corsaplay-radio | Where-Object { $_.Path -like \"$app*\" } | Stop-Process -Force",
      "Start-Sleep -Seconds 1",
      `Start-Process -FilePath ${q(file)} -ArgumentList '/VERYSILENT','/SUPPRESSMSGBOXES','/NORESTART' -Wait`,
      "Start-Process -FilePath (Join-Path $app 'CorsaPlay.exe')",
    ].join("\r\n").replace(/^/, "\ufeff"), "utf8"); // mit BOM: PowerShell 5.1 liest sonst Umlaute im Pfad falsch
    return runOutside(`powershell.exe -NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File "${ps}"`);
  }
  // Skript ausserhalb von CorsaPlay starten: ueber WMI (Win32_Process.Create) gehoert es weder zum Server noch zur
  // Job-Gruppe von CorsaPlay.exe, die beim Beenden alles darin mitbeendet. Frueher (spawn detached) lief es nie:
  // PowerShell ohne Konsole (DETACHED_PROCESS) endet sofort mit 0, und der Job haette es ohnehin mitbeendet.
  function runOutside(cmdLine) {
    const q = (s) => "'" + String(s).replace(/'/g, "''") + "'";
    const p = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command",
      "$si = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0 }; " +
      `$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = ${q(cmdLine)}; ProcessStartupInformation = $si }; exit [int]$r.ReturnValue`],
      { stdio: "ignore", windowsHide: true });
    p.on("exit", (c) => { if (c) { console.log("[update] Start ueber WMI fehlgeschlagen (" + c + ")"); state.status = "ready"; state.error = "Installer konnte nicht gestartet werden"; push(); } });
    p.on("error", (e) => { console.log("[update] " + e.message); state.status = "ready"; push(); });
    return p;
  }

  return {
    stateMsg,
    start() { setTimeout(() => check(false), 60000); },
    command(m) {
      if (m.cmd === "check") check(true);
      else if (m.cmd === "install" && state.status === "ready") { state.pending = true; push(); console.log("[update] wird nach dem Spielen installiert"); }
      else if (m.cmd === "cancel") { state.pending = false; push(); }
    },
    // Server wird beendet (CorsaPlay.exe nach dem Spiel): vorgemerkte Installation jetzt starten, sonst ginge sie verloren.
    // Gibt den Start-Prozess zurueck (der Server wartet kurz darauf), sonst null
    quitting() {
      // nicht gameRunning(): der Server haelt sich nach dem Spielende noch ein paar Sekunden fuer verbunden
      if (!(state.pending && state.status === "ready" && !gameProcess())) return null;
      state.pending = false; return install();
    },
    // jede Sekunde vom Server: regelmaessig pruefen; vorgemerkte Installation, sobald das Spiel zu ist
    tick() {
      if (enabled && Date.now() - lastCheck > EVERY && lastCheck) check(false);
      // zusaetzlich die Prozessliste (hoechstens alle 10 s): ohne Telemetrie (Menue, Ladebildschirm) kann das Spiel noch laufen
      if (state.pending && state.status === "ready" && !gameRunning() && Date.now() - procAt > 10000) {
        procAt = Date.now();
        if (!gameProcess()) { state.pending = false; install(); }
      }
    },
  };
}
module.exports = { createUpdater, newer };
