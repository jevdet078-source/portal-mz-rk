// Лист испытаний одного или нескольких знаков: смотреть глазами (Read по PNG), без этого знак не показывать.
//   node sheet.mjs <знак.svg> [--white <негатив.svg>] [--small <малая версия.svg>] [--small-white <…>] [--lockup <блок.svg>] [--lockup-white <…>] [--name SAULYQ] [--out sheet.png]
//   node sheet.mjs <папка> --blind <папка> [--control <папка>]  — слепой пакет (references/review.md): из папки берутся только *-mark.svg;
//       рядом лежащие *-h.svg, *-h-white.svg и *-mark-white.svg уходят на второй лист, его рецензент смотрит после брифа.
//       --control — 2–3 настоящих сильных знака вперемешку: с ними сравнивают баллы
import fs from 'node:fs';
import path from 'node:path';
import { open, shot, svgFiles, uri, viewBox } from './lib/chrome.mjs';
const a = process.argv.slice(2), o = {}, inp = [];
for (let i = 0; i < a.length; i++) a[i].startsWith('--') ? (o[a[i].slice(2)] = a[++i]) : inp.push(a[i]);
const files = svgFiles(inp); if (!files.length) { console.log('node sheet.mjs <знак.svg> [--white …] [--small …] [--lockup …] [--blind папка]'); process.exit(2); }
const read = f => f && fs.readFileSync(f, 'utf8'), { p, close } = await open();
const im = (svg, h, css = '') => `<img src="${uri(svg)}" style="height:${h}px;display:block;${css}">`;
const pathTo = f => fs.mkdirSync(path.dirname(path.resolve(f)), { recursive: true });

if (o.blind) { // знаки под случайными буквами, без имён и пояснений: крупно, в один цвет, мелко, в размытии
  const marks = files.filter(f => /-mark\.svg$/.test(f)), order = [...(marks.length ? marks : files), ...(o.control ? svgFiles([o.control]) : [])].map(f => [Math.random(), f]).sort((x, y) => x[0] - y[0]).map(x => x[1]), key = {};
  fs.mkdirSync(o.blind, { recursive: true });
  const card = (f, i) => { const s = read(f), c = String.fromCharCode(65 + i); key[c] = f; return `<div style="border:1px solid #EAECF0;border-radius:16px;padding:28px"><b style="font-size:26px">${c}</b><div style="display:flex;align-items:flex-end;gap:28px;margin-top:12px">${im(s, 220)}${im(s, 96, 'filter:brightness(0)')}${im(s, 24)}${im(s, 16)}${im(s, 96, 'filter:blur(5px)')}</div></div>`; };
  await shot(p, `<body style="margin:0;padding:32px;font:14px Inter,Arial;background:#fff"><div style="display:grid;grid-template-columns:repeat(2,1fr);gap:20px">${order.map(card).join('')}</div></body>`, path.join(o.blind, 'blind.png'));
  const sib = (f, t) => { const g = f.replace(/-mark\.svg$/, t); return g !== f && fs.existsSync(g) ? read(g) : null; };
  const two = order.map((f, i) => { const h = sib(f, '-h.svg'), hw = sib(f, '-h-white.svg'), w = sib(f, '-mark-white.svg'), c = String.fromCharCode(65 + i), box = (bg, x) => `<div style="background:${bg};border-radius:12px;padding:34px;display:flex;align-items:center;gap:40px;min-height:150px;box-sizing:border-box;border:1px solid #EAECF0">${x}</div>`;
    return h || w ? `<div style="margin-bottom:26px"><b style="font-size:26px">${c}</b><div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-top:10px">${box('#fff', h ? im(h, 130, 'max-width:100%;object-fit:contain') : im(read(f), 130))}${box('#0B2545', hw ? im(hw, 130, 'max-width:100%;object-fit:contain') : w ? im(w, 130) : '')}</div></div>` : ''; }).join('');
  if (two) await shot(p, `<body style="margin:0;padding:32px;font:14px Inter,Arial;background:#fff">${two}</body>`, path.join(o.blind, 'blind-after-brief.png'));
  fs.writeFileSync(path.join(o.blind, 'key.json'), JSON.stringify(key, null, 1)); await close(); console.log(`Слепой лист: ${path.join(o.blind, 'blind.png')} ${two ? ' · после брифа: blind-after-brief.png' : ''} · ключ: key.json (рецензенту не показывать)`); process.exit(0);
}
for (const f of files) {
  const s = read(f), w = read(o.white) || null, sm = read(o.small) || s, lk = read(o.lockup), lw = read(o['lockup-white']), sw = read(o['small-white']), nm = o.name || path.basename(f, '.svg'), out = files.length > 1 || !o.out ? path.join(path.dirname(f), '_render', path.basename(f, '.svg') + '.sheet.png') : o.out;
  const dk = w || s, dkF = w ? '' : 'filter:brightness(0) invert(1)', ds = sw || (o.small ? sm : dk), dsF = sw || (w && !o.small) ? '' : 'filter:brightness(0) invert(1)';
  const cell = (t, bg, inner, css = '') => `<div style="background:${bg};border:1px solid #EAECF0;border-radius:14px;position:relative;display:flex;align-items:center;justify-content:center;gap:26px;padding:34px 20px 20px;min-height:190px;${css}"><span style="position:absolute;left:14px;top:10px;font:11px Inter,Arial;color:${bg === '#fff' || bg[1] === 'F' ? '#667085' : '#B7C3D4'}">${t}</span>${inner}</div>`;
  const sizes = [64, 48, 32, 24, 16], row = (g, x, css) => sizes.map(z => im(z <= 24 && o.small ? x : g, z, css)).join('');
  const bar = (bg, fg, g, css) => `<div style="background:${bg};color:${fg};box-sizing:border-box;width:100%;display:flex;align-items:center;gap:14px;padding:12px 18px;border-radius:10px;font:500 14px Inter,Arial">${g(40)}<span style="flex:1"></span><span>Услуги</span><span>Справочная</span><span style="background:#335CFF;color:#fff;border-radius:8px;padding:8px 14px">Войти</span></div>`;
  const tab = (bg, fg, act) => `<div style="background:${bg};padding:10px 10px 0;border-radius:10px 10px 0 0;width:250px"><div style="background:${act};color:${fg};border-radius:8px 8px 0 0;padding:9px 12px;font:12px Segoe UI,Arial;display:flex;gap:8px;align-items:center">${act === '#fff' ? im(sm, 16) : `<span style="width:18px;height:18px;border-radius:4px;background:${/^#[0-9a-f]{6}$/i.test(o.tile || '') ? o.tile : '#1780BB'};display:flex;align-items:center;justify-content:center">${im(ds, 13, dsF)}</span>`}<span>${nm} — портал</span></div></div>`;
  const tile = (bg, css, r = 22.5) => `<div style="width:92px;height:92px;border-radius:${r}%;background:${bg};display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 1px rgba(16,24,40,.06)">${im(bg === '#fff' ? s : dk, 58, (bg === '#fff' ? '' : dkF) + css)}</div>`;
  const head = h => lk ? im(lk, h) : `${im(s, h)}<b style="font-size:17px">${nm}</b>`, headW = h => lw ? im(lw, h) : `${im(dk, h, dkF)}<b style="font-size:17px">${nm}</b>`;
  const html = `<body style="margin:0;padding:28px;background:#fff;font:13px Inter,Arial;color:#101828;width:1544px"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:14px">
  ${cell('Светлый фон', '#fff', im(s, 330), 'grid-column:span 2;min-height:400px')}${cell(w ? 'Тёмный фон — негатив' : 'Тёмный фон — негатива нет, показана заливка белым', '#0B2545', im(dk, 330, dkF), 'grid-column:span 2;min-height:400px')}
  ${cell('64 · 48 · 32 · 24 · 16', '#fff', row(s, sm), 'grid-column:span 2')}${cell('64 · 48 · 32 · 24 · 16', '#0B2545', sizes.map(z => im(z <= 24 ? ds : dk, z, z <= 24 ? dsF : dkF)).join(''), 'grid-column:span 2')}
  ${lk ? cell('Знак и слово: каждая буква, просветы, высота', '#fff', im(lk, 190, 'max-width:100%;object-fit:contain'), 'grid-column:span 2;min-height:260px') + cell('То же на тёмном', '#0B2545', lw ? im(lw, 190, 'max-width:100%;object-fit:contain') : '<span style="color:#B7C3D4">нет негатива блока</span>', 'grid-column:span 2;min-height:260px') : ''}
  ${cell('16 px под лупой', '#fff', '<canvas data-px="16" width="16" height="16" style="width:150px;height:150px;image-rendering:pixelated"></canvas>')}${cell('24 px под лупой', '#fff', '<canvas data-px="24" width="24" height="24" style="width:150px;height:150px;image-rendering:pixelated"></canvas>')}${cell('Один цвет', '#fff', im(s, 140, 'filter:brightness(0)'))}${cell('Серый: цвета различимы?', '#fff', im(s, 140, 'filter:grayscale(1)'))}
  ${cell('Размытие: силуэт держится?', '#fff', im(s, 140, 'filter:blur(7px)'))}${cell('Зеркало: нет перекоса?', '#fff', im(s, 140, 'transform:scaleX(-1)'))}${cell('Поворот 90° и 180°: нет чужих смыслов?', '#fff', im(s, 110, 'transform:rotate(90deg)') + im(s, 110, 'transform:rotate(180deg)'))}${cell('Фирменный синий', '#1780BB', im(dk, 140, dkF))}
  ${cell('Шапка портала', '#F5F7FA', `<div style="width:100%;display:grid;gap:12px">${bar('#fff', '#0E121B', head)}${bar('#0B2545', '#fff', headW)}</div>`, 'grid-column:span 2')}${cell('Вкладка браузера', '#F5F7FA', `<div>${tab('#DEE3EA', '#0E121B', '#fff')}<div style="height:12px"></div>${tab('#202124', '#E8EAED', '#35363A')}</div>`)}${cell('Иконка приложения', '#F5F7FA', tile('#fff', '') + tile('#0B2545', '', 50))}
  </div><script>const im=new Image();im.onload=()=>{};im.src=${JSON.stringify(uri(sm))};im.decode().then(()=>document.querySelectorAll('canvas').forEach(c=>{const n=c.width,g=c.getContext('2d'),r=im.naturalWidth/im.naturalHeight||1,w=r>1?n:n*r,h=r>1?n/r:n;g.imageSmoothingQuality='high';g.drawImage(im,(n-w)/2,(n-h)/2,w,h)}))</script></body>`;
  pathTo(out); await shot(p, html, out, { width: 1600 }); console.log('Лист: ' + out);
}
await close();
