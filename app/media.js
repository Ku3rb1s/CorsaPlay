// Musik ueber die Windows Media Session: startet corsaplay-media.exe und haelt den letzten Stand bereit.
// Ereignisse: "media" (Zustand), "art" (Cover). Befehle: command("toggle" | "play" | "pause" | "next" | "previous" | "shuffle" | "repeat" | "seek <ms>").
"use strict";
const { spawn } = require("child_process");
const { EventEmitter } = require("events");
const fs = require("fs");
const path = require("path");

const CANDIDATES = [
  path.join(process.env.TEMP || "", "corsaplay-native", "build", "Release", "corsaplay-media.exe"),
  path.join(__dirname, "..", "native", "build", "Release", "corsaplay-media.exe"),
  path.join(__dirname, "corsaplay-media.exe"),
  path.join(__dirname, "..", "bin", "corsaplay-media.exe"), // Release-Paket
];

class Media extends EventEmitter {
  constructor() {
    super();
    this.state = null;   // letzte "media"-Nachricht
    this.art = null;     // letzte "art"-Nachricht
    this.proc = null;
    this.stopped = false;
  }
  start() {
    const exe = CANDIDATES.find((p) => fs.existsSync(p));
    if (!exe) { console.log("[musik] corsaplay-media.exe nicht gefunden (native\\build.ps1)"); return; }
    const p = spawn(exe, [], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    this.proc = p;
    let buf = "";
    p.stdout.setEncoding("utf8");
    p.stdout.on("data", (d) => {
      buf += d;
      let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim();
        buf = buf.slice(i + 1);
        if (!line) continue;
        let m;
        try { m = JSON.parse(line); } catch (e) { continue; }
        if (m.t === "media") {
          m.at = Date.now(); // Position gilt zu diesem Zeitpunkt; die Seite rechnet weiter
          if (!this.state || this.state.title !== m.title || this.state.playing !== m.playing)
            console.log(`[musik] ${m.available ? (m.playing ? "▶ " : "❚❚ ") + m.artist + " – " + m.title : "nichts"}`);
          this.state = m;
          this.emit("media", m);
        } else if (m.t === "art") {
          this.art = m;
          this.emit("art", m);
        }
      }
    });
    p.stderr.on("data", (d) => console.log("[musik] " + String(d).trim()));
    p.stdin.on("error", () => {}); // Helfer gerade beendet: Schreiben ins Leere nicht als Absturz melden
    let gone = false;
    const end = (code) => {
      if (gone) return; gone = true;
      this.proc = null;
      if (this.stopped) return;
      console.log(`[musik] Helfer beendet (${code}), neuer Versuch in 3 s`);
      setTimeout(() => this.start(), 3000);
    };
    p.on("exit", end);
    p.on("error", (e) => { console.log("[musik] Helfer startet nicht: " + e.message); end("Fehler"); }); // z. B. vom Virenscanner blockiert
  }
  command(cmd) {
    if (!/^(toggle|play|pause|next|previous|shuffle|repeat|seek \d{1,9})$/.test(cmd) || !this.proc) return;
    this.proc.stdin.write(cmd + "\n");
  }
  stop() {
    this.stopped = true;
    if (this.proc) this.proc.stdin.end("quit\n");
  }
}

module.exports = { Media };
