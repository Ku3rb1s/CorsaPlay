// Mini-Layout-Rechner nach C-Regeln (MSVC x64): Feld auf min(Ausrichtung, pack) ausrichten,
// Struktur auf ihre groesste Ausrichtung auffuellen. Liefert Offsets und einen Leser fuer einen Buffer.
"use strict";

const PRIM = {
  i8: [1, (b, o) => b.readInt8(o)],
  u8: [1, (b, o) => b.readUInt8(o)],
  bool: [1, (b, o) => b.readUInt8(o) !== 0],
  i16: [2, (b, o) => b.readInt16LE(o)],
  u16: [2, (b, o) => b.readUInt16LE(o)],
  i32: [4, (b, o) => b.readInt32LE(o)],
  u32: [4, (b, o) => b.readUInt32LE(o)],
  f32: [4, (b, o) => b.readFloatLE(o)],
  u64: [8, (b, o) => b.readBigUInt64LE(o)],
};

// Typangaben: "f32", ["f32", 4] (Feld), ["f32", 4, 3] (Feld von Feldern), { struct }, "char[33]"
function typeInfo(t, pack) {
  if (typeof t === "string") {
    const m = /^char\[(\d+)\]$/.exec(t);
    if (m) return { size: +m[1], align: 1, read: (b, o) => cstr(b, o, +m[1]) };
    const p = PRIM[t];
    if (!p) throw new Error("unbekannter Typ " + t);
    return { size: p[0], align: Math.min(p[0], pack), read: p[1] };
  }
  if (Array.isArray(t)) {
    const [inner, ...dims] = t;
    let info = typeInfo(inner, pack);
    for (let i = dims.length - 1; i >= 0; i--) {
      const el = info, n = dims[i];
      info = { size: el.size * n, align: el.align, read: (b, o) => Array.from({ length: n }, (_, k) => el.read(b, o + k * el.size)) };
    }
    return info;
  }
  return t.__layout || struct(t.name, t.fields, pack);
}

function cstr(b, o, n) {
  let end = o;
  while (end < o + n && b[end] !== 0) end++;
  return b.toString("utf8", o, end);
}

// fields: [[name, type], ...]; Felder, deren Name mit _ beginnt, werden nicht gelesen (Fuellbytes)
function struct(name, fields, pack = 8) {
  let off = 0, align = 1;
  const out = [];
  for (const [fname, ftype] of fields) {
    const info = typeInfo(ftype, pack);
    off = Math.ceil(off / info.align) * info.align;
    out.push({ name: fname, offset: off, size: info.size, read: info.read });
    off += info.size;
    align = Math.max(align, info.align);
  }
  const size = Math.ceil(off / align) * align;
  const layout = {
    name, size, align, fields: out,
    offsetOf: (n) => { const f = out.find((x) => x.name === n); if (!f) throw new Error(name + "." + n + " fehlt"); return f.offset; },
    read(b, base = 0) {
      const r = {};
      for (const f of out) if (f.name[0] !== "_") r[f.name] = f.read(b, base + f.offset);
      return r;
    },
  };
  return layout;
}

// Strukturtyp zum Verschachteln
function def(name, fields, pack = 8) {
  const layout = struct(name, fields, pack);
  return { name, fields, __layout: { ...layout, read: (b, o) => layout.read(b, o) } };
}

module.exports = { struct, def };
