// Kalender fuer die Kalender-App auf dem Auto-Display: Termine von heute (und den naechsten Tagen).
// Quellen, alles lokal:
//  - .ics-Dateien in Dokumente\CorsaPlay\kalender (Export aus Google/Outlook/Apple; einfache Termine, jaehrliche/
//    woechentliche Wiederholung)
//  - Feiertage in Deutschland und Adventssonntage, berechnet
"use strict";
const fs = require("fs");
const path = require("path");
const os = require("os");

const DIR = path.join(require("./datadir").dataDir(), "kalender");

function easter(y) { // Gauss/Meeus
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(y, mo - 1, da);
}
function addDays(d, n) { const r = new Date(d); r.setDate(r.getDate() + n); return r; }
function key(d) { return d.getFullYear() + "-" + (d.getMonth() + 1) + "-" + d.getDate(); }

function holidays(y) {
  const e = easter(y), list = [];
  const add = (d, t, kind) => list.push({ day: key(d), title: t, allDay: true, kind: kind || "holiday" });
  add(new Date(y, 0, 1), "Neujahr"); add(addDays(e, -2), "Karfreitag"); add(e, "Ostersonntag"); add(addDays(e, 1), "Ostermontag");
  add(new Date(y, 4, 1), "Tag der Arbeit"); add(addDays(e, 39), "Christi Himmelfahrt"); add(addDays(e, 49), "Pfingstsonntag");
  add(addDays(e, 50), "Pfingstmontag"); add(new Date(y, 9, 3), "Tag der Deutschen Einheit");
  add(new Date(y, 11, 24), "Heiligabend"); add(new Date(y, 11, 25), "1. Weihnachtstag"); add(new Date(y, 11, 26), "2. Weihnachtstag");
  add(new Date(y, 11, 31), "Silvester");
  // 4. Advent = letzter Sonntag vor dem 25.12.
  const xmas = new Date(y, 11, 25), a4 = addDays(xmas, -(xmas.getDay() || 7));
  for (let n = 1; n <= 4; n++) add(addDays(a4, -7 * (4 - n)), n + ". Advent", "special");
  add(addDays(e, -47), "Rosenmontag", "special"); add(new Date(y, 1, 14), "Valentinstag", "special");
  return list;
}

// --- ICS (einfach): VEVENT mit DTSTART/DTEND/SUMMARY/LOCATION, RRULE (FREQ DAILY/WEEKLY/MONTHLY/YEARLY,
//     INTERVAL, UNTIL, COUNT, BYDAY bei woechentlich) und EXDATE (ausgefallene Termine) ---
const WD = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
function dayOnly(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
// passt die Regel (ohne COUNT/UNTIL/EXDATE) auf den Tag d?
function ruleHit(e, d) {
  const sd = dayOnly(e.start); if (d < sd) return false;
  const iv = e.interval || 1, n = Math.round((d - sd) / 864e5);
  if (e.freq === "DAILY") return n % iv === 0;
  if (e.freq === "WEEKLY") {
    const days = e.byday && e.byday.length ? e.byday : [sd.getDay()];
    const wk = Math.floor((n + (sd.getDay() + 6) % 7) / 7); // Wochen ab dem Montag der ersten Woche
    return wk % iv === 0 && days.indexOf(d.getDay()) >= 0;
  }
  if (e.freq === "MONTHLY") { const mn = (d.getFullYear() - sd.getFullYear()) * 12 + d.getMonth() - sd.getMonth(); return mn % iv === 0 && d.getDate() === sd.getDate(); }
  if (e.freq === "YEARLY") return (d.getFullYear() - sd.getFullYear()) % iv === 0 && d.getMonth() === sd.getMonth() && d.getDate() === sd.getDate();
  return false;
}
function occurs(e, d) {
  if (e.exdates && e.exdates.indexOf(key(d)) >= 0) return false;
  if (e.until && d > dayOnly(e.until)) return false;
  if (!ruleHit(e, d)) return false;
  if (e.count > 0) { // n-ter Termin der Serie? (Tage ab Beginn zaehlen; hoechstens ~3 Jahre)
    let c = 0; for (let x = dayOnly(e.start), i = 0; x <= d && i < 1200; x = addDays(x, 1), i++) if (ruleHit(e, x)) c++;
    if (c > e.count) return false;
  }
  return true;
}
function parseDate(v) {
  const m = /(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?/.exec(v || "");
  if (!m) return null;
  if (!m[4]) return { date: new Date(+m[1], +m[2] - 1, +m[3]), allDay: true };
  const d = m[7] ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6])) : new Date(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +m[6]);
  return { date: d, allDay: false };
}
function readIcs() {
  const events = [];
  let files = [];
  try { files = fs.readdirSync(DIR).filter((f) => /\.ics$/i.test(f)); } catch (e) { return events; }
  for (const f of files) {
    let text;
    try { text = fs.readFileSync(path.join(DIR, f), "utf8").replace(/\r?\n[ \t]/g, ""); } catch (e) { continue; }
    for (const block of text.split("BEGIN:VEVENT").slice(1)) {
      const body = block.split("END:VEVENT")[0], get = (n) => { const m = new RegExp("^" + n + "[^:\\n]*:(.*)$", "m").exec(body); return m ? m[1].trim() : ""; };
      const s = parseDate(get("DTSTART")), en = parseDate(get("DTEND"));
      if (!s) continue;
      const title = get("SUMMARY").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\n/g, " ") || "Termin";
      const rule = get("RRULE"), rr = /FREQ=(DAILY|WEEKLY|MONTHLY|YEARLY)/.exec(rule), rv = (n) => { const m = new RegExp("(?:^|;)" + n + "=([^;]+)").exec(rule); return m ? m[1] : ""; };
      const until = parseDate(rv("UNTIL")), byday = rv("BYDAY").split(",").map((x) => WD[x.replace(/^[+-]?\d+/, "")]).filter((x) => x != null);
      const exdates = []; body.replace(/^EXDATE[^:\n]*:(.*)$/gm, (a, v) => { v.split(",").forEach((x) => { const p = parseDate(x.trim()); if (p) exdates.push(key(p.date)); }); return a; });
      const loc = get("LOCATION").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\n/g, " ");
      events.push({ start: s.date, end: en ? en.date : null, allDay: s.allDay, title, loc, freq: rr ? rr[1] : "", interval: +rv("INTERVAL") || 1, count: +rv("COUNT") || 0, until: until ? until.date : null, byday, exdates, cal: path.basename(f, ".ics") });
    }
  }
  return events;
}
function hm(d) { return d.getHours() + ":" + ("0" + d.getMinutes()).slice(-2); }

class Calendar {
  constructor() { this.ics = []; this.icsAt = 0; this.last = ""; }
  load() { if (Date.now() - this.icsAt > 60000) { this.ics = readIcs(); this.icsAt = Date.now(); } }
  // Termine eines Tages
  day(d) {
    this.load();
    const k = key(d), out = [];
    for (const h of holidays(d.getFullYear())) if (h.day === k) out.push({ title: h.title, time: "Ganztägig", allDay: true, kind: h.kind });
    for (const e of this.ics) {
      let hit = false;
      if (e.freq) hit = occurs(e, d);
      else if (e.allDay) { const end = e.end || addDays(e.start, 1); hit = d >= e.start && d < end; }
      else hit = key(e.start) === k;
      if (!hit) continue;
      // Uhrzeit des Termins an diesem Tag (fuer Wiederholungen auf den Tag verschoben), fuer den Countdown
      const at = e.allDay ? null : new Date(d.getFullYear(), d.getMonth(), d.getDate(), e.start.getHours(), e.start.getMinutes()).getTime();
      const dur = e.end && !e.allDay ? e.end - e.start : 0;
      out.push({ title: e.title, loc: e.loc || "", at, until: at && dur > 0 ? at + dur : null, time: e.allDay ? "Ganztägig" : hm(e.start) + (e.end ? " – " + hm(e.end) : ""), allDay: e.allDay,
        kind: "event", sort: e.allDay ? -1 : e.start.getHours() * 60 + e.start.getMinutes() });
    }
    out.sort((a, b) => (a.sort == null ? -2 : a.sort) - (b.sort == null ? -2 : b.sort));
    return out;
  }
  message() {
    const now = new Date(), today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const days = [0, 1, 2, 3, 4, 5, 6].map((n) => { const d = addDays(today, n); return { date: d.getTime(), events: this.day(d) }; });
    return { t: "calendar", days, files: this.ics.length };
  }
  // nur wenn sich etwas geaendert hat (oder neuer Tag)
  changed() { const m = this.message(), s = JSON.stringify(m.days); if (s === this.last) return null; this.last = s; return m; }
}
module.exports = { Calendar, DIR };
