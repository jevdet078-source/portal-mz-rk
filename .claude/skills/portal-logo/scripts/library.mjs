// Библиотека 1 432 настоящих логотипов для учёбы и проверки «не занято ли». НЕ для копирования: это чужие товарные знаки.
//   node library.mjs --download        — первый раз: 15 МБ с GitHub в logo-lab/_ref (вне git) или в папку LOGO_REF
//   node library.mjs --find heart [--technique negative-space] [--type abstract] [--exemplary] [--n 24] [--copy <папка>]
// Без --download в сеть не ходит и ничего не создаёт. Искать по форме (arc, fold, square, letter K), а не только по предмету. --copy складывает найденное в папку: дальше shelf.mjs … --refs <папка>.
// Перекос: в основном IT-бренды. Здравоохранения и госорганов почти нет — их смотреть отдельно (references/kazakhstan.md).
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const SHA = '9e92d677c1c4b971c13f492d62d81a3de7d27442', URL = 'https://github.com/kaankiziltug/logo-design-skill';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..'), dir = path.join(process.env.LOGO_REF || path.join(root, 'logo-lab/_ref'), 'logo-design-skill');
const lib = path.join(dir, 'skills/logo-design/assets/library'), git = (...a) => execFileSync('git', ['-c', 'core.hooksPath=/dev/null', ...a], { stdio: ['ignore', 'ignore', 'inherit'] });
if (!fs.existsSync(path.join(lib, 'catalog.json'))) { if (!process.argv.includes('--download')) { console.log(`Библиотеки ещё нет. Скачать один раз: node library.mjs --download\n  откуда: ${URL} (MIT, фиксированная версия)\n  куда:   ${dir}\n  другая папка: переменная LOGO_REF`); process.exit(2); } console.log('Скачиваю библиотеку (фиксированная версия)…'); fs.mkdirSync(dir, { recursive: true }); git('-C', dir, 'init', '-q'); git('-C', dir, 'fetch', '-q', '--depth', '1', URL, SHA); git('-C', dir, 'checkout', '-q', SHA, '--', 'LICENSE', 'skills/logo-design/assets/library'); }
const a = process.argv.slice(2), o = {}; for (let i = 0; i < a.length; i++) if (a[i].startsWith('--')) o[a[i].slice(2)] = a[i + 1] && !a[i + 1].startsWith('--') ? a[++i] : true;
let r = JSON.parse(fs.readFileSync(path.join(lib, 'catalog.json'), 'utf8')); const has = (v, q) => JSON.stringify(v ?? '').toLowerCase().includes(String(q).toLowerCase());
if (o.find) r = r.filter(x => has([x.subject, x.note, x.geometry, x.brand], o.find)); if (o.technique) r = r.filter(x => has(x.techniques, o.technique)); if (o.type) r = r.filter(x => has(x.mark_type, o.type)); if (o.exemplary) r = r.filter(x => x.exemplary);
console.log('Найдено: ' + r.length); const n = +(o.n || 24);
r.slice(0, n).forEach(x => console.log(`  ${x.file.padEnd(28)} ${x.mark_type} · ${(x.techniques || []).join(', ')} · ${x.subject || ''}`));
if (o.copy) { fs.mkdirSync(o.copy, { recursive: true }); r.slice(0, n).forEach(x => fs.copyFileSync(path.join(lib, 'svg', x.file), path.join(o.copy, x.file))); console.log('Скопировано в ' + o.copy); }
