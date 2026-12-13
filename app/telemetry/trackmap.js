// Strecken-Karte, die beim Fahren mitlernt: speichert den gefahrenen Weg je Strecke (x/z in Metern) und liefert ihn
// vereinfacht an die Displays. AC EVO hat keine Kartendaten im Shared Memory, nur die Position der Autos.
// Dateien: Dokumente\CorsaPlay\maps\<strecke>.json  { key, pts: [[x, z], ...] }
const fs = require("fs");
const path = require("path");
const os = require("os");

const DIR = path.join(process.env.CORSAPLAY_DATA_DIR || path.join(os.homedir(), "Documents", "CorsaPlay"), "maps");
const STEP = 3;        // neuer Punkt ab 3 m Abstand
const JUMP = 60;       // groesserer Sprung pro Takt = Teleport (Box, Neustart): neuer Abschnitt
const NEAR = 6;        // schon bekannt, wenn ein gespeicherter Punkt naeher als 6 m liegt
const MAX = 40000;

function safeName(k) { return k.replace(/[^a-z0-9_.-]+/gi, "_").slice(0, 80) || "unbekannt"; }

class TrackMap {
  constructor() {
    this.key = ""; this.pts = []; this.grid = new Map(); this.last = null; this.dirty = false; this.version = 0;
    this.bearing = null; this.trail = [];
  }
  cell(x, z) { return Math.floor(x / 20) + "," + Math.floor(z / 20); }
  index(p, i) { const c = this.cell(p[0], p[1]); let a = this.grid.get(c); if (!a) this.grid.set(c, (a = [])); a.push(i); }
  // gespeicherter Punkt in der Naehe? (die gerade erst gelegten Punkte zaehlen nicht)
  known(x, z) {
    const cx = Math.floor(x / 20), cz = Math.floor(z / 20);
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) {
      const a = this.grid.get((cx + dx) + "," + (cz + dz));
      if (a) for (const i of a) { if (i > this.pts.length - 12) continue; const p = this.pts[i]; if (p && Math.hypot(p[0] - x, p[1] - z) < NEAR) return true; }
    }
    return false;
  }
  load(key) {
    this.save();
    this.key = key; this.pts = []; this.grid.clear(); this.last = null; this.trail = []; this.bearing = null; this.marks = null; this.fixed = false; this.seeded = null;
    try {
      const d = JSON.parse(fs.readFileSync(path.join(DIR, safeName(key) + ".json"), "utf8"));
      if (Array.isArray(d.pts)) this.pts = d.pts;
    } catch (e) {}
    this.pts.forEach((p, i) => p && this.index(p, i));
    this.version++;
    console.log(`[karte] ${key}: ${this.pts.filter(Boolean).length} Punkte geladen`);
  }
  // Streckenverlauf aus den Spieldaten (Ideallinie): ersetzt die Aufzeichnung ganz. Danach wird nichts mehr
  // aufgezeichnet (Boxengasse, Ausritte und Dreher sollen nicht als Strecke auf der Karte landen).
  seed(flat, src) {
    const pts = []; for (let i = 0; i + 1 < flat.length; i += 2) pts.push([flat[i], flat[i + 1]]);
    if (pts.length > 2 && Math.hypot(pts[0][0] - pts[pts.length - 1][0], pts[0][1] - pts[pts.length - 1][1]) < 50) pts.push(pts[0]); // Runde schliessen (nicht bei Bergrennen)
    this.pts = pts; this.grid.clear(); this.pts.forEach((p, i) => p && this.index(p, i));
    this.dirty = false; this.fixed = true; this.version++; this.seeded = src;
    console.log("[karte] " + this.key + ": Streckenverlauf aus den Spieldaten (" + src + ", " + pts.length + " Punkte)");
  }
  save() {
    if (!this.dirty || !this.key || this.fixed) return;
    try { fs.mkdirSync(DIR, { recursive: true }); fs.writeFileSync(path.join(DIR, safeName(this.key) + ".json"), JSON.stringify({ key: this.key, pts: this.pts })); } catch (e) {}
    this.dirty = false;
  }
  // pos: {x, z} in Metern; liefert die Fahrtrichtung (Grad, 0 = +z, im Uhrzeigersinn) aus den letzten Metern
  update(key, pos, moving) {
    if (!pos || (!pos.x && !pos.z)) return null;
    if (key !== this.key) this.load(key);
    const x = pos.x, z = pos.z;
    // Fahrtrichtung aus der Bewegung (unabhaengig davon, wie das Spiel "heading" zaehlt)
    const t = this.trail;
    if (!t.length || Math.hypot(x - t[t.length - 1][0], z - t[t.length - 1][1]) > 0.5) { t.push([x, z]); if (t.length > 40) t.shift(); }
    for (let i = 0; i < t.length - 1; i++) {
      const dx = x - t[i][0], dz = z - t[i][1];
      if (Math.hypot(dx, dz) < 8) { if (i > 0) t.splice(0, i - 1); break; }
    }
    if (t.length > 1) {
      const a = t[0], d = Math.hypot(x - a[0], z - a[1]);
      if (d > 3 && d < JUMP) this.bearing = Math.atan2(x - a[0], z - a[1]) * 180 / Math.PI;
      if (d >= JUMP) { this.trail = [[x, z]]; }
    }
    // Weg aufzeichnen
    if (moving && !this.fixed) {
      const l = this.last;
      if (l && Math.hypot(x - l[0], z - l[1]) > JUMP) { this.pts.push(null); this.last = null; } // Abschnitt trennen
      if (!this.last || Math.hypot(x - this.last[0], z - this.last[1]) >= STEP) {
        if (!this.known(x, z) && this.pts.length < MAX) {
          if (this.last && this.pts[this.pts.length - 1] !== this.last) this.pts.push(null); // neue Luecke: neuer Abschnitt
          const p = [Math.round(x * 10) / 10, Math.round(z * 10) / 10];
          this.pts.push(p); this.index(p, this.pts.length - 1);
          this.dirty = true; this.version++;
          this.last = p;
        } else this.last = [x, z];
      }
    }
    return this.bearing;
  }
  message() { return { t: "map", key: this.key, version: this.version, pts: this.pts, marks: this.marks || null }; }
}

module.exports = { TrackMap };
