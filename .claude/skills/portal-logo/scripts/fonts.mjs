// Подбор шрифта для надписи: слово во всех подходящих семействах на одном листе, с оптическими просветами.
//   node fonts.mjs --download                       — первый раз: открытые шрифты Google Fonts (SIL OFL и Apache) в logo-lab/_ref/fonts или LOGO_REF/fonts
//   node fonts.mjs --word SAULYQ [--word DÄRIGER] [--weight 600] [--space 0.16] --out fonts.png
//   font('logo-lab/_ref/fonts/Onest-600.ttf')       — дальше тот же файл в lib/type.mjs
// Без --download в сеть не ходит. Слово никуда не отправляется: шрифт скачивается целиком, лист рисуется на компьютере.
// Семейства отобраны по буквам: казахская кириллица и латиница 2021 года. Нет буквы — так и будет написано.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { open, shot } from './lib/chrome.mjs';
import { font, hasGlyphs, textOptical } from './lib/type.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..'), dir = path.join(process.env.LOGO_REF || path.join(root, 'logo-lab/_ref'), 'fonts');
const FAMILIES = ['Inter', 'Golos Text', 'Onest', 'Geologica', 'Commissioner', 'IBM Plex Sans', 'Montserrat', 'Rubik', 'Nunito', 'Raleway', 'Noto Sans', 'Exo 2', 'Comfortaa', 'Tektur'], WEIGHTS = [500, 600, 700];
const a = process.argv.slice(2), all = k => a.flatMap((v, i) => (v === k ? [a[i + 1]] : [])), one = (k, d) => all(k)[0] ?? d;
const file = (f, w) => path.join(dir, `${f.replace(/ /g, '')}-${w}.ttf`);
if (a.includes('--download')) {
  fs.mkdirSync(dir, { recursive: true });
  await Promise.all(FAMILIES.flatMap(f => WEIGHTS.map(async w => {
    if (fs.existsSync(file(f, w))) return;
    try {
      const css = await (await fetch(`https://fonts.googleapis.com/css2?family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@${w}`, { headers: { 'User-Agent': 'Mozilla/4.0' } })).text();
      const u = css.match(/https:\/\/fonts\.gstatic\.com\/[^)"' ]+\.ttf/); if (!u) throw new Error('нет TTF');
      fs.writeFileSync(file(f, w), Buffer.from(await (await fetch(u[0])).arrayBuffer()));
    } catch (e) { console.log(`  не скачан ${f} ${w}: ${e.message}`); }
  })));
  console.log(`Шрифтов: ${fs.readdirSync(dir).length} · ${dir}`);
}
const words = all('--word'); if (!words.length) { if (!a.includes('--download')) console.log('node fonts.mjs --word SAULYQ [--weight 600] --out fonts.png · первый раз: --download'); process.exit(a.includes('--download') ? 0 : 2); }
if (!fs.existsSync(dir)) { console.log(`Шрифтов ещё нет. Скачать один раз: node fonts.mjs --download → ${dir}`); process.exit(2); }
const w = +one('--weight', 600), space = +one('--space', 0.16), out = one('--out', 'fonts.png'), rows = [];
for (const f of FAMILIES) { if (!fs.existsSync(file(f, w))) continue; const F = font(file(f, w));
  rows.push(`<div style="border-top:1px solid #EAECF0;padding:16px 0;display:flex;align-items:center;gap:34px"><span style="width:130px;color:#667085;flex:none">${f}</span>${words.map(t => { t = t.normalize('NFC'); const g = hasGlyphs(F, t); if (!g.ok) return `<span style="color:#B42318">нет: ${g.missing.join(' ')}</span>`;
    const r = textOptical(F, t, { size: 100, space }), up = 24, dn = 30, k = 58 / r.capH; return `<svg width="${r.width * k}" height="${(r.capH + up + dn) * k}" viewBox="0 ${-r.capH - up} ${r.width} ${r.capH + up + dn}" style="flex:none;overflow:visible"><path d="${r.d}" fill="#0B2545"/></svg>`; }).join('')}</div>`); }
const { p, close } = await open(); fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
await shot(p, `<body style="margin:0;padding:24px 32px;background:#fff;font:13px Inter,Arial">${rows.join('')}</body>`, out, { width: Math.max(900, 260 + words.join('').length * 62) }); await close(); console.log(`Лист: ${out} · семейств ${rows.length} · насыщенность ${w}`);
