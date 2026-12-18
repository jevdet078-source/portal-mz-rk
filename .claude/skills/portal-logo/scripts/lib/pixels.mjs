// Анализ растра: маски, расстояния, «что пропадёт на малом размере», похожесть силуэтов.
export const lum = ([r, g, b]) => { const f = v => (v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
export const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
export const contrast = (a, b) => { const x = lum(rgb(a)), y = lum(rgb(b)); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

/** Маска рисунка: непрозрачное и не белое (белая подложка — не рисунок). light=true — для негатива: рисунок = всё непрозрачное. */
export function mask(px, n, light = false) {
  const m = new Uint8Array(n * n);
  for (let i = 0; i < m.length; i++) { const a = px[i * 4 + 3]; m[i] = a > 127 && (light || !(px[i * 4] > 244 && px[i * 4 + 1] > 244 && px[i * 4 + 2] > 244)) ? 1 : 0; }
  return m;
}
/** Квадрат евклидова расстояния до ближайшего пикселя со значением v. */
export function edt(m, n, v) {
  const INF = 1e9, d = new Float64Array(n * n), f = new Float64Array(n), z = new Float64Array(n + 1), q = new Int32Array(n);
  for (let i = 0; i < m.length; i++) d[i] = m[i] === v ? 0 : INF;
  const pass = (o, s) => { for (let i = 0; i < n; i++) f[i] = d[o + i * s]; let k = 0; q[0] = 0; z[0] = -INF; z[1] = INF;
    for (let i = 1; i < n; i++) { let t; do { const r = q[k]; t = (f[i] + i * i - f[r] - r * r) / (2 * i - 2 * r); } while (t <= z[k] && --k > -1); k++; q[k] = i; z[k] = t; z[k + 1] = INF; }
    k = 0; for (let i = 0; i < n; i++) { while (z[k + 1] < i) k++; d[o + i * s] = (i - q[k]) ** 2 + f[q[k]]; } };
  for (let x = 0; x < n; x++) pass(x, n); for (let y = 0; y < n; y++) pass(y * n, 1);
  return d;
}
/** Доля рисунка тоньше d (пикс. растра), т. е. исчезнет. */
export function thinShare(m, n, d) {
  const r = (d / 2) ** 2, a = edt(m, n, 0), core = new Uint8Array(m.length); let ink = 0, lost = 0;
  for (let i = 0; i < m.length; i++) core[i] = a[i] > r ? 1 : 0;
  if (!core.includes(1)) return 1;
  const b = edt(core, n, 1), R = (d / 2 + 1) ** 2;
  for (let i = 0; i < m.length; i++) if (m[i]) { ink++; if (b[i] > R) lost++; }
  return ink ? lost / ink : 0;
}
/** Доля просветов ВНУТРИ знака уже d: слипнутся. Считаем от площади рисунка. */
export function gapShare(m, n, d) {
  const pad = Math.ceil(d) + 2, N = n + pad * 2, inv = new Uint8Array(N * N).fill(1);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) inv[(y + pad) * N + x + pad] = m[y * n + x] ? 0 : 1;
  const r = (d / 2) ** 2, a = edt(inv, N, 0), core = new Uint8Array(N * N); let bad = 0, ink = 0;
  for (let i = 0; i < inv.length; i++) core[i] = a[i] > r ? 1 : 0;
  const b = edt(core, N, 1), R = (d / 2 + 1) ** 2;
  for (let i = 0; i < inv.length; i++) { if (!inv[i]) ink++; else if (b[i] > R) bad++; }
  return ink ? bad / ink : 0;
}
/** Связные части рисунка: площади по убыванию. */
export function parts(m, n) {
  const s = new Uint8Array(m), out = [];
  for (let i = 0; i < s.length; i++) if (s[i]) { let c = 0; const st = [i]; s[i] = 0;
    while (st.length) { const j = st.pop(), x = j % n; c++; for (const k of [x ? j - 1 : -1, x < n - 1 ? j + 1 : -1, j - n, j + n]) if (k >= 0 && k < s.length && s[k]) { s[k] = 0; st.push(k); } } out.push(c); }
  return out.sort((a, b) => b - a);
}
export function bounds(m, n) { let x0 = n, y0 = n, x1 = -1, y1 = -1, c = 0, sx = 0, sy = 0; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (m[y * n + x]) { c++; sx += x; sy += y; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } return { x0, y0, x1, y1, w: x1 - x0 + 1, h: y1 - y0 + 1, n: c, cx: sx / c, cy: sy / c }; }
/** Нормализация в N×N по габариту: ink — рисунок, sil — силуэт без дыр. Значения 0…1, слегка размыты. */
export function norm(m, n, N = 48) {
  const b = bounds(m, n), k = Math.max(b.w, b.h) / (N - 4), ox = (b.x0 + b.x1) / 2 - N / 2 * k, oy = (b.y0 + b.y1) / 2 - N / 2 * k;
  const get = src => { const o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let s = 0; for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { const X = Math.round(ox + (x + (i + .5) / 4) * k), Y = Math.round(oy + (y + (j + .5) / 4) * k); if (X >= 0 && Y >= 0 && X < n && Y < n) s += src[Y * n + X]; } o[y * N + x] = s / 16; } return o; };
  const out = new Uint8Array(n * n), st = []; for (let i = 0; i < n; i++) st.push(i, (n - 1) * n + i, i * n, i * n + n - 1);
  while (st.length) { const j = st.pop(); if (out[j] || m[j]) continue; out[j] = 1; const x = j % n; if (x) st.push(j - 1); if (x < n - 1) st.push(j + 1); if (j >= n) st.push(j - n); if (j < n * n - n) st.push(j + n); }
  const sil = new Uint8Array(n * n); for (let i = 0; i < sil.length; i++) sil[i] = out[i] ? 0 : 1;
  return { ink: get(m), sil: get(sil), aspect: b.w / b.h };
}
/** Мягкая мера пересечения (IoU). */
export const iou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { i += Math.min(a[k], b[k]); u += Math.max(a[k], b[k]); } return u ? i / u : 1; };
export const turn90 = (a, N = 48) => { const o = new Float32Array(a.length); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[x * N + N - 1 - y] = a[y * N + x]; return o; };
export const flip = (a, N = 48) => { const o = new Float32Array(a.length); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) o[y * N + N - 1 - x] = a[y * N + x]; return o; };
/** То же для пустоты внутри габарита: у плотных знаков различие — в просветах, а не в массе. */
const voidIou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { const x = k % 48, y = k / 48 | 0; if (x < 2 || y < 2 || x > 45 || y > 45) continue; i += Math.min(1 - a[k], 1 - b[k]); u += Math.max(1 - a[k], 1 - b[k]); } return u > 20 ? i / u : 1; };
/** Похожесть двух знаков 0…1: рисунок важнее силуэта; плотные блоки сравниваются ещё и по просветам. */
export const alike = (a, b) => 0.6 * Math.min(iou(a.ink, b.ink), voidIou(a.ink, b.ink)) + 0.4 * iou(a.sil, b.sil);
