// Один браузер на запуск: рендер SVG в пиксели и страниц в PNG.
import fs from 'node:fs';
import { launch } from 'puppeteer-core';

const CHROME = [process.env.CHROME, 'C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(p => p && fs.existsSync(p));

export async function open() {
  if (!CHROME) throw new Error('Не найден Chrome или Edge: укажите путь в переменной CHROME');
  const b = await launch({ executablePath: CHROME, headless: true, args: ['--force-color-profile=srgb', '--disable-lcd-text'] });
  const p = await b.newPage();
  return { b, p, close: () => b.close() };
}
export const uri = svg => 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64');
export const viewBox = svg => ((svg.match(/viewBox="([^"]+)"/) || [, '0 0 512 512'])[1]).trim().split(/[\s,]+/).map(Number);

/** SVG → RGBA без подложки, вписан в size×size. */
export async function raster(p, svg, size) {
  const [, , w, h] = viewBox(svg), k = size / Math.max(w, h);
  const s = await p.evaluate(async (src, size, W, H) => {
    const i = new Image(); i.width = W; i.height = H; i.src = src; await i.decode();
    const c = document.createElement('canvas'); c.width = c.height = size;
    const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(i, (size - W) / 2, (size - H) / 2, W, H);
    const d = g.getImageData(0, 0, size, size).data; let s = ''; for (let j = 0; j < d.length; j += 32768) s += String.fromCharCode.apply(null, d.subarray(j, j + 32768));
    return btoa(s);
  }, uri(svg.replace(/<svg\b([^>]*?)>/, (m, a) => `<svg${a.replace(/\s(width|height)="[^"]*"/g, '')} width="${w}" height="${h}">`)), size, w * k, h * k);
  return new Uint8Array(Buffer.from(s, 'base64'));
}
/** HTML → PNG во всю высоту. */
export async function shot(p, html, out, { width = 1600, scale = 1, clip = null } = {}) {
  await p.setViewport({ width, height: 900, deviceScaleFactor: scale });
  await p.setContent(html, { waitUntil: 'load' });
  await p.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map(i => i.decode().catch(() => {}))); });
  await p.screenshot(clip ? { path: out, clip } : { path: out, fullPage: true });
}
export const svgFiles = list => list.flatMap(p => !fs.existsSync(p) ? (console.error(`Нет такого файла или папки: ${p}`), process.exit(2)) : fs.statSync(p).isDirectory() ? fs.readdirSync(p).filter(f => f.endsWith('.svg')).map(f => p.replace(/[\\/]$/, '') + '/' + f) : [p]);
