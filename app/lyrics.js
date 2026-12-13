// Songtexte wie CabPlay (main/services.js): LRCLIB (lrclib.net, frei, ohne Konto) liefert zeitgestempelte Zeilen,
// sonst einfachen Text. Der Server holt den Text, sobald ein neuer Titel laeuft, und schickt ihn an die Displays:
//   {t:"lyrics", key, loading} | {t:"lyrics", key, synced:[[ms, zeile], ...], plain} | {key, none|instrumental|error}
// Mit --demo-media: eigene Demo-Zeilen fuer die Demo-Titel (fuer Vorschau und Screenshots, kein Netz).
"use strict";

const UA = "CorsaPlay (github.com/Ku3rb1s/CorsaPlay)";

function parseLrc(lrc) {
  const out = [];
  for (const line of String(lrc || "").split(/\r?\n/)) {
    const times = [...line.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    const text = line.replace(/\[[^\]]*\]/g, "").trim();
    for (const m of times) out.push([Math.round((Number(m[1]) * 60 + Number(m[2])) * 1000), text]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

// Eigene Zeilen (frei erfunden) fuer die Demo-Titel, damit Vorschau und Screenshots einen Songtext zeigen
const DEMO_LINES = [
  "Engine humming, lights are low", "Eifel fog on the road below", "", "Shift it up and let it go",
  "Every corner, every row", "Night drive, night drive", "Feel the tarmac come alive", "",
  "Mirrors full of fading light", "Chasing tail lights through the night", "Night drive, night drive",
  "One more lap and we survive", "", "Pit lane calling, still we stay", "Burning rubber into day",
];
function demoLyrics() {
  // ueber den ganzen Demo-Titel (214 s) verteilt, damit immer eine Zeile laeuft
  const synced = [];
  for (let t = 4000, i = 0; t < 212000; t += 4200, i++) synced.push([t, DEMO_LINES[i % DEMO_LINES.length]]);
  return { synced, plain: DEMO_LINES.join("\n") };
}

function createLyrics(opts) {
  const toDisplays = opts.toDisplays, demo = !!opts.demo;
  const cache = new Map();
  let cur = { t: "lyrics", key: "", none: true }, want = "";

  async function lrclib(url) {
    for (let i = 0; i < 3; i++) {
      try {
        const r = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": UA } });
        if (r.status === 404) return null;
        if (r.ok) return await r.json();
      } catch (e) { /* gleich noch einmal */ }
      await new Promise((res) => setTimeout(res, 1200 * (i + 1))); // "The server is busy" (503): kurz warten
    }
    throw new Error("Songtext-Dienst nicht erreichbar");
  }
  async function lookup(artist, title, album, durationMs) {
    if (demo) return demoLyrics();
    const q = new URLSearchParams({ artist_name: artist, track_name: title });
    if (album) q.set("album_name", album);
    if (durationMs > 0) q.set("duration", String(Math.round(durationMs / 1000)));
    let hit = await lrclib("https://lrclib.net/api/get?" + q);
    if (!hit) {
      // ohne Album/Dauer suchen (andere Ausgabe des Titels)
      const res = await lrclib("https://lrclib.net/api/search?" + new URLSearchParams({ track_name: title, artist_name: artist }));
      hit = (res || []).find((x) => x.syncedLyrics) || (res || [])[0] || null;
    }
    if (!hit) return { none: true };
    if (hit.instrumental) return { instrumental: true };
    return { synced: parseLrc(hit.syncedLyrics), plain: hit.plainLyrics || "" };
  }
  function publish(m) { cur = m; toDisplays(m); }

  function onMedia(m) {
    const title = m && m.available && typeof m.title === "string" ? m.title.slice(0, 200) : "";
    const artist = title ? String(m.artist || "").slice(0, 200) : "";
    const key = title ? (artist + "|" + title).toLowerCase() : "";
    if (key === want) return;
    want = key;
    if (!key) return publish({ t: "lyrics", key: "", none: true });
    if (cache.has(key)) return publish(Object.assign({ t: "lyrics", key }, cache.get(key)));
    publish({ t: "lyrics", key, loading: true });
    lookup(artist, title, String(m.album || ""), +m.durationMs || 0).then((r) => {
      cache.set(key, r);
      if (cache.size > 100) cache.delete(cache.keys().next().value);
      return r;
    }, (e) => ({ error: e.message })).then((r) => { if (want === key) publish(Object.assign({ t: "lyrics", key }, r)); });
  }

  return { onMedia, stateMsg: () => cur, parseLrc };
}

module.exports = { createLyrics, parseLrc };
