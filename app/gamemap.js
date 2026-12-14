// Karte und Ziele fuer das Navi aus den Spieldateien (nur lesen, content.kspkg wird nie veraendert).
// Format nach den offenen MIT-Werkzeugen ace-kspkg / acevo-content-editor: ganze Datei per XOR mit 8-Byte-Schluessel,
// Inhaltsverzeichnis am Dateiende (ab 0.10: 64 MiB, Eintraege zu 0x100 Byte).
// Genutzt wird: content\tracks\eifel\traffic.roadcache (Strassen fuer den KI-Verkehr, Punkte x/hoehe/z alle ~0,9 m)
// und ...\area_1_poi.scene (Tankstellen, Treffpunkte, Garagen, Sehenswuerdigkeiten, Orte mit Position).
// Ergebnis wird unter Dokumente\CorsaPlay\maps\eifel-game.json zwischengespeichert und nach einem Spiel-Update neu gebaut.
const fs = require("fs");
const path = require("path");
const os = require("os");

const KEY = Buffer.from("c135117da921979f", "hex");
const ENTRY = 0x100;
const CACHE = path.join(require("./datadir").dataDir(), "maps", "eifel-game.json");
const VERSION = 8; // Cache-Format (8: Schilder mit Drehung)

function findGame() {
  const cands = [];
  if (process.env.CORSAPLAY_GAME) cands.push(process.env.CORSAPLAY_GAME);
  const libs = [];
  try {
    const r = require("child_process").spawnSync("reg", ["query", "HKCU\\Software\\Valve\\Steam", "/v", "SteamPath"], { encoding: "utf8", timeout: 5000 });
    const m = /SteamPath\s+REG_SZ\s+(.+)/.exec(r.stdout || "");
    if (m) libs.push(m[1].trim());
  } catch (e) {}
  libs.push("C:\\Program Files (x86)\\Steam");
  for (const s of libs) {
    try {
      const vdf = fs.readFileSync(path.join(s, "steamapps", "libraryfolders.vdf"), "utf8");
      const re = /"path"\s+"([^"]+)"/g; let m;
      while ((m = re.exec(vdf))) cands.push(path.join(m[1].replace(/\\\\/g, "\\"), "steamapps", "common", "Assetto Corsa EVO"));
    } catch (e) {}
    cands.push(path.join(s, "steamapps", "common", "Assetto Corsa EVO"));
  }
  for (const c of cands) if (fs.existsSync(path.join(c, "content.kspkg"))) return c;
  return null;
}

function xor(b) { for (let i = 0; i < b.length; i++) b[i] ^= KEY[i & 7]; return b; }

function readToc(fd, size) {
  // Groesse des Verzeichnisses: die erste Groesse, bei der der erste Eintrag ein gueltiger content\...-Pfad ist (aelteste zuerst)
  for (const T of [0x4000000, 0x2000000]) {
    if (size < T) continue;
    const head = xor(read(fd, size - T, ENTRY));
    const pl = head.readInt16LE(0xE6);
    if (pl > 0 && pl <= 224 && /^(content|system|uiresources)\\/i.test(head.slice(0, pl).toString("utf8")) && head.readBigUInt64LE(0xE8) !== 0n) {
      // die groessere passende Groesse nehmen: 64 MiB enthaelt die 32-MiB-Variante, deshalb erst 64 pruefen
      const tbl = xor(read(fd, size - T, T)), out = new Map();
      for (let o = 0; o + ENTRY <= T; o += ENTRY) {
        if (tbl.readBigUInt64LE(o + 0xE8) === 0n) break;
        const n = tbl.readInt16LE(o + 0xE6);
        out.set(tbl.slice(o, o + Math.min(n, 224)).toString("utf8").toLowerCase(),
          { flags: tbl.readUInt16LE(o + 0xE4), size: Number(tbl.readBigUInt64LE(o + 0xF0)), offs: Number(tbl.readBigUInt64LE(o + 0xF8)) });
      }
      return out;
    }
  }
  return null;
}
function read(fd, off, n) { const b = Buffer.alloc(n); fs.readSync(fd, b, 0, n, off); return b; }
function extract(fd, toc, p) {
  const e = toc.get(p.toLowerCase()); if (!e || !e.size) return null;
  const b = read(fd, e.offs, e.size);
  if (e.flags & 0x100) xor(b);
  return b;
}

// --- Protobuf-Hilfen ---
function reader(b) {
  function varint(p) { let r = 0, s = 1, c; do { c = b[p++]; r += (c & 0x7f) * s; s *= 128; } while (c & 0x80); return [r, p]; }
  function fields(s, e) {
    const out = []; let p = s;
    while (p < e) {
      let t; [t, p] = varint(p); const wt = t & 7, fn = Math.floor(t / 8);
      if (wt === 2) { let l; [l, p] = varint(p); out.push({ fn, wt, s: p, e: p + l }); p += l; }
      else if (wt === 0) { let v; [v, p] = varint(p); out.push({ fn, wt, v }); }
      else if (wt === 5) { out.push({ fn, wt, f: b.readFloatLE(p) }); p += 4; }
      else if (wt === 1) p += 8; else break;
    }
    return out;
  }
  return { varint, fields };
}

// Strassen: Feld 1 = Strasse (1.2 = Art), Feld 2 = Fahrspur; jeweils 2.1 = Punkte zu 10 float (s, x, y, z, oben xyz, vorwaerts xyz)
function parseRoads(b) {
  const R = reader(b), roads = [], lanes = [];
  for (const el of R.fields(0, b.length)) {
    if (el.fn === 2 && el.wt === 2) {
      // Kreuzungsverbindung (Abbiegespur von Strasse zu Strasse): Anfang, Ende, Laenge und die Form fuers Zeichnen
      for (const f of R.fields(el.s, el.e)) if (f.fn === 2 && f.wt === 2) {
        const arr = R.fields(f.s, f.e).find((g) => g.fn === 1 && g.wt === 2); if (!arr) continue;
        const n = Math.floor((arr.e - arr.s) / 40); if (n < 2) continue;
        const o = arr.s + (n - 1) * 40, rd = (v) => Math.round(v * 10) / 10, raw = [];
        for (let i = 0; i < n; i++) raw.push([b.readFloatLE(arr.s + i * 40 + 4), b.readFloatLE(arr.s + i * 40 + 12)]);
        const shape = dp(raw.map((q) => [rd(q[0]), rd(q[1])]), 0.4);
        lanes.push([rd(raw[0][0]), rd(raw[0][1]), rd(raw[n - 1][0]), rd(raw[n - 1][1]), rd(b.readFloatLE(o)), [].concat.apply([], shape)]);
      }
      continue;
    }
    if (el.fn !== 1 || el.wt !== 2) continue;
    let type = 0, pts = null;
    for (const f of R.fields(el.s, el.e)) {
      if (f.fn === 1 && f.wt === 2) for (const g of R.fields(f.s, f.e)) if (g.fn === 2 && g.wt === 0) type = g.v;
      if (f.fn === 2 && f.wt === 2) {
        const arr = R.fields(f.s, f.e).find((g) => g.fn === 1 && g.wt === 2); if (!arr) continue;
        const n = Math.floor((arr.e - arr.s) / 40), raw = [];
        for (let i = 0; i < n; i++) { const o = arr.s + i * 40; raw.push([b.readFloatLE(o + 4), b.readFloatLE(o + 12)]); }
        pts = simplify(raw);
      }
    }
    if (pts && pts.length > 1) roads.push({ type, pts });
  }
  return { roads, lanes };
}
// Bruecken: Stellen, an denen sich zwei Strassen von oben gesehen kreuzen, aber mehr als 4 m Hoehe trennt.
// Ergebnis [[x, z, ux, uz], ...]: Kreuzungspunkt und Richtung der oberen Strasse (fuer das Zeichnen der Bruecke obenauf)
function findBridges(b) {
  const R = reader(b), segs = [];
  let ri = 0;
  for (const el of R.fields(0, b.length)) {
    if (el.fn !== 1 || el.wt !== 2) continue; ri++;
    for (const f of R.fields(el.s, el.e)) if (f.fn === 2 && f.wt === 2) {
      const arr = R.fields(f.s, f.e).find((g) => g.fn === 1 && g.wt === 2); if (!arr) continue;
      const n = Math.floor((arr.e - arr.s) / 40); let last = null;
      for (let i = 0; i < n; i += 3) { const o = arr.s + i * 40, q = [b.readFloatLE(o + 4), b.readFloatLE(o + 8), b.readFloatLE(o + 12)]; if (last) segs.push([ri, last, q]); last = q; }
    }
  }
  const C = 50, G = new Map(), key = (s) => Math.floor((s[1][0] + s[2][0]) / 2 / C) + "," + Math.floor((s[1][2] + s[2][2]) / 2 / C);
  segs.forEach((s, k) => { const kk = key(s); (G.get(kk) || G.set(kk, []).get(kk)).push(k); });
  const out = [];
  segs.forEach((s, k) => {
    const [kx, kz] = key(s).split(",").map(Number);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = G.get((kx + i) + "," + (kz + j)); if (a) for (const q of a) {
      if (q <= k) continue; const o = segs[q]; if (o[0] === s[0]) continue;
      const A = s[1], B = s[2], P = o[1], Q = o[2], rx = B[0] - A[0], rz = B[2] - A[2], sx = Q[0] - P[0], sz = Q[2] - P[2], den = rx * sz - rz * sx;
      if (Math.abs(den) < 1e-9) continue;
      const t = ((P[0] - A[0]) * sz - (P[2] - A[2]) * sx) / den, u = ((P[0] - A[0]) * rz - (P[2] - A[2]) * rx) / den;
      if (t < 0 || t > 1 || u < 0 || u > 1) continue;
      const y1 = A[1] + (B[1] - A[1]) * t, y2 = P[1] + (Q[1] - P[1]) * u; if (Math.abs(y1 - y2) <= 4) continue;
      const x = A[0] + rx * t, z = A[2] + rz * t, ux = y1 > y2 ? rx : sx, uz = y1 > y2 ? rz : sz, L = Math.hypot(ux, uz) || 1;
      if (!out.some((c) => Math.hypot(c[0] - x, c[1] - z) < 30)) out.push([Math.round(x * 10) / 10, Math.round(z * 10) / 10, Math.round(ux / L * 1000) / 1000, Math.round(uz / L * 1000) / 1000]);
    } }
  });
  return out;
}
// alle ~8 m einen Punkt, in Kurven dichter (Richtungsaenderung > 6 Grad), Enden immer
function simplify(raw) {
  const out = [raw[0]]; let last = raw[0], lastDir = null;
  for (let i = 1; i < raw.length - 1; i++) {
    const q = raw[i], d = Math.hypot(q[0] - last[0], q[1] - last[1]);
    if (d < 2) continue;
    const dir = Math.atan2(q[0] - last[0], q[1] - last[1]);
    let turn = lastDir == null ? 0 : Math.abs(dir - lastDir); if (turn > Math.PI) turn = 2 * Math.PI - turn;
    if (d >= 8 || turn > 0.1) { out.push(q); lastDir = dir; last = q; }
  }
  out.push(raw[raw.length - 1]);
  return out.map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10]);
}

// Ziele aus der POI-Szene: Feld 2 = Objekt (1 = Name, 4.1 = Position)
const UML = { nurburg: "Nürburg", mullenbach: "Müllenbach", brunnchen: "Brünnchen", bundesstrase: "Bundesstraße", willhelm: "Wilhelm", rign: "Ring", ost: "Ost", westen: "West",
  gp: "GP", bmw: "BMW", rsr: "RSR", am: "am", an: "an", der: "der", zur: "zur", bei: "bei", mammamia: "Mamma Mia", nurblife: "Nürblife", ringspeed: "Ringspeed" };
function words(s) { return s.split("_").map((w) => UML[w] || (w.charAt(0).toUpperCase() + w.slice(1))).join(" "); }
const CAT = { gas: "Tankstelle", meet: "Treffpunkt", garage: "Garage", landmark: "Sehenswürdigkeit", restaurant: "Restaurant", hotel: "Hotel", statue: "Statue", label: "Ort" };
const TOWNS = ["adenau", "nurburg", "mullenbach", "barweiler", "wimbach", "wirft", "honerath", "kottenborn", "wiesemscheid", "quiddelbach", "herschbroich", "welcherath", "drees", "meuspath"];
function poiName(id) {
  let m;
  if ((m = /^label_(.+)$/.exec(id))) return { cat: "label", name: words(m[1]) };
  if (!(m = /^poi_([a-z]+)_(.+)$/.exec(id)) || !CAT[m[1]]) return null;
  const cat = m[1], rest = m[2];
  if (cat === "gas" || cat === "meet") return { cat, name: CAT[cat] + " " + words(rest) };
  const tw = TOWNS.find((t) => rest.startsWith(t + "_"));
  if (cat === "garage") {
    const special = { test_track: "Teststrecke", touristenfahrten: "Touristenfahrten", gp_paddocks: "GP-Fahrerlager", historic_paddocks: "Historisches Fahrerlager" };
    if (special[rest]) return { cat, name: "Garage " + special[rest] };
    return { cat, name: "Garage " + (tw ? words(rest.slice(tw.length + 1)) + " (" + words(tw) + ")" : words(rest)) };
  }
  const FIX = { kaiser_willhelm_turm: "Kaiser-Wilhelm-Turm", nurburg_castle: "Burg Nürburg", honerath_scenic_point: "Aussichtspunkt Honerath",
    brunnchen_corner: "Brünnchen", schwalbenschwanz_corner: "Schwalbenschwanz", nurburg_ticketverkauf: "Ticketverkauf Nürburgring",
    nurburg_kartbahn: "Kartbahn Nürburgring", nurburg_manuel_statue: "Manuel-Statue (Nürburg)", adenau_silver_arrow: "Silberpfeil-Statue (Adenau)",
    adenau_addene_jong: "Addene-Jong-Statue (Adenau)", adenau_parken_bei: "Parkplatz (Adenau)", meuspath_jaguar_test_centre: "Jaguar Testcenter (Meuspath)",
    adenau_rign_inn: "Ring Inn (Adenau)", nurburg_motosport_hotel: "Motorsport Hotel (Nürburg)", drees_ferienpark: "Ferienpark Drees",
    adenau_27ventisette: "27 Ventisette (Adenau)", meuspath_tyre_trade_center: "Tyre Trade Center (Meuspath)", nurburg_rent_4_ring: "Rent4Ring (Nürburg)",
    quiddelbach_motor_milk: "Motor Milk (Quiddelbach)", nurburg_zur_nurburg: "Zur Nürburg (Nürburg)", nurburg_simracing_bar: "Simracing-Bar (Nürburg)" };
  if (FIX[rest]) return { cat, name: FIX[rest] };
  return { cat, name: tw ? words(rest.slice(tw.length + 1)) + " (" + words(tw) + ")" : words(rest) };
}
// --- Verkehrsschilder (Tempolimits) ---
// content\tracks\eifel\road_signs.scene: Schilder als Objekte (Feld 2), Position 4.1, Modellpfad in Feld 50
// (...\road_signs\type_1\274_70\208.mesh = Zeichen 274 Tempo 70). Die Szene steckt in eifel.scene als Container mit
// eigener Position (dort steht auch der Pfad road_signs.scene); Ortsschilder (type_9\<ort>) stehen direkt in eifel.scene.
// "275-50" ist im Spiel ein rot-weisses Tempo-50-Schild (Textur geprueft), keine Mindestgeschwindigkeit.
function sceneWalk(b, cb) {
  const varint = (p) => { let x = 0, m = 1, c; do { c = b[p++]; x += (c & 0x7f) * m; m *= 128; } while (c & 0x80); return [x, p]; };
  const fields = (st, e) => { const out = []; let p = st; while (p < e) { let t; [t, p] = varint(p); const wt = t & 7, fn = Math.floor(t / 8);
    if (wt === 2) { let L; [L, p] = varint(p); if (p + L > e) return out; out.push({ fn, wt, s: p, e: p + L }); p += L; }
    else if (wt === 0) { let v; [v, p] = varint(p); out.push({ fn, wt, v }); } else if (wt === 5) { out.push({ fn, wt, f: b.readFloatLE(p) }); p += 4; } else if (wt === 1) p += 8; else return out; } return out; };
  const vec = (q) => { const v = [0, 0, 0]; for (const x of fields(q.s, q.e)) if (x.wt === 5 && x.fn >= 1 && x.fn <= 3) v[x.fn - 1] = x.f; return v; };
  const walk = (q, par, pyaw) => {
    let pos = null, yaw = 0, ref = "", kids = [];
    for (const x of fields(q.s, q.e)) {
      if (x.fn === 4 && x.wt === 2) for (const y of fields(x.s, x.e)) { if (y.fn === 1 && y.wt === 2) pos = vec(y); if (y.fn === 2 && y.wt === 2) yaw = vec(y)[1]; }
      if (x.fn === 50 && x.wt === 2) ref = b.toString("latin1", x.s, x.e);
      if (x.fn === 2 && x.wt === 2) kids.push(x);
    }
    const wp = pos ? [par[0] + pos[0], par[1] + pos[1], par[2] + pos[2]] : par, wy = (pyaw || 0) + yaw;
    if (ref) cb(ref, wp, wy);
    for (const k of kids) walk(k, wp, wy);
  };
  for (const x of fields(0, b.length)) if (x.fn === 2 && x.wt === 2) walk(x, [0, 0, 0], 0);
}
function signKind(ref) {
  let m;
  if ((m = /road_signs\\type_1\\27[45][-_](\d+)\\/.exec(ref))) return ["L", +m[1]];
  if (/road_signs\\type_1\\(278[-_]\d+|282)\\/.test(ref)) return ["E", 0];
  if (/road_signs\\type_9\\/.test(ref)) return ["T", 0];
  return null;
}
// -> [[x, z, Art, Wert], ...]
function parseSigns(eifel, rs) {
  const out = []; let off = null;
  if (eifel) sceneWalk(eifel, (ref, p) => { if (!off && ref.indexOf("\\road_signs.scene") >= 0) off = p; const k = signKind(ref); if (k && k[0] === "T") out.push([p[0], p[2], "T", 0]); });
  // Drehung (Grad) des Schildes: es gilt fuer Fahrer in Richtung (-sin, -cos) (geprueft: 146 von 156 Schildern passen zur Strassenseite,
  // die uebrigen standen Ruecken an Ruecken oder weit abseits, dort lag die Seitenregel falsch)
  if (rs) { const o = off || [793.1, 0, 6107.9]; sceneWalk(rs, (ref, p, yaw) => { const k = signKind(ref); if (k) out.push([o[0] + p[0], o[2] + p[2], k[0], k[1], yaw]); }); }
  return out.map((q) => [Math.round(q[0] * 10) / 10, Math.round(q[1] * 10) / 10, q[2], q[3]].concat(q[4] != null ? [Math.round(q[4] * 10) / 10] : []));
}
function parsePois(b) {
  const R = reader(b), out = [];
  for (const el of R.fields(0, b.length)) {
    if (el.fn !== 2 || el.wt !== 2) continue;
    let id = "", pos = null;
    for (const f of R.fields(el.s, el.e)) {
      if (f.fn === 1 && f.wt === 2) id = b.slice(f.s, f.e).toString("latin1");
      if (f.fn === 4 && f.wt === 2) { const t = R.fields(f.s, f.e).find((g) => g.fn === 1 && g.wt === 2); if (t) { pos = [0, 0, 0]; for (const g of R.fields(t.s, t.e)) if (g.wt === 5) pos[g.fn - 1] = g.f; } }
    }
    const nm = poiName(id);
    if (nm && pos) out.push({ id, cat: nm.cat, name: nm.name, x: Math.round(pos[0] * 10) / 10, z: Math.round(pos[2] * 10) / 10 });
  }
  return out;
}

// Linie vereinfachen (Douglas-Peucker), damit das Display wenige Teilstuecke zeichnen muss
function dp(p, tol) {
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const st = [[0, p.length - 1]];
  while (st.length) {
    const [a, b] = st.pop(); let md = 0, mi = -1;
    const ax = p[a][0], az = p[a][1], bx = p[b][0], bz = p[b][1], L = Math.hypot(bx - ax, bz - az) || 1;
    for (let i = a + 1; i < b; i++) { const d = Math.abs((bx - ax) * (az - p[i][1]) - (ax - p[i][0]) * (bz - az)) / L; if (d > md) { md = d; mi = i; } }
    if (md > tol) { keep[mi] = 1; st.push([a, mi], [mi, b]); }
  }
  return p.filter((_, i) => keep[i]);
}
// Das Spiel hat je Fahrtrichtung eine Linie. Fuers Zeichnen: Linienpaare (parallel, < 7 m Abstand) zu einer Mittellinie
// zusammenfassen; Linien ohne Partner (Einbahn, Auffahrt) bleiben wie sie sind.
function centerlines(roads) {
  const C = 10, grid = new Map();
  roads.forEach((r, ri) => r.pts.forEach((q, i) => { const k = Math.floor(q[0] / C) + "," + Math.floor(q[1] / C); (grid.get(k) || grid.set(k, []).get(k)).push([ri, i]); }));
  function near(q, ri, other) { // naechster Punkt einer anderen (bzw. der Partner-)Linie
    let best = null, bd = 7; const gx = Math.floor(q[0] / C), gz = Math.floor(q[1] / C);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = grid.get((gx + i) + "," + (gz + j)); if (a) for (const [rj, pj] of a) { if (rj === ri || (other != null && rj !== other)) continue; const p = roads[rj].pts[pj]; const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; best = [rj, pj, p]; } } }
    return best;
  }
  const partner = roads.map((r, ri) => {
    const cnt = {}; for (const q of r.pts) { const n = near(q, ri); if (n) cnt[n[0]] = (cnt[n[0]] || 0) + 1; }
    let b = -1, bc = 0; for (const k in cnt) if (cnt[k] > bc) { bc = cnt[k]; b = +k; }
    return bc >= r.pts.length * 0.7 ? b : -1;
  });
  const out = [], used = new Uint8Array(roads.length);
  roads.forEach((r, ri) => {
    if (used[ri]) return;
    const pj = partner[ri];
    if (pj >= 0 && partner[pj] === ri && !used[pj]) {
      used[ri] = used[pj] = 1;
      const pts = r.pts.map((q) => { const n = near(q, ri, pj); return n ? [(q[0] + n[2][0]) / 2, (q[1] + n[2][1]) / 2] : q; });
      out.push({ type: r.type, pts, both: true });
    } else { used[ri] = 1; out.push({ type: r.type, pts: r.pts }); }
  });
  return out;
}
// --- Routing-Netz: Knoten = Strassenpunkte, Kanten entlang der Strasse (beide Richtungen) und an Strassenenden
// zur naechsten Strasse in bis zu 8 m (Kreuzungen haben im Verkehrsnetz kleine Luecken) ---
function buildGraph(roads, lanes) {
  const X = [], Z = [], adj = [], roadOf = [];
  roads.forEach((r, ri) => {
    const base = X.length;
    r.pts.forEach((q, i) => { X.push(q[0]); Z.push(q[1]); adj.push([]); roadOf.push(ri); if (i) link(base + i - 1, base + i); });
    r.base = base;
  });
  function link(a, b2) { const d = Math.hypot(X[a] - X[b2], Z[a] - Z[b2]); adj[a].push(b2, d); adj[b2].push(a, d); }
  const C = 20, grid = new Map();
  for (let i = 0; i < X.length; i++) { const k = Math.floor(X[i] / C) + "," + Math.floor(Z[i] / C); (grid.get(k) || grid.set(k, []).get(k)).push(i); }
  function nearest(x, z, R, skipRoad) {
    let best = -1, bd = R; const gx = Math.floor(x / C), gz = Math.floor(z / C), n = Math.ceil(R / C);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const a = grid.get((gx + i) + "," + (gz + j)); if (a) for (const k of a) { if (roadOf[k] === skipRoad) continue; const d = Math.hypot(X[k] - x, Z[k] - z); if (d < bd) { bd = d; best = k; } } }
    return best;
  }
  roads.forEach((r, ri) => {
    // je Nachbarstrasse im Umkreis von 15 m den naechsten Punkt verbinden (Kreuzungen, Einmuendungen)
    for (const i of [r.base, r.base + r.pts.length - 1]) {
      const best = new Map(), gx = Math.floor(X[i] / C), gz = Math.floor(Z[i] / C);
      for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const arr = grid.get((gx + u) + "," + (gz + v)); if (arr) for (const k of arr) { const rr = roadOf[k]; if (rr === ri) continue; const d = Math.hypot(X[k] - X[i], Z[k] - Z[i]); if (d < 15 && (!best.has(rr) || d < best.get(rr)[1])) best.set(rr, [k, d]); } }
      for (const [, kd] of best) link(i, kd[0]);
    }
  });
  // Fahrspuren als Verbindungen (Kreuzungen): naechster Strassenpunkt an Anfang und Ende
  for (const l of lanes) {
    const a = nearest(l[0], l[1], 10, -1), b2 = nearest(l[2], l[3], 10, -1);
    if (a >= 0 && b2 >= 0 && a !== b2) { const d = Math.max(l[4], Math.hypot(X[a] - X[b2], Z[a] - Z[b2])); adj[a].push(b2, d); adj[b2].push(a, d); }
  }
  // Strassenenden ohne Anschluss (im Verkehrsnetz fehlen manche Kreuzungsstuecke): bis 45 m zur naechsten anderen Strasse ueberbruecken
  const GAP = 45;
  roads.forEach((r, ri) => {
    for (const i of [r.base, r.base + r.pts.length - 1]) {
      if (adj[i].length / 2 > 1) continue;
      let best = -1, bd = GAP; const gx = Math.floor(X[i] / C), gz = Math.floor(Z[i] / C);
      for (let u = -3; u <= 3; u++) for (let v = -3; v <= 3; v++) { const arr = grid.get((gx + u) + "," + (gz + v)); if (arr) for (const k of arr) { if (roadOf[k] === ri) continue; const d = Math.hypot(X[k] - X[i], Z[k] - Z[i]); if (d < bd) { bd = d; best = k; } } }
      if (best >= 0) link(i, best);
    }
  });
  // Zusammenhangskomponenten, damit Start und Ziel im selben Netzteil gesucht werden
  const comp = new Int32Array(X.length).fill(-1); let nc = 0;
  for (let s0 = 0; s0 < X.length; s0++) { if (comp[s0] >= 0) continue; const st = [s0]; comp[s0] = nc; while (st.length) { const u = st.pop(), a = adj[u]; for (let k = 0; k < a.length; k += 2) if (comp[a[k]] < 0) { comp[a[k]] = nc; st.push(a[k]); } } nc++; }
  const csize = new Int32Array(nc); for (let i = 0; i < X.length; i++) csize[comp[i]]++;
  function nearestIn(x, z, R, c) {
    let best = -1, bd = R; const gx = Math.floor(x / C), gz = Math.floor(z / C), n = Math.ceil(R / C);
    for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const a = grid.get((gx + i) + "," + (gz + j)); if (a) for (const k of a) { if (c >= 0 && comp[k] !== c) continue; const d = Math.hypot(X[k] - x, Z[k] - z); if (d < bd) { bd = d; best = k; } } }
    return best;
  }
  // Start: naechster Punkt; liegt er in einem Kleinstteil (Parkplatz, Stichweg), den naechsten im groesseren Netz nehmen
  function start(x, z, hx, hz) {
    let a = nearestIn(x, z, 300, -1); if (a < 0) return -1;
    // Mit Fahrtrichtung: unter den Punkten bis 25 m den nehmen, dessen Strasse in Fahrtrichtung verlaeuft
    // (an Bruecken und Unterfuehrungen sonst evtl. die Strasse oben/unten; Strecke + 30 m Strafe fuer quer)
    if (hx || hz) { let best = -1, bs = 1e9; const gx = Math.floor(x / C), gz = Math.floor(z / C);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) { const arr = grid.get((gx + i) + "," + (gz + j)); if (arr) for (const k of arr) {
        const d = Math.hypot(X[k] - x, Z[k] - z); if (d > 25 || csize[comp[k]] < 500) continue;
        let al = 0; const A = adj[k]; for (let m = 0; m < A.length; m += 2) { const v = A[m], dx = X[v] - X[k], dz = Z[v] - Z[k], L = Math.hypot(dx, dz); if (L > 0.5) al = Math.max(al, Math.abs(dx * hx + dz * hz) / L); }
        const sc = d + (al > 0.8 ? 0 : 30); if (sc < bs) { bs = sc; best = k; } } }
      if (best >= 0) return best; }
    if (csize[comp[a]] < 500) { let best = -1, bd = 60; const gx = Math.floor(x / C), gz = Math.floor(z / C);
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const arr = grid.get((gx + i) + "," + (gz + j)); if (arr) for (const k of arr) { if (csize[comp[k]] < 500) continue; const d = Math.hypot(X[k] - x, Z[k] - z); if (d < bd) { bd = d; best = k; } } }
      if (best >= 0) a = best; }
    return a;
  }
  return { X, Z, adj, comp, nearest: (x, z, R) => nearest(x, z, R || 200, -1), nearestIn, start, grid, C };
}
// A* mit einfacher binaerer Halde
function route(g, from, to) {
  const n = g.X.length, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
  const heap = [], hd = (i) => Math.hypot(g.X[i] - g.X[to], g.Z[i] - g.Z[to]);
  function push(i, f) { heap.push([f, i]); let c = heap.length - 1; while (c) { const p = (c - 1) >> 1; if (heap[p][0] <= heap[c][0]) break; [heap[p], heap[c]] = [heap[c], heap[p]]; c = p; } }
  function pop() { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let c = 0; for (;;) { let l = 2 * c + 1, r = l + 1, m = c; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === c) break; [heap[m], heap[c]] = [heap[c], heap[m]]; c = m; } } return top; }
  dist[from] = 0; push(from, hd(from));
  while (heap.length) {
    const [, u] = pop(); if (done[u]) continue; done[u] = 1; if (u === to) break;
    const a = g.adj[u];
    for (let k = 0; k < a.length; k += 2) { const v = a[k], nd = dist[u] + a[k + 1]; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; push(v, nd + hd(v)); } }
  }
  if (!isFinite(dist[to])) return null;
  const pts = []; for (let i = to; i >= 0; i = prev[i]) pts.push(i);
  pts.reverse();
  return { nodes: pts, dist: dist[to] };
}

class GameMap {
  // Paketdatei fuer die Kartenkacheln offen halten (nur lesen); Verzeichnis nur mit den Kachel-Eintraegen
  pkg() {
    if (this._pkg !== undefined) return this._pkg;
    this._pkg = null;
    let fd = null;
    try {
      const dir = findGame(); if (!dir) return null;
      const f = path.join(dir, "content.kspkg"), st = fs.statSync(f); fd = fs.openSync(f, "r"); // nur lesen
      const all = readToc(fd, st.size); if (!all) { fs.closeSync(fd); return null; }
      const toc = new Map(); for (const [k, v] of all) if (k.startsWith("content\\tracks\\eifel\\generated\\chart\\")) toc.set(k, v);
      const fd0 = fd; this._pkg = { stamp: st.size + "_" + Math.round(st.mtimeMs), fd: fd0, extract: (p) => extract(fd0, toc, p) };
      console.log("[kacheln] " + toc.size + " Kartenkacheln im Spiel gefunden");
    } catch (e) { console.log("[kacheln] " + e.message); if (fd != null && !this._pkg) try { fs.closeSync(fd); } catch (e2) {} }
    return this._pkg;
  }
  // nach einem Spiel-Update: Paket neu oeffnen (alte Datei schliessen)
  closePkg() {
    if (this._pkg && this._pkg.fd != null) try { fs.closeSync(this._pkg.fd); } catch (e) {}
    this._pkg = undefined;
  }
  constructor() { this.ready = false; this.roads = []; this.pois = []; this.graph = null; this.error = ""; }
  load() {
    try {
      const dir = findGame();
      if (!dir) { this.error = "Spielordner nicht gefunden"; console.log("[spielkarte] " + this.error); return; }
      const pkg = path.join(dir, "content.kspkg"), st = fs.statSync(pkg), stamp = VERSION + ":" + st.size + ":" + Math.round(st.mtimeMs);
      let data = null, old = null;
      try { const c = JSON.parse(fs.readFileSync(CACHE, "utf8")); old = c; if (c.stamp === stamp) data = c; } catch (e) {}
      // Spielupdate: content.kspkg hat sich geaendert -> neu lesen. Klappt das nicht (neues Format), die letzte gute
      // Karte weiter nutzen statt gar keiner (this.stale), und das deutlich melden.
      if (!data) try {
        const t0 = Date.now(), fd = fs.openSync(pkg, "r");
        try {
          const toc = readToc(fd, st.size);
          if (!toc) throw new Error("Inhaltsverzeichnis nicht erkannt (neues Spielformat?)");
          const rc = extract(fd, toc, "content\\tracks\\eifel\\traffic.roadcache");
          if (!rc) throw new Error("traffic.roadcache fehlt");
          const pr = parseRoads(rc), roads = pr.roads;
          let pois = [];
          for (const p of ["content\\tracks\\eifel\\containers\\gameplay_content\\area_1\\area_1_poi\\area_1_poi.scene",
            "content\\tracks\\eifel\\containers\\gameplay_content\\area_2\\area_2_poi\\area_2_poi.scene"]) {
            const b = extract(fd, toc, p); if (b) pois = pois.concat(parsePois(b));
          }
          let signs = [];
          try { signs = parseSigns(extract(fd, toc, "content\\tracks\\eifel\\eifel.scene"), extract(fd, toc, "content\\tracks\\eifel\\road_signs.scene")); } catch (e) { console.log("[spielkarte] Schilder: " + e.message); }
          let bridges = [];
          try { bridges = findBridges(rc); } catch (e) { console.log("[spielkarte] Bruecken: " + e.message); }
          data = { stamp, roads: roads.map((r) => ({ t: r.type, p: [].concat.apply([], r.pts) })), lanes: pr.lanes, pois, signs, bridges };
          fs.mkdirSync(path.dirname(CACHE), { recursive: true });
          require("./datadir").writeAtomic(CACHE, JSON.stringify(data));
          console.log(`[spielkarte] aus den Spieldateien gebaut: ${roads.length} Strassen, ${pois.length} Ziele (${Date.now() - t0} ms)`);
        } finally { fs.closeSync(fd); }
      } catch (e) {
        if (!(old && old.roads && old.roads.length && old.pois)) throw e;
        data = old; this.stale = true;
        console.log("[spielkarte] Spieldaten nach Update nicht lesbar (" + e.message + ") – nutze die letzte gute Karte. Bitte CorsaPlay aktualisieren.");
      }
      // Plausibel? (Update mit anderem Inhalt: zu wenige Strassen/Ziele)
      if (data.roads.length < 200 || data.pois.length < 10) console.log("[spielkarte] WARNUNG: ungewoehnlich wenige Strassen/Ziele (" + data.roads.length + "/" + data.pois.length + ") – Spieldaten geaendert?");
      if (!data.signs || !data.signs.length) console.log("[spielkarte] WARNUNG: keine Verkehrsschilder gefunden – Tempolimits aus");
      this.roads = data.roads.map((r) => { const pts = []; for (let i = 0; i < r.p.length; i += 2) pts.push([r.p[i], r.p[i + 1]]); return { type: r.t, pts }; });
      this.pois = data.pois;
      this.signsRaw = data.signs || [];
      this.overpasses = data.bridges || [];
      this.droads = centerlines(this.roads).map((r) => ({ type: r.both ? 2 : 1, pts: dp(r.pts, 1.0) }));
      // Kreuzungsverbindungen zeichnen, wenn beide Enden an einer Strasse liegen (sonst gehoeren sie zu Wegen ohne Verkehr)
      const RG = new Map(), RC = 10;
      for (const r of this.roads) for (const q of r.pts) { const kk = Math.floor(q[0] / RC) + "," + Math.floor(q[1] / RC); (RG.get(kk) || RG.set(kk, []).get(kk)).push(q); }
      const roadDist = (x, z) => { let bd = 99; const gx = Math.floor(x / RC), gz = Math.floor(z / RC); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = RG.get((gx + i) + "," + (gz + j)); if (a) for (const q of a) { const d = Math.hypot(q[0] - x, q[1] - z); if (d < bd) bd = d; } } return bd; };
      const nearRoad = (x, z) => { const gx = Math.floor(x / RC), gz = Math.floor(z / RC); for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) { const a = RG.get((gx + i) + "," + (gz + j)); if (a) for (const q of a) if (Math.hypot(q[0] - x, q[1] - z) < 9) return true; } return false; };
      let nj = 0; const jl = [];
      for (const l of data.lanes || []) {
        if (!l[5] || l[5].length < 4 || !nearRoad(l[0], l[1]) || !nearRoad(l[2], l[3])) continue;
        const pts = []; for (let i = 0; i < l[5].length; i += 2) pts.push([l[5][i], l[5][i + 1]]);
        // Spurwechsel neben der Strasse (liegt ganz im Strassenband) bringt nichts und macht Beulen: weglassen.
        // Strassenpunkte liegen bis ~8 m auseinander, deshalb auch Zwischenpunkte pruefen.
        let far = 0;
        for (let i = 1; i < pts.length; i++) for (let f = 0; f <= 1; f += 0.25) { const x = pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, z = pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f; const d = roadDist(x, z); if (d > far) far = d; }
        if (far < 6.5) continue;
        jl.push(pts); nj++;
      }
      // Verbindungen mit (fast) gleichem Anfang und Ende zusammenfassen: das Spiel legt je Spur eine eigene Linie
      const groups = [];
      for (const p of jl) {
        const a = p[0], b = p[p.length - 1];
        let gF = null;
        for (const gq of groups) {
          const A = gq.a, B = gq.b;
          if ((Math.hypot(a[0] - A[0], a[1] - A[1]) < 7 && Math.hypot(b[0] - B[0], b[1] - B[1]) < 7) || (Math.hypot(a[0] - B[0], a[1] - B[1]) < 7 && Math.hypot(b[0] - A[0], b[1] - A[1]) < 7)) { gF = gq; break; }
        }
        if (gF) gF.m.push(p); else groups.push({ a, b, m: [p] });
      }
      for (const gq of groups) {
        // Mittelwert der Enden, dann das Mitglied nehmen, das am naechsten dran liegt, und auf die Mitte schieben
        const ends = gq.m.map((p) => { const A = p[0], B = p[p.length - 1]; return Math.hypot(A[0] - gq.a[0], A[1] - gq.a[1]) < 7 ? [A, B] : [B, A]; });
        const ma = [0, 0], mb = [0, 0]; ends.forEach((e) => { ma[0] += e[0][0]; ma[1] += e[0][1]; mb[0] += e[1][0]; mb[1] += e[1][1]; });
        ma[0] /= ends.length; ma[1] /= ends.length; mb[0] /= ends.length; mb[1] /= ends.length;
        let bi = 0, bd = 1e9; ends.forEach((e, i) => { const d = Math.hypot(e[0][0] - ma[0], e[0][1] - ma[1]) + Math.hypot(e[1][0] - mb[0], e[1][1] - mb[1]); if (d < bd) { bd = d; bi = i; } });
        let p = gq.m[bi]; if (ends[bi][0] !== p[0]) p = p.slice().reverse();
        const n = p.length - 1, da = [ma[0] - p[0][0], ma[1] - p[0][1]], db = [mb[0] - p[n][0], mb[1] - p[n][1]];
        this.droads.push({ type: 0, pts: p.map((q, i) => { const f = n ? i / n : 0; return [Math.round((q[0] + da[0] * (1 - f) + db[0] * f) * 10) / 10, Math.round((q[1] + da[1] * (1 - f) + db[1] * f) * 10) / 10]; }) });
      }
      nj = groups.length;
      // Reststuecke unter 4 m (einzelne Punkte) weglassen
      const len = (p) => { let a = 0; for (let i = 1; i < p.length; i++) a += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return a; };
      this.droads = this.droads.filter((d) => len(d.pts) >= 4);
      // offene Enden: liegt in 4 m keine andere Linie, mit der naechsten Linie in bis zu 25 m verbinden
      const DG = new Map();
      this.droads.forEach((d, di) => d.pts.forEach((q) => { const kk = Math.floor(q[0] / RC) + "," + Math.floor(q[1] / RC); (DG.get(kk) || DG.set(kk, []).get(kk)).push([di, q]); }));
      const nearestOther = (q, di, R) => { let best = null, bd = R; const gx = Math.floor(q[0] / RC), gz = Math.floor(q[1] / RC), n = Math.ceil(R / RC);
        for (let i = -n; i <= n; i++) for (let j = -n; j <= n; j++) { const a = DG.get((gx + i) + "," + (gz + j)); if (a) for (const [dj, p] of a) { if (dj === di) continue; const d = Math.hypot(p[0] - q[0], p[1] - q[1]); if (d < bd) { bd = d; best = p; } } }
        return [best, bd]; };
      const bridges = [];
      // bis 12 m in jede Richtung, bis 40 m nur nach vorn, bis 55 m nur fast geradeaus (Strasse geht hinter der Kreuzung weiter); bis 40 m nur ungefaehr geradeaus weiter (Winkel zur Fahrtrichtung unter 70 Grad, z. B. Einmuendung)
      const ahead = (q, dir, di) => { let best = null, bd = 56; const gx = Math.floor(q[0] / RC), gz = Math.floor(q[1] / RC);
        for (let i = -6; i <= 6; i++) for (let j = -6; j <= 6; j++) { const a = DG.get((gx + i) + "," + (gz + j)); if (a) for (const [dj, p] of a) { if (dj === di) continue; const dx = p[0] - q[0], dz = p[1] - q[1], d = Math.hypot(dx, dz); if (d >= bd || d < 0.1) continue; const cs = (dx * dir[0] + dz * dir[1]) / d; if (d > 12 && cs < 0.3) continue; if (d > 40 && cs < 0.92) continue; bd = d; best = p; } }
        return best; };
      this.droads.forEach((d, di) => { if (d.type === 0) return; const P = d.pts, n = P.length - 1;
        [[P[0], P[1]], [P[n], P[n - 1]]].forEach(([q, prev]) => { if (nearestOther(q, di, 4)[0]) return; const L = Math.hypot(q[0] - prev[0], q[1] - prev[1]) || 1;
          const p = ahead(q, [(q[0] - prev[0]) / L, (q[1] - prev[1]) / L], di); if (p) bridges.push({ type: 0, pts: [q, p] }); }); });
      this.droads = this.droads.concat(bridges);
      this.bridges = bridges.length;
      this.junctions = nj;
      this.graph = buildGraph(this.roads, data.lanes || []);
      this.rbs = this.findRoundabouts();
      this.prepSigns();
      this.ready = true;
      console.log(`[spielkarte] bereit: ${this.roads.length} Strassen, ${this.rbs.length} Kreisverkehre, ${this.junctions} Kreuzungsstuecke, ${this.bridges} Lueckenschluesse, ${this.graph.X.length} Knoten, ${this.pois.length} Ziele`);
    } catch (e) { this.error = e.message; console.log("[spielkarte] " + e.message); }
  }
  // Strassen rund um (x, z): Liste [typ, x0, z0, x1, z1, ...] relativ gerundet
  near(x, z, R) {
    const out = [];
    for (const r of this.droads) {
      let cur = null;
      for (const q of r.pts) {
        const inside = Math.abs(q[0] - x) < R && Math.abs(q[1] - z) < R;
        if (inside) { if (!cur) { cur = [r.type]; out.push(cur); } cur.push(q[0], q[1]); }
        else cur = null;
      }
    }
    return out.filter((s) => s.length >= 5);
  }
  // Richtung je Schild: naechste Strasse (Mittellinie) bis 30 m; das Schild gilt fuer die Fahrtrichtung, in der es rechts
  // steht (Deutschland). Kreuzprodukt in (x, z) > 0 = rechts (siehe turns()).
  prepSigns() {
    const C = 25, G = new Map(), segs = [];
    for (const r of this.droads) for (let i = 1; i < r.pts.length; i++) {
      const a = r.pts[i - 1], b = r.pts[i], k = segs.length; segs.push([a[0], a[1], b[0], b[1]]);
      const kx = Math.floor((a[0] + b[0]) / 2 / C), kz = Math.floor((a[1] + b[1]) / 2 / C), key = kx + "," + kz; (G.get(key) || G.set(key, []).get(key)).push(k);
    }
    this.signs = []; let moved = 0;
    for (const q of this.signsRaw) {
      // naechste Strasse bis 30 m; sonst (Schild weit abseits, z. B. an einer Einmuendung) bis 70 m und das Schild
      // dann auf die Strasse setzen, damit man beim Vorbeifahren nah genug daran ist
      let best = null, bd = 70; const gx = Math.floor(q[0] / C), gz = Math.floor(q[1] / C);
      for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) { const a = G.get((gx + i) + "," + (gz + j)); if (a) for (const k of a) {
        const [x0, z0, x1, z1] = segs[k], dx = x1 - x0, dz = z1 - z0, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((q[0] - x0) * dx + (q[1] - z0) * dz) / L2));
        const d = Math.hypot(x0 + dx * t - q[0], z0 + dz * t - q[1]); if (d < bd) { bd = d; best = [dx, dz, x0 + dx * t, z0 + dz * t]; } } }
      if (!best) continue;
      const L = Math.hypot(best[0], best[1]) || 1; let ux = best[0] / L, uz = best[1] / L;
      if (ux * (q[1] - best[3]) - uz * (q[0] - best[2]) < 0) { ux = -ux; uz = -uz; } // Schild links von u -> Gegenrichtung
      // Richtung besser aus der Drehung des Schildes (wenn sie eindeutig laengs zur Strasse steht)
      if (q[4] != null) { const a = q[4] * Math.PI / 180, d = -Math.sin(a) * ux - Math.cos(a) * uz; if (d < -0.5) { ux = -ux; uz = -uz; } }
      const far = bd > 30; if (far) moved++;
      this.signs.push({ x: far ? best[2] : q[0], z: far ? best[3] : q[1], kind: q[2], v: q[3], ux, uz, moved: far || undefined });
    }
    // auf die Strasse gesetztes Schild, das neben einem echten Schild derselben Richtung landet (bis 30 m): gehoert zu einer
    // anderen Strasse (z. B. Einmuendung) und wuerde das Limit dort gleich wieder umwerfen -> weglassen
    let dropped = 0;
    this.signs = this.signs.filter((sg) => { if (!sg.moved || sg.kind === "T") return true;
      const clash = this.signs.some((o) => o !== sg && !o.moved && o.kind !== "T" && Math.hypot(o.x - sg.x, o.z - sg.z) < 30 && o.ux * sg.ux + o.uz * sg.uz > 0.64);
      if (clash) dropped++; return !clash; });
    if (dropped) console.log("[spielkarte] " + dropped + " abseits stehende Schilder verworfen (gehoeren zu einer anderen Strasse)");
    const n = (k) => this.signs.filter((x) => x.kind === k).length;
    console.log("[spielkarte] Tempolimits: " + n("L") + " Schilder, " + n("E") + " Aufhebungen, " + n("T") + " Ortsschilder" + (moved ? ", " + moved + " auf die Strasse gesetzt" : "") + ", " + (this.signsRaw.length - this.signs.length) + " ohne Strasse");
  }
  // Tempolimit verfolgen: Schild zaehlt, wenn das Auto in seiner Richtung (+/- 45 Grad) bis 25 m daran vorbeifaehrt.
  // Ortsschild in Schildrichtung = Ortseingang (50), in Gegenrichtung = Ortsausgang (100); Aufhebung = 50 im Ort, sonst 100.
  // Start ohne Schild: im Umkreis von 600 m um einen Ortsnamen 50, sonst 100. Rueckgabe { v, town, sign } bei Aenderung, sonst null.
  speedLimit(P, hx, hz) {
    if (!this.signs) return null;
    const st = this.lim || (this.lim = { v: 0, town: false, done: new Map() });
    if (!st.v) { st.town = this.pois.some((q) => q.cat === "label" && Math.hypot(q.x - P.x, q.z - P.z) < 600); st.v = st.town ? 50 : 100; return { v: st.v, town: st.town, sign: false }; }
    let ch = null;
    for (const sg of this.signs) {
      const dx = P.x - sg.x, dz = P.z - sg.z; if (Math.abs(dx) > 40 || Math.abs(dz) > 40) { st.done.delete(sg); continue; }
      if (st.done.has(sg)) continue;
      const along = sg.kind === "T" ? 0 : dx * sg.ux + dz * sg.uz, dir = hx * sg.ux + hz * sg.uz;
      if (Math.hypot(dx, dz) > 25) continue;
      if (sg.kind === "T") {
        // Ortsschild: zaehlt beim Vorbeifahren in beiden Richtungen
        const pass = dx * hx + dz * hz; if (pass < 0) continue;
        st.done.set(sg, 1);
        st.town = dir > 0; st.v = st.town ? 50 : 100; ch = { v: st.v, town: st.town, sign: true };
        continue;
      }
      // gilt ab ~10 m vor dem Schild (steht oft 8-10 m neben der Fahrbahn; man sieht es dann schon neben sich);
      // Richtung gleich streng wie die Vorschau (nextLimit/routeSigns), damit eine gezeigte Vorschau auch greift
      if (dir < 0.64 || along < -10) continue;
      st.done.set(sg, 1);
      const nv = sg.kind === "L" ? sg.v : (st.town ? 50 : 100);
      if (nv !== st.v) { st.v = nv; ch = { v: st.v, town: st.town, sign: true, at: [Math.round(sg.x), Math.round(sg.z)] }; }
    }
    return ch;
  }
  // Schilder entlang einer Route (flach [x,z,...]) fuer die Vorschau "naechstes Tempolimit":
  // Schild bis 20 m neben der Route und in Fahrtrichtung (Ortsschild in beiden Richtungen).
  // Ergebnis [[Weg ab Routenstart in m, Tempo danach], ...], der Reihe nach mit dem Ort-Zustand weitergerechnet.
  routeSigns(p) {
    if (!this.signs || !p || p.length < 4) return [];
    const out = [], cum = [0];
    for (let i = 2; i + 1 < p.length; i += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1]));
    let x0 = 1e18, z0 = 1e18, x1 = -1e18, z1 = -1e18;
    for (let i = 0; i + 1 < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); z0 = Math.min(z0, p[i + 1]); z1 = Math.max(z1, p[i + 1]); }
    const hits = [];
    for (const sg of this.signs) {
      if (sg.x < x0 - 25 || sg.x > x1 + 25 || sg.z < z0 - 25 || sg.z > z1 + 25) continue;
      let bd = 20, bs = -1, bdir = 0;
      for (let i = 2, j = 1; i + 1 < p.length; i += 2, j++) {
        const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az, L = Math.hypot(dx, dz) || 1;
        const t = Math.max(0, Math.min(1, ((sg.x - ax) * dx + (sg.z - az) * dz) / (L * L))), d = Math.hypot(ax + dx * t - sg.x, az + dz * t - sg.z);
        if (d < bd) { bd = d; bs = cum[j - 1] + t * L; bdir = (dx * sg.ux + dz * sg.uz) / L; }
      }
      if (bs < 0) continue;
      if (sg.kind !== "T" && bdir < 0.64) continue;
      hits.push([bs, sg, bdir]);
    }
    hits.sort((a, b) => a[0] - b[0]);
    let town = this.lim ? this.lim.town : false;
    for (const [sp, sg, dir] of hits) {
      let v;
      if (sg.kind === "T") { town = dir > 0; v = town ? 50 : 100; }
      else v = sg.kind === "L" ? sg.v : (town ? 50 : 100);
      out.push([Math.round(sp), v]);
    }
    return out;
  }
  // Vorschau "naechstes Tempolimit": ab 300 m vor dem Schild bis 15 m davor, nur ein anderes Tempo als jetzt.
  // Mit Route: Schilder an der Route (routeSigns) nach dem Weg ab der Position auf der Route.
  // Ohne Route: Schilder geradeaus in Fahrtrichtung (hoechstens 15 m seitlich), Schild in Fahrtrichtung (+/- 50 Grad).
  // Rueckgabe { v, d } oder null
  nextLimit(P, hx, hz, kmh, route, cur) {
    if (!this.signs || !cur || (!hx && !hz)) return null;
    const reach = 300; // feste Strecke: wie Navis mit Schild-Vorschau (TomTom, Auto-Navis) ab 300 m vor dem Schild
    if (route && route.pts && route.signs) {
      const p = route.pts; let bd = 1e18, bs = 0, acc = 0;
      for (let i = 2; i + 1 < p.length; i += 2) {
        const ax = p[i - 2], az = p[i - 1], dx = p[i] - ax, dz = p[i + 1] - az, L = Math.hypot(dx, dz) || 1;
        const t = Math.max(0, Math.min(1, ((P.x - ax) * dx + (P.z - az) * dz) / (L * L))), d = Math.hypot(ax + dx * t - P.x, az + dz * t - P.z);
        if (d < bd) { bd = d; bs = acc + t * L; }
        acc += L;
      }
      if (bd > 40) return null; // neben der Route
      for (const [sp, v] of route.signs) { const d = sp - bs; if (d < 10) continue; if (d > reach) return null; if (v !== cur) return { v, d }; }
      return null;
    }
    let town = this.lim ? this.lim.town : false, best = null;
    for (const sg of this.signs) {
      const dx = sg.x - P.x, dz = sg.z - P.z; if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      const a = dx * hx + dz * hz; if (a < 10 || a > reach || Math.abs(dx * hz - dz * hx) > 15) continue;
      const dir = hx * sg.ux + hz * sg.uz;
      if (sg.kind !== "T" && dir < 0.64) continue;
      if (!best || a < best.d) best = { d: a, sg, dir };
    }
    if (!best) return null;
    const sg = best.sg, v = sg.kind === "T" ? (best.dir > 0 ? 50 : 100) : sg.kind === "L" ? sg.v : (town ? 50 : 100);
    return v !== cur ? { v, d: best.d } : null;
  }
  poi(id) { return this.custom && this.custom.id === id ? this.custom : this.pois.find((p) => p.id === id); }
  // Abbiegehinweise wie in CabPlay (map-src/01-route.js): Richtung 40 m vor und nach einer Kreuzung vergleichen.
  // Kreuzung = Routenknoten, an dem eine andere Strasse abgeht (nicht zurueck, nicht in Fahrtrichtung).
  // Ergebnis: [[x, z, Art, Seite, Richtung], ...] mit Art slight/turn/sharp/uturn, Seite left/right.
  // Seite: Kreuzprodukt in (x, z) > 0 = rechts (das Display zeigt x und z gespiegelt = um 180 Grad gedreht, gleiche Haendigkeit)
  // Kreisverkehre: Strassenbogen mit festem Radius (8-35 m) um denselben Mittelpunkt sammeln; echt nur, wenn
  // Strassenpunkte den Ring fast ganz umrunden (15 von 24 Sektoren) und mindestens 2 Arme abgehen
  findRoundabouts() {
    const g = this.graph, cand = [], out = [];
    const circ = (a, b, c) => { const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])); if (Math.abs(d) < 1e-6) return null;
      const s1 = a[0] * a[0] + a[1] * a[1], s2 = b[0] * b[0] + b[1] * b[1], s3 = c[0] * c[0] + c[1] * c[1];
      const ux = (s1 * (b[1] - c[1]) + s2 * (c[1] - a[1]) + s3 * (a[1] - b[1])) / d, uz = (s1 * (c[0] - b[0]) + s2 * (a[0] - c[0]) + s3 * (b[0] - a[0])) / d;
      return [ux, uz, Math.hypot(a[0] - ux, a[1] - uz)]; };
    for (const rd of this.droads) { const p = rd.pts, n = p.length; if (n < 3) continue;
      const c = circ(p[0], p[n >> 1], p[n - 1]); if (!c || c[2] < 8 || c[2] > 35) continue;
      if (p.some((q) => Math.abs(Math.hypot(q[0] - c[0], q[1] - c[1]) - c[2]) > 4)) continue;
      if (!cand.some((k) => Math.hypot(k[0] - c[0], k[1] - c[1]) < 8)) cand.push(c); }
    for (const [cx, cz, r] of cand) {
      const bins = new Set(), outs = [];
      for (let i = 0; i < g.X.length; i++) { const d = Math.hypot(g.X[i] - cx, g.Z[i] - cz); if (Math.abs(d - r) > 3.5) continue;
        bins.add(Math.floor((Math.atan2(g.Z[i] - cz, g.X[i] - cx) + Math.PI) / (Math.PI / 12)));
        const A = g.adj[i]; for (let k = 0; k < A.length; k += 2) { const v = A[k]; if (Math.hypot(g.X[v] - cx, g.Z[v] - cz) > r + 5) outs.push(Math.atan2(g.Z[v] - cz, g.X[v] - cx)); } }
      if (bins.size < 15) continue;
      const arms = []; outs.sort((a, b) => a - b).forEach((a) => { const f = arms.find((b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))) < 0.45); if (!f) arms.push(a); });
      if (arms.length >= 2) out.push({ x: cx, z: cz, r, arms });
    }
    return out;
  }
  turns(nodes, line, dest) {
    const g = this.graph, n = line.length, cum = [0];
    for (let i = 1; i < n; i++) cum.push(cum[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
    const at = (c) => { c = Math.max(0, Math.min(cum[n - 1], c)); let lo = 0, hi = n - 1; while (lo < hi - 1) { const m = (lo + hi) >> 1; if (cum[m] <= c) lo = m; else hi = m; }
      const t = cum[hi] > cum[lo] ? (c - cum[lo]) / (cum[hi] - cum[lo]) : 0; return [line[lo][0] + (line[hi][0] - line[lo][0]) * t, line[lo][1] + (line[hi][1] - line[lo][1]) * t]; };
    const ang = (v) => Math.atan2(v[1], v[0]), diff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
    const head = (c0, c1) => { const p = at(c0), q = at(c1); return ang([q[0] - p[0], q[1] - p[1]]); };
    // Kandidaten: Knoten mit Abzweig
    const cand = [];
    for (let j = 1; j < nodes.length - 1; j++) {
      const u = nodes[j], A = g.adj[u], hin = head(cum[j] - 15, cum[j]), weg = head(cum[j], cum[j] + 15);
      let fork = false;
      for (let k = 0; k < A.length; k += 2) {
        const v = A[k]; if (v === nodes[j - 1] || v === nodes[j + 1]) continue;
        const dx = g.X[v] - g.X[u], dz = g.Z[v] - g.Z[u]; if (Math.hypot(dx, dz) < 2) continue;
        const av = ang([dx, dz]);
        if (Math.abs(diff(av, hin + Math.PI)) > 0.7 && Math.abs(diff(av, weg)) > 0.45) { fork = true; break; }
      }
      if (fork) cand.push(j);
    }
    // Kreisverkehre auf der Route: ein Hinweis an der Einfahrt mit Ausfahrt-Nummer (Rechtsverkehr: gegen den
    // Uhrzeigersinn, also zaehlen von rechts nach links); Arme relativ zur Einfahrtsrichtung in Grad (+ = rechts)
    const out = [], skip = [];
    for (const rb of this.rbs || []) {
      let jA = -1, jB = -1;
      for (let j = 0; j < n; j++) if (Math.hypot(line[j][0] - rb.x, line[j][1] - rb.z) < rb.r + 6) { if (jA < 0) jA = j; jB = j; }
      if (jA < 0 || cum[jA] < 10 || cum[jB] > cum[n - 1] - 10) continue;
      const hin = head(cum[jA] - 35, cum[jA] - 5), pIn = at(cum[jA] - 20), pOut = at(cum[jB] + 20);
      const rel = (a) => Math.round(diff(hin, a) * 180 / Math.PI), near = (a) => rb.arms.reduce((b, x) => Math.abs(diff(x, a)) < Math.abs(diff(b, a)) ? x : b, rb.arms[0]);
      const ain = near(Math.atan2(pIn[1] - rb.z, pIn[0] - rb.x)), aout = near(Math.atan2(pOut[1] - rb.z, pOut[0] - rb.x));
      if (ain === aout) continue;
      const others = rb.arms.filter((a) => a !== ain).map(rel).sort((a, b) => b - a), xa = rel(aout);
      const nr = others.indexOf(xa) + 1, mid = at(cum[jA]);
      out.push([Math.round(mid[0] * 10) / 10, Math.round(mid[1] * 10) / 10, "roundabout", xa > 0 ? "right" : "left", this.toward(line, cum, cum[jB], dest), nr, rb.arms.map(rel), xa]);
      skip.push([cum[jA] - 45, cum[jB] + 45]);
    }
    let i = 0;
    while (i < cand.length) {
      let e = i; while (e + 1 < cand.length && cum[cand[e + 1]] - cum[cand[e]] < 35) e++;
      const c0 = cum[cand[i]], c1 = cum[cand[e]];
      if (c0 > 20 && c1 < cum[n - 1] - 15 && !skip.some((w) => c1 >= w[0] && c0 <= w[1])) {
        const d = diff(head(c0 - 45, c0 - 5), head(c1 + 5, c1 + 45)), a = Math.abs(d) * 180 / Math.PI, side = d > 0 ? "right" : "left";
        const kind = a < 28 ? null : a < 55 ? "slight" : a < 130 ? "turn" : a < 165 ? "sharp" : "uturn";
        if (kind) { const mid = at((c0 + c1) / 2); out.push([Math.round(mid[0] * 10) / 10, Math.round(mid[1] * 10) / 10, kind, kind === "uturn" ? "left" : side, this.toward(line, cum, (c0 + c1) / 2, dest)]); }
      }
      i = e + 1;
    }
    return out;
  }
  // "Richtung": erster Ort, an dem die Route nach der Stelle vorbeifuehrt (unter 600 m), sonst das Ziel
  toward(line, cum, c, dest) {
    const towns = this.pois.filter((q) => q.cat === "label");
    for (let i = 0; i < line.length; i += 3) {
      if (cum[i] < c + 30) continue; if (cum[i] > c + 6000) break;
      for (const t of towns) if (Math.hypot(t.x - line[i][0], t.z - line[i][1]) < 600) return t.name;
    }
    return dest.name;
  }
  routeTo(x, z, id, hx, hz) {
    const p = this.poi(id); if (!p || !this.graph) return null;
    const g = this.graph, a = g.start(x, z, hx, hz), b = a < 0 ? -1 : g.nearestIn(p.x, p.z, 1500, g.comp[a]);
    if (a < 0 || b < 0) return null;
    const r = route(g, a, b); if (!r) return null;
    const line = r.nodes.map((i) => [g.X[i], g.Z[i]]); line.push([p.x, p.z]);
    const pts = []; for (const q of dp(line, 1.0)) pts.push(q[0], q[1]);
    const turns = this.turns(r.nodes, line, p);
    return { id, name: p.name, cat: p.cat, pts, turns, dist: Math.round(r.dist + Math.hypot(g.X[b] - p.x, g.Z[b] - p.z)) };
  }
}
// Ideallinien der Rennstrecken (content\tracks\<strecke>\layouts\*.ideal_line.aisplinedata, Protobuf: Feld 1 =
// Liste von Punkten, je Punkt Feld 1 = Position {x, y, z} als float). Nur lesen; einmal je Spielstand vereinfacht
// (Punkte ab 3 m Abstand) unter Dokumente\CorsaPlay\maps\ideal-lines.json zwischengespeichert.
const IDEAL_CACHE = path.join(require("./datadir").dataDir(), "maps", "ideal-lines.json");
function pbVarint(b, o) { let v = 0, s = 0, c; do { c = b[o++]; v += (c & 0x7f) * Math.pow(2, s); s += 7; } while (c & 0x80); return [v, o]; }
function pbFields(b, s, e) {
  const out = []; let o = s;
  while (o < e) {
    let k; [k, o] = pbVarint(b, o); const fn = Math.floor(k / 8), wt = k & 7;
    if (wt === 0) { let v; [v, o] = pbVarint(b, o); out.push({ fn, wt, v }); }
    else if (wt === 5) { out.push({ fn, wt, f: b.readFloatLE(o) }); o += 4; }
    else if (wt === 1) { o += 8; }
    else if (wt === 2) { let L; [L, o] = pbVarint(b, o); out.push({ fn, wt, s: o, e: o + L }); o += L; }
    else throw new Error("Protobuf-Typ " + wt);
  }
  return out;
}
function parseIdealLine(b, open) {
  const top = pbFields(b, 0, b.length).find((f) => f.fn === 1 && f.wt === 2); if (!top) return null;
  const out = []; let lx = null, lz = null, fx = null, fz = null;
  for (const f of pbFields(b, top.s, top.e)) {
    if (f.fn !== 1 || f.wt !== 2) continue;
    const pos = pbFields(b, f.s, f.e).find((x) => x.fn === 1 && x.wt === 2); if (!pos) continue;
    let x = 0, z = 0; for (const q of pbFields(b, pos.s, pos.e)) { if (q.fn === 1) x = q.f; else if (q.fn === 3) z = q.f; }
    if (fx === null) { fx = x; fz = z; }
    if (lx === null || Math.hypot(x - lx, z - lz) >= 3) { out.push(Math.round(x * 10) / 10, Math.round(z * 10) / 10); lx = x; lz = z; }
  }
  if (!open && out.length >= 4 && Math.hypot(out[0] - lx, out[1] - lz) < 40) out.push(out[0], out[1]); // Runde schliessen (nicht die Boxengasse)
  return out.length >= (open ? 8 : 20) ? out : null;
}
// Sektorgrenzen und Bremspunkte je Layout (nur lesen):
//  - containers\timelines*.scene: Zeitmesslinien als je 4 Eckpunkte (Protobuf-Position 0a 0f 0d x 15 y 1d z);
//    Linie = Mitte der 4 Punkte. Datei passend zum Layout-Namen, nur Linien auf der Ideallinie zaehlen.
//    Start/Ziel = Linie am Anfang der Ideallinie; f = Anteil der Runde ab Start/Ziel (wie lap.npos des Spiels).
//  - layouts\<layout>.trackcontrolpoints: Steuerpunkte der KI; Feld 14 = Markierungen, 2 = Bremspunkt
//    (bei Spa vor La Source, Les Combes, Bruxelles, Bus Stop).
let IDEAL_MARKS = {};
function lineCum(p) { const c = [0]; for (let i = 2; i + 1 < p.length; i += 2) c.push(c[c.length - 1] + Math.hypot(p[i] - p[i - 2], p[i + 1] - p[i - 1])); return c; }
function nearestOn(p, x, z) { let bi = -1, bd = 1e18; for (let i = 0; i + 1 < p.length; i += 2) { const d = (p[i] - x) * (p[i] - x) + (p[i + 1] - z) * (p[i + 1] - z); if (d < bd) { bd = d; bi = i / 2; } } return { i: bi, d: Math.sqrt(bd) }; }
function scenePositions(b) {
  const o = []; if (!b) return o;
  for (let i = 0; i + 17 <= b.length; i++) if (b[i] === 0x0a && b[i + 1] === 0x0f && b[i + 2] === 0x0d && b[i + 7] === 0x15 && b[i + 12] === 0x1d) {
    const x = b.readFloatLE(i + 3), z = b.readFloatLE(i + 13); if (Math.abs(x) > 5 || Math.abs(z) > 5) o.push([x, z]);
  }
  return o;
}
function trackMarks(fd, toc, id, p) {
  const [track, layout] = id.split("/"), words = layout.replace(/^layout_/, "").split(/_+/).filter((w) => w && w !== "v2");
  const cum = lineCum(p), total = cum[cum.length - 1] || 1, out = { sectors: [], brakes: [] };
  const tangent = (i) => { const a = Math.max(0, i - 3), b = Math.min(p.length / 2 - 1, i + 3), dx = p[b * 2] - p[a * 2], dz = p[b * 2 + 1] - p[a * 2 + 1], l = Math.hypot(dx, dz) || 1; return [Math.round(dx / l * 1000) / 1000, Math.round(dz / l * 1000) / 1000]; };
  // Zeitmesslinien
  let best = null;
  const re = new RegExp("^content\\\\tracks\\\\" + track + "\\\\containers\\\\timelines(_[^\\\\]*)?\\.scene$");
  for (const k of toc.keys()) {
    const m = re.exec(k); if (!m) continue;
    const suf = (m[1] || "").replace(/^_/, "").replace(/_default$/, ""), sw = suf.split(/_+/).filter(Boolean);
    const ps = scenePositions(extract(fd, toc, k)), pp = ps.slice(ps.length % 4), on = [];
    for (let i = 0; i + 3 < pp.length; i += 4) {
      const x = (pp[i][0] + pp[i + 1][0] + pp[i + 2][0] + pp[i + 3][0]) / 4, z = (pp[i][1] + pp[i + 1][1] + pp[i + 2][1] + pp[i + 3][1]) / 4;
      const n = nearestOn(p, x, z); if (n.d < 30) on.push({ x, z, i: n.i });
    }
    const score = sw.filter((w) => words.some((v) => v.indexOf(w) >= 0 || w.indexOf(v) >= 0)).length * 2 + (sw.length ? 0 : 1) + on.length * 0.1;
    if (on.length >= 2 && (!best || score > best.score)) best = { score, on };
  }
  if (best) {
    const L = best.on.map((l) => Object.assign(l, { d: cum[l.i] }));
    L.sort((a, b) => Math.min(a.d, total - a.d) - Math.min(b.d, total - b.d));
    const sf = L[0].d;
    out.sectors = L.map((l) => ({ x: Math.round(l.x), z: Math.round(l.z), f: Math.round(((l.d - sf + total) % total) / total * 10000) / 10000, t: tangent(l.i) }))
      .sort((a, b) => a.f - b.f);
  }
  // Bremspunkte
  for (const k of toc.keys()) {
    if (!/\.trackcontrolpoints$/.test(k) || k.indexOf("\\tracks\\" + track + "\\") < 0 || !k.endsWith("\\" + layout + ".trackcontrolpoints")) continue;
    const b = extract(fd, toc, k); if (!b) continue;
    for (const f of pbFields(b, 0, b.length)) {
      if (f.fn !== 1 || f.wt !== 2) continue;
      const g = pbFields(b, f.s, f.e), pos = g.find((y) => y.fn === 1 && y.wt === 2), fl = g.find((y) => y.fn === 14 && y.wt === 2);
      if (!pos || !fl || b.subarray(fl.s, fl.e).indexOf(2) < 0) continue;
      let x = 0, z = 0; for (const q of pbFields(b, pos.s, pos.e)) { if (q.fn === 1) x = q.f; else if (q.fn === 3) z = q.f; }
      const n = nearestOn(p, x, z); out.brakes.push({ x: Math.round(x), z: Math.round(z), t: tangent(n.i) });
    }
    break;
  }
  return out;
}
function idealMarks(id) { return IDEAL_MARKS[id] || null; }
function idealLines() {
  const dir = findGame(); if (!dir) return {};
  const pkg = path.join(dir, "content.kspkg"), st = fs.statSync(pkg), stamp = st.size + ":" + Math.round(st.mtimeMs);
  try { const c = JSON.parse(fs.readFileSync(IDEAL_CACHE, "utf8")); if (c.stamp === stamp && c.v === 3) { IDEAL_MARKS = c.marks || {}; return c.lines; } } catch (e) {}
  const t0 = Date.now(), fd = fs.openSync(pkg, "r"), lines = {};
  try {
    const toc = readToc(fd, st.size); if (!toc) return {};
    for (const k of toc.keys()) {
      const m = /^content\\tracks\\([^\\]+)\\(?:content\\)?layouts\\(.+)\.ideal_line\.aisplinedata$/.exec(k); if (!m) continue;
      const id = m[1] + "/" + m[2]; if (lines[id]) continue;
      try { const pts = parseIdealLine(extract(fd, toc, k)); if (pts) lines[id] = pts; } catch (e) {}
    }
    IDEAL_MARKS = {};
    for (const id in lines) { try { IDEAL_MARKS[id] = trackMarks(fd, toc, id, lines[id]); } catch (e) {} }
    // Boxengasse je Layout (layouts\<layout>.pitlane.aisplinedata, gleiches Format wie die Ideallinie, nicht geschlossen)
    for (const k of toc.keys()) {
      const m = /^content\\tracks\\([^\\]+)\\(?:content\\)?layouts\\(.+)\.pitlane\.aisplinedata$/.exec(k); if (!m) continue;
      const id = m[1] + "/" + m[2]; if (!lines[id]) continue;
      try { const pit = parseIdealLine(extract(fd, toc, k), true); if (pit) (IDEAL_MARKS[id] = IDEAL_MARKS[id] || { sectors: [], brakes: [] }).pit = pit; } catch (e) {}
    }
  } finally { fs.closeSync(fd); }
  try { fs.mkdirSync(path.dirname(IDEAL_CACHE), { recursive: true }); require("./datadir").writeAtomic(IDEAL_CACHE, JSON.stringify({ stamp, v: 3, lines, marks: IDEAL_MARKS })); } catch (e) {}
  console.log("[strecken] " + Object.keys(lines).length + " Ideallinien gelesen (" + (Date.now() - t0) + " ms)");
  return lines;
}
// Zwischenspeicher passt zum aktuellen Spielstand? Dann liest idealLines() nur die kleine JSON-Datei (schnell)
function idealCacheFresh() {
  try {
    const dir = findGame(); if (!dir) return true; // ohne Spiel: idealLines() gibt sofort {} zurueck
    const st = fs.statSync(path.join(dir, "content.kspkg")), stamp = st.size + ":" + Math.round(st.mtimeMs);
    const c = JSON.parse(fs.readFileSync(IDEAL_CACHE, "utf8")); return c.stamp === stamp && c.v === 3;
  } catch (e) { return false; }
}
// Ideallinie, die am naechsten an der Position liegt (hoechstens 30 m daneben), oder null
// hint = Strecke/Layout aus dem Spiel: passende Namensteile machen ein Layout beliebter (Layouts teilen Abschnitte)
function idealNear(lines, x, z, hint) {
  const norm = (s) => String(s || "").toLowerCase().replace(/layout_|_/g, " ").split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  const hw = norm(hint); let best = null;
  for (const id in lines) { const p = lines[id]; let d = 1e9;
    for (let i = 0; i + 1 < p.length; i += 2) { const dd = Math.abs(p[i] - x) + Math.abs(p[i + 1] - z); if (dd < d) d = dd; }
    if (d >= 40) continue;
    const words = norm(id), hit = words.filter((w) => hw.some((h) => h.indexOf(w) >= 0 || w.indexOf(h) >= 0)).length;
    const score = d - hit * 15;
    if (!best || score < best.score) best = { id, d, score, pts: p }; }
  return best;
}
module.exports = { GameMap, findGame, idealLines, idealCacheFresh, idealNear, idealMarks };
