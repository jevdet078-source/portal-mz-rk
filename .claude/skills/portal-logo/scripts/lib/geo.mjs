// Точная геометрия для логотипов: примитивы, булевы операции, смещение контура, оптические поправки.
// Рисуем ФИГУРАМИ, а не «на глаз» координатами: так делают в Illustrator, и только так линии ровные.
//
//   import { circle, band, capsule, poly, rrect, line, unite, subtract, intersect, offset, thin, rot, mirrorX, svg } from './lib/geo.mjs';
//   const ring = subtract(circle(256,256,200), circle(256,256,150));
//   fs.writeFileSync('a.svg', svg({ title: 'Знак', layers: [{ id:'ring', fill:'#1780BB', shape: ring }] }));
//
// Углы — градусы от 12 часов по часовой. Все функции возвращают новый контур и не меняют исходный.
import paper from 'paper';
import * as Off from 'paperjs-offset';

paper.setup(new paper.Size(1024, 1024));
paper.settings.insertItems = false;
const { Path, CompoundPath, Point } = paper;
const rad = Math.PI / 180;
const P = p => (Array.isArray(p) ? new Point(p[0], p[1]) : new Point(p));

/** Точка на окружности: угол от 12 часов по часовой. */
export const polar = (cx, cy, r, deg) => [cx + r * Math.sin(deg * rad), cy - r * Math.cos(deg * rad)];

// ---------- примитивы
export const circle = (cx, cy, r) => new Path.Circle({ center: [cx, cy], radius: r, insert: false });
export const ellipse = (cx, cy, rx, ry) => new Path.Ellipse({ center: [cx, cy], radius: [rx, ry], insert: false });
export const fromD = d => { const c = new CompoundPath({ pathData: d, insert: false }); return c.children.length === 1 ? c.children[0].clone({ insert: false }) : c; };

/**
 * Многоугольник со скруглением. r — радиус (число или массив по вершинам).
 * smooth 0 = обычная дуга; 0.6 = непрерывная кривизна, как углы иконок iOS: нет «эффекта кости».
 * Каждый угол — ОДНА кривая с двумя узлами; глубина среза та же, что у дуги радиуса r.
 */
export function poly(points, r = 0, smooth = 0.6) {
  const n = points.length, pts = points.map(P), out = new Path({ insert: false, closed: true });
  const R = i => (Array.isArray(r) ? r[i] || 0 : r);
  const len = i => pts[(i + 1) % n].subtract(pts[i]).length;
  const info = pts.map((c, i) => {
    const u = pts[(i + n - 1) % n].subtract(c).normalize(), v = pts[(i + 1) % n].subtract(c).normalize();
    const th = Math.acos(Math.max(-1, Math.min(1, u.dot(v))));            // внутренний угол
    return { c, u, v, th, t: R(i) ? R(i) / Math.tan(th / 2) : 0 };         // t — отступ касания обычной дуги
  });
  info.forEach((k, i) => {
    if (!k.t) { out.add(new paper.Segment(k.c)); return; }
    const room = Math.min(len((i + n - 1) % n) / (info[(i + n - 1) % n].t ? 2 : 1), len(i) / (info[(i + 1) % n].t ? 2 : 1));
    if (k.t > room + 1e-6) throw new Error(`Радиус ${R(i)} не помещается в вершину ${i}: нужно ${k.t.toFixed(1)}, есть ${room.toFixed(1)}`);
    const q = Math.min(k.t * (1 + smooth), room), rr = R(i);
    const d = rr / Math.sin(k.th / 2) - rr;                                // от вершины до кривой по биссектрисе
    const h = Math.max(0, Math.min(1, (4 - 4 * d / (q * Math.cos(k.th / 2))) / 3));
    const a = k.c.add(k.u.multiply(q)), b = k.c.add(k.v.multiply(q));
    out.add(new paper.Segment(a, null, k.u.multiply(-q * h)), new paper.Segment(b, k.v.multiply(-q * h), null));
  });
  return out;
}
/** Прямоугольник по левому верхнему углу; smooth как в poly. */
export const rrect = (x, y, w, h, r = 0, smooth = 0.6) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], r, smooth);
/** Правильный многоугольник, вершина смотрит под углом a0. */
export const ngon = (cx, cy, R, n, r = 0, a0 = 0, smooth = 0.6) => poly(Array.from({ length: n }, (_, i) => polar(cx, cy, R, a0 + i * 360 / n)), r, smooth);

/** Капсула толщиной w между центрами торцов. smooth вытягивает торец, чтобы бока не «проваливались». */
export function capsule(x1, y1, x2, y2, w, smooth = 0.3) {
  const a = new Point(x1, y1), b = new Point(x2, y2), L = b.subtract(a).length, r = w / 2;
  const ex = Math.min(r * smooth, L / 2 - 0.01), k = 0.5523;
  if (L < 0.01) return circle(x1, y1, r);
  const s = new Path({ insert: false, closed: true });
  const hx = (r + Math.max(0, ex)) * (k + 0.12 * (ex > 0 ? 1 : 0));
  const add = (x, y, i, o) => s.add(new paper.Segment([x, y], i, o));
  const e = Math.max(0, ex);
  add(e, -r, [-hx, 0], null); add(L - e, -r, null, [hx, 0]);
  add(L + r, 0, [0, -r * k], [0, r * k]);
  add(L - e, r, [hx, 0], null); add(e, r, null, [-hx, 0]);
  add(-r, 0, [0, r * k], [0, -r * k]);
  s.rotate(b.subtract(a).angle, [0, 0]); s.translate(a); return s;
}

/** Открытая линия для stroke(): точки, дуга или d. */
export const line = points => new Path({ segments: points.map(P), insert: false });
export function arc(cx, cy, r, a0, a1) {
  const mid = (a0 + a1) / 2;
  return new Path.Arc({ from: polar(cx, cy, r, a0), through: polar(cx, cy, r, mid), to: polar(cx, cy, r, a1), insert: false });
}
/** Разбить кривые так, чтобы кусок поворачивал не больше чем на max°: смещение тогда точное, без граней. */
function refine(path, max = 15) {
  const c = path.clone({ insert: false });
  for (const p of c.children || [c]) for (let i = p.curves.length - 1; i >= 0; i--) {
    const cv = p.curves[i]; if (cv.isStraight()) continue;
    let turn = 0, t0 = cv.getTangentAtTime(0.001);
    for (let k = 1; k <= 12; k++) { const t1 = cv.getTangentAtTime(Math.min(0.999, k / 12)); turn += Math.abs(t0.getDirectedAngle(t1)); t0 = t1; }
    const n = Math.ceil(turn / max); let cur = cv;
    for (let k = n; k > 1; k--) { const rest = cur.divideAtTime(1 / k); if (!rest) break; cur = rest; }
  }
  return c;
}
/** Обводка → залитый контур. width — полная толщина. cap: butt | round | square; join: miter | round | bevel. */
export function stroke(path, width, { cap = 'butt', join = 'miter' } = {}) {
  return Off.offsetStroke(refine(path), width / 2, { cap, join, insert: false });
}
/** Сектор кольца — точные дуги, без приближений. cap: butt | round. a1 > a0, градусы по часовой. */
export function band(cx, cy, r, width, a0, a1, cap = 'butt') {
  const o = r + width / 2, n = r - width / 2;
  if (a1 - a0 >= 360) return subtract(circle(cx, cy, o), circle(cx, cy, n));
  const p = new Path({ insert: false, closed: true });
  const run = (R, from, to) => { // дуга кусками ≤ 90°, ручки по формуле 4/3·tan(θ/4)
    const k = Math.ceil(Math.abs(to - from) / 90 - 1e-9), st = (to - from) / k, h = 4 / 3 * Math.tan(st * rad / 4) * R;
    for (let i = 0; i <= k; i++) { const a = from + st * i, t = new Point(Math.cos(a * rad), Math.sin(a * rad)), q = polar(cx, cy, R, a);
      p.add(new paper.Segment(q, i ? t.multiply(-h) : null, i < k ? t.multiply(h) : null)); }
  };
  run(o, a0, a1); run(n, a1, a0);
  if (cap !== 'round') return clean(p);
  return clean(unite(p, circle(...polar(cx, cy, r, a0), width / 2), circle(...polar(cx, cy, r, a1), width / 2)));
}

// ---------- булевы операции (настоящие, без белых заплаток)
const fold = (op, a) => a.flat().reduce((x, y) => x[op](y, { insert: false }));
export const unite = (...a) => fold('unite', a);
export const intersect = (...a) => fold('intersect', a);
export const subtract = (a, ...b) => fold('subtract', [a, ...b]);

/** Смещение контура: + наружу, − внутрь. */
// На малом смещении (до 5 единиц) дробить дуги почти не нужно: точность та же, узлов втрое меньше.
export const offset = (s, d, join = 'round') => (d ? Off.offset(refine(s, Math.abs(d) <= 5 ? 60 : 15), d, { join, insert: false }) : s.clone({ insert: false }));
/** Негатив: белое на тёмном расплывается, поэтому контур чуть тоньше. share — доля толщины штриха (0.03 = 3 %). */
export const thin = (s, strokeWidth, share = 0.03) => clean(offset(s, -(strokeWidth * share) / 2, 'miter'));

/**
 * Поставить нарисованные фигурами буквы в строку с равными ПО ПЛОЩАДИ просветами (то же, что textOptical для шрифта).
 * Буквы одной высоты, стоят на одной линии. space, depth, minGap — в долях высоты прописных (0.2 ≈ 0.14 кегля).
 * Возвращает сдвинутые копии; gaps — ручные поправки после i-й буквы в единицах рисунка.
 */
export function setLine(glyphs, { x = 0, space = 0.2, depth = 0.16, minGap = 0.09, gaps = {}, n = 48 } = {}) {
  const bb = glyphs.map(g => g.bounds), top = Math.min(...bb.map(b => b.top)), H = Math.max(...bb.map(b => b.bottom)) - top;
  const side = glyphs.map((g, i) => Array.from({ length: n }, (_, k) => {
    const y = top + H * (k + 0.5) / n, hit = g.getIntersections(new Path.Line({ from: [bb[i].left - 9, y], to: [bb[i].right + 9, y], insert: false })).map(q => q.point.x);
    return hit.length ? [Math.min(...hit), Math.max(...hit)] : null; }));
  const out = []; let cur = x;
  glyphs.forEach((g, i) => {
    if (i) {
      const a = side[i - 1], b = side[i], r = bb[i - 1].right, l = bb[i].left; let sum = 0, min = Infinity;
      for (let k = 0; k < n; k++) {
        sum += Math.min(b[k] ? b[k][0] - l : Infinity, depth * H) + Math.min(a[k] ? r - a[k][1] : Infinity, depth * H);
        for (let j = Math.max(0, k - 5); j <= Math.min(n - 1, k + 5); j++) if (a[k] && b[j]) min = Math.min(min, b[j][0] - l + r - a[k][1]);
      }
      cur += Math.max(space * H - sum / n, minGap * H - min) + (gaps[i - 1] || 0);
    }
    out.push(tr(g, c => c.translate([cur - bb[i].left, 0]))); cur += bb[i].width;
  });
  return out;
}

// ---------- преобразования
const tr = (s, f) => { const c = s.clone({ insert: false }); f(c); return c; };
export const move = (s, dx, dy) => tr(s, c => c.translate([dx, dy]));
export const rot = (s, deg, cx = 256, cy = 256) => tr(s, c => c.rotate(deg, [cx, cy]));
export const scale = (s, k, cx = 256, cy = 256) => tr(s, c => c.scale(Array.isArray(k) ? k[0] : k, Array.isArray(k) ? k[1] : k, [cx, cy]));
export const mirrorX = (s, cx = 256) => tr(s, c => c.scale(-1, 1, [cx, 0]));
export const mirrorY = (s, cy = 256) => tr(s, c => c.scale(1, -1, [0, cy]));
/** n копий вокруг центра. */
export const around = (s, n, cx = 256, cy = 256) => Array.from({ length: n }, (_, i) => rot(s, i * 360 / n, cx, cy));

// ---------- измерения
export const box = s => { const b = s.bounds; return { x: b.x, y: b.y, w: b.width, h: b.height, cx: b.center.x, cy: b.center.y }; };
export const area = s => Math.abs(s.area);
/** Центр массы заливки (по сетке step) — для оптической центровки. */
export function centroid(shapes, step = 4) {
  let n = 0, sx = 0, sy = 0; const list = [shapes].flat(), b = list.map(s => s.bounds).reduce((a, c) => a.unite(c));
  for (let y = b.top + step / 2; y < b.bottom; y += step) for (let x = b.left + step / 2; x < b.right; x += step)
    if (list.some(s => s.contains([x, y]))) { n++; sx += x; sy += y; }
  return { x: sx / n, y: sy / n };
}
/** Вписать набор фигур в квадрат size с полем pad, с поправкой по вертикали/горизонтали к центру массы (optical 0…1). */
export function fit(shapes, { size = 512, pad = 0.06, optical = 0.3 } = {}) {
  const list = [shapes].flat(), b = list.map(s => s.bounds).reduce((a, c) => a.unite(c));
  const k = size * (1 - 2 * pad) / Math.max(b.width, b.height), c = centroid(list), free = size * pad * 0.6;
  const lim = v => Math.max(-free, Math.min(free, v));
  const dx = size / 2 - b.center.x * k + lim((b.center.x - c.x) * k * optical), dy = size / 2 - b.center.y * k + lim((b.center.y - c.y) * k * optical);
  return list.map(s => tr(s, p => { p.scale(k, [0, 0]); p.translate([dx, dy]); }));
}

/** Убрать узлы-дубликаты и лишние узлы на прямых, которые оставляют булевы операции. */
export function clean(s, eps = 0.05) {
  const c = s.clone({ insert: false });
  for (const p of c.children || [c]) {
    for (let i = p.segments.length - 1; i >= 0 && p.segments.length > 2; i--) {
      const a = p.segments[i], b = a.next; if (!b || a === b) continue;
      if (a.point.getDistance(b.point) < eps) { b.handleIn = a.handleIn; a.remove(); continue; }
      const z = a.previous; if (!z) continue;
      const straight = a.handleIn.isZero() && a.handleOut.isZero() && z.handleOut.isZero() && b.handleIn.isZero();
      if (straight && Math.abs(a.point.subtract(z.point).normalize().cross(b.point.subtract(a.point).normalize())) < 1e-4) a.remove();
    }
  }
  return c;
}
/** Контур → d с точностью prec. */
export const toD = (s, prec = 2) => (s.exportSVGData ? s.exportSVGData() : s.getPathData(null, prec));

/**
 * Готовый SVG. layers: [{ id, fill, shape | d }] снизу вверх. Без <text>, <style>, filter, обводок.
 * vb: [ширина, высота].
 */
export function svg({ title, layers, vb = [512, 512], bg = null }) {
  const esc = t => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
  const body = layers.map(l => `  <path${l.id ? ` id="${l.id}"` : ''} fill="${l.fill}" fill-rule="evenodd" d="${l.d || [l.shape].flat().map(s => toD(clean(s))).join('')}"/>`).join('\n');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${vb.map(v => +v.toFixed(2)).join(' ')}" role="img" aria-label="${esc(title)}">\n  <title>${esc(title)}</title>\n${bg ? `  <rect id="bg" width="${vb[0]}" height="${vb[1]}" fill="${bg}"/>\n` : ''}${body}\n</svg>\n`;
}
