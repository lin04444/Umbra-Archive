export interface Pt { x: number; y: number }
/** Small force layout. Keeps nodes that already have a position close to it, so expanding does not reshuffle the view. */
export function forceLayout(ids: string[], edges: { a: string; b: string }[], start: Map<string, Pt>, spacing = 150): Map<string, Pt> {
  const n = ids.length, index = new Map(ids.map((id, i) => [id, i]));
  const links = edges.map((e) => [index.get(e.a), index.get(e.b)]).filter((l): l is [number, number] => l[0] !== undefined && l[1] !== undefined);
  const near = new Map<number, number>(); for (const [a, b] of links) { if (start.has(ids[a])) near.set(b, a); if (start.has(ids[b])) near.set(a, b); }
  const p = ids.map((id, i) => { const s = start.get(id); if (s) return { ...s }; const c = near.has(i) ? start.get(ids[near.get(i)!])! : { x: 0, y: 0 }, a = i * 2.39996, r = near.has(i) ? spacing : spacing * 0.6 * Math.sqrt(i + 1); return { x: c.x + r * Math.cos(a), y: c.y + r * Math.sin(a) }; });
  const deg = new Array(n).fill(0); for (const [a, b] of links) { deg[a]++; deg[b]++; }
  const rounds = n > 160 ? 110 : 240;
  for (let k = 0; k < rounds; k++) {
    const heat = spacing * 0.35 * (1 - k / rounds) + 0.5, d = p.map(() => ({ x: 0, y: 0 }));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const dx = p[i].x - p[j].x || 0.01 * (i - j), dy = p[i].y - p[j].y || 0.01, q = dx * dx + dy * dy, f = (spacing * spacing) / q; d[i].x += dx * f; d[i].y += dy * f; d[j].x -= dx * f; d[j].y -= dy * f; }
    for (const [a, b] of links) { const dx = p[a].x - p[b].x, dy = p[a].y - p[b].y, l = Math.hypot(dx, dy) || 1, f = l / spacing / Math.sqrt(Math.max(1, Math.min(deg[a], deg[b]))); d[a].x -= dx * f; d[a].y -= dy * f; d[b].x += dx * f; d[b].y += dy * f; }
    for (let i = 0; i < n; i++) { d[i].x -= p[i].x * 0.03; d[i].y -= p[i].y * 0.03; const l = Math.hypot(d[i].x, d[i].y) || 1, s = Math.min(l, start.has(ids[i]) ? heat * 0.25 : heat) / l; p[i].x += d[i].x * s; p[i].y += d[i].y * s; }
  }
  return new Map(ids.map((id, i) => [id, p[i]]));
}
export function shortestPath(edges: { id: string; a: string; b: string }[], from: string, to: string) {
  const adj = new Map<string, [string, string][]>(); const add = (a: string, b: string, e: string) => adj.set(a, [...(adj.get(a) ?? []), [b, e]]);
  for (const e of edges) { add(e.a, e.b, e.id); add(e.b, e.a, e.id); }
  const prev = new Map<string, [string, string] | null>([[from, null]]), queue = [from];
  for (let i = 0; i < queue.length && !prev.has(to); i++) for (const [n, e] of adj.get(queue[i]) ?? []) if (!prev.has(n)) { prev.set(n, [queue[i], e]); queue.push(n); }
  if (!prev.has(to)) return null;
  const nodes = [to], used: string[] = [];
  for (let s = prev.get(to); s; s = prev.get(s[0])) { nodes.unshift(s[0]); used.unshift(s[1]); }
  return { nodes, edges: used };
}
