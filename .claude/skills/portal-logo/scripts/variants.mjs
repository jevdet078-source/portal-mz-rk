// Комплект файлов выбранного знака.
//   node variants.mjs --name saulyq --title "Знак SAULYQ" --mark mark.svg --white mark-white.svg [--small mark-small.svg] [--small-white …]
//        [--h h.svg --h-white h-white.svg] [--v v.svg --v-white v-white.svg] [--tile "#0F5C4D"] [--mono "#0B2545"] --out <папка>
// Негатив — отдельный рисунок (geo.thin), скрипт его не выдумывает: нет --white → остановка.
import fs from 'node:fs';
import path from 'node:path';
import { optimize } from 'svgo';
import { open, uri, viewBox } from './lib/chrome.mjs';
import { contrast } from './lib/pixels.mjs';
const a = process.argv.slice(2), o = {}; for (let i = 0; i < a.length; i += 2) o[a[i].slice(2)] = a[i + 1];
for (const k of ['name', 'mark', 'white', 'out']) if (!o[k]) { console.log(`Нужен --${k}. Негатив рисуется отдельно: белое на тёмном кажется толще.`); process.exit(2); }
const rd = f => fs.readFileSync(f, 'utf8'), T = o.title || o.name, mono = o.mono || '#0B2545', tile = o.tile || '#1780BB', D = k => path.join(o.out, k);
for (const d of ['svg', 'png', 'web', 'app']) fs.mkdirSync(D(d), { recursive: true });
const opt = s => optimize(s, { multipass: true, plugins: [{ name: 'preset-default', params: { overrides: { removeViewBox: false, removeTitle: false, mergePaths: false, cleanupIds: false, convertPathData: false, removeUnknownsAndDefaults: { keepRoleAttr: true, keepAriaAttrs: true } } } }] }).data;
const one = (s, c) => s.replace(/(fill|stroke)="(?!none)[^"]*"/g, `$1="${c}"`);
const inner = s => s.replace(/<\?xml[^>]*>/, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '').replace(/<title>[\s\S]*?<\/title>/, '');
const out = {}, put = (n, s) => { out[n] = opt(s); fs.writeFileSync(D('svg/' + n + '.svg'), out[n]); };
const mark = rd(o.mark), white = rd(o.white), small = o.small ? rd(o.small) : mark, smallW = o['small-white'] ? rd(o['small-white']) : o.small ? one(small, '#FFFFFF') : white;
const n = o.name; put(`${n}-mark`, mark); put(`${n}-mark-white`, white); put(`${n}-mark-mono`, one(mark, mono)); put(`${n}-mark-black`, one(mark, '#000000')); if (o.small) { put(`${n}-mark-small`, small); put(`${n}-mark-small-white`, smallW); }
for (const k of ['h', 'v']) { if (o[k]) { put(`${n}-${k}`, rd(o[k])); put(`${n}-${k}-mono`, one(rd(o[k]), mono)); } if (o[k + '-white']) put(`${n}-${k}-white`, rd(o[k + '-white'])); else if (o[k]) console.log(`! нет негатива для блока --${k}-white`); }
/** Знак в квадрате size: доля share, подложка bg со скруглением r. */
const box = (s, { size = 512, share = 0.62, bg = null, r = 0, t = T } = {}) => { const [x, y, w, h] = viewBox(s), k = size * share / Math.max(w, h); return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" role="img" aria-label="${t}"><title>${t}</title>${bg ? `<rect width="${size}" height="${size}" rx="${r}" fill="${bg}"/>` : ''}<g transform="translate(${((size - w * k) / 2 - x * k).toFixed(2)} ${((size - h * k) / 2 - y * k).toFixed(2)}) scale(${k.toFixed(5)})">${inner(s)}</g></svg>`; };
// Вкладка: плитка с негативом видна и на светлой, и на тёмной вкладке (Safari не читает prefers-color-scheme в SVG)
const W = { 'favicon.svg': box(smallW, { size: 64, share: 0.74, bg: tile, r: 14 }), 'favicon-adaptive.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><style>.d{display:none}@media(prefers-color-scheme:dark){.l{display:none}.d{display:inline}}</style><g class="l">${inner(box(small, { size: 64, share: 0.94 }))}</g><g class="d">${inner(box(smallW, { size: 64, share: 0.94 }))}</g></svg>` };
const A = { 'ios-1024': box(white, { size: 1024, share: 0.6, bg: tile }), 'ios-dark-1024': box(white, { size: 1024, share: 0.6, bg: '#0B2545' }), 'android-foreground-432': box(white, { size: 432, share: 0.5 }), 'android-monochrome-432': box(one(white, '#FFFFFF'), { size: 432, share: 0.5 }), 'android-background-432': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 432 432"><rect width="432" height="432" fill="${tile}"/></svg>`, 'maskable-512': box(white, { size: 512, share: 0.54, bg: tile }), 'icon-512': box(white, { size: 512, share: 0.62, bg: tile, r: 112 }), 'icon-192': box(white, { size: 192, share: 0.62, bg: tile, r: 42 }), 'apple-touch-icon-180': box(white, { size: 180, share: 0.66, bg: tile }) };
for (const [f, s] of Object.entries(W)) fs.writeFileSync(D('web/' + f), f.includes('adaptive') ? s : opt(s));
for (const [f, s] of Object.entries(A)) fs.writeFileSync(D('app/' + f + '.svg'), opt(s));
const { p, close } = await open();
const png = async (s, w, f) => { const [, , vw, vh] = viewBox(s), h = Math.round(w * vh / vw); await p.setViewport({ width: w, height: h, deviceScaleFactor: 1 }); await p.setContent(`<body style="margin:0"><img src="${uri(s)}" style="width:${w}px;height:${h}px;display:block"></body>`); await p.evaluate(() => document.images[0].decode()); const b = Buffer.from(await p.screenshot({ omitBackground: true })); if (f) fs.writeFileSync(f, b); return b; };
for (const [k, s] of Object.entries(out)) for (const w of /-(h|v)(-|$)/.test(k) ? [2400] : [512, 2048]) await png(s, w, D(`png/${k}-${w}.png`));
for (const [f, s] of Object.entries(A)) await png(s, +f.match(/(\d+)$/)[1], D('app/' + f + '.png'));
// favicon.ico: 16, 32, 48 (PNG внутри ICO)
const ic = []; for (const w of [16, 32, 48]) ic.push([w, await png(W['favicon.svg'], w)]);
let off = 6 + 16 * ic.length; const hd = Buffer.alloc(off); hd.writeUInt16LE(1, 2); hd.writeUInt16LE(ic.length, 4);
ic.forEach(([w, b], i) => { const q = 6 + 16 * i; hd[q] = w; hd[q + 1] = w; hd.writeUInt16LE(1, q + 4); hd.writeUInt16LE(32, q + 6); hd.writeUInt32LE(b.length, q + 8); hd.writeUInt32LE(off, q + 12); off += b.length; });
fs.writeFileSync(D('web/favicon.ico'), Buffer.concat([hd, ...ic.map(x => x[1])])); await close();
const c = contrast(tile, '#FFFFFF'); if (c < 3) console.log(`! белый знак на плитке ${tile}: ${c.toFixed(1)}:1 — меньше 3:1, взять темнее`);
console.log(`Комплект: ${o.out} · SVG ${Object.keys(out).length} · приложение ${Object.keys(A).length} · вкладка 3`);
