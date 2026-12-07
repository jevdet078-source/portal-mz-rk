#!/usr/bin/env node
// Конфликты классов между страницей и общими компонентами (.dc.html).
//
// Стили в <helmet><style> глобальные: правило `.ph{…}` общей шапки PortalHeader ложится на любой
// <span class="ph"> страницы, где шапка подключена. Так в полях окна «Создать отчёт» появилась белая
// плашка с линией снизу (07.12.2026). Скрипт ищет классы без префикса (без дефиса: ph, tx, ck, up, hl …),
// которые один файл объявляет в начале селектора, а другой файл той же страницы (по графу dc-import)
// ставит в разметку.
//
//   node tools/class-conflicts.mjs           — весь project/
//   node tools/class-conflicts.mjs <файл…>   — только страницы, где участвуют эти файлы
//
// Выход 1 — есть конфликт. Исправление: классы с префиксом модуля (rp-sph, ad-sph, vj-ph), не голые.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'project');
// Общие классы, которые компоненты отдают страницам намеренно (корень компонента, служебные утилиты)
const ALLOW = new Set(['ai', 'art', 'bzc', 'tk', 'tnum', 'xtable', 'xtbody', 'xtd', 'xth', 'xthead', 'xtr']);

const files = fs.readdirSync(DIR).filter((f) => f.endsWith('.dc.html'));
const src = Object.fromEntries(files.map((f) => [f, fs.readFileSync(path.join(DIR, f), 'utf8')]));
const css = (s) => (s.match(/<style[^>]*>([\s\S]*?)<\/style>/g) || []).join('\n').replace(/\/\*[\s\S]*?\*\//g, '');
const declared = (s) => {
  const out = new Set();
  css(s).split('}').forEach((b) => b.split('{')[0].split(',').forEach((x) => {
    const m = x.trim().match(/^\.([a-zA-Z][a-zA-Z0-9_]*)(?![\w-])/);
    if (m) out.add(m[1]);
  }));
  return out;
};
const used = (s) => {
  const out = new Set();
  // статические class="…" и классы, вычисляемые в логике: c:'hl', stCls:'rp-ost blue', className = '…'
  (s.match(/class="([^"]*)"/g) || []).forEach((c) => c.slice(7, -1).replace(/\{\{[^}]*\}\}/g, ' ').split(/\s+/).forEach((x) => x && out.add(x)));
  for (const m of s.matchAll(/\b(?:c|cls|\w*Cls|className|class)\s*[:=]\s*['`]([^'`]*)['`]/g)) m[1].split(/\s+/).forEach((x) => /^[a-zA-Z][\w-]*$/.test(x) && out.add(x));
  return out;
};
const imports = (s) => [...s.matchAll(/<dc-import[^>]*\bname="([^"]+)"/g)].map((m) => m[1] + '.dc.html').filter((f) => src[f]);
const reach = (f, seen = new Set([f])) => { imports(src[f]).forEach((g) => { if (!seen.has(g)) { seen.add(g); reach(g, seen); } }); return seen; };

const only = process.argv.slice(2).map((a) => path.basename(a));
const D = Object.fromEntries(files.map((f) => [f, declared(src[f])]));
const U = Object.fromEntries(files.map((f) => [f, used(src[f])]));
const found = new Map();
for (const page of files) {
  const group = [...reach(page)];
  if (only.length && !group.some((f) => only.includes(f))) continue;
  for (const a of group) for (const b of group) {
    if (a === b) continue;
    for (const c of D[a]) {
      if (c.includes('-') || ALLOW.has(c) || !U[b].has(c)) continue;
      const k = `.${c}: правило в ${a.replace('.dc.html', '')} → класс в ${b.replace('.dc.html', '')}`;
      if (!found.has(k)) found.set(k, page.replace('.dc.html', ''));
    }
  }
}
if (!found.size) { console.log('Конфликтов классов нет'); process.exit(0); }
for (const [k, p] of found) console.log(`✗ ${k} (например, страница «${p}»)`);
console.log(`\nКонфликтов: ${found.size}. Переименовать класс с префиксом модуля.`);
process.exit(1);
