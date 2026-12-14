"use strict";
// Radio wie in CabPlay (app/main/radio.js): vorbelegte Sender (Internet-Streams der UKW/DAB+-Programme), einmal pro
// Woche Stream-Adresse und Logo aus dem freien Senderverzeichnis radio-browser.info, Lauftext aus dem Stream (ICY,
// wie DAB-DLS) und Cover ueber die iTunes-Suche. Abgespielt wird von corsaplay-radio.exe (Gameface kann keinen Ton).
// Radio und Musik schliessen sich aus: Radio an -> Spotify & Co. pausieren; startet die Musik, geht das Radio aus.
//   createRadio({ dataDir, toDisplays, pauseMedia })  ->  { start, command, onMedia, stateMsg, stationsMsg, stop }
// Nachrichten an die Displays: {t:"radio", ...Zustand} und {t:"radio-stations", list:[{id,name,tag,cat,logo}]}
// Befehle vom Display: {t:"radio", cmd:"play"|"stop"|"toggle"|"step"|"vol", id?, dir?, delta?}
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const GERMAN = [
  ['1live', '1LIVE', '1LIVE', 'http://wdr-1live-live.icecast.wdr.de/wdr/1live/live/mp3/128/stream.mp3'],
  ['1live-diggi', '1LIVE DIGGI', '1LIVE diggi', 'http://wdr-1live-diggi.icecast.wdr.de/wdr/1live/diggi/mp3/128/stream.mp3'],
  ['wdr2', 'WDR 2', 'WDR 2 Rheinland', 'http://wdr-wdr2-rheinland.icecast.wdr.de/wdr/wdr2/rheinland/mp3/128/stream.mp3'],
  ['wdr4', 'WDR 4', 'WDR 4', 'http://wdr-wdr4-live.icecast.wdr.de/wdr/wdr4/live/mp3/128/stream.mp3'],
  ['swr3', 'SWR3', 'SWR3', 'https://liveradio.swr.de/sw282p3/swr3/play.mp3'],
  ['swr1', 'SWR1', 'SWR1 Baden-Württemberg', 'https://liveradio.swr.de/sw282p3/swr1bw/play.mp3'],
  ['bigfm', 'bigFM', 'bigFM Deutschland', 'https://stream.bigfm.de/deutschland/mp3-128/radio-browser'],
  ['absolut-hot', 'Absolut HOT', 'Absolut HOT', 'https://edge11.live-sm.absolutradio.de/absolut-hot/stream/mp3'],
  ['absolut-top', 'Absolut TOP', 'Absolut Top', 'https://absolut-top.live-sm.absolutradio.de/absolut-top/stream/aacp'],
  ['absolut-relax', 'Absolut relax', 'Absolut Relax', 'https://absolut-relax.live-sm.absolutradio.de/absolut-relax'],
  ['absolut-oldie', 'Absolut Oldie Classics', 'Absolut Oldie Classics', 'https://edge59.live-sm.absolutradio.de/absolut-oldieclassics/stream/mp3'],
  ['antenne-bayern', 'ANTENNE BAYERN', 'Antenne Bayern', 'http://mp3channels.webradio.antenne.de/antenne'],
  ['antenne-bayern-top40', 'ANTENNE BAYERN Top 40', 'Antenne Bayern Top 40', 'http://stream.antenne.de/top-40.aac'],
  ['bayern1', 'BAYERN 1', 'Bayern 1', 'https://dispatcher.rndfnk.com/br/br1/obb/mp3/mid'],
  ['bayern3', 'BAYERN 3', 'Bayern 3', 'https://dispatcher.rndfnk.com/br/br3/live/mp3/mid'],
  ['ndr2', 'NDR 2', 'NDR 2', 'https://icecast.ndr.de/ndr/ndr2/niedersachsen/mp3/128/stream.mp3'],
  ['njoy', 'N-JOY', 'N-JOY', 'https://icecast.ndr.de/ndr/njoy/live/mp3/128/stream.mp3'],
  ['ffn', 'radio ffn', 'radio ffn', 'https://player.ffn.de/radioffn.mp3'],
  ['radio-bollerwagen', 'Radio Bollerwagen', 'Radio Bollerwagen', 'https://player.ffn.de/radiobollerwagen.mp3'],
  ['antenne-nds', 'Antenne Niedersachsen', 'Antenne Niedersachsen', 'https://stream.antenne.com/reg01/mp3-192/Web/'],
  ['hr3', 'hr3', 'HR3', 'http://dispatcher.rndfnk.com/hr/hr3/live/mp3/128/stream.mp3'],
  ['youfm', 'YOU FM', 'YOU FM', 'https://dispatcher.rndfnk.com/hr/youfm/live/mp3/high'],
  ['ffh', 'HIT RADIO FFH', 'Hit Radio FFH', 'http://mp3.ffh.de/radioffh/hqlivestream.mp3'],
  ['antenne1', 'Antenne 1', 'Antenne 1', 'http://stream.antenne1.de/a1stg/livestream2.mp3'],
  ['regenbogen', 'Radio Regenbogen', 'Radio Regenbogen', 'https://stream.regenbogen.de/mannheim/aac-128/homepage/'],
  ['rpr1', 'RPR1.', 'RPR1', 'https://stream.rpr1.de/koblenz/mp3-128/radiobrowser'],
  ['mdr-jump', 'MDR JUMP', 'MDR Jump', 'http://mdr-284320-0.cast.mdr.de/mdr/284320/0/mp3/high/stream.mp3'],
  ['radio-saw', 'radio SAW', 'radio SAW', 'https://stream.radiosaw.de/saw-magdeburg-altmark/mp3-192'],
  ['fritz', 'Fritz', 'Fritz', 'http://dispatcher.rndfnk.com/rbb/fritz/live/mp3/mid'],
  ['rtl1046', '104.6 RTL', '104.6 RTL', 'http://stream.104.6rtl.com/rtl-live/mp3-192/radio-browser.info/'],
  ['kissfm', '98.8 KISS FM', '98.8 Kiss FM', 'http://stream.kissfm.de/kissfm/mp3-128/internetradio/'],
  ['energy', 'ENERGY', 'Radio Energy Berlin', 'http://nrj.de/berlin'],
  ['radio-hamburg', 'Radio Hamburg', 'Radio Hamburg', 'https://frontend.streamonkey.net/rhh-1036'],
  ['rsh', 'R.SH', 'R.SH', 'http://rsh.streamabc.net/regc-rshlive-mp3-128-7643923'],
  ['gong', 'Radio Gong 96.3', 'Radio Gong 96.3', 'http://radiogong-live.cast.addradio.de/radiogong/live/mp3/high'],
  ['jamfm', 'JAM FM', 'Jam FM', 'http://stream.jam.fm/jamfm-live/mp3-128/radio-browser.info/'],
  ['80s80s', '80s80s', '80s80s Radio', 'http://regiocast.streamabc.net/regc-80s80smweb2517500-mp3-192-1672667'],
  ['90s90s', '90s90s', '90s90s', 'http://streams.90s90s.de/main/mp3-192/streams.90s90s.de/'],
  ['radio-bob', 'RADIO BOB!', 'Radio BOB!', 'http://streams.radiobob.de/bob-national/mp3-192/mediaplayer'],
  ['rock-antenne', 'ROCK ANTENNE', 'Rock Antenne', 'http://mp3channels.webradio.rockantenne.de/rockantenne'],
  ['sunshine-live', 'sunshine live', 'Sunshine Live', 'http://stream.sunshine-live.de/live/mp3-192/stream.sunshine-live.de/'],
  ['schlager-radio', 'Schlager Radio', 'Schlager Radio', 'https://addrad.io/4454rnz'],
  ['paloma', 'Radio Paloma', 'Radio Paloma', 'http://icepool.silvacast.com/RADIOPALOMA.mp3'],
  ['teddy', 'Radio TEDDY', 'Radio Teddy', 'http://streamtdy.ir-media-tec.com/live/mp3-128/web/play.mp3'],
  ['klassik', 'Klassik Radio', 'Klassik Radio - Live', 'https://live.streams.klassikradio.de/klassikradio-deutschland/stream/mp3'],
  ['dlf', 'Deutschlandfunk', 'Deutschlandfunk', 'https://st01.sslstream.dlf.de/dlf/01/128/mp3/stream.mp3'],
];
const ENGLISH = [
  ['capital', 'Capital FM', 'Capital FM', 'http://media-ice.musicradio.com/CapitalMP3', 'GB'],
  ['capital-xtra', 'Capital XTRA', 'Capital XTRA', 'http://media-the.musicradio.com/CapitalXTRALondonMP3', 'GB'],
  ['heart', 'Heart UK', 'Heart UK', 'http://media-ice.musicradio.com/HeartUKMP3', 'GB'],
  ['kiss-uk', 'KISS UK', 'KISS UK', 'https://live-kiss.sharp-stream.com/kiss100.mp3', 'GB'],
  ['virgin', 'Virgin Radio UK', 'Virgin Radio UK', 'https://radio.virginradio.co.uk/stream', 'GB'],
  ['absolute', 'Absolute Radio', 'Absolute Radio', 'http://stream-ar.planetradio.co.uk/absoluteradiohigh.aac?direct=true', 'GB'],
  ['radiox', 'Radio X', 'Radio X', 'http://media-the.musicradio.com/RadioXUK', 'GB'],
  ['magic', 'Magic Radio', 'Magic Radio', 'https://stream-mz.hellorayo.co.uk/magicnational.mp3?direct=true', 'GB'],
  ['smooth', 'Smooth Radio', 'Smooth Radio', 'http://media-the.musicradio.com/SmoothEastMids', 'GB'],
  ['ghr', 'Greatest Hits Radio', 'Greatest Hits Radio', 'https://stream-mz.hellorayo.co.uk/net2westmidlands.aac?direct=true', 'GB'],
  ['kerrang', 'Kerrang! Radio', 'Kerrang', 'https://stream-al.hellorayo.co.uk/kerrang.aac?direct=true', 'GB'],
  ['classicfm', 'Classic FM', 'Classic FM', 'http://ice-the.musicradio.com/ClassicFMMP3', 'GB'],
  ['talksport', 'talkSPORT', 'talkSPORT', 'https://radio.talksport.com/stream', 'GB'],
  ['bbc-world', 'BBC World Service', 'BBC World Service', 'http://stream.live.vc.bbcmedia.co.uk/bbc_world_service', 'GB'],
];
// USA (für ATS, eigene Kategorie seit 1.14 – die ersten fünf standen vorher unter Englisch, gleiche ids):
// Country für die Fahrt, dazu Rock, Pop, Hip-Hop und Nachrichten. Alle Streams am 25.10.2026 geprüft (Audio, kein HLS).
const AMERICAN = [
  ['z100', 'Z100 New York', 'Z100', 'https://stream.revma.ihrhls.com/zc1469'],
  ['kiis', 'KIIS FM Los Angeles', '102.7 KIIS FM', 'https://stream.revma.ihrhls.com/zc185'],
  ['power1051', 'Power 105.1 New York', 'Power 105.1', 'https://stream.revma.ihrhls.com/zc1481'],
  ['q1043', 'Q104.3 New York', 'Q104.3', 'https://stream.revma.ihrhls.com/zc1465'],
  ['kexp', 'KEXP Seattle', 'KEXP', 'https://kexp.streamguys1.com/kexp160.aac'],
  ['977-country', '.977 Country', '.977 Country', 'http://26343.live.streamtheworld.com:3690/977_COUNTRY_SC'],
  ['americas-country', "America's Country", "America's Country", 'https://ais-sa2.cdnstream1.com/1976_128.mp3'],
  ['181-kickin-country', "181.FM Kickin' Country", "181.FM - Kickin' Country", 'https://listen.181fm.com/181-kickincountry_128k.mp3'],
  ['181-90s-country', "181.FM 90's Country", "181.FM - 90's Country", 'https://listen.181fm.com/181-90scountry_128k.mp3'],
  ['wsm', 'WSM 650 Nashville', 'WSM 650 Nashville, TN', 'http://stream01048.westreamradio.com/wsm-am-mp3'],
  ['boot-liquor', 'SomaFM Boot Liquor', 'SomaFM Boot Liquor (320k MP3)', 'https://ice6.somafm.com/bootliquor-320-mp3'],
  ['bluegrass-country', 'Bluegrass Country', 'Bluegrass Country', 'https://ice24.securenetsystems.net/WAMU'],
  ['outlaw-country', 'Outlaw Country Radio', 'Outlaw – Country Music Radio', 'https://r.bgp.rodeo/listen/outlaw/radio.mp3'],
  ['big98', 'The Big 98 Nashville', 'WSIX-FM 97.9 The Big 98', 'https://stream.revma.ihrhls.com/zc2157'],
  ['181-eagle', '181.FM The Eagle', '181.FM - The Eagle (Classic)', 'https://listen.181fm.com/181-eagle_128k.mp3'],
  ['wjrr', '101.1 WJRR Orlando', "101.1 WJRR Orlando's Rock Station", 'https://stream.revma.ihrhls.com/zc593'],
  ['radio-paradise-rock', 'Radio Paradise Rock Mix', 'Radio Paradise Rock Mix 320k AAC', 'http://stream.radioparadise.com/rock-320'],
  ['left-coast-70s', 'SomaFM Left Coast 70s', 'SomaFM Left Coast 70s (320k MP3)', 'https://ice5.somafm.com/seventies-320-mp3'],
  ['977-hitz', '.977 Hitz', '.977 Hitz', 'http://18493.live.streamtheworld.com/977_HITS_SC'],
  ['kiss-austin', '96.7 KISS FM Austin', '96.7 KISS FM - KHFI-FM Austin', 'https://stream.revma.ihrhls.com/zc2173'],
  ['channel955', 'Channel 955 Detroit', 'Channel 955', 'https://stream.revma.ihrhls.com/zc1145'],
  ['y100', 'Y100 Miami', 'Y100 WHYI FM 100.7 Miami', 'http://stream.revma.ihrhls.com/zc561'],
  ['west-coast', 'West Coast G-Funk', 'West Coast – G-Funk & Hip-Hop', 'https://r.bgp.rodeo/listen/west_coast/radio.mp3'],
  ['hot935', 'HOT 93.5 Old School', 'HOT 93.5 Old School', 'https://stream.revma.ihrhls.com/zc6841'],
  ['npr', 'NPR 24 Hour', 'NPR 24 Hour Program Stream', 'https://npr-ice.streamguys1.com/live.mp3'],
  ['wnyc', 'WNYC 93.9 FM', 'WNYC 93.9 FM', 'http://fm939.wnyc.org/wnycfm.aac'],
];
// I LOVE RADIO: feste Kanäle (streams.ilovemusic.de/iloveradioN.mp3): [Kanal, Name, Kurzwort für die Kachel]
const ILOVE = [[1,"I LOVE RADIO","RADIO"],[2,"2 Dance","2 DANCE"],[3,"Hip Hop","HIP HOP"],[4,"Rock Radio","ROCK"],[5,"Mashup","MASH UP"],[6,"Deutschrap Beste","DEUTSCH RAP"],[104,"Deutschrap First!","RAP FIRST"],[7,"The Beach","BEACH"],[8,"X-Mas","X-MAS"],[9,"Top 100 Charts","TOP 100"],[109,"Hits 2026","HITS 2026"],[10,"Music & Chill","CHILL"],[11,"Biggest Pop Hits","POP"],[12,"Hits History","HISTORY"],[13,"US Only Rap Radio","US RAP"],[14,"Party Hard","PARTY"],[15,"The Sun","SUN"],[16,"Greatest Hits","GREATEST"],[17,"Chillhop","CHILL HOP"],[18,"Sugar Radio","SUGAR"],[19,"Trashpop","TRASH POP"],[21,"Hardstyle","HARD STYLE"],[22,"Mainstage","MAIN STAGE"],[23,"Workout","WORKOUT"],[24,"The 90s","90s"],[25,"Malle","MALLE"],[26,"Dance History","DANCE HISTORY"],[27,"Hip Hop History","HIP HOP HISTORY"],[29,"Bass by HBZ","BASS"],[35,"Hip Hop 2026","HIP HOP 2026"],[36,"Dance 2026","DANCE 2026"],[37,"2000+ Throwbacks","2000+"],[38,"2010+ Throwbacks","2010+"]];
const BUILTIN = [
  ...GERMAN.map(([id, name, search, url]) => ({ id, name, search, url, cat: "de", cc: "DE" })),
  ...ENGLISH.map(([id, name, search, url, cc]) => ({ id, name, search, url, cat: "en", cc })),
  ...AMERICAN.map(([id, name, search, url]) => ({ id, name, search, url, cat: "us", cc: "US" })),
  ...ILOVE.map(([n, name, tag]) => ({ id: `ilove-${n}`, name: n === 1 ? name : `I LOVE ${name}`, tag, url: `https://streams.ilovemusic.de/iloveradio${n}.mp3`, cat: "ilove", fixed: true })),
];
const sortKey = (s) => (s.cat === "ilove" ? (s.name === "I LOVE RADIO" ? "" : s.name.replace(/^I LOVE\s*/, "")) : s.name);
const norm = (x) => String(x || "").toLowerCase().replace(/[^a-z0-9äöüß]+/g, "");
// iHeart-Sender haengen Daten an den Titel (text="..." song_spot="M" ...): nur Interpret und Titel behalten
function cleanStreamTitle(raw) {
  let t = String(raw || "");
  const text = /\btext="([^"]*)"/.exec(t);
  if (text) { const artist = t.slice(0, text.index).replace(/\s*-\s*$/, "").trim(); t = artist ? `${artist} - ${text[1]}` : text[1]; }
  return t.replace(/\s\w+="[^"]*"/g, "").replace(/\s+/g, " ").trim();
}
const DIRECTORY = ["https://de1.api.radio-browser.info", "https://de2.api.radio-browser.info", "https://fi1.api.radio-browser.info", "https://at1.api.radio-browser.info"];
const UA = "CorsaPlay (AC EVO display mod)";
const WEEK = 7 * 24 * 3600 * 1000;
const PLAYER = [
  path.join(process.env.TEMP || "", "corsaplay-native", "build", "Release", "corsaplay-radio.exe"),
  path.join(__dirname, "..", "native", "build", "Release", "corsaplay-radio.exe"),
  path.join(__dirname, "..", "bin", "corsaplay-radio.exe"), // Release-Paket
];

function createRadio({ dataDir, toDisplays, pauseMedia, demo = false }) {
  const dir = path.join(dataDir, "radio"), file = path.join(dir, "radio.json"), logoDir = path.join(dir, "logos");
  try { fs.mkdirSync(logoDir, { recursive: true }); } catch (e) {}
  let saved = {};
  try { saved = JSON.parse(fs.readFileSync(file, "utf8")); } catch (e) {}
  const db = { resolved: saved.resolved || {}, last: saved.last || "1live", volume: Number.isFinite(saved.volume) ? saved.volume : 60 };
  const save = () => { try { fs.writeFileSync(file + ".tmp", JSON.stringify(db, null, 2)); fs.renameSync(file + ".tmp", file); } catch (e) {} };
  const state = { current: db.last, playing: false, loading: false, title: "", artist: "", cover: "", error: "", volume: db.volume };
  // Vorschau/Screenshots (--demo-media): ein Sender "laeuft", ohne Ton und ohne Netz
  if (demo) Object.assign(state, { current: "1live", playing: true, title: "Night Drive", artist: "CorsaPlay Demo" });

  // ---------------------------------------------------------------- Logos (Datei je Sender, als data:-Adresse an die Displays)
  const logoCache = new Map();
  function logoData(id) {
    if (logoCache.has(id)) return logoCache.get(id);
    let data = "";
    for (const ext of ["png", "jpg", "webp"]) {
      const f = path.join(logoDir, `${id}.${ext}`);
      if (fs.existsSync(f)) { data = `data:${{ png: "image/png", jpg: "image/jpeg", webp: "image/webp" }[ext]};base64,${fs.readFileSync(f).toString("base64")}`; break; }
    }
    logoCache.set(id, data);
    return data;
  }
  async function fetchLogo(id, url) {
    if (!url || !/^https?:\/\//.test(url) || logoData(id)) return;
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": UA } });
      const type = String(r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
      const ext = type === "image/png" ? "png" : /^image\/jpe?g$/.test(type) ? "jpg" : type === "image/webp" ? "webp" : null; // Gameface: keine ico/svg-Logos
      if (!r.ok || !ext) return;
      const buf = Buffer.from(await r.arrayBuffer());
      if (buf.length < 200 || buf.length > 120000) return;
      fs.writeFileSync(path.join(logoDir, `${id}.${ext}`), buf);
      logoCache.delete(id);
    } catch (e) { /* ohne Logo: farbige Kachel mit Namen */ }
  }
  const stations = () => BUILTIN.map((s) => ({ id: s.id, name: s.name, tag: s.tag, cat: s.cat, url: (db.resolved[s.id] && db.resolved[s.id].url) || s.url }))
    .sort((a, b) => sortKey(a).localeCompare(sortKey(b), "de", { numeric: true, sensitivity: "base" }));
  const station = (id) => stations().find((s) => s.id === id);
  const stationsMsg = () => ({ t: "radio-stations", list: stations().map((s) => ({ id: s.id, name: s.name, tag: s.tag, cat: s.cat, logo: logoData(s.id) })) });

  // ---------------------------------------------------------------- Senderverzeichnis (hoechstens einmal pro Woche je Sender)
  async function directory(q) {
    for (const base of DIRECTORY) {
      try { const r = await fetch(base + q, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": UA } }); if (r.ok) return await r.json(); } catch (e) {}
    }
    return null;
  }
  async function refreshBuiltin() {
    let changed = false;
    for (const s of BUILTIN) {
      if (s.fixed) continue;
      const known = db.resolved[s.id];
      if (known && Date.now() - known.at < WEEK && (known.favicon === "" || logoData(s.id))) continue;
      const q = new URLSearchParams({ name: s.search, countrycode: s.cc, order: "clickcount", reverse: "true", limit: "5", hidebroken: "true" });
      const res = await directory(`/json/stations/search?${q}`);
      const hit = (res || []).find((r) => r.url_resolved && !r.hls && !/\.m3u8/i.test(r.url_resolved) && !/listenerid=/i.test(r.url_resolved) && norm(r.name).startsWith(norm(s.search)));
      if (hit) { db.resolved[s.id] = { url: hit.url_resolved, favicon: hit.favicon || "", at: Date.now() }; changed = true; await fetchLogo(s.id, hit.favicon); }
    }
    if (changed) { save(); toDisplays(stationsMsg()); console.log("[radio] Senderliste aktualisiert"); }
  }

  // ---------------------------------------------------------------- Lauftext (ICY) und Cover
  let meta = null;
  async function readMeta(url, id) {
    if (meta) meta.abort();
    const abort = new AbortController(); meta = abort;
    try {
      const r = await fetch(url, { signal: abort.signal, headers: { "Icy-MetaData": "1", "User-Agent": UA } });
      const metaint = Number(r.headers.get("icy-metaint"));
      if (!r.ok || !metaint || !r.body) return abort.abort();
      let pos = 0, metaLen = -1, metaBuf = [];
      for await (const chunk of r.body) {
        let i = 0;
        while (i < chunk.length) {
          if (metaLen < 0) {
            const skip = Math.min(metaint - pos, chunk.length - i); pos += skip; i += skip;
            if (pos === metaint) {
              if (i >= chunk.length) break;
              metaLen = chunk[i] * 16; i++; metaBuf = [];
              if (metaLen === 0) { metaLen = -1; pos = 0; }
            }
          } else {
            const take = Math.min(metaLen - metaBuf.length, chunk.length - i);
            for (let j = 0; j < take; j++) metaBuf.push(chunk[i + j]);
            i += take;
            if (metaBuf.length >= metaLen) {
              const m = /StreamTitle='(.*?)';/s.exec(Buffer.from(metaBuf).toString("utf8"));
              if (m && state.current === id) setTitle(m[1]);
              metaLen = -1; pos = 0;
            }
          }
        }
      }
    } catch (e) { /* abgebrochen oder ohne Metadaten */ }
  }
  const coverCache = new Map();
  async function setTitle(raw) {
    const t = cleanStreamTitle(raw), dash = t.indexOf(" - ");
    let [artist, title] = dash >= 0 ? [t.slice(0, dash), t.slice(dash + 3)] : ["", t];
    if (!artist && t.includes(" / ")) [title, artist] = t.split(" / ", 2);
    if (!title) [artist, title] = ["", artist];
    if (title === state.title && artist === state.artist) return;
    state.title = title; state.artist = artist; state.cover = ""; push();
    const name = ((station(state.current) || {}).name || "").toLowerCase();
    if (!artist || !title || artist.toLowerCase() === name || /nachrichten|news|verkehr|werbung|wetter/i.test(title)) return;
    const key = `${artist}|${title}`.toLowerCase();
    let cover = coverCache.get(key);
    if (cover === undefined) {
      cover = "";
      try {
        const q = new URLSearchParams({ term: `${artist} ${title}`, media: "music", entity: "song", limit: "1", country: "DE" });
        const r = await fetch(`https://itunes.apple.com/search?${q}`, { signal: AbortSignal.timeout(8000) });
        const hit = r.ok ? ((await r.json()).results || [])[0] : null;
        if (hit && hit.artworkUrl100) {
          const img = await fetch(hit.artworkUrl100.replace("100x100bb", "400x400bb"), { signal: AbortSignal.timeout(8000) });
          if (img.ok) cover = `data:image/jpeg;base64,${Buffer.from(await img.arrayBuffer()).toString("base64")}`;
        }
      } catch (e) { /* kein Cover: Senderlogo */ }
      coverCache.set(key, cover);
      if (coverCache.size > 60) coverCache.delete(coverCache.keys().next().value);
    }
    if (state.title === title && state.artist === artist) { state.cover = cover; push(); }
  }

  // ---------------------------------------------------------------- Abspielen (corsaplay-radio.exe)
  let proc = null, startedAt = 0, retries = 0, stopped = false;
  // "Klang wie im Auto" (Einstellung radioCar): wie eine Auto-Anlage mit mehreren Lautsprechern um den Fahrer, Hall; dazu mit dem
  // Tempo lauter wie in echten Autos (bis +45 % bei 180 km/h), damit das Radio den Motor uebertoent
  let car = false, gain = 1;
  function setCar(on) { on = !!on; if (on === car) return; car = on; console.log("[radio] Klang wie im Auto: " + (on ? "an" : "aus")); if (proc) send("car " + (on ? "on" : "off")); setSpeed(lastKmh); }
  // Fahrerplatz (Rechtslenker = rechts): der Helfer spiegelt dann die virtuellen Lautsprecher
  let seatRight = false;
  function setSeat(right) { right = !!right; if (right === seatRight) return; seatRight = right; if (proc) send("seat " + (right ? "right" : "left")); }
  let lastKmh = 0;
  function setSpeed(kmh) {
    lastKmh = kmh > 0 ? kmh : 0;
    const g = car ? 1 + 0.45 * Math.min(1, lastKmh / 180) : 1;
    if (Math.abs(g - gain) < 0.03 && !(g === 1 && gain !== 1)) return;
    gain = g; if (proc) send("gain " + g.toFixed(2));
  }
  function player() {
    if (proc) return proc;
    const exe = PLAYER.find((p) => fs.existsSync(p));
    if (!exe) { console.log("[radio] corsaplay-radio.exe nicht gefunden (native\\build.ps1)"); return null; }
    const p = spawn(exe, [], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    proc = p;
    let buf = "";
    p.stdout.setEncoding("utf8");
    p.stdout.on("data", (d) => {
      buf += d; let i;
      while ((i = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        let m; try { m = JSON.parse(line); } catch (e) { continue; }
        if (m.t !== "radio-player" || !state.playing) continue;
        if (m.s === "playing") { state.loading = false; state.error = ""; retries = 0; push(); }
        else if (m.s === "opening" || m.s === "buffering") { state.loading = true; push(); }
        else if (m.s === "error") {
          // Stream abgebrochen: bis zu dreimal neu verbinden (wie CabPlay), dann Fehler zeigen
          if (retries < 3) { retries++; const id = state.current; setTimeout(() => { if (state.playing && state.current === id) send("play " + station(id).url); }, 1500 * retries); }
          else { state.loading = false; state.error = "Sender nicht erreichbar"; push(); console.log("[radio] Fehler: " + (m.err || "?")); }
        }
      }
    });
    p.stderr.on("data", (d) => console.log("[radio] " + String(d).trim()));
    p.stdin.on("error", () => {});
    const end = () => { if (proc === p) proc = null; if (!stopped && state.playing) { state.playing = false; state.loading = false; push(); } };
    p.on("exit", end);
    p.on("error", (e) => { console.log("[radio] Wiedergabe startet nicht: " + e.message); end(); state.error = "Wiedergabe nicht möglich"; push(); });
    send("vol " + curve(state.volume));
    if (seatRight) send("seat right");
    if (car) send("car on");
    if (gain !== 1) send("gain " + gain.toFixed(2));
    return p;
  }
  const curve = (v) => (Math.max(0, Math.min(100, v)) / 100) ** 2; // wie CabPlay: quadratisch (50 % ~ -12 dB)
  function send(line) { const p = player(); if (p) try { p.stdin.write(line + "\n"); } catch (e) {} }
  function play(id) {
    const s = station(id || state.current) || stations()[0];
    state.current = s.id; state.playing = true; state.loading = true; state.error = ""; state.title = ""; state.artist = ""; state.cover = "";
    retries = 0; startedAt = Date.now();
    db.last = s.id; save();
    pauseMedia();
    if (!player()) { state.playing = false; state.loading = false; state.error = "Wiedergabe nicht möglich"; push(); return; } // Helfer fehlt: nicht ewig "laedt"
    send("play " + s.url);
    readMeta(s.url, s.id);
    console.log("[radio] ▶ " + s.name);
    push();
  }
  function stopPlay(quiet) {
    if (meta) { meta.abort(); meta = null; }
    if (proc) send("stop");
    if (!state.playing) return;
    state.playing = false; state.loading = false; state.title = ""; state.artist = ""; state.cover = "";
    if (!quiet) console.log("[radio] aus");
    push();
  }
  function step(dir) {
    const list = stations(), cur = station(state.current), same = list.filter((s) => !cur || s.cat === cur.cat);
    const i = Math.max(0, same.findIndex((s) => s.id === state.current));
    play(same[(i + (dir < 0 ? same.length - 1 : 1)) % same.length].id);
  }
  const stateMsg = () => ({ t: "radio", current: state.current, name: (station(state.current) || {}).name || "", playing: state.playing, loading: state.loading,
    title: state.title, artist: state.artist, cover: state.cover, error: state.error, volume: state.volume });
  let lastPush = "";
  function push() { const m = stateMsg(), k = JSON.stringify(m); if (k === lastPush) return; lastPush = k; toDisplays(m); }

  return {
    start() { setTimeout(() => refreshBuiltin().catch(() => {}), 4000); },
    stateMsg, stationsMsg, setCar, setSeat, setSpeed,
    command(m) {
      if (demo) { if (m.cmd === "play" && m.id) state.current = m.id; else if (m.cmd === "step") { const L = stations(), i = L.findIndex((x) => x.id === state.current); if (L.length) state.current = L[(i + (m.dir < 0 ? L.length - 1 : 1)) % L.length].id; } else if (m.cmd === "toggle" || m.cmd === "stop") state.playing = !state.playing && m.cmd !== "stop"; else if (m.cmd === "vol") state.volume = Math.max(0, Math.min(100, state.volume + (Number(m.delta) || 0)));
        if (m.cmd === "play" || (m.cmd === "toggle" && state.playing)) { state.playing = true; pauseMedia(); } // wie echt: Radio an pausiert die Musik
        push(); return; }
      if (m.cmd === "play") play(m.id);
      else if (m.cmd === "stop") stopPlay();
      else if (m.cmd === "toggle") { if (state.playing) stopPlay(); else play(); }
      else if (m.cmd === "step") step(m.dir || 1);
      else if (m.cmd === "vol") { state.volume = Math.max(0, Math.min(100, Math.round(state.volume + (Number(m.delta) || 0)))); db.volume = state.volume; save(); if (proc) send("vol " + curve(state.volume)); push(); }
    },
    // Musik (Windows Media Session) spielt: Radio aus – aber nicht direkt nach dem Start (Spotify meldet die Pause verzoegert)
    onMedia(ms) { if (state.playing && ms && ms.playing && ms.app !== "Demo" && Date.now() - startedAt > 3000) { console.log("[radio] Musik spielt – Radio aus"); stopPlay(true); } },
    stop() { stopped = true; stopPlay(true); if (proc) try { proc.stdin.write("quit\n"); } catch (e) {} },
  };
}
module.exports = { createRadio, cleanStreamTitle };
