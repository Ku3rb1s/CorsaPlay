// Packt native/launcher/png/<groesse>.png zu native/launcher/corsaplay.ico (PNG-Eintraege, ab Windows Vista).
// Die PNGs zeichnet tools/icon-draw.js im Browser (Canvas): Carbon-Quadrat, weisser Rahmen, rotes Abspiel-Dreieck,
// rot-weisse Curbs unten. 512 px liegt als native/launcher/png/512.png fuer README/Release-Seite daneben.
"use strict";
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "..", "native", "launcher", "png");
const sizes = [16, 20, 24, 32, 40, 48, 64, 128, 256].filter((s) => fs.existsSync(path.join(dir, s + ".png")));
const imgs = sizes.map((s) => fs.readFileSync(path.join(dir, s + ".png")));
const head = Buffer.alloc(6 + 16 * sizes.length);
head.writeUInt16LE(1, 2); head.writeUInt16LE(sizes.length, 4);
let off = head.length;
sizes.forEach((s, k) => {
  const e = 6 + 16 * k;
  head[e] = s >= 256 ? 0 : s; head[e + 1] = s >= 256 ? 0 : s;
  head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(imgs[k].length, e + 8); head.writeUInt32LE(off, e + 12); off += imgs[k].length;
});
const out = path.join(__dirname, "..", "native", "launcher", "corsaplay.ico");
fs.writeFileSync(out, Buffer.concat([head, ...imgs]));
console.log(path.basename(out) + ": " + sizes.join(", ") + " px, " + fs.statSync(out).size + " Bytes");
