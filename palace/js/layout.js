// Pure geometry helpers (no three.js) shared by the world, the minimap and the layout checker.
import { NODES, EDGES, BUILDINGS } from './campus.js';

export function segments() {
  return EDGES.map(([a, b, w]) => ({ a: NODES[a], b: NODES[b], w, na: a, nb: b }));
}

export function closestOnSeg(p, a, b) {
  const dx = b[0] - a[0], dz = b[1] - a[1];
  const L2 = dx * dx + dz * dz || 1;
  let t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2;
  t = Math.max(0, Math.min(1, t));
  return { x: a[0] + dx * t, z: a[1] + dz * t, t };
}

export function nearestRoad(p) {
  let best = null;
  for (const s of segments()) {
    const c = closestOnSeg(p, s.a, s.b);
    const d = Math.hypot(c.x - p[0], c.z - p[1]);
    if (!best || d < best.d) best = { ...c, d, seg: s };
  }
  return best;
}

// Each building faces its nearest road: its local +z (front, with the door) points at that road.
export function buildingLayout() {
  const out = {};
  for (const [id, b] of Object.entries(BUILDINGS)) {
    const r = nearestRoad([b.x, b.z]);
    let rot = Math.atan2(r.x - b.x, r.z - b.z); // yaw so that local +z points to road
    // snap to 15 degrees for tidier streetscapes
    rot = Math.round(rot / (Math.PI / 12)) * (Math.PI / 12);
    const fx = Math.sin(rot), fz = Math.cos(rot);
    const door = { x: b.x + fx * (b.d / 2), z: b.z + fz * (b.d / 2) };
    const ad = 5 + (b.porch || 0);
    const approach = { x: door.x + fx * ad, z: door.z + fz * ad, yaw: rot }; // yaw: facing the door
    out[id] = { ...b, id, rot, fx, fz, door, approach, hw: b.w / 2, hd: b.d / 2 };
  }
  return out;
}

// Push a circle (x,z,radius) out of an oriented box. Returns corrected {x,z,hit}.
export function pushOutOBB(x, z, rad, bx, bz, hw, hd, rot) {
  const c = Math.cos(rot), s = Math.sin(rot);
  // world -> local (inverse yaw)
  const dx = x - bx, dz = z - bz;
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  const ex = hw + rad, ez = hd + rad;
  if (Math.abs(lx) >= ex || Math.abs(lz) >= ez) return { x, z, hit: false };
  const px = ex - Math.abs(lx), pz = ez - Math.abs(lz);
  let nlx = lx, nlz = lz;
  if (px < pz) nlx = Math.sign(lx || 1) * ex; else nlz = Math.sign(lz || 1) * ez;
  // local -> world
  return { x: bx + nlx * c + nlz * s, z: bz - nlx * s + nlz * c, hit: true };
}

// Shortest path over the road graph (Dijkstra) between two nodes.
export function roadPath(fromNode, toNode) {
  const adj = {};
  for (const [a, b] of EDGES) {
    const d = Math.hypot(NODES[a][0] - NODES[b][0], NODES[a][1] - NODES[b][1]);
    (adj[a] ||= []).push([b, d]); (adj[b] ||= []).push([a, d]);
  }
  const dist = { [fromNode]: 0 }, prev = {}, done = new Set();
  while (true) {
    let u = null;
    for (const k in dist) if (!done.has(k) && (u === null || dist[k] < dist[u])) u = k;
    if (u === null || u === toNode) break;
    done.add(u);
    for (const [v, w] of adj[u] || []) {
      const nd = dist[u] + w;
      if (dist[v] === undefined || nd < dist[v]) { dist[v] = nd; prev[v] = u; }
    }
  }
  const path = [toNode];
  while (path[0] !== fromNode && prev[path[0]]) path.unshift(prev[path[0]]);
  return path;
}

// Route from an arbitrary point to an arbitrary point following roads.
export function routeBetween(p, q) {
  const rp = nearestRoad(p), rq = nearestRoad(q);
  const pts = [[p[0], p[1]], [rp.x, rp.z]];
  if (rp.seg === rq.seg) {
    pts.push([rq.x, rq.z]);
  } else {
    // try the four endpoint combos, keep the shortest
    let best = null;
    for (const a of [rp.seg.na, rp.seg.nb]) for (const b of [rq.seg.na, rq.seg.nb]) {
      const nodes = roadPath(a, b);
      const chain = [[rp.x, rp.z], ...nodes.map(n => NODES[n]), [rq.x, rq.z]];
      let L = 0; for (let i = 1; i < chain.length; i++) L += Math.hypot(chain[i][0] - chain[i - 1][0], chain[i][1] - chain[i - 1][1]);
      if (!best || L < best.L) best = { L, nodes };
    }
    for (const n of best.nodes) pts.push(NODES[n]);
    pts.push([rq.x, rq.z]);
  }
  pts.push([q[0], q[1]]);
  // drop near-duplicate points
  return pts.filter((v, i) => i === 0 || Math.hypot(v[0] - pts[i - 1][0], v[1] - pts[i - 1][1]) > 0.5);
}
