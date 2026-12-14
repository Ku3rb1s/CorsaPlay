// Nach Spiel-Updates pruefen, ob CorsaPlay noch eingebunden ist, und eigene Dateien reparieren.
//  - eigene Dateien im mods-Ordner (corsaplay-ws.js, corsaplay-display.js, Schrift): fehlen oder veraltet -> neu kopieren
//  - version.dll im Spielordner: fehlt sie (z. B. nach "Dateien ueberpruefen" in Steam), nur melden; kopieren geht
//    nur bei beendetem Spiel und bleibt install-test.ps1 ueberlassen
// Ergebnis: { ok, issues: [Text], fixed: [Text] }
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const SAVED = path.join(os.homedir(), "Saved Games", "ACE");
const MODS_JS = path.join(SAVED, "mods", "uiresources", "js");
const MODS_FONT = path.join(SAVED, "mods", "uiresources", "fonts", "corsaplay");

function same(a, b) {
  try { const sa = fs.statSync(a), sb = fs.statSync(b); return sa.size === sb.size && fs.readFileSync(a).equals(fs.readFileSync(b)); } catch (e) { return false; }
}

function checkInstall(gameDir) {
  const issues = [], fixed = [];
  // nur wenn CorsaPlay ueberhaupt installiert war (mods-Ordner mit unserer Datei oder Loader-Sicherung)
  const wasInstalled = fs.existsSync(path.join(MODS_JS, "corsaplay-ws.js")) || (gameDir && fs.existsSync(path.join(gameDir, "version.dll")));
  if (!wasInstalled) return { ok: false, installed: false, issues: ["CorsaPlay ist nicht installiert (tools\\install-test.ps1)"], fixed };

  const files = [["corsaplay-ws.js", MODS_JS], ["corsaplay-display.js", MODS_JS], ["InterVariable.woff2", MODS_FONT], ["Inter-OFL.txt", MODS_FONT]];
  for (const [n, dir] of files) {
    const src = path.join(ROOT, "client", n), dst = path.join(dir, n);
    if (!fs.existsSync(src) || same(src, dst)) continue;
    try { fs.mkdirSync(dir, { recursive: true }); fs.copyFileSync(src, dst); fixed.push(n + " erneuert"); }
    catch (e) { issues.push(n + " konnte nicht kopiert werden: " + e.message); }
  }
  if (gameDir) {
    const dll = path.join(gameDir, "version.dll");
    if (!fs.existsSync(dll)) issues.push("version.dll fehlt im Spielordner (Spielupdate/Dateipruefung?) – Spiel beenden und tools\\install-test.ps1 erneut ausfuehren");
    else { try { const t = fs.readFileSync(dll).toString("latin1"); if (!t.includes("CorsaPlay native layer")) issues.push("Im Spielordner liegt eine fremde version.dll"); } catch (e) {} }
  }
  return { ok: !issues.length, installed: true, issues, fixed };
}
module.exports = { checkInstall };
