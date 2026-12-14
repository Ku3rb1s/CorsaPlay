// Datenordner "Dokumente\CorsaPlay": derselbe wie beim Starter (CorsaPlay.exe nimmt den echten Dokumente-Ordner,
// der auch nach OneDrive oder auf ein anderes Laufwerk verschoben sein kann). Vorrang: CORSAPLAY_DATA_DIR.
const path = require("path"), os = require("os");
let cached = null;
function documents() {
  if (process.platform === "win32") {
    try {
      const out = require("child_process").execFileSync("reg", ["query", "HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Explorer\\User Shell Folders", "/v", "Personal"], { encoding: "utf8", windowsHide: true, timeout: 3000 });
      const m = /Personal\s+REG_(?:EXPAND_)?SZ\s+(.+)/.exec(out);
      if (m) { const p = m[1].trim().replace(/%([^%]+)%/g, (a, n) => process.env[n] || a); if (path.isAbsolute(p) && !/%/.test(p)) return p; }
    } catch (e) { /* Standard */ }
  }
  return path.join(os.homedir(), "Documents");
}
function dataDir() { return cached || (cached = process.env.CORSAPLAY_DATA_DIR || path.join(documents(), "CorsaPlay")); }
// Datei sicher schreiben: erst daneben, dann umbenennen (Absturz/Stromausfall laesst keine halbe Datei zurueck)
function writeAtomic(file, data) { const fs = require("fs"), tmp = file + ".tmp"; fs.writeFileSync(tmp, data); fs.renameSync(tmp, file); }
module.exports = { dataDir, writeAtomic };
