// Kartenkacheln fuer das Navi aus der Ingame-Minimap (content\tracks\eifel\generated\chart, nur lesen):
//   background_L_X_Y.texturemips: Wald, Wiese, Felder, Orte, Wasser, Gebaeude (BC1, 8 Seiten zu 512x256)
//   roads_L_X_Y.texturemips:      alle Strassen inkl. Ortsstrassen, Feldwege (braun), Rennstrecke (gelb) (BC3, 16 Seiten zu 256x256)
// Kachel (L, X, Y) deckt x = X*S..(X+1)*S, z = Y*S..(Y+1)*S mit S = 512 * 2^L Metern; Bildzeile 0 = kleinstes z.
// Hier: Stufe 0 (512 m, 0,5 m/Pixel), umgefaerbt im Kartenstil (Apple/Google, hell/dunkel, Farben wie CabPlay), als PNG unter
// Dokumente\CorsaPlay\maps\tiles zwischengespeichert (neu, wenn sich content.kspkg aendert).
const fs = require("fs");
const path = require("path");
const os = require("os");
const zlib = require("zlib");

const TILE_DIR = path.join(require("./datadir").dataDir(), "maps", "tiles");
const SIZE = 512;
const VERSION = 3;

// --- BC1 / BC3 ---
function c565(v) { return [((v >> 11) & 31) * 255 / 31 | 0, ((v >> 5) & 63) * 255 / 63 | 0, (v & 31) * 255 / 31 | 0]; }
function bc1(b, o, out, W, x0, y0, opaque) {
  const c0 = b.readUInt16LE(o), c1 = b.readUInt16LE(o + 2), a = c565(c0), c = c565(c1);
  const pal = c0 > c1 || opaque ? [a, c, [(2 * a[0] + c[0]) / 3 | 0, (2 * a[1] + c[1]) / 3 | 0, (2 * a[2] + c[2]) / 3 | 0], [(a[0] + 2 * c[0]) / 3 | 0, (a[1] + 2 * c[1]) / 3 | 0, (a[2] + 2 * c[2]) / 3 | 0]]
    : [a, c, [(a[0] + c[0]) / 2 | 0, (a[1] + c[1]) / 2 | 0, (a[2] + c[2]) / 2 | 0], [0, 0, 0]];
  const bits = b.readUInt32LE(o + 4);
  for (let i = 0; i < 16; i++) { const p = pal[(bits >>> (2 * i)) & 3], k = ((y0 + (i >> 2)) * W + x0 + (i & 3)) * 4; out[k] = p[0]; out[k + 1] = p[1]; out[k + 2] = p[2]; out[k + 3] = 255; }
}
function bc4a(b, o, out, W, x0, y0) {
  const a0 = b[o], a1 = b[o + 1], pal = [a0, a1];
  if (a0 > a1) for (let i = 1; i < 7; i++) pal.push(((7 - i) * a0 + i * a1) / 7 | 0);
  else { for (let i = 1; i < 5; i++) pal.push(((5 - i) * a0 + i * a1) / 5 | 0); pal.push(0, 255); }
  const lo = b.readUInt32LE(o + 2) >>> 0, hi = b.readUInt16LE(o + 6);
  for (let i = 0; i < 16; i++) {
    const s = 3 * i; let v;
    if (s + 3 <= 32) v = (lo >>> s) & 7; else if (s >= 32) v = (hi >>> (s - 32)) & 7; else v = ((lo >>> s) | (hi << (32 - s))) & 7;
    out[((y0 + (i >> 2)) * W + x0 + (i & 3)) * 4 + 3] = pal[v];
  }
}
// Seiten zusammensetzen
function decodePaged(b, fmt, pw, ph, cols, rows) {
  const W = pw * cols, H = ph * rows, out = Buffer.alloc(W * H * 4), bs = fmt === "bc1" ? 8 : 16, ps = pw * ph / 16 * bs;
  for (let t = 0; t < cols * rows; t++) {
    const ox = (t % cols) * pw, oy = Math.floor(t / cols) * ph; let o = t * ps;
    for (let by = 0; by < ph; by += 4) for (let bx = 0; bx < pw; bx += 4) {
      if (fmt === "bc1") { bc1(b, o, out, W, ox + bx, oy + by); o += 8; }
      else { bc1(b, o + 8, out, W, ox + bx, oy + by, true); bc4a(b, o, out, W, ox + bx, oy + by); o += 16; }
    }
  }
  return out;
}

// --- Farben ---
// Spiel-Hintergrund (dunkel): Wald, Wiese, Ort, Feld, Wasser, Gebaeude
const SRC = [[24, 56, 40], [32, 64, 48], [40, 40, 48], [104, 104, 64], [32, 40, 72], [64, 72, 80]];
const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
// Kartenstile wie in CabPlay (maplayers.js STYLES, dort an Screenshots von Apple Karten / Google Maps in CarPlay gemessen):
// bg = Wald, Wiese, Ort, Feld, Wasser, Gebaeude; bEdge = Gebaeuderand; edgePx = Strassenrand in Pixeln (0,5 m)
const STYLE = {
  "apple-light": { bg: ["#c4e0b0", "#dfecd2", "#e9e4da", "#f4f2ee", "#a9cdf2", "#e3ddd2"], bEdge: "#cfc7b9", road: "#ffffff", edge: "#c9c2b6", edgePx: 2, track: "#d8cfbf", race: "#fbc66a", raceEdge: "#e0a03c" },
  "apple-dark": { bg: ["#025656", "#225a52", "#3b4562", "#334459", "#1f3a81", "#435c78"], bEdge: "#3e5369", road: "#64768d", edge: "#283849", edgePx: 2, track: "#46586c", race: "#efab01", raceEdge: "#9a6a00" },
  "google-light": { bg: ["#c6f2c2", "#d6f2ce", "#f1f1ec", "#f6f6f2", "#a6def6", "#e8e9ec"], bEdge: "#d5d8de", road: "#ffffff", edge: "#aeb7c8", edgePx: 2, track: "#d9dde4", race: "#fdd663", raceEdge: "#e0ab2c" },
  "google-dark": { bg: ["#035a6c", "#024c64", "#1a3653", "#18334f", "#02204f", "#2b4b6d"], bEdge: "#3f638c", road: "#667aa0", edge: "#4f6386", edgePx: 2, track: "#3a5274", race: "#7d90b4", raceEdge: "#4f6386" }
};
// Offenes Land (Spiel: "Wiese") ist bei Apple/Google Grundfarbe mit einem Hauch Gruen, Felder reine Grundfarbe; nur Wald gruen
const mix = (p, q, t) => [0, 1, 2].map((i) => Math.round(p[i] * (1 - t) + q[i] * t));
for (const k in STYLE) { const P = STYLE[k]; P.bg = P.bg.map(hex); P.bg[1] = mix(P.bg[3], P.bg[1], 0.35); for (const f of ["bEdge", "road", "edge", "track", "race", "raceEdge"]) P[f] = hex(P[f]); }
const THEMES = Object.keys(STYLE);
function nearestIdx(r, g, b) { let bi = 0, bd = 1e9; for (let i = 0; i < SRC.length; i++) { const d = (r - SRC[i][0]) ** 2 + (g - SRC[i][1]) ** 2 + (b - SRC[i][2]) ** 2; if (d < bd) { bd = d; bi = i; } } return bi; }
// Maske um r Pixel verbreitern (Maximum, getrennt nach Zeilen und Spalten)
function dilate(A, W, r) {
  const T = new Uint8Array(A.length), O = new Uint8Array(A.length);
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let m = 0; for (let d = -r; d <= r; d++) { const xx = x + d; if (xx >= 0 && xx < W) { const v = A[y * W + xx]; if (v > m) m = v; } } T[y * W + x] = m; }
  for (let y = 0; y < W; y++) for (let x = 0; x < W; x++) { let m = 0; for (let d = -r; d <= r; d++) { const yy = y + d; if (yy >= 0 && yy < W) { const v = T[yy * W + x]; if (v > m) m = v; } } O[y * W + x] = m; }
  return O;
}
function compose(bg, rd, theme) {
  const P = STYLE[theme] || STYLE["apple-light"], W = 1024, N = W * W, out = Buffer.alloc(N * 3);
  // Hintergrund umfaerben (Kantenpixel der BC1-Bloecke landen beim naechsten Farbton)
  const memo = new Map(), cls = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const k = (bg[i * 4] << 16) | (bg[i * 4 + 1] << 8) | bg[i * 4 + 2];
    let c = memo.get(k); if (c === undefined) { c = nearestIdx(bg[i * 4], bg[i * 4 + 1], bg[i * 4 + 2]); memo.set(k, c); }
    cls[i] = c; const col = P.bg[c];
    out[i * 3] = col[0]; out[i * 3 + 1] = col[1]; out[i * 3 + 2] = col[2];
  }
  // Gebaeude mit feinem Rand (Gebaeudepixel neben einem Nicht-Gebaeude)
  for (let y = 1; y < W - 1; y++) for (let x = 1; x < W - 1; x++) {
    const i = y * W + x; if (cls[i] !== 5) continue;
    if (cls[i - 1] !== 5 || cls[i + 1] !== 5 || cls[i - W] !== 5 || cls[i + W] !== 5) { out[i * 3] = P.bEdge[0]; out[i * 3 + 1] = P.bEdge[1]; out[i * 3 + 2] = P.bEdge[2]; }
  }
  // Strassen: Art je Pixel (grau = Strasse, braun = Feldweg, gelb = Rennstrecke), Rand je Art um edgePx verbreitert
  const A = new Uint8Array(N), AR = new Uint8Array(N), AS = new Uint8Array(N), kind = new Uint8Array(N);
  for (let i = 0; i < N; i++) {
    const a = rd[i * 4 + 3]; A[i] = a; if (a < 8) continue;
    const r = rd[i * 4], g = rd[i * 4 + 1], b = rd[i * 4 + 2];
    kind[i] = r > 200 && g > 160 && b < 140 ? 2 : r - b > 40 ? 1 : 0;
    if (kind[i] === 2) AR[i] = a; else if (kind[i] === 0) AS[i] = a;
  }
  const blend = (i, c, a) => { out[i * 3] = (out[i * 3] * (255 - a) + c[0] * a) / 255 | 0; out[i * 3 + 1] = (out[i * 3 + 1] * (255 - a) + c[1] * a) / 255 | 0; out[i * 3 + 2] = (out[i * 3 + 2] * (255 - a) + c[2] * a) / 255 | 0; };
  const ES = dilate(AS, W, P.edgePx), ER = dilate(AR, W, P.edgePx);
  for (let i = 0; i < N; i++) { if (ES[i] > 30) blend(i, P.edge, ES[i]); }
  for (let i = 0; i < N; i++) { if (ER[i] > 30) blend(i, P.raceEdge, ER[i]); }
  for (let i = 0; i < N; i++) {
    const a = A[i]; if (a < 8) continue;
    blend(i, kind[i] === 2 ? P.race : kind[i] === 1 ? P.track : P.road, a);
  }
  return out;
}
function png(rgb, W, H) {
  const raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) { raw[y * (W * 3 + 1)] = 0; rgb.copy(raw, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); }
  const T = []; for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; T[n] = c >>> 0; }
  const crc = (b) => { let c = 0xffffffff; for (const x of b) c = T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
  const ch = (t, d) => { const l = Buffer.alloc(4); l.writeUInt32BE(d.length); const td = Buffer.concat([Buffer.from(t), d]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([l, td, c]); };
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), ch("IHDR", ih), ch("IDAT", zlib.deflateSync(raw, { level: 6 })), ch("IEND", Buffer.alloc(0))]);
}

class ChartTiles {
  // pkg: { fd, toc } von gamemap (geoeffnet, nur lesen), stamp = Groesse+Datum der Paketdatei
  constructor(open) { this.open = open; this.dir = null; this.queue = []; this.busy = false; this.mem = new Map(); }
  key(x, y, theme) { return theme + "_" + x + "_" + y; }
  // nach einem Spiel-Update: neuer Ordner, alte Kacheln aus dem Speicher
  reset() { this.dir = null; this.mem.clear(); }
  file(x, y, theme) { return path.join(this.dir, this.key(x, y, theme) + ".png"); }
  // Kachel als PNG (Buffer) oder null, wenn es sie nicht gibt; cb wird spaeter aufgerufen (eine Kachel nach der anderen)
  get(x, y, theme, cb) {
    const k = this.key(x, y, theme);
    if (this.mem.has(k)) return cb(this.mem.get(k));
    this.queue.push({ x, y, theme, cb }); this.pump();
  }
  pump() {
    if (this.busy || !this.queue.length) return;
    this.busy = true;
    const j = this.queue.shift();
    setImmediate(() => {
      let data = null, failed = false;
      try { data = this.make(j.x, j.y, j.theme); } catch (e) { failed = true; console.log("[kacheln] " + e.message); }
      const k = this.key(j.x, j.y, j.theme);
      // Fehler nicht dauerhaft merken (spaeter neu versuchen); "gibt es nicht" schon
      if (!failed) { this.mem.set(k, data); if (this.mem.size > 80) this.mem.delete(this.mem.keys().next().value); }
      this.busy = false;
      try { j.cb(data); } catch (e) {}
      this.pump();
    });
  }
  make(x, y, theme) {
    const pk = this.open(); if (!pk) return null;
    if (!this.dir) {
      this.dir = path.join(TILE_DIR, VERSION + "_" + pk.stamp.replace(/[^0-9a-z]/gi, "_"));
      fs.mkdirSync(this.dir, { recursive: true });
      // alte Staende aufraeumen (nur unsere eigenen Kacheln)
      try { for (const d of fs.readdirSync(TILE_DIR)) if (path.join(TILE_DIR, d) !== this.dir) fs.rmSync(path.join(TILE_DIR, d), { recursive: true, force: true }); } catch (e) {}
    }
    const f = this.file(x, y, theme);
    if (fs.existsSync(f)) return fs.readFileSync(f);
    const base = "content\\tracks\\eifel\\generated\\chart\\";
    const bgB = pk.extract(base + "background_0_" + x + "_" + y + ".texturemips");
    const rdB = pk.extract(base + "roads_0_" + x + "_" + y + ".texturemips");
    if (!bgB && !rdB) return null;
    const bg = bgB && bgB.length === 524288 ? decodePaged(bgB, "bc1", 512, 256, 2, 4) : Buffer.alloc(1024 * 1024 * 4, 0).fill(0);
    if (!bgB) for (let i = 0; i < 1024 * 1024; i++) { bg[i * 4] = 32; bg[i * 4 + 1] = 64; bg[i * 4 + 2] = 48; }
    const rd = rdB && rdB.length === 1048576 ? decodePaged(rdB, "bc3", 256, 256, 4, 4) : Buffer.alloc(1024 * 1024 * 4);
    const out = png(compose(bg, rd, theme), 1024, 1024);
    require("./datadir").writeAtomic(f, out); // keine halbe Kachel nach Absturz
    return out;
  }
}
module.exports = { ChartTiles, SIZE, THEMES };
