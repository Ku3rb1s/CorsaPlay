// Nach Spiel- oder Loader-Updates pruefen, ob CorsaPlay noch eingebunden ist, und eigene Dateien reparieren.
//  - eigene Dateien im mods-Ordner (corsaplay-ws.js, corsaplay-display.js, Schrift): fehlen oder veraltet -> neu kopieren
//  - Zeile im Mod-Loader: hat ein Loader-Update sie entfernt (Datei neu geschrieben) -> wieder anhaengen
//    (nur wenn sie vorher einmal mit install-test.ps1 -HookLoader gesetzt wurde: Sicherung .corsaplay-backup existiert)
//  - version.dll im Spielordner: fehlt sie (z. B. nach "Dateien ueberpruefen" in Steam), nur melden; kopieren geht
//    nur bei beendetem Spiel und bleibt install-test.ps1 ueberlassen
// Ergebnis: { ok, issues: [Text], fixed: [Text] }
const fs = require("fs"), path = require("path"), os = require("os");
const ROOT = path.join(__dirname, "..");
const SAVED = path.join(os.homedir(), "Saved Games", "ACE");
const MODS_JS = path.join(SAVED, "mods", "uiresources", "js");
const MODS_FONT = path.join(SAVED, "mods", "uiresources", "fonts", "corsaplay");
const MARKER = "/*CORSAPLAY-WS*/";
const LOADER_LINE = "\n" + MARKER + "(function(){try{var s=document.createElement('script');s.src='js/corsaplay-ws.js';(document.head||document.documentElement).appendChild(s);}catch(e){}})();\n";

function same(a, b) {
  try { const sa = fs.statSync(a), sb = fs.statSync(b); return sa.size === sb.size && fs.readFileSync(a).equals(fs.readFileSync(b)); } catch (e) { return false; }
}

function checkInstall(gameDir) {
  const issues = [], fixed = [];
  // nur wenn CorsaPlay ueberhaupt installiert war (mods-Ordner mit unserer Datei oder Loader-Sicherung)
  const loader = path.join(MODS_JS, "mod-loader.js"), backup = loader + ".corsaplay-backup";
  const wasInstalled = fs.existsSync(path.join(MODS_JS, "corsaplay-ws.js")) || fs.existsSync(backup) || (gameDir && fs.existsSync(path.join(gameDir, "version.dll")));
  if (!wasInstalled) return { ok: false, installed: false, issues: ["CorsaPlay ist nicht installiert (tools\\install-test.ps1)"], fixed };

  const files = [["corsaplay-ws.js", MODS_JS], ["corsaplay-display.js", MODS_JS], ["InterVariable.woff2", MODS_FONT], ["Inter-OFL.txt", MODS_FONT]];
  for (const [n, dir] of files) {
    const src = path.join(ROOT, "client", n), dst = path.join(dir, n);
    if (!fs.existsSync(src) || same(src, dst)) continue;
    try { fs.mkdirSync(dir, { recursive: true }); fs.copyFileSync(src, dst); fixed.push(n + " erneuert"); }
    catch (e) { issues.push(n + " konnte nicht kopiert werden: " + e.message); }
  }
  if (fs.existsSync(backup)) {
    if (!fs.existsSync(loader)) issues.push("Mod-Loader fehlt (Mod-Loader deinstalliert?)");
    else if (!fs.readFileSync(loader, "utf8").includes(MARKER)) {
      try { fs.copyFileSync(loader, backup); fs.appendFileSync(loader, LOADER_LINE); fixed.push("Zeile im Mod-Loader wieder eingetragen (nach Loader-Update)"); }
      catch (e) { issues.push("Mod-Loader: " + e.message); }
    }
  }
  if (gameDir) {
    const dll = path.join(gameDir, "version.dll");
    if (!fs.existsSync(dll)) issues.push("version.dll fehlt im Spielordner (Spielupdate/Dateipruefung?) – Spiel beenden und tools\\install-test.ps1 erneut ausfuehren");
    else { try { const t = fs.readFileSync(dll).toString("latin1"); if (!t.includes("CorsaPlay native layer")) issues.push("Im Spielordner liegt eine fremde version.dll"); } catch (e) {} }
  }
  return { ok: !issues.length, installed: true, issues, fixed };
}
module.exports = { checkInstall };
