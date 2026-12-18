// Аудит знака: что человек заметит глазом, а автор — уже нет.
//   node audit.mjs <файлы или папки .svg> [--min 24] [--json out.json] [--quiet]
// --min — самый малый размер, на котором знак обязан работать (по умолчанию 24 px, для *-small — 16 px).
// ОШИБКА — исправить до показа. ВНИМАНИЕ — исправить или объяснить одной фразой. Прохождение ≠ хороший логотип:
// идею, смысл и красоту скрипт не видит. Пороги откалиброваны на 99 образцовых символах реальных брендов (references/sources.md).
import fs from 'node:fs';
import path from 'node:path';
import { open, raster, svgFiles, viewBox } from './lib/chrome.mjs';
import { shapes } from './lib/dom.mjs';
import * as X from './lib/pixels.mjs';

const N = 384;
/** Узлы, изломы и «почти ровные» углы по контурам. */
function geometry(list, size) {
  let nodes = 0, kinks = [], off = [], dup = 0;
  for (const s of list) for (const p of s.path.children || [s.path]) {
    const seg = p.segments; nodes += seg.length;
    for (const c of p.curves) {
      if (c.length < size * 0.0006 && c.length > 0) { dup++; continue; }
      if (c.isStraight() && c.length > size * 0.04) { const a = ((c.getTangentAtTime(0).angle % 180) + 180) % 180, d = Math.abs(a - Math.round(a / 15) * 15), e = Math.abs(a - Math.round(a / 90) * 90); if (e > 0.12 && e < 2.5) off.push(`${a.toFixed(1)}°`); else if (d > 0.12 && d < 0.8) off.push(`${a.toFixed(1)}°`); }
    }
    for (const g of seg) { const i = g.previous && g.previous.curve, o = g.curve; if (!i || !o || i.length < size * 0.004 || o.length < size * 0.004 || (i.isStraight() && o.isStraight())) continue;
      const a = i.getTangentAtTime(1), b = o.getTangentAtTime(0); if (!a || !b) continue; const t = Math.abs(a.getDirectedAngle(b)); if (t > 1.2 && t < 12) kinks.push(`${t.toFixed(1)}° у (${g.point.x.toFixed(0)}, ${g.point.y.toFixed(0)})`); }
  }
  return { nodes, kinks, off: [...new Set(off)], dup };
}

export async function auditOne(p, file, { min = 24 } = {}) {
  const svg = fs.readFileSync(file, 'utf8'), E = [], W = [], I = [], name = path.basename(file, '.svg');
  const neg = /(-|_)(white|neg|dark|reversed)\b/i.test(name), [, , vw, vh] = viewBox(svg), S = Math.max(vw, vh), lockup = Math.max(vw / vh, vh / vw) > 1.6;
  // --- файл
  if (!/viewBox=/.test(svg)) E.push('нет viewBox');
  if (/<(text|tspan)[\s>]/.test(svg)) E.push('живой <text>: перевести в кривые (lib/type.mjs)');
  if (/<image[\s>]/.test(svg)) E.push('растр внутри SVG');
  if (/<(filter|foreignObject)[\s>]|filter=/.test(svg)) E.push('filter / foreignObject: тени и размытия в знаке запрещены');
  if (/(?:href|src)="(?:https?:)?\/\//.test(svg)) E.push('внешняя ссылка');
  if (/<(linear|radial)Gradient/.test(svg)) W.push('градиент: мастер-файл должен быть плоским, градиент — только дополнительной версией');
  if (/<(mask|clipPath)[\s>]/.test(svg)) W.push('mask / clipPath: вырез сделать геометрией (subtract)');
  if (/(?:^|[^-])opacity="0?\.\d/.test(svg)) W.push('прозрачность: на цветном фоне цвет поплывёт');
  if (!/<title>/.test(svg)) W.push('нет <title>');
  const list = shapes(svg).filter(s => !(s.fill === 'none' && (s.stroke === 'none' || !s.stroke)));
  if (list.some(s => s.stroke && s.stroke !== 'none')) W.push('есть stroke: в мастер-файле развернуть в контур (geo.stroke)');
  // --- цвет
  const cols = [...new Set(list.flatMap(s => [s.fill, s.stroke]).filter(c => c && c[0] === '#'))], ink = cols.filter(c => c !== '#FFFFFF');
  if (!neg && ink.length > 3) W.push(`${ink.length} цвета: ${ink.join(' ')} — больше трёх только по смыслу`);
  const bg = neg ? '#0B2545' : '#FFFFFF', weak = (neg ? cols : ink).filter(c => X.contrast(c, bg) < 3).map(c => `${c} ${X.contrast(c, bg).toFixed(1)}:1`);
  if (weak.length) W.push(`слабый контраст с ${neg ? 'тёмным' : 'белым'} фоном (< 3:1): ${weak.join(', ')} — не для мелких и несущих деталей`);
  // --- контуры
  const g = geometry(list, S);
  if (g.kinks.length) W.push(`изломы кривых (${g.kinks.length}): ${g.kinks.slice(0, 4).join('; ')}${g.kinks.length > 4 ? ' …' : ''}`);
  if (g.off.length) W.push(`почти ровные углы: ${g.off.slice(0, 5).join(', ')} — довести до 0/15/30/45/90°`);
  if (g.dup) W.push(`слипшиеся узлы: ${g.dup} (geo.clean)`);
  // --- растр
  const px = await raster(p, svg, N), m = X.mask(px, N, neg), b = X.bounds(m, N);
  if (!b.n) { E.push('пустой рендер'); return { file, name, E, W, I }; }
  const k = Math.max(b.w, b.h); let edge = 0;
  for (let i = 0; i < N; i++) { if (vw >= vh) edge += px[(i * N) * 4 + 3] > 40 || px[(i * N + N - 1) * 4 + 3] > 40 ? 1 : 0; if (vh >= vw) edge += px[i * 4 + 3] > 40 || px[((N - 1) * N + i) * 4 + 3] > 40 ? 1 : 0; }
  if (edge && !/tile|icon|app|maskable|fav/i.test(name)) E.push('рисунок касается края viewBox — обрежется');
  const size = {}; for (const s of [16, 24, 32, 48]) { const d = N / s * 0.95; /* ровно 1 px — допустимо */ size[s] = { thin: X.thinShare(m, N, d), gap: X.gapShare(m, N, d) }; }
  const q = size[min] || size[24], pc = v => Math.round(v * 100) + ' %';
  if (!lockup) {
    if (q.thin > 0.12) E.push(`на ${min} px исчезнет ${pc(q.thin)} рисунка (тоньше 1 px) — утолстить или сделать малую версию`); else if (q.thin > 0.04) W.push(`на ${min} px истончится ${pc(q.thin)} рисунка`);
    if (q.gap > 0.12) E.push(`на ${min} px слипнутся просветы (${pc(q.gap)} от рисунка уже 1 px) — раскрыть`); else if (q.gap > 0.06) W.push(`на ${min} px часть просветов уже 1 px (${pc(q.gap)})`);
    if (!/-small/i.test(name) && (size[16].thin > 0.1 || size[16].gap > 0.1)) I.push(`для 16 px нужна отдельная упрощённая версия (тонкое ${pc(size[16].thin)}, просветы ${pc(size[16].gap)})`);
    const dx = (b.cx - (b.x0 + b.x1) / 2) / k, dy = (b.cy - (b.y0 + b.y1) / 2) / k;
    if (Math.abs(dx) > 0.04) W.push(`масса смещена ${dx > 0 ? 'вправо' : 'влево'} на ${pc(Math.abs(dx))} — центровать по массе, не по габариту`);
    if (Math.abs(dy) > 0.06) I.push(`масса смещена ${dy > 0 ? 'вниз' : 'вверх'} на ${pc(Math.abs(dy))} — в плитке и круге компенсировать`);
    const ar = b.w / b.h; if (ar > 1.5 || ar < 0.67) W.push(`пропорции ${ar.toFixed(2)}:1 — в плитке приложения и вкладке знак будет мелким`);
    const pr = X.parts(m, N), tiny = pr.filter(v => v > 2 && v < b.n * 0.006).length;
    if (pr.length > 12) W.push(`${pr.length} отдельных частей — рассыпается, пересобрать в цельную форму`); if (tiny > 1) W.push(`${tiny} крошечных деталей (< 0,6 % площади)`);
    const nn = X.norm(m, N), r90 = X.iou(nn.ink, X.turn90(nn.ink)), fl = X.iou(nn.ink, X.flip(nn.ink));
    if (r90 > 0.93 && g.nodes > 8) W.push('поворот на 90° ничего не меняет — проверить чтение как «загрузка», снежинка, цветок, розетка');
    else if (fl > 0.97 && g.nodes > 40) I.push('полная зеркальная симметрия — есть ли одна точка, за которую держится взгляд?');
    // цвета, которые сольются в монохроме
    const pair = {}; const key = i => { const r = px[i * 4], gg = px[i * 4 + 1], bb = px[i * 4 + 2]; if (px[i * 4 + 3] < 250) return null; let best = null, bd = 900; for (const c of cols) { const [x, y, z] = X.rgb(c), d = (x - r) ** 2 + (y - gg) ** 2 + (z - bb) ** 2; if (d < bd) { bd = d; best = c; } } return best; };
    for (let y = 2; y < N - 2; y += 1) for (let x = 2; x < N - 2; x += 1) { const i = y * N + x, a = m[i] && key(i); if (!a) continue; for (const j of [i + 3 < m.length ? i + 3 : i, i + 3 * N < m.length ? i + 3 * N : i]) { const c = m[j] && key(j); if (c && c !== a) { const kk = [a, c].sort().join(' / '); pair[kk] = (pair[kk] || 0) + 1; } } }
    for (const [kk, v] of Object.entries(pair)) if (v > k * 0.15) { const [a, c] = kk.split(' / '); if (X.contrast(a, c) < 1.4) W.push(`${kk} соприкасаются и почти равны по светлоте — в монохроме сольются, нужен просвет`); }
    const white = list.filter((s, i) => i && s.fill === '#FFFFFF' && !/bg|base|podl|under|fon/i.test(s.id || '')); if (!neg && white.length) I.push(`белых заплаток: ${white.length} — если это вырез, сделать настоящий (subtract), иначе на цветном фоне вылезет`);
  }
  if (g.nodes > 120 && !lockup) W.push(`${g.nodes} узлов — для знака много (у сильных знаков медиана 31, у 95 % — до 112); иллюстрация вместо логотипа?`);
  return { file, name, E, W, I, nodes: g.nodes, colors: ink, size, alike: X.norm(m, N) };
}

if (process.argv[1] && path.basename(process.argv[1]) === 'audit.mjs') {
  const a = process.argv.slice(2), opt = k => (a.includes(k) ? a[a.indexOf(k) + 1] : null), files = svgFiles(a.filter((v, i) => !v.startsWith('--') && !['--min', '--json'].includes(a[i - 1])));
  if (!files.length) { console.log('node audit.mjs <svg…> [--min 24] [--json f]'); process.exit(2); }
  const { p, close } = await open(); let bad = 0; const all = [];
  for (const f of files) { let r; try { r = await auditOne(p, f, { min: +(opt('--min') || (/-small/i.test(f) ? 16 : 24)) }); } catch (e) { r = { file: f, name: path.basename(f), E: ['не разобран: ' + e.message], W: [], I: [] }; }
    all.push(r); if (r.E.length) bad++;
    if (!a.includes('--quiet') || r.E.length) { console.log(`\n${r.E.length ? '✗ ОШИБКА ' : r.W.length ? '! ВНИМАНИЕ' : '✓ чисто  '} ${r.name}  · узлов ${r.nodes ?? '—'} · цветов ${r.colors?.length ?? '—'}`); r.E.forEach(s => console.log('   ✗ ' + s)); r.W.forEach(s => console.log('   ! ' + s)); r.I.forEach(s => console.log('   · ' + s)); } }
  await close();
  if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(all.map(({ alike, ...r }) => r), null, 1));
  console.log(`\nИтого: ${files.length} · с ошибками ${bad} · с замечаниями ${all.filter(r => !r.E.length && r.W.length).length}. Дальше — глазами: node sheet.mjs …`);
  process.exit(bad ? 1 : 0);
}
