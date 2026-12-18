// Мини-разбор SVG: список фигур с итоговыми цветом, матрицей и контуром (paper). Для аудита.
import paper from 'paper';
import './geo.mjs';
const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
function matrix(t = '') {
  let m = [1, 0, 0, 1, 0, 0];
  for (const [, f, a] of t.matchAll(/(\w+)\(([^)]*)\)/g)) { const v = a.trim().split(/[\s,]+/).map(Number), r = v[0] * Math.PI / 180;
    const k = f === 'matrix' ? v : f === 'translate' ? [1, 0, 0, 1, v[0], v[1] || 0] : f === 'scale' ? [v[0], 0, 0, v[1] ?? v[0], 0, 0] : f === 'rotate' ? [Math.cos(r), Math.sin(r), -Math.sin(r), Math.cos(r), 0, 0] : [1, 0, 0, 1, 0, 0];
    m = f === 'rotate' && v.length > 1 ? mul(mul(mul(m, [1, 0, 0, 1, v[1], v[2]]), k), [1, 0, 0, 1, -v[1], -v[2]]) : mul(m, k); }
  return m;
}
export function hex(c) { if (!c) return c; c = c.trim(); if (/^#[0-9a-f]{3}$/i.test(c)) c = '#' + [...c.slice(1)].map(x => x + x).join(''); const n = { white: '#FFFFFF', black: '#000000' }[c.toLowerCase()]; return n || (c[0] === '#' ? c.slice(0, 7).toUpperCase() : c); }
export function shapes(svg) {
  const out = [], st = [{ fill: '#000000', stroke: 'none', sw: 1, m: [1, 0, 0, 1, 0, 0], hide: false }];
  for (const [, close, tag, raw, self] of svg.replace(/<!--[\s\S]*?-->/g, '').matchAll(/<(\/?)([\w:]+)((?:\s+[\w:-]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>/g)) {
    if (close) { if (st.length > 1) st.pop(); continue; }
    const a = Object.fromEntries([...raw.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)].map(x => [x[1], x[2] ?? x[3]]));
    for (const d of (a.style || '').split(';')) { const [k, v] = d.split(':'); if (v) a[k.trim()] = v.trim(); }
    const t = st.at(-1), s = { fill: a.fill ?? t.fill, stroke: a.stroke ?? t.stroke, sw: +(a['stroke-width'] ?? t.sw), m: mul(t.m, matrix(a.transform)), hide: t.hide || /^(defs|clipPath|mask|symbol|pattern|title|linearGradient|radialGradient)$/.test(tag), id: a.id || t.id };
    if (!self) st.push(s);
    if (s.hide) continue;
    const n = k => parseFloat(a[k] || 0); let p = null;
    const { Path, CompoundPath } = paper, o = { insert: false };
    if (tag === 'path' && a.d) p = new CompoundPath({ pathData: a.d, ...o });
    else if (tag === 'circle') p = new Path.Circle({ center: [n('cx'), n('cy')], radius: n('r'), ...o });
    else if (tag === 'ellipse') p = new Path.Ellipse({ center: [n('cx'), n('cy')], radius: [n('rx'), n('ry')], ...o });
    else if (tag === 'rect') p = new Path.Rectangle({ rectangle: [n('x'), n('y'), n('width'), n('height')], radius: n('rx') || n('ry'), ...o });
    else if (tag === 'polygon' || tag === 'polyline') { const v = a.points.trim().split(/[\s,]+/).map(Number); p = new Path({ segments: v.reduce((r, x, i) => (i % 2 ? r.at(-1).push(x) : r.push([x]), r), []), closed: tag === 'polygon', ...o }); }
    else if (tag === 'line') p = new Path({ segments: [[n('x1'), n('y1')], [n('x2'), n('y2')]], ...o });
    if (!p) continue;
    p.transform(new paper.Matrix(...s.m));
    out.push({ tag, id: s.id, fill: hex(s.fill), stroke: hex(s.stroke), sw: s.sw * Math.sqrt(Math.abs(s.m[0] * s.m[3] - s.m[1] * s.m[2])), path: p });
  }
  return out;
}
