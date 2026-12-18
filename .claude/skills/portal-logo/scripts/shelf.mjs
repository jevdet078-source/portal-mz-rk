// Полка: все варианты рядом и матрица похожести. Ловит «15 вариантов, а логотип один и тот же».
//   node shelf.mjs <svg или папки…> [--refs <папка или svg…>] [--own] [--out shelf.png] [--limit 0.72]
// --refs — чужие и наши прошлые знаки (серым): новый вариант не должен быть похож и на них.
// --own — добавить все наши прошлые знаки из logo-lab/variants (только символы, по одному на вариант).
// Похоже ≥ limit → код выхода 1: это повод посмотреть глазами, а не приговор (для цепочки команд — «;», не «&&»). Сравнивается форма в один цвет: перекраска и смена надписи различием не считаются.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, raster, shot, svgFiles, uri } from './lib/chrome.mjs';
import * as X from './lib/pixels.mjs';
const a = process.argv.slice(2), lists = { main: [], refs: [] }; let cur = 'main', out = 'shelf.png', limit = 0.72;
for (let i = 0; i < a.length; i++) { if (a[i] === '--refs') cur = 'refs'; else if (a[i] === '--own') lists.own = true; else if (a[i] === '--out') { out = a[++i]; } else if (a[i] === '--limit') limit = +a[++i]; else lists[cur].push(a[i]); }
if (lists.own) { // прошлые раунды: *-mark.svg в папке варианта или в svg/, у SAULYQ — только зелёный набор
  const lab = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../logo-lab/variants'), mine = new Set(svgFiles(lists.main).map(f => path.dirname(path.resolve(f))));
  if (!fs.existsSync(lab)) console.log('Нет logo-lab/variants: прошлые знаки сравнить не с чем');
  else for (const v of fs.readdirSync(lab)) for (const d of [path.join(lab, v), path.join(lab, v, 'svg')]) if (fs.existsSync(d) && fs.statSync(d).isDirectory() && !mine.has(d)) lists.refs.push(...fs.readdirSync(d).filter(f => /-mark(-green)?\.svg$/.test(f)).map(f => path.join(d, f)));
}
const items = [...svgFiles(lists.main).map(f => ({ f })), ...svgFiles(lists.refs).map(f => ({ f, ref: true }))];
if (!items.length) { console.log('node shelf.mjs <svg…> [--refs …] [--out png]'); process.exit(2); }
const { p, close } = await open(); const N = 288;
for (const t of items) { t.svg = fs.readFileSync(t.f, 'utf8'); t.name = path.basename(t.f, '.svg'); const neg = /(-|_)(white|neg|dark)\b/i.test(t.name); t.neg = neg; t.n = X.norm(X.mask(await raster(p, t.svg, N), N, neg), N); }
const own = items.filter(t => !t.ref), pairs = [];
own.forEach((x, i) => items.forEach((y, j) => { if (j > i) pairs.push({ x, y, v: X.alike(x.n, y.n) }); }));
pairs.sort((q, r) => r.v - q.v);
const hit = pairs.filter(q => q.v >= limit), fill = v => v >= limit ? '#FEE4E2' : v >= limit - 0.1 ? '#FEF0C7' : '#F9FAFB';
const val = (x, y) => (x === y ? 1 : (pairs.find(q => (q.x === x && q.y === y) || (q.x === y && q.y === x)) || { v: 0 }).v);
const small = own.length <= 16 && items.length <= 26;
const html = `<body style="margin:0;padding:32px;background:#fff;font:13px Inter,Arial;color:#101828"><div style="display:grid;grid-template-columns:repeat(${Math.min(8, Math.max(4, items.length))},1fr);gap:14px">
${items.map(t => `<figure style="margin:0;min-width:0;padding:18px;border:1px solid #EAECF0;border-radius:12px;background:${t.neg ? '#0B2545' : t.ref ? '#F9FAFB' : '#fff'}"><img src="${uri(t.svg)}" style="display:block;width:100%;height:120px;object-fit:contain"><div style="display:flex;gap:12px;align-items:center;margin-top:12px;min-width:0;flex-wrap:wrap"><img src="${uri(t.svg)}" style="height:36px;max-width:100%;object-fit:contain;filter:${t.neg ? 'none' : 'brightness(0)'}"><img src="${uri(t.svg)}" style="height:16px;max-width:60%;object-fit:contain;filter:${t.neg ? 'none' : 'brightness(0)'}"><span style="color:${t.neg ? '#D0D5DD' : '#667085'};overflow-wrap:anywhere">${t.ref ? 'реф · ' : ''}${t.name}</span></div></figure>`).join('')}</div>
${small ? `<table style="border-collapse:collapse;margin-top:28px"><tr><td></td>${items.map(t => `<td style="padding:6px;max-width:72px;font-size:10px;color:#667085;overflow-wrap:anywhere">${t.name}</td>`).join('')}</tr>${own.map(x => `<tr><td style="padding:6px 12px 6px 0;font-weight:600">${x.name}</td>${items.map(y => { const v = val(x, y); return `<td style="padding:8px 10px;text-align:center;border:2px solid #fff;background:${x === y ? '#fff' : fill(v)}">${x === y ? '' : Math.round(v * 100)}</td>`; }).join('')}</tr>`).join('')}</table>` : ''}</body>`;
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); await shot(p, html, out); await close();
const avg = pairs.filter(q => !q.y.ref), mean = avg.reduce((s, q) => s + q.v, 0) / (avg.length || 1);
console.log(`Лист: ${out}\nСредняя похожесть вариантов: ${Math.round(mean * 100)} % · пар выше порога ${Math.round(limit * 100)} %: ${hit.length}`);
hit.slice(0, 12).forEach(q => console.log(`  ✗ ${Math.round(q.v * 100)} %  ${q.x.name} ↔ ${q.y.name}${q.y.ref ? ' (референс)' : ''}`));
if (!hit.length) pairs.slice(0, 3).forEach(q => console.log(`  ближе всех: ${Math.round(q.v * 100)} %  ${q.x.name} ↔ ${q.y.name}`));
process.exit(hit.length ? 1 : 0);
