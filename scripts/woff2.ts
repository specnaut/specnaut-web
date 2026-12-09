/**
 * Reads what a fallback face is matched on out of a woff2 file: its tables, the glyph a character
 * maps to, and a glyph's advance, at any point of a variable font's design space. Only the tables
 * woff2 never transforms are read (head, hhea, hmtx untransformed, cmap, fvar, avar, HVAR), so the
 * glyph outlines are never rebuilt. Pure: bytes in, numbers out.
 */
import { brotliDecompressSync } from "node:zlib";

/** The woff2 spec's known-table index: a table whose tag is in it is named by its position. */
const KNOWN_TAGS = ("cmap head hhea hmtx maxp name OS/2 post cvt  fpgm glyf loca prep CFF  VORG " +
  "EBDT EBLC gasp hdmx kern LTSH PCLT VDMX vhea vmtx BASE GDEF GPOS GSUB EBSC JSTF MATH CBDT " +
  "CBLC COLR CPAL SVG  sbix acnt avar bdat bloc bsln cvar fdsc feat fmtx fvar gvar hsty just " +
  "lcar mort morx opbd prop trak Zapf Silf Glat Gloc Feat Sill").match(/.{4}\s?/g)!
  .map((tag) => tag.slice(0, 4));

/** The tables of a woff2 file, decompressed: tag → bytes, a transformed one as transformed. */
export function woff2Tables(file: Uint8Array): Map<string, DataView> {
  const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
  if (view.getUint32(0) !== 0x774f4632) throw new Error("not a woff2 file");
  let at = 48;
  const base128 = () => {
    let value = 0;
    for (let i = 0; i < 5; i++) {
      const byte = file[at++];
      value = value * 128 + (byte & 0x7f);
      if (!(byte & 0x80)) return value;
    }
    throw new Error("bad UIntBase128");
  };
  const entries: { tag: string; length: number }[] = [];
  for (let i = view.getUint16(12); i > 0; i--) {
    const flags = file[at++];
    let tag = KNOWN_TAGS[flags & 0x3f];
    if ((flags & 0x3f) === 0x3f) {
      tag = String.fromCharCode(...file.subarray(at, at + 4));
      at += 4;
    }
    const original = base128();
    const transformed = ["glyf", "loca"].includes(tag) ? flags >> 6 !== 3 : flags >> 6 !== 0;
    entries.push({
      tag: transformed ? `${tag}*` : tag,
      length: transformed ? base128() : original,
    });
  }
  const data = brotliDecompressSync(file.subarray(at, at + view.getUint32(20)));
  const tables = new Map<string, DataView>();
  let offset = 0;
  for (const { tag, length } of entries) {
    tables.set(tag, new DataView(data.buffer, data.byteOffset + offset, length));
    offset += length;
  }
  return tables;
}

/** The glyph `cmap` maps `code` to, from its Unicode BMP subtable (format 4); 0 when none. */
export function glyphOf(cmap: DataView, code: number): number {
  for (let r = 0; r < cmap.getUint16(2); r++) {
    const platform = cmap.getUint16(4 + r * 8), encoding = cmap.getUint16(6 + r * 8);
    const sub = cmap.getUint32(8 + r * 8);
    const unicode = (platform === 3 && encoding === 1) || (platform === 0 && encoding <= 4);
    if (!unicode || cmap.getUint16(sub) !== 4) continue;
    const segments = cmap.getUint16(sub + 6) / 2;
    const ends = sub + 14, starts = ends + segments * 2 + 2;
    const deltas = starts + segments * 2, ranges = deltas + segments * 2;
    for (let i = 0; i < segments; i++) {
      if (cmap.getUint16(ends + i * 2) < code) continue;
      const start = cmap.getUint16(starts + i * 2);
      if (start > code) return 0;
      const delta = cmap.getInt16(deltas + i * 2);
      const range = cmap.getUint16(ranges + i * 2);
      if (range === 0) return (code + delta) & 0xffff;
      const glyph = cmap.getUint16(ranges + i * 2 + range + (code - start) * 2);
      return glyph === 0 ? 0 : (glyph + delta) & 0xffff;
    }
  }
  throw new Error("no Unicode BMP cmap");
}

/** `user` (an axis tag → its value, `wght: 800`) as fvar's normalized coordinates, -1 to 1. */
function normalized(fvar: DataView, user: Record<string, number>): number[] {
  const axes = fvar.getUint16(4), size = fvar.getUint16(10);
  const coords: number[] = [];
  for (let i = 0; i < fvar.getUint16(8); i++) {
    const at = axes + i * size;
    const tag = String.fromCharCode(...[0, 1, 2, 3].map((b) => fvar.getUint8(at + b)));
    const [min, def, max] = [4, 8, 12].map((o) => fvar.getInt32(at + o) / 65536);
    const value = Math.min(max, Math.max(min, user[tag] ?? def));
    coords.push(
      value < def ? (value - def) / (def - min) : value > def ? (value - def) / (max - def) : 0,
    );
  }
  return coords;
}

/** How much of a variation region applies at `coords`: the product of each axis's tent. */
function regionScalar(regions: DataView, region: number, coords: number[]): number {
  const axisCount = regions.getUint16(0);
  return coords.reduce((scalar, coord, axis) => {
    const at = 4 + (region * axisCount + axis) * 6;
    const [start, peak, end] = [0, 2, 4].map((o) => regions.getInt16(at + o) / 16384);
    if (peak === 0 || coord === peak) return scalar;
    if (start > peak || peak > end || (start < 0 && end > 0)) return scalar;
    if (coord < start || coord > end) return 0;
    return scalar *
      (coord < peak ? (coord - start) / (peak - start) : (end - coord) / (end - peak));
  }, 1);
}

/** The HVAR delta to `glyph`'s advance at `coords`. */
function advanceDelta(hvar: DataView, glyph: number, coords: number[]): number {
  const store = hvar.getUint32(4), map = hvar.getUint32(8);
  let outer = 0, inner = glyph;
  if (map) {
    const format = hvar.getUint8(map), entry = hvar.getUint8(map + 1);
    const count = format === 0 ? hvar.getUint16(map + 2) : hvar.getUint32(map + 2);
    const size = ((entry & 0x30) >> 4) + 1, bits = (entry & 0x0f) + 1;
    const at = map + (format === 0 ? 4 : 6) + Math.min(glyph, count - 1) * size;
    let value = 0;
    for (let b = 0; b < size; b++) value = value * 256 + hvar.getUint8(at + b);
    [outer, inner] = [Math.floor(value / 2 ** bits), value % 2 ** bits];
  }
  const regions = new DataView(hvar.buffer, hvar.byteOffset + store + hvar.getUint32(store + 2));
  const data = store + hvar.getUint32(store + 8 + outer * 4);
  const words = hvar.getUint16(data + 2), long = (words & 0x8000) !== 0, wide = words & 0x7fff;
  const indexes = hvar.getUint16(data + 4);
  const row = wide * (long ? 4 : 2) + (indexes - wide) * (long ? 2 : 1);
  let at = data + 6 + indexes * 2 + inner * row, delta = 0;
  for (let k = 0; k < indexes; k++) {
    const region = hvar.getUint16(data + 6 + k * 2);
    const value = k < wide
      ? (long ? hvar.getInt32(at) : hvar.getInt16(at))
      : (long ? hvar.getInt16(at) : hvar.getInt8(at));
    at += k < wide ? (long ? 4 : 2) : (long ? 2 : 1);
    delta += value * regionScalar(regions, region, coords);
  }
  return delta;
}

/**
 * Each glyph's advance, in font units: from hmtx, moved by HVAR to the point `axes` names in a
 * variable font's design space. A variable font with an avar table is refused: its mapping of
 * the axes is not applied here, and the widths would be quietly wrong.
 */
export function advances(tables: Map<string, DataView>, axes: Record<string, number> = {}) {
  const hhea = tables.get("hhea"), hmtx = tables.get("hmtx");
  if (!hhea || !hmtx) throw new Error("no untransformed hhea and hmtx");
  const metrics = hhea.getUint16(34);
  const base = (glyph: number) => hmtx.getUint16(Math.min(glyph, metrics - 1) * 4);
  const fvar = tables.get("fvar"), hvar = tables.get("HVAR");
  if (!Object.keys(axes).length) return base;
  if (!fvar || !hvar) throw new Error("axes asked of a font with no fvar and HVAR");
  if (tables.has("avar")) throw new Error("avar is not applied");
  const coords = normalized(fvar, axes);
  return (glyph: number) => base(glyph) + advanceDelta(hvar, glyph, coords);
}
