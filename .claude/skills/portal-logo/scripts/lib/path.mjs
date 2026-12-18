// Мини-библиотека для SVG path: разбор в абсолютные команды, разбиение на подконтуры,
// габариты, трансформации, сериализация. Без зависимостей.

const NUM = /-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi;
const ARGC = { m: 2, l: 2, h: 1, v: 1, c: 6, s: 4, q: 4, t: 2, a: 7, z: 0 };

/** Разбор d → [{c:'M'|'L'|'C'|'Q'|'Z', p:[x,y,...]}] в абсолютных координатах. H/V/S/T → L/C/Q. */
export function parse(d) {
  const tokens = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/gi) || [];
  const out = [];
  let i = 0, cmd = null, x = 0, y = 0, sx = 0, sy = 0, lcx = null, lcy = null, lqx = null, lqy = null;
  const num = () => parseFloat(tokens[i++]);
  while (i < tokens.length) {
    if (/[a-zA-Z]/.test(tokens[i])) cmd = tokens[i++];
    const lc = cmd.toLowerCase();
    const rel = cmd !== cmd.toUpperCase();
    if (lc === 'z') { out.push({ c: 'Z', p: [] }); x = sx; y = sy; lcx = lqx = null; cmd = null; continue; }
    if (ARGC[lc] === undefined) throw new Error('Неизвестная команда ' + cmd);
    const ox = rel ? x : 0, oy = rel ? y : 0;
    let prevC = false, prevQ = false;
    switch (lc) {
      case 'm': { x = ox + num(); y = oy + num(); sx = x; sy = y; out.push({ c: 'M', p: [x, y] }); cmd = rel ? 'l' : 'L'; break; }
      case 'l': { x = ox + num(); y = oy + num(); out.push({ c: 'L', p: [x, y] }); break; }
      case 'h': { x = ox + num(); out.push({ c: 'L', p: [x, y] }); break; }
      case 'v': { y = oy + num(); out.push({ c: 'L', p: [x, y] }); break; }
      case 'c': { const a = [ox + num(), oy + num(), ox + num(), oy + num(), ox + num(), oy + num()]; out.push({ c: 'C', p: a }); lcx = a[2]; lcy = a[3]; x = a[4]; y = a[5]; prevC = true; break; }
      case 's': { const rx = lcx !== null ? 2 * x - lcx : x, ry = lcy !== null ? 2 * y - lcy : y; const a = [rx, ry, ox + num(), oy + num(), ox + num(), oy + num()]; out.push({ c: 'C', p: a }); lcx = a[2]; lcy = a[3]; x = a[4]; y = a[5]; prevC = true; break; }
      case 'q': { const a = [ox + num(), oy + num(), ox + num(), oy + num()]; out.push({ c: 'Q', p: a }); lqx = a[0]; lqy = a[1]; x = a[2]; y = a[3]; prevQ = true; break; }
      case 't': { const rx = lqx !== null ? 2 * x - lqx : x, ry = lqy !== null ? 2 * y - lqy : y; const a = [rx, ry, ox + num(), oy + num()]; out.push({ c: 'Q', p: a }); lqx = rx; lqy = ry; x = a[2]; y = a[3]; prevQ = true; break; }
      case 'a': throw new Error('Дуги A не поддерживаются — переведите в кривые');
    }
    if (!prevC) { lcx = lcy = null; }
    if (!prevQ) { lqx = lqy = null; }
  }
  return out;
}

/** Разбить на подконтуры (каждый начинается с M). */
export function subpaths(cmds) {
  const res = []; let cur = null;
  for (const k of cmds) { if (k.c === 'M') { cur = []; res.push(cur); } cur.push(k); }
  return res;
}

/** Габариты по опорным точкам (для кривых — с запасом, достаточно для раскладки). */
export function bbox(cmds) {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const k of cmds) for (let j = 0; j < k.p.length; j += 2) {
    const x = k.p[j], y = k.p[j + 1];
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0, x1, y1, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
}

/** Применить функцию (x,y)→[x,y] ко всем точкам. */
export function mapPoints(cmds, f) {
  return cmds.map(k => { const p = []; for (let j = 0; j < k.p.length; j += 2) p.push(...f(k.p[j], k.p[j + 1])); return { c: k.c, p }; });
}

/** Аффинная матрица [a,b,c,d,e,f] как в SVG. */
export const affine = (cmds, [a, b, c, d, e, f]) => mapPoints(cmds, (x, y) => [a * x + c * y + e, b * x + d * y + f]);

/** Сериализация с заданной точностью. */
export function serialize(cmds, prec = 2) {
  const r = v => { let s = (+v.toFixed(prec)).toString(); if (s === '-0') s = '0'; return s; };
  return cmds.map(k => k.c + k.p.map(r).join(' ')).join('').replace(/ -/g, '-');
}

export const toD = (d, prec) => serialize(parse(d), prec);
