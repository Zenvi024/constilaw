// Checks that buildings don't overlap each other or the roads, and that each faces a road at a sane distance.
import { buildingLayout, segments, closestOnSeg } from '../palace/js/layout.js';
const L = buildingLayout(); const segs = segments(); let bad = 0;
const corners = b => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([sx,sz]) => {
  const lx = sx*b.hw, lz = sz*b.hd, c = Math.cos(b.rot), s = Math.sin(b.rot);
  return [b.x + lx*c + lz*s, b.z - lx*s + lz*c];
});
const sample = b => { const pts=[]; for (let i=-1;i<=1;i+=0.25) for (let j=-1;j<=1;j+=0.25){ const lx=i*b.hw,lz=j*b.hd,c=Math.cos(b.rot),s=Math.sin(b.rot); pts.push([b.x+lx*c+lz*s,b.z-lx*s+lz*c]); } return pts; };
const inside = (p, b) => { const dx=p[0]-b.x, dz=p[1]-b.z, c=Math.cos(b.rot), s=Math.sin(b.rot); const lx=dx*c-dz*s, lz=dx*s+dz*c; return Math.abs(lx)<b.hw+3 && Math.abs(lz)<b.hd+3; };
const ids = Object.keys(L);
for (const id of ids) {
  const b = L[id];
  for (const p of sample(b)) for (const sg of segs) { const c = closestOnSeg(p, sg.a, sg.b); const d = Math.hypot(c.x-p[0], c.z-p[1]); if (d < sg.w/2 + 2) { console.log('ROAD overlap', id, sg.na+'-'+sg.nb, d.toFixed(1)); bad++; break; } }
  for (const id2 of ids) if (id2 > id) { if (sample(b).some(p => inside(p, L[id2])) || sample(L[id2]).some(p => inside(p, b))) { console.log('BLDG overlap', id, id2); bad++; } }
  let dmin = 1e9; for (const sg of segs) { const c = closestOnSeg([b.door.x,b.door.z], sg.a, sg.b); dmin = Math.min(dmin, Math.hypot(c.x-b.door.x, c.z-b.door.z) - sg.w/2); }
  if (dmin > 40) console.log('far from road', id, dmin.toFixed(1));
}
console.log(bad ? `${bad} problems` : 'layout OK');
