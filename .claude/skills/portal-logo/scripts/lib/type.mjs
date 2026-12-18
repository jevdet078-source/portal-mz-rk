// Надписи в кривые: прямой текст и текст по дуге окружности. Результат — path d без <text>.
//
//   import { font, textD, arcTextD, measure, hasGlyphs } from './lib/type.mjs';
//   const f = font('InterDisplay-SemiBold');
//   textD(f, 'ДӘРІГЕР', { x: 256, y: 300, size: 48, tracking: 0.08, anchor: 'middle' })
//   arcTextD(f, 'E-DENSAULYQ', { cx: 256, cy: 256, r: 217, size: 26, tracking: 0.18, side: 'top' })
//
// tracking — в долях кегля (0.1 = +10 % кегля между буквами), кернинг шрифта учитывается.
// side 'top': надпись по верхней дуге, по часовой; 'bottom': по нижней, читается слева направо.
// r — радиус СРЕДНЕЙ линии строки (середина высоты прописных), так верх и низ стоят в одной полосе кольца.
// angle — центр надписи в градусах от 12 часов по часовой (по умолчанию 0 для top, 180 для bottom).
import fs from 'node:fs';
import path from 'node:path';
import opentype from 'opentype.js';
import { serialize } from './path.mjs';

const DIRS = [path.join(process.env.LOCALAPPDATA || '', 'Microsoft/Windows/Fonts'), 'C:/Windows/Fonts'];
const ALIAS = {
  'Futura-Medium': 'Futura Md BT Medium.ttf', 'Futura-Bold': 'Futura Md BT Bold.ttf', 'Futura-Book': 'Futura Bk BT Book.ttf',
  'DINPro-Regular': 'dinpro.otf', 'DINPro-Medium': 'dinpro_medium.otf', 'DINPro-Bold': 'dinpro_bold.otf',
  'DINPro-Light': 'dinpro_light.otf', 'DINPro-Black': 'dinpro_black.otf',
  'DINPro-CondMedium': 'dinpro_condensedmedium.otf', 'DINPro-CondBold': 'dinpro_condensedbold.otf',
  'Bahnschrift': 'bahnschrift.ttf', 'Arial-Bold': 'arialbd.ttf'
};
const cache = new Map();
/** Загрузить шрифт: 'Inter-SemiBold', 'InterDisplay-Bold', 'DINPro-Medium', 'Futura-Medium' или путь к файлу. */
export function font(name) {
  if (cache.has(name)) return cache.get(name);
  const file = fs.existsSync(name) ? name : ALIAS[name] || name + '.ttf';
  const full = fs.existsSync(file) ? file : DIRS.map(d => path.join(d, file)).find(fs.existsSync);
  if (!full) throw new Error('Шрифт не найден: ' + name);
  const buf = fs.readFileSync(full);
  const f = opentype.parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength));
  cache.set(name, f); return f;
}

/** Все ли символы есть в шрифте (без подмены на .notdef). */
export function hasGlyphs(f, text) {
  const missing = [...text].filter(ch => ch.trim() && f.charToGlyphIndex(ch) === 0);
  return { ok: !missing.length, missing };
}

/** Раскладка: [{glyph, x(начало), adv}] и общая ширина в единицах кегля size. */
function layout(f, text, size, tracking = 0) {
  const scale = size / f.unitsPerEm, glyphs = f.stringToGlyphs(text.normalize('NFC'));
  const res = []; let x = 0;
  glyphs.forEach((g, i) => {
    const adv = g.advanceWidth * scale;
    res.push({ g, x, adv });
    x += adv;
    if (i < glyphs.length - 1) x += f.getKerningValue(g, glyphs[i + 1]) * scale + tracking * size;
  });
  return { items: res, width: x, scale };
}

export function measure(f, text, size, tracking = 0) {
  const { width } = layout(f, text, size, tracking);
  const capH = (f.tables.os2?.sCapHeight || f.unitsPerEm * 0.7) * size / f.unitsPerEm;
  const xH = (f.tables.os2?.sxHeight || f.unitsPerEm * 0.5) * size / f.unitsPerEm;
  return { width, capH, xH };
}

const cmdsOf = (glyph, x, y, size) => glyph.getPath(x, y, size).commands;
function toCmds(otCmds, f) {
  const out = [];
  for (const k of otCmds) {
    if (k.type === 'M') out.push({ c: 'M', p: f(k.x, k.y) });
    else if (k.type === 'L') out.push({ c: 'L', p: f(k.x, k.y) });
    else if (k.type === 'C') out.push({ c: 'C', p: [...f(k.x1, k.y1), ...f(k.x2, k.y2), ...f(k.x, k.y)] });
    else if (k.type === 'Q') out.push({ c: 'Q', p: [...f(k.x1, k.y1), ...f(k.x, k.y)] });
    else if (k.type === 'Z') out.push({ c: 'Z', p: [] });
  }
  return out;
}

/** Прямая строка. y — базовая линия. anchor: start | middle | end. */
export function textD(f, text, { x = 0, y = 0, size = 32, tracking = 0, anchor = 'start', prec = 2 } = {}) {
  const L = layout(f, text, size, tracking);
  const x0 = anchor === 'middle' ? x - L.width / 2 : anchor === 'end' ? x - L.width : x;
  const all = [];
  for (const it of L.items) all.push(...toCmds(cmdsOf(it.g, x0 + it.x, y, size), (a, b) => [a, b]));
  return serialize(all, prec);
}

/** Строка по дуге. Каждая буква ставится жёстко (без искажения), повёрнутой по касательной. */
export function arcTextD(f, text, { cx = 256, cy = 256, r, size = 24, tracking = 0, side = 'top', angle, prec = 2 } = {}) {
  const L = layout(f, text, size, tracking);
  const { capH } = measure(f, text, size);
  const deg = Math.PI / 180;
  const a0 = (angle ?? (side === 'top' ? 0 : 180)) * deg;
  // базовая линия: у верхней дуги — внутри средней линии, у нижней — снаружи
  const rb = side === 'top' ? r - capH / 2 : r + capH / 2;
  const all = [];
  for (const it of L.items) {
    const s = it.x + it.adv / 2 - L.width / 2;          // смещение центра буквы от центра строки по дуге (по средней линии)
    const a = side === 'top' ? a0 + s / r : a0 - s / r;  // угол от 12 часов по часовой
    const ox = cx + rb * Math.sin(a), oy = cy - rb * Math.cos(a);
    // касательная по направлению чтения и «вверх» буквы
    const t = side === 'top' ? [Math.cos(a), Math.sin(a)] : [-Math.cos(a), -Math.sin(a)];
    const n = side === 'top' ? [Math.sin(a), -Math.cos(a)] : [-Math.sin(a), Math.cos(a)];
    const gc = cmdsOf(it.g, -it.adv / 2, 0, size);       // буква центрирована по горизонтали, базовая линия y=0, y вниз
    all.push(...toCmds(gc, (gx, gy) => [ox + gx * t[0] + (-gy) * n[0], oy + gx * t[1] + (-gy) * n[1]]));
  }
  return serialize(all, prec);
}

/** Угловая длина надписи по дуге в градусах — чтобы рассчитать разрывы, точки-разделители и т.п. */
export function arcSpanDeg(f, text, { r, size, tracking = 0 }) {
  return layout(f, text, size, tracking).width / r * 180 / Math.PI;
}

// ---------- Набор для логотипа: каждая буква отдельным контуром и выравнивание просветов по площади
/**
 * Буквы по отдельности: [{ ch, d, x, adv }] — чтобы править одну букву (срез, общий штрих, выноска).
 * gaps — ручные поправки после i-й буквы в долях кегля, напр. { 2: -0.03 }.
 */
export function letters(f, text, { x = 0, y = 0, size = 100, tracking = 0, gaps = {}, prec = 2 } = {}) {
  const chars = [...text.normalize('NFC')]; let shift = 0;
  return layout(f, text, size, tracking).items.map((it, i) => {
    const r = { ch: chars[i], x: x + it.x + shift, adv: it.adv, d: serialize(toCmds(cmdsOf(it.g, x + it.x + shift, y, size), (a, b) => [a, b]), prec) };
    shift += (gaps[i] || 0) * size; return r;
  });
}

/** Левый и правый профиль буквы по высоте прописных (n уровней), в единицах кегля 1000. */
function profile(g, capH, n = 48) {
  const cmds = g.getPath(0, 0, 1000).commands, pts = []; let px = 0, py = 0, sx = 0, sy = 0;
  const put = (x, y) => { pts.push([px, py, x, y]); px = x; py = y; };
  for (const k of cmds) {
    if (k.type === 'M') { px = sx = k.x; py = sy = k.y; } else if (k.type === 'L') put(k.x, k.y); else if (k.type === 'Z') put(sx, sy);
    else { const x0 = px, y0 = py; for (let i = 1; i <= 12; i++) { const t = i / 12, u = 1 - t;
      if (k.type === 'Q') put(u * u * x0 + 2 * u * t * k.x1 + t * t * k.x, u * u * y0 + 2 * u * t * k.y1 + t * t * k.y);
      else put(u ** 3 * x0 + 3 * u * u * t * k.x1 + 3 * u * t * t * k.x2 + t ** 3 * k.x, u ** 3 * y0 + 3 * u * u * t * k.y1 + 3 * u * t * t * k.y2 + t ** 3 * k.y); } }
  }
  const L = [], R = [];
  for (let i = 0; i < n; i++) {
    const y = -capH * (i + 0.5) / n; let lo = Infinity, hi = -Infinity;
    for (const [x1, y1, x2, y2] of pts) if ((y1 <= y && y2 > y) || (y2 <= y && y1 > y)) { const x = x1 + (y - y1) / (y2 - y1) * (x2 - x1); lo = Math.min(lo, x); hi = Math.max(hi, x); }
    L.push(lo); R.push(hi);
  }
  return { L, R };
}

/**
 * Оптический межбуквенный: просветы выравниваются ПО ПЛОЩАДИ, а не по метрикам шрифта.
 * space — средний просвет в долях кегля (0.12 плотно, 0.16 спокойно, 0.24 и больше — разрядка прописных).
 * minGap — ближе этого буквы не сходятся, даже если площадь просит (иначе слипнутся на 16 px).
 * depth — насколько глубоко просвет «затекает» в открытые буквы (L, T, Y), в долях кегля.
 * Возвращает gaps для letters() / textOptical(). Только прописные или слово одного регистра.
 */
export function opticalGaps(f, text, { space = 0.16, depth = 0.12, minGap = 0.07 } = {}) {
  const gl = f.stringToGlyphs(text.normalize('NFC')), cap = (f.tables.os2?.sCapHeight || f.unitsPerEm * 0.72) / f.unitsPerEm * 1000;
  const pr = gl.map(g => profile(g, cap)), out = {};
  for (let i = 0; i < gl.length - 1; i++) {
    const a = pr[i], b = pr[i + 1], adv = gl[i].advanceWidth / f.unitsPerEm * 1000;
    const right = Math.max(...a.R.filter(isFinite)), left = Math.min(...b.L.filter(isFinite));
    const gapAt = s => { let sum = 0, min = Infinity; for (let k = 0; k < a.R.length; k++) {
      const r = isFinite(a.R[k]) ? Math.max(a.R[k], right - depth * 1000) : right - depth * 1000, l = isFinite(b.L[k]) ? Math.min(b.L[k], left + depth * 1000) : left + depth * 1000;
      const g = adv + s + l - r; sum += g;
      for (let j = Math.max(0, k - 5); j <= Math.min(a.R.length - 1, k + 5); j++) if (isFinite(a.R[k]) && isFinite(b.L[j])) min = Math.min(min, adv + s + b.L[j] - a.R[k]); } return { mean: sum / a.R.length, min }; };
    const z = gapAt(0); let s = space * 1000 - z.mean; if (z.min + s < minGap * 1000) s = minGap * 1000 - z.min;
    out[i] = (s - f.getKerningValue(gl[i], gl[i + 1]) / f.unitsPerEm * 1000) / 1000;
  }
  return out;
}

/** Слово с оптическими просветами одной строкой d. Возвращает { d, width, capH, letters }. */
export function textOptical(f, text, { x = 0, y = 0, size = 100, space = 0.16, depth, minGap, anchor = 'start', prec = 2 } = {}) {
  const gaps = opticalGaps(f, text, { space, depth, minGap });
  const probe = letters(f, text, { size, gaps }), last = probe.at(-1), width = last.x + last.adv;
  const x0 = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
  const ls = letters(f, text, { x: x0, y, size, gaps, prec });
  return { d: ls.map(l => l.d).join(''), width, capH: measure(f, text, size).capH, letters: ls };
}
