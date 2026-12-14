"use strict";
// Bordcomputer wie im echten Auto: "Seit Start" (seit CorsaPlay laeuft) und "Seit Reset" (bleibt ueber Neustarts,
// Documents\CorsaPlay\trip.json). Der Server rechnet mit 60 Hz mit, damit alle Displays dieselben Werte zeigen:
// Strecke aus dem Tempo, Fahrzeit (nur in Bewegung), Hoechsttempo, verbrauchter Sprit (Tanken zaehlt nicht).
//   createTrip({ dataDir })  ->  { update(st), reset(), msg() }
const fs = require("fs"), path = require("path");

function blank() { return { km: 0, s: 0, max: 0, fuel: 0, since: Date.now() }; }

function createTrip({ dataDir }) {
  const file = path.join(dataDir, "trip.json");
  const start = blank();
  let reset = blank();
  try { const r = JSON.parse(fs.readFileSync(file, "utf8")); if (r && typeof r.km === "number") reset = Object.assign(blank(), r); } catch (e) { /* noch keiner */ }
  let last = 0, lastFuel = null, dirty = false;
  // Verbrauchsverlauf wie im Kombiinstrument: ein Wert je gefahrenem Kilometer, die letzten 30 km
  const hist = []; let bucket = { km: 0, fuel: 0 };
  function save() { if (!dirty) return; dirty = false; try { fs.mkdirSync(dataDir, { recursive: true }); require("./datadir").writeAtomic(file, JSON.stringify(reset)); } catch (e) { /* egal */ } }
  setInterval(save, 30000).unref();
  process.on("exit", save);

  return {
    // st: Zustand aus telemetry.poll() oder der Demo
    update(st) {
      const now = Date.now(), dt = last ? Math.min(0.5, (now - last) / 1000) : 0; last = now;
      const C = st && st.car; if (!C) return;
      const live = st.moving !== false && st.status !== "pause" && st.status !== "replay";
      const v = live ? Math.max(0, +C.speed || 0) : 0;
      if (v > 2 && dt > 0) {
        const dk = v * dt / 3600;
        start.km += dk; reset.km += dk; bucket.km += dk; start.s += dt; reset.s += dt; dirty = true;
      }
      if (bucket.km >= 1) { hist.push(bucket); if (hist.length > 30) hist.shift(); bucket = { km: 0, fuel: 0 }; }
      if (v > start.max) start.max = v;
      if (v > reset.max) { reset.max = v; dirty = true; }
      // Sprit: nur Abnahme zaehlt, grosse Spruenge (Tanken, Sessionwechsel) nicht
      const f = +C.fuel;
      if (isFinite(f) && f > 0) {
        if (lastFuel != null && live) { const d = lastFuel - f; if (d > 0 && d < 0.5) { start.fuel += d; reset.fuel += d; bucket.fuel += d; dirty = true; } }
        lastFuel = f;
      }
    },
    reset() { reset = blank(); dirty = true; save(); },
    // kompakt fuer die Displays (gerundet)
    msg() {
      const r = (o) => ({ km: Math.round(o.km * 100) / 100, s: Math.round(o.s), max: Math.round(o.max), fuel: Math.round(o.fuel * 100) / 100, since: o.since });
      // l/100 km je Kilometer; "now" = laufender Kilometer (ab 200 m), sonst der letzte volle
      const lp = (b) => (b.km > 0.05 ? Math.round(b.fuel / b.km * 1000) / 10 : null);
      const nowLp = bucket.km > 0.2 ? lp(bucket) : hist.length ? lp(hist[hist.length - 1]) : lp(bucket);
      return { start: r(start), reset: r(reset), hist: hist.map(lp), now: nowLp, part: Math.round(bucket.km * 100) / 100 };
    },
  };
}

module.exports = { createTrip };
