/* global __dirname */
/**
 * Génère les tracés SVG des icônes UIcons (Magnific, ex-Freepik / Flaticon) utilisées par l'app.
 *
 * Le paquet @flaticon/flaticon-uicons ne fournit que des polices web. Plutôt que d'embarquer une
 * police de 1 Mo par style (affichage retardé, glyphes rognés), ce script lit les contours des
 * glyphes dans le .woff et écrit leurs tracés SVG dans src/components/flow/uicons-paths.ts.
 *
 * Ajouter une icône : ajouter son nom à ICONS puis lancer `node scripts/build-uicons.js`.
 * Noms disponibles : https://www.magnific.com/icons/uicons (ou les fichiers css du paquet).
 */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const PKG = path.join(__dirname, '..', 'node_modules', '@flaticon', 'flaticon-uicons', 'css');
const TS_OUT = path.join(__dirname, '..', 'src', 'components', 'Tik Tak', 'uicons-paths.ts');

/** Styles utilisés : contour arrondi (par défaut) et plein arrondi (états actifs). */
const STYLES = [
  { id: 'regular', css: 'regular/rounded.css', prefix: 'fi-rr' },
  { id: 'solid', css: 'solid/rounded.css', prefix: 'fi-sr' },
];

/** Icônes de l'application (noms UIcons). */
const ICONS = [
  // Navigation
  'home', 'compass-alt', 'plus', 'square-plus', 'comment-dots', 'user', 'search', 'mobile',
  // Flux
  'heart', 'comment', 'bookmark', 'paper-plane', 'menu-dots', 'menu-dots-vertical',
  'play', 'pause', 'expand', 'bulb', 'flame', 'star', 'sparkles', 'volume', 'volume-mute',
  // Général
  'angle-small-left', 'angle-small-right', 'arrow-up-right', 'check', 'cross-small', 'cross-circle',
  'check-circle', 'settings', 'settings-sliders', 'users', 'user-check', 'trophy', 'medal', 'crown',
  'clock', 'hourglass-end', 'time-past', 'camera', 'video-camera', 'phone-call', 'edit', 'download',
  'flag', 'moon-stars', 'picture', 'bell', 'lock', 'eye', 'trash', 'exit', 'info', 'child-head',
  'stats', 'envelope', 'key', 'link', 'copy', 'refresh', 'shield-check', 'shield-exclamation',
  'triangle-warning', 'badge-check', 'lightbulb-question', 'hand-wave', 'grid', 'file-export',
  'images', 'clapperboard', 'family', 'ban', 'minus-small', 'delete', 'sun', 'circle-half-stroke',
  'eye-crossed', 'user-add', 'document',
  // Thèmes
  'physics', 'bank', 'newspaper', 'microchip', 'thought-bubble', 'chart-line-up', 'heart-rate',
  'leaf', 'palette',
];

/* ---------- Lecture de la police ---------- */

/** Décompresse un WOFF 1.0 et renvoie ses tables. */
function readWoff(buf) {
  if (buf.toString('ascii', 0, 4) !== 'wOFF') throw new Error('Pas un fichier WOFF');
  const tables = {};
  const numTables = buf.readUInt16BE(12);
  for (let i = 0; i < numTables; i++) {
    const o = 44 + i * 20;
    const tag = buf.toString('ascii', o, o + 4);
    const offset = buf.readUInt32BE(o + 4);
    const compLength = buf.readUInt32BE(o + 8);
    const origLength = buf.readUInt32BE(o + 12);
    const raw = buf.subarray(offset, offset + compLength);
    tables[tag] = compLength < origLength ? zlib.inflateSync(raw) : raw;
  }
  return tables;
}

/** Table cmap → Map(code point → index de glyphe) (formats 4 et 12). */
function readCmap(cmap) {
  const map = new Map();
  const n = cmap.readUInt16BE(2);
  for (let i = 0; i < n; i++) {
    const off = cmap.readUInt32BE(4 + i * 8 + 4);
    const format = cmap.readUInt16BE(off);
    if (format === 12) {
      const groups = cmap.readUInt32BE(off + 12);
      for (let g = 0; g < groups; g++) {
        const p = off + 16 + g * 12;
        const start = cmap.readUInt32BE(p);
        const end = cmap.readUInt32BE(p + 4);
        const glyph = cmap.readUInt32BE(p + 8);
        for (let c = start; c <= end; c++) map.set(c, glyph + (c - start));
      }
    } else if (format === 4) {
      const segX2 = cmap.readUInt16BE(off + 6);
      const ends = off + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const ranges = deltas + segX2;
      for (let s = 0; s < segX2 / 2; s++) {
        const end = cmap.readUInt16BE(ends + s * 2);
        const start = cmap.readUInt16BE(starts + s * 2);
        const delta = cmap.readInt16BE(deltas + s * 2);
        const rangeOffset = cmap.readUInt16BE(ranges + s * 2);
        for (let c = start; c <= end && c !== 0xffff; c++) {
          let glyph;
          if (rangeOffset === 0) glyph = (c + delta) & 0xffff;
          else {
            const p = ranges + s * 2 + rangeOffset + (c - start) * 2;
            glyph = cmap.readUInt16BE(p);
            if (glyph !== 0) glyph = (glyph + delta) & 0xffff;
          }
          if (!map.has(c)) map.set(c, glyph);
        }
      }
    }
  }
  return map;
}

/** Contours d'un glyphe TrueType : liste de contours, chaque point { x, y, on }. */
function readGlyph(t, index) {
  const longLoca = t.head.readInt16BE(50) === 1;
  const loc = (i) => (longLoca ? t.loca.readUInt32BE(i * 4) : t.loca.readUInt16BE(i * 2) * 2);
  const start = loc(index);
  if (loc(index + 1) === start) return [];
  const g = t.glyf.subarray(start);
  const nContours = g.readInt16BE(0);

  if (nContours < 0) {
    // Glyphe composite : on additionne les composants (décalage seul, suffisant pour ces icônes).
    const contours = [];
    let p = 10;
    let more = true;
    while (more) {
      const flags = g.readUInt16BE(p);
      const glyph = g.readUInt16BE(p + 2);
      p += 4;
      let dx = 0;
      let dy = 0;
      if (flags & 1) {
        dx = g.readInt16BE(p);
        dy = g.readInt16BE(p + 2);
        p += 4;
      } else {
        dx = g.readInt8(p);
        dy = g.readInt8(p + 1);
        p += 2;
      }
      if (flags & 8) p += 2;
      else if (flags & 0x40) p += 4;
      else if (flags & 0x80) p += 8;
      for (const c of readGlyph(t, glyph)) contours.push(c.map((pt) => ({ ...pt, x: pt.x + dx, y: pt.y + dy })));
      more = !!(flags & 0x20);
    }
    return contours;
  }

  const endPts = [];
  for (let i = 0; i < nContours; i++) endPts.push(g.readUInt16BE(10 + i * 2));
  const nPoints = endPts[nContours - 1] + 1;
  let p = 10 + nContours * 2;
  p += 2 + g.readUInt16BE(p); // instructions

  const flags = [];
  while (flags.length < nPoints) {
    const f = g.readUInt8(p++);
    flags.push(f);
    if (f & 8) {
      const repeat = g.readUInt8(p++);
      for (let r = 0; r < repeat; r++) flags.push(f);
    }
  }
  const coords = (shortBit, sameBit) => {
    const out = [];
    let v = 0;
    for (const f of flags) {
      if (f & shortBit) {
        const d = g.readUInt8(p++);
        v += f & sameBit ? d : -d;
      } else if (!(f & sameBit)) {
        v += g.readInt16BE(p);
        p += 2;
      }
      out.push(v);
    }
    return out;
  };
  const xs = coords(2, 16);
  const ys = coords(4, 32);

  const contours = [];
  let first = 0;
  for (const end of endPts) {
    const c = [];
    for (let i = first; i <= end; i++) c.push({ x: xs[i], y: ys[i], on: !!(flags[i] & 1) });
    contours.push(c);
    first = end + 1;
  }
  return contours;
}

/** Contours TrueType (courbes quadratiques) → attribut `d` SVG, axe Y retourné. */
function toPath(contours, ascent) {
  const r = (v) => Math.round(v * 10) / 10;
  const P = (pt) => `${r(pt.x)} ${r(ascent - pt.y)}`;
  const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });
  let d = '';
  for (const pts of contours) {
    if (!pts.length) continue;
    let startIdx = pts.findIndex((pt) => pt.on);
    let startPt;
    if (startIdx === -1) {
      startPt = mid(pts[0], pts[1]);
      startIdx = 0;
    } else startPt = pts[startIdx];
    d += `M${P(startPt)}`;
    let control = null;
    for (let k = 1; k <= pts.length; k++) {
      const pt = pts[(startIdx + k) % pts.length];
      if (pt.on) {
        d += control ? `Q${P(control)} ${P(pt)}` : `L${P(pt)}`;
        control = null;
      } else if (control) {
        const m = mid(control, pt);
        d += `Q${P(control)} ${P(m)}`;
        control = pt;
      } else control = pt;
    }
    if (control) d += `Q${P(control)} ${P(startPt)}`;
    d += 'Z';
  }
  return d;
}

/* ---------- Génération ---------- */

const out = {};
let viewBox = null;

for (const style of STYLES) {
  const css = fs.readFileSync(path.join(PKG, style.css), 'utf8');
  const woffName = css.match(/url\(\.\.\/([^)]+\.woff)\) format\("woff"\)/)[1];
  const t = readWoff(fs.readFileSync(path.join(PKG, woffName)));
  const cmap = readCmap(t.cmap);
  const upm = t.head.readUInt16BE(18);
  const ascent = t.hhea.readInt16BE(4);
  const descent = t.hhea.readInt16BE(6);
  // Les glyphes UIcons occupent le carré em, posé sur la ligne de base décalée de la descente.
  const top = ascent - (ascent - descent - upm) / 2;
  viewBox = `0 0 ${upm} ${upm}`;

  const re = new RegExp(`\\.${style.prefix}-([a-z0-9-]+):before\\{content:"\\\\([0-9a-f]+)"\\}`, 'g');
  const codes = {};
  let m;
  while ((m = re.exec(css))) codes[m[1]] = parseInt(m[2], 16);

  out[style.id] = {};
  for (const name of ICONS) {
    if (codes[name] === undefined) throw new Error(`Icône « ${name} » absente du style ${style.id}`);
    const glyph = cmap.get(codes[name]);
    out[style.id][name] = toPath(readGlyph(t, glyph), top);
  }
}

const lines = [
  '// Fichier généré par scripts/build-uicons.js — ne pas modifier à la main.',
  '// Icônes UIcons par Flaticon / Magnific (https://www.magnific.com/icons/uicons).',
  '',
  `export const UICON_VIEWBOX = '${viewBox}';`,
  '',
  `export const UICON_NAMES = ${JSON.stringify(ICONS)} as const;`,
  '',
  'export type UiconName = (typeof UICON_NAMES)[number];',
  '',
  "export const UICON_PATHS: Record<'regular' | 'solid', Record<UiconName, string>> = {",
  ...STYLES.map((s) => `  ${s.id}: {\n${ICONS.map((n) => `    '${n}': '${out[s.id][n]}',`).join('\n')}\n  },`),
  '};',
  '',
];
fs.writeFileSync(TS_OUT, lines.join('\n'));
console.log(`${ICONS.length} icônes × ${STYLES.length} styles → ${path.relative(process.cwd(), TS_OUT)} (viewBox ${viewBox})`);
