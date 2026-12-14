"use strict";
// Wetter-Verlauf fuer die Wetter-App (wie "Stuendlich" in CabPlay, aber rueckblickend: das Spiel hat keine Vorhersage).
// Je Spielstunde ein Wert (Luft, Asphalt, Regen), dazu Hoechst- und Tiefstwert seit Beginn der Session.
// Neue Strecke oder Zeitsprung zurueck = neuer Verlauf. Der Server rechnet, damit alle Displays dasselbe zeigen.
//   createWeather({ demo })  ->  { update(st), msg() }

function createWeather({ demo } = {}) {
  let key = "", hist = [], hi = null, lo = null, lastH = null;
  function sample(h, W) { return { h, airC: Math.round(W.airC * 10) / 10, roadC: Math.round(W.roadC * 10) / 10, rain: !!(W.wiper > 0 || W.rainLights), heavy: W.wiper > 1 }; }
  return {
    update(st) {
      const W = st && st.wx; if (!W || !(W.airC > -60)) return;
      const ck = st.session && st.session.clock, h = ck ? ck[0] : new Date().getHours();
      const k2 = (st.session && st.session.track) || "";
      if (k2 !== key || (lastH != null && h < lastH && lastH - h < 20)) {
        key = k2; hist = []; hi = lo = null;
        // Demo: ein paar Stunden vorher, damit die Vorschau wie im Spiel nach einer Weile aussieht
        if (demo) for (let i = 6; i >= 1; i--) hist.push(sample((h - i + 24) % 24, { airC: W.airC - 3 + Math.sin(i) * 1.5 + (6 - i) * 0.5, roadC: W.roadC - 5 + (6 - i), wiper: i === 4 || i === 5 ? 1 : 0 }));
        for (const s of hist) { hi = hi == null ? s.airC : Math.max(hi, s.airC); lo = lo == null ? s.airC : Math.min(lo, s.airC); }
      }
      if (h !== lastH || !hist.length) { hist.push(sample(h, W)); if (hist.length > 12) hist.shift(); }
      else hist[hist.length - 1] = sample(h, W); // laufende Stunde: aktueller Wert
      lastH = h;
      hi = hi == null ? W.airC : Math.max(hi, W.airC); lo = lo == null ? W.airC : Math.min(lo, W.airC);
    },
    msg() { return { hist, hi: hi == null ? null : Math.round(hi * 10) / 10, lo: lo == null ? null : Math.round(lo * 10) / 10 }; },
  };
}

module.exports = { createWeather };
