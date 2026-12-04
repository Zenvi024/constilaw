// Mnemonic props: a small library of low-poly objects that the content files compose into absurd scenes.
// A scene is a list of props: { t: type, x, z, y?, s?, ry?, c?, text?, ... }. Units are metres at s = 1;
// y = 0 is the top of the pedestal. Keep a scene inside about 1.2 m wide and 0.9 m tall so it doesn't hide the wall card.
import * as THREE from 'three';
import { FONT, wrap } from './textures.js';

const matCache = new Map();
function mat(color, o = {}) {
  const key = color + JSON.stringify(o);
  if (!matCache.has(key)) matCache.set(key, new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.05, flatShading: true, ...o }));
  return matCache.get(key);
}
const SKIN = '#c68a5e', WHITE = '#f4f1e8', BLACK = '#22252b', GOLD = '#d4a017', RED = '#c0392b', GREEN = '#2f8f46', BLUE = '#1f4fa3', WOOD = '#8a5a32', GREY = '#8b95a1', PAPER = '#f7f2e2';

function mesh(geo, color, x = 0, y = 0, z = 0, o) { const m = new THREE.Mesh(geo, typeof color === 'string' ? mat(color, o) : color); m.position.set(x, y, z); m.castShadow = true; return m; }
const box = (w, h, d, c, x, y, z, o) => mesh(new THREE.BoxGeometry(w, h, d), c, x, y, z, o);
const cyl = (rt, rb, h, c, x, y, z, seg = 14, o) => mesh(new THREE.CylinderGeometry(rt, rb, h, seg), c, x, y, z, o);
const sph = (r, c, x, y, z, o) => mesh(new THREE.SphereGeometry(r, 14, 10), c, x, y, z, o);
const cone = (r, h, c, x, y, z, seg = 12, o) => mesh(new THREE.ConeGeometry(r, h, seg), c, x, y, z, o);
const tor = (r, t, c, x, y, z, arc = Math.PI * 2, o) => mesh(new THREE.TorusGeometry(r, t, 8, 24, arc), c, x, y, z, o);
const G = (...kids) => { const g = new THREE.Group(); kids.forEach(k => k && g.add(k)); return g; };
const rot = (o, x = 0, y = 0, z = 0) => { o.rotation.set(x, y, z); return o; };

// ---------- text decals ----------
const texCache = new Map();
function textTex(text, { bg = PAPER, ink = '#15181d', w = 512, h = 256, bold = 800 } = {}) {
  const key = [text, bg, ink, w, h].join('|');
  if (texCache.has(key)) return texCache.get(key);
  const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.fillStyle = ink; x.textAlign = 'center'; x.textBaseline = 'middle';
  let size = Math.round(h * 0.42), lines;
  do { x.font = `${bold} ${size}px ${FONT}`; lines = wrap(x, text, w - 28); size -= 4; } while ((lines.length * size * 1.15 > h - 20 || lines.some(l => x.measureText(l).width > w - 20)) && size > 14);
  size += 4; x.font = `${bold} ${size}px ${FONT}`;
  const y0 = h / 2 - ((lines.length - 1) * size * 1.12) / 2;
  lines.forEach((l, i) => x.fillText(l, w / 2, y0 + i * size * 1.12));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  texCache.set(key, t); return t;
}
function plate(text, w, h, o = {}) {
  const t = textTex(text, { ...o, w: 512, h: Math.max(96, Math.round(512 * h / w)) });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }));
  return m;
}

// ---------- props ----------
const P = {
  // A person. role: president | soldier | police | judge | priest | prisoner | lawyer | civilian | senator | tourist | doctor
  person(o) {
    const role = o.role || 'civilian';
    const outfit = { president: WHITE, soldier: '#4f5d2f', police: '#1d2f5e', judge: BLACK, priest: BLACK, prisoner: '#e67e22', lawyer: '#2d3340', senator: '#6b2737', tourist: '#f39c12', doctor: WHITE, auditor: '#eef2e6', juan: '#c0392b', civilian: o.c || '#3b6ea5' }[role] || o.c;
    const g = G(
      box(0.07, 0.22, 0.07, '#2b2f36', -0.045, 0.11, 0), box(0.07, 0.22, 0.07, '#2b2f36', 0.045, 0.11, 0),
      cyl(0.085, 0.1, role === 'judge' || role === 'priest' ? 0.42 : 0.24, o.c && role !== 'civilian' ? o.c : outfit, 0, role === 'judge' || role === 'priest' ? 0.21 : 0.34, 0),
      sph(0.075, o.skin || SKIN, 0, 0.53, 0),
      rot(cyl(0.025, 0.025, 0.2, outfit, -0.12, 0.35, 0), 0, 0, 0.35), rot(cyl(0.025, 0.025, 0.2, outfit, 0.12, 0.35, 0), 0, 0, -0.35)
    );
    if (role === 'president') g.add(rot(box(0.025, 0.3, 0.19, RED, 0, 0.36, 0.02), 0, Math.PI / 2, 0.6));
    if (role === 'soldier') g.add(sph(0.085, '#3d4a22', 0, 0.56, 0), cyl(0.1, 0.1, 0.012, '#3d4a22', 0, 0.55, 0));
    if (role === 'police') g.add(cyl(0.07, 0.08, 0.05, '#13213f', 0, 0.62, 0), cyl(0.1, 0.1, 0.01, BLACK, 0, 0.6, 0.02));
    if (role === 'judge') g.add(box(0.12, 0.05, 0.12, BLACK, 0, 0.63, 0));
    if (role === 'priest') g.add(box(0.06, 0.03, 0.02, WHITE, 0, 0.44, 0.085));
    if (role === 'prisoner') for (let i = 0; i < 3; i++) g.add(cyl(0.091, 0.101, 0.02, BLACK, 0, 0.26 + i * 0.07, 0));
    if (role === 'doctor') g.add(tor(0.05, 0.008, GREY, 0, 0.4, 0.07));
    // Recurring cast: the President always wears shades; Tita COA has a green visor and a calculator; Juan wears a salakot.
    if (role === 'president') g.add(box(0.13, 0.03, 0.02, BLACK, 0, 0.54, 0.07));
    if (role === 'auditor') g.add(box(0.17, 0.012, 0.11, '#1e8449', 0, 0.585, 0.04, { transparent: true, opacity: 0.8 }), box(0.07, 0.09, 0.02, '#34495e', 0.1, 0.3, 0.1), sph(0.078, '#5d4037', 0, 0.565, -0.015));
    if (role === 'juan') g.add(cone(0.15, 0.08, '#d4ac6e', 0, 0.63, 0, 16));
    if (o.hat === 'crown') g.add(P.crown({ s: 0.35 }).translateY(0.58));
    if (o.hat === 'tophat') g.add(cyl(0.06, 0.06, 0.12, BLACK, 0, 0.66, 0), cyl(0.1, 0.1, 0.012, BLACK, 0, 0.6, 0));
    if (o.hat === 'hardhat') g.add(sph(0.085, '#f1c40f', 0, 0.57, 0));
    if (o.hair) g.add(sph(0.078, o.hair, 0, 0.56, -0.01));
    if (o.glasses) g.add(box(0.12, 0.025, 0.02, BLACK, 0, 0.54, 0.07));
    if (o.text) { const p = plate(o.text, 0.34, 0.12, { bg: o.tagBg || '#fff' }); p.position.set(0, 0.78, 0); g.add(p); }
    return g;
  },
  // Text placard on a post (post: false = floating card)
  sign(o) {
    const w = o.w || 0.5, h = o.h || 0.22; const g = G();
    const p = plate(o.text || '', w, h, { bg: o.bg || PAPER, ink: o.ink || '#15181d' });
    if (o.post === false) { p.position.y = o.py || 0.55; g.add(p); return g; }
    g.add(cyl(0.015, 0.015, 0.5, WOOD, 0, 0.25, -0.01)); p.position.y = 0.5 + h / 2; g.add(p);
    g.add(box(w + 0.02, h + 0.02, 0.01, WOOD, 0, 0.5 + h / 2, -0.008));
    return g;
  },
  reel(o) { const c = o.c || '#3a3f47'; const g = G(rot(cyl(0.22, 0.22, 0.04, c, 0, 0.24, 0, 20), Math.PI / 2), rot(cyl(0.05, 0.05, 0.06, GREY, 0, 0.24, 0), Math.PI / 2)); for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; g.add(rot(cyl(0.045, 0.045, 0.05, '#111', Math.cos(a) * 0.13, 0.24 + Math.sin(a) * 0.13, 0), Math.PI / 2)); } g.add(box(0.5, 0.008, 0.035, '#5b3a1e', 0.33, 0.04, 0)); return g; },
  moneybag(o) { const c = o.c || '#c9a86a'; const g = G(sph(0.16, c, 0, 0.16, 0), cyl(0.05, 0.08, 0.08, c, 0, 0.33, 0), tor(0.05, 0.015, '#6b4f1d', 0, 0.36, 0)); const p = plate(o.text || '$', 0.14, 0.14, { bg: c, ink: '#2e5e1f' }); p.position.set(0, 0.17, 0.162); g.add(p); return g; },
  bills(o) { const g = G(); const n = o.n || 4; for (let i = 0; i < n; i++) { const b = box(0.3, 0.04, 0.15, o.c || '#6aa84f', (i % 2) * 0.02, 0.02 + i * 0.042, 0); b.rotation.y = i * 0.15; g.add(b); } return g; },
  coins(o) { const g = G(); const n = o.n || 6; for (let i = 0; i < n; i++) g.add(cyl(0.07, 0.07, 0.02, GOLD, (i % 2) * 0.01, 0.01 + i * 0.022, 0, 16, { metalness: 0.6, roughness: 0.3 })); return g; },
  piggy(o) { const c = o.c || '#f4a6b8'; const g = G(rot(mesh(new THREE.SphereGeometry(0.16, 14, 10), c, 0, 0.2, 0), 0, 0, 0), rot(cyl(0.05, 0.05, 0.05, '#e98ca2', 0, 0.21, 0.17), Math.PI / 2), cone(0.04, 0.07, c, -0.07, 0.35, 0.06), cone(0.04, 0.07, c, 0.07, 0.35, 0.06)); [[-0.08, -0.07], [0.08, -0.07], [-0.08, 0.07], [0.08, 0.07]].forEach(([x, z]) => g.add(cyl(0.03, 0.03, 0.08, c, x, 0.04, z))); g.children[0].scale.set(1, 0.85, 1.25); g.add(box(0.07, 0.01, 0.015, BLACK, 0, 0.335, 0)); if (o.text) { const p = plate(o.text, 0.22, 0.08, { bg: '#fff' }); p.position.set(0, 0.2, 0); p.rotation.y = Math.PI / 2; p.position.x = 0.165; g.add(p); } return g; },
  cheese(o) { const sh = new THREE.Shape(); sh.moveTo(0, 0); sh.lineTo(0.45, 0); sh.lineTo(0, 0.3); sh.lineTo(0, 0); const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.22, bevelEnabled: false }); const m = mesh(geo, '#f6c945', -0.2, 0, -0.11); const g = G(rot(m, 0, 0, 0)); [[-0.05, 0.08], [0.08, 0.06], [-0.12, 0.18], [0.02, 0.14]].forEach(([x, y]) => g.add(sph(0.035, '#b8860b', x, y, 0.115))); return g; },
  chest(o) { const c = o.c || '#7a4b22'; return G(box(0.4, 0.22, 0.26, c, 0, 0.11, 0), rot(cyl(0.13, 0.13, 0.4, c, 0, 0.22, 0, 12, undefined), 0, 0, Math.PI / 2), box(0.42, 0.03, 0.28, GOLD, 0, 0.1, 0), box(0.05, 0.07, 0.02, GOLD, 0, 0.21, 0.135)); },
  boat(o) { const c = o.c || WHITE; const hull = box(0.6, 0.12, 0.2, c, 0, 0.06, 0); const g = G(hull, cone(0.1, 0.18, c, 0.36, 0.06, 0, 4), box(0.25, 0.12, 0.15, o.c2 || '#d0d7de', -0.08, 0.18, 0), cyl(0.01, 0.01, 0.35, WOOD, 0.05, 0.3, 0)); g.children[1].rotation.z = -Math.PI / 2; return g; },
  plane(o) { const c = o.c || WHITE; return G(rot(cyl(0.06, 0.05, 0.6, c, 0, 0.3, 0), 0, 0, Math.PI / 2), rot(cone(0.06, 0.12, c, 0.36, 0.3, 0), 0, 0, -Math.PI / 2), box(0.12, 0.015, 0.7, c, 0, 0.3, 0), box(0.08, 0.15, 0.015, o.c2 || RED, -0.26, 0.38, 0), box(0.07, 0.015, 0.22, c, -0.26, 0.31, 0)); },
  truck(o) { const c = o.c || '#e67e22'; const g = G(box(0.45, 0.24, 0.24, o.c2 || '#ecf0f1', -0.08, 0.17, 0), box(0.16, 0.18, 0.24, c, 0.24, 0.14, 0), box(0.02, 0.08, 0.2, '#9fd3f5', 0.33, 0.18, 0)); [[-0.2, 0.12], [-0.2, -0.12], [0.22, 0.12], [0.22, -0.12]].forEach(([x, z]) => g.add(rot(cyl(0.05, 0.05, 0.03, BLACK, x, 0.05, z), Math.PI / 2))); if (o.text) { const p = plate(o.text, 0.42, 0.16, { bg: o.c2 || '#ecf0f1' }); p.position.set(-0.08, 0.18, 0.121); g.add(p); } return g; },
  house(o) { const c = o.c || WHITE; const g = G(box(0.5, 0.26, 0.32, c, 0, 0.13, 0), rot(cone(0.36, 0.18, o.roof || '#7f8c8d', 0, 0.35, 0, 4), 0, Math.PI / 4, 0), box(0.08, 0.14, 0.01, WOOD, 0, 0.07, 0.161)); g.children[1].scale.set(1, 1, 0.66); return g; },
  flag(o) {
    const g = G(cyl(0.01, 0.01, 0.7, GREY, 0, 0.35, 0));
    const c = document.createElement('canvas'); c.width = 192; c.height = 96; const x = c.getContext('2d');
    const k = o.kind || 'ph';
    if (k === 'ph') { x.fillStyle = '#0038a8'; x.fillRect(0, 0, 192, 48); x.fillStyle = '#ce1126'; x.fillRect(0, 48, 192, 48); x.fillStyle = '#fff'; x.beginPath(); x.moveTo(0, 0); x.lineTo(84, 48); x.lineTo(0, 96); x.fill(); x.fillStyle = '#fcd116'; x.beginPath(); x.arc(28, 48, 10, 0, 7); x.fill(); }
    else if (k === 'us') { for (let i = 0; i < 7; i++) { x.fillStyle = i % 2 ? '#fff' : '#b22234'; x.fillRect(0, i * 96 / 7, 192, 96 / 7); } x.fillStyle = '#3c3b6e'; x.fillRect(0, 0, 80, 52); }
    else if (k === 'cn') { x.fillStyle = '#de2910'; x.fillRect(0, 0, 192, 96); x.fillStyle = '#ffde00'; x.font = '40px serif'; x.fillText('★', 10, 44); }
    else { x.fillStyle = o.c || '#fff'; x.fillRect(0, 0, 192, 96); if (o.text) { x.fillStyle = '#111'; x.font = `800 30px ${FONT}`; x.textAlign = 'center'; x.fillText(o.text, 96, 60); } }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.17), new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide })); f.position.set(0.17, 0.6, 0); g.add(f); return g;
  },
  clock(o) { const g = G(rot(cyl(0.2, 0.2, 0.05, o.c || WHITE, 0, 0.25, 0, 24), Math.PI / 2), rot(tor(0.2, 0.02, BLACK, 0, 0.25, 0)), box(0.015, 0.12, 0.01, BLACK, 0, 0.3, 0.03), box(0.015, 0.16, 0.01, RED, 0, 0.32, 0.035), box(0.06, 0.05, 0.05, BLACK, 0, 0.025, 0)); if (o.midnight !== false) { g.children[3].rotation.z = 0; } return g; },
  hourglass(o) { return G(box(0.26, 0.025, 0.26, WOOD, 0, 0.0125, 0), box(0.26, 0.025, 0.26, WOOD, 0, 0.5, 0), cone(0.11, 0.23, '#bfe3ff', 0, 0.13, 0, 12, { transparent: true, opacity: 0.6 }), rot(cone(0.11, 0.23, '#bfe3ff', 0, 0.37, 0, 12, { transparent: true, opacity: 0.6 }), Math.PI), cone(0.07, 0.08, '#e0b26b', 0, 0.05, 0), ...[[-0.11, -0.11], [0.11, 0.11], [-0.11, 0.11], [0.11, -0.11]].map(([x, z]) => cyl(0.01, 0.01, 0.48, WOOD, x, 0.25, z))); },
  thermometer(o) { return G(cyl(0.035, 0.035, 0.55, '#e8f4fb', 0, 0.36, 0, 12, { transparent: true, opacity: 0.7 }), sph(0.065, RED, 0, 0.07, 0), cyl(0.018, 0.018, o.level || 0.2, RED, 0, 0.13 + (o.level || 0.2) / 2, 0)); },
  bars(o) { const g = G(box(0.6, 0.03, 0.04, GREY, 0, 0.015, 0), box(0.6, 0.03, 0.04, GREY, 0, 0.6, 0)); for (let i = 0; i < 7; i++) g.add(cyl(0.012, 0.012, 0.6, GREY, -0.27 + i * 0.09, 0.3, 0, 8, { metalness: 0.7, roughness: 0.3 })); return g; },
  chain(o) { const g = G(); const n = o.n || 5; for (let i = 0; i < n; i++) { const l = tor(0.05, 0.015, GREY, -0.2 + i * 0.08, 0.05, 0, Math.PI * 2, { metalness: 0.7, roughness: 0.3 }); l.rotation.y = i % 2 ? Math.PI / 2 : 0; l.scale.set(1.3, 1, 1); g.add(l); } if (o.broken) g.children[Math.floor(n / 2)].visible = false; return g; },
  key(o) { const c = o.c || GOLD; return G(tor(0.08, 0.02, c, -0.18, 0.1, 0), rot(cyl(0.018, 0.018, 0.3, c, 0.04, 0.1, 0), 0, 0, Math.PI / 2), box(0.03, 0.06, 0.02, c, 0.14, 0.06, 0), box(0.03, 0.05, 0.02, c, 0.08, 0.065, 0)); },
  envelope(o) { const g = G(box(0.36, 0.22, 0.02, o.c || WHITE, 0, 0.11, 0)); const f = cone(0.18, 0.11, '#e6e0d0', 0, 0.165, 0.012, 3); f.rotation.set(0, 0, Math.PI); f.scale.set(1, 1, 0.05); g.add(f); if (o.text) { const p = plate(o.text, 0.3, 0.08, { bg: o.c || WHITE }); p.position.set(0, 0.07, 0.012); g.add(p); } return g; },
  stamp(o) { const g = G(box(0.2, 0.06, 0.14, o.c || RED, 0, 0.03, 0), cyl(0.025, 0.025, 0.14, WOOD, 0, 0.13, 0), sph(0.05, WOOD, 0, 0.22, 0)); if (o.text) { const p = plate(o.text, 0.3, 0.12, { bg: '#fff', ink: o.c || RED }); p.rotation.x = -Math.PI / 2; p.position.set(0.25, 0.005, 0.05); g.add(p); } return g; },
  hats(o) { const g = G(); const cs = o.colors || [BLACK, RED, BLUE]; cs.forEach((c, i) => g.add(cyl(0.11 - i * 0.012, 0.12 - i * 0.012, 0.12, c, 0, 0.06 + i * 0.11, 0), cyl(0.17 - i * 0.015, 0.17 - i * 0.015, 0.012, c, 0, 0.006 + i * 0.11, 0))); return g; },
  bubble(o) { return G(sph(o.r || 0.45, o.c || '#9fd3ff', 0, o.r || 0.45, 0, { transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.2, depthWrite: false })); },
  dolphin(o) { const c = o.c || '#7f9db8'; const g = G(sph(0.1, c, 0, 0.3, 0), sph(0.06, c, 0.17, 0.33, 0), cone(0.025, 0.08, c, 0.25, 0.32, 0, 8), cone(0.04, 0.09, c, 0, 0.41, 0, 4), cone(0.03, 0.14, c, -0.17, 0.3, 0, 6), box(0.03, 0.12, 0.16, c, -0.25, 0.3, 0), sph(0.012, BLACK, 0.2, 0.36, 0.045), sph(0.012, BLACK, 0.2, 0.36, -0.045)); g.children[0].scale.set(2, 0.85, 0.8); g.children[2].rotation.z = -Math.PI / 2; g.children[3].rotation.z = 0.5; g.children[4].rotation.z = Math.PI / 2; g.rotation.z = 0.15; return g; },
  dove(o) { const g = G(sph(0.09, WHITE, 0, 0.2, 0), sph(0.055, WHITE, 0.1, 0.27, 0), cone(0.02, 0.05, '#f39c12', 0.16, 0.27, 0, 6), rot(box(0.12, 0.01, 0.2, WHITE, -0.01, 0.25, 0.1), 0.5), rot(box(0.12, 0.01, 0.2, WHITE, -0.01, 0.25, -0.1), -0.5), cone(0.05, 0.12, WHITE, -0.13, 0.2, 0, 4)); g.children[0].scale.set(1.4, 0.9, 0.9); g.children[2].rotation.z = -Math.PI / 2; g.children[5].rotation.z = Math.PI / 2; return g; },
  fire(o) { const e = { emissive: '#ff6a00', emissiveIntensity: 0.8 }; return G(cone(0.12, 0.3, '#ff7b00', 0, 0.15, 0, 8, e), cone(0.07, 0.22, '#ffd000', 0.06, 0.11, 0.03, 8, { emissive: '#ffcc00', emissiveIntensity: 0.9 }), cone(0.06, 0.18, '#ff4500', -0.07, 0.09, -0.02, 8, e)); },
  cake(o) { const g = G(cyl(0.2, 0.2, 0.12, '#f5d6e0', 0, 0.06, 0, 20), cyl(0.14, 0.14, 0.1, '#fbe7ee', 0, 0.17, 0, 20)); const n = o.n || 3; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; g.add(cyl(0.012, 0.012, 0.08, '#5dade2', Math.cos(a) * 0.08, 0.26, Math.sin(a) * 0.08), cone(0.012, 0.03, '#ffcc00', Math.cos(a) * 0.08, 0.315, Math.sin(a) * 0.08, 6, { emissive: '#ffaa00', emissiveIntensity: 1 })); } return g; },
  island(o) { const g = G(cyl(0.38, 0.42, 0.06, '#f3dfa2', 0, 0.03, 0, 18), cyl(0.43, 0.45, 0.02, '#4fb3d9', 0, 0.01, 0, 18)); const t = cyl(0.025, 0.035, 0.5, '#8d6e4a', 0.05, 0.3, 0); t.rotation.z = 0.15; g.add(t); for (let i = 0; i < 5; i++) { const l = box(0.28, 0.01, 0.07, '#2e8b57', 0, 0.55, 0); l.position.x = 0.01 + Math.cos(i * 1.25) * 0.12; l.position.z = Math.sin(i * 1.25) * 0.12; l.rotation.y = -i * 1.25; l.rotation.z = -0.35; g.add(l); } return g; },
  container(o) { const c = o.c || '#c0392b'; const g = G(box(0.6, 0.26, 0.26, c, 0, 0.13, 0)); for (let i = 0; i < 9; i++) g.add(box(0.012, 0.24, 0.27, c, -0.27 + i * 0.068, 0.13, 0)); if (o.text) { const p = plate(o.text, 0.5, 0.16, { bg: c, ink: '#fff' }); p.position.set(0, 0.13, 0.137); g.add(p); } return g; },
  crane(o) { return G(box(0.05, 0.8, 0.05, '#f1c40f', 0, 0.4, 0), box(0.6, 0.04, 0.04, '#f1c40f', 0.18, 0.8, 0), cyl(0.004, 0.004, 0.3, BLACK, 0.4, 0.65, 0), tor(0.03, 0.008, GREY, 0.4, 0.48, 0, Math.PI * 1.5)); },
  mic(o) { return G(cyl(0.08, 0.08, 0.02, BLACK, 0, 0.01, 0), cyl(0.01, 0.01, 0.5, GREY, 0, 0.26, 0), sph(0.045, '#555', 0, 0.54, 0)); },
  printer(o) { const g = G(box(0.4, 0.18, 0.3, '#dfe4ea', 0, 0.09, 0), box(0.3, 0.01, 0.22, PAPER, 0, 0.2, -0.05), box(0.28, 0.006, 0.2, PAPER, 0, 0.05, 0.22)); if (o.text) { const p = plate(o.text, 0.3, 0.09, { bg: '#dfe4ea' }); p.position.set(0, 0.09, 0.151); g.add(p); } return g; },
  spotlight(o) { const g = G(cyl(0.06, 0.08, 0.14, BLACK, 0, 0.6, 0), cyl(0.012, 0.012, 0.55, GREY, 0, 0.28, 0)); const beam = cone(0.28, 0.6, '#fff3b0', 0, 0.3, 0.28, 16, { transparent: true, opacity: 0.25, emissive: '#fff3b0', emissiveIntensity: 0.6, depthWrite: false }); beam.rotation.x = -0.9; g.add(beam); return g; },
  magnifier(o) { return G(tor(0.12, 0.022, BLACK, 0, 0.4, 0), mesh(new THREE.CircleGeometry(0.12, 20), new THREE.MeshStandardMaterial({ color: '#bfe3ff', transparent: true, opacity: 0.35, side: THREE.DoubleSide }), 0, 0.4, 0), rot(cyl(0.022, 0.022, 0.25, WOOD, 0.1, 0.18, 0), 0, 0, 0.6)); },
  ballot(o) { const g = G(box(0.34, 0.32, 0.26, '#ecf0f1', 0, 0.16, 0, { transparent: true, opacity: 0.85 }), box(0.14, 0.01, 0.02, BLACK, 0, 0.325, 0), box(0.1, 0.12, 0.004, PAPER, 0, 0.38, 0)); if (o.text) { const p = plate(o.text, 0.28, 0.09, { bg: '#ecf0f1' }); p.position.set(0, 0.16, 0.131); g.add(p); } return g; },
  tank(o) { const c = o.c || '#556b2f'; return G(box(0.5, 0.12, 0.3, c, 0, 0.1, 0), box(0.52, 0.08, 0.06, BLACK, 0, 0.05, 0.15), box(0.52, 0.08, 0.06, BLACK, 0, 0.05, -0.15), cyl(0.1, 0.11, 0.08, c, -0.03, 0.2, 0), rot(cyl(0.02, 0.02, 0.35, c, 0.17, 0.21, 0), 0, 0, Math.PI / 2)); },
  gate(o) { const c = o.c || '#5d6d7e'; const g = G(box(0.06, 0.6, 0.06, c, -0.27, 0.3, 0), box(0.06, 0.6, 0.06, c, 0.27, 0.3, 0), box(0.6, 0.06, 0.06, c, 0, 0.62, 0)); if (o.closed) for (let i = 0; i < 6; i++) g.add(cyl(0.01, 0.01, 0.56, GREY, -0.2 + i * 0.08, 0.3, 0)); if (o.text) { const p = plate(o.text, 0.52, 0.1, { bg: '#fff' }); p.position.set(0, 0.72, 0); g.add(p); } return g; },
  lock(o) { const c = o.c || GOLD; return G(box(0.2, 0.18, 0.08, c, 0, 0.09, 0, { metalness: 0.6, roughness: 0.3 }), tor(0.07, 0.02, GREY, 0, 0.19, 0, Math.PI), cyl(0.015, 0.015, 0.05, BLACK, 0, 0.09, 0.041)); },
  bed(o) { return G(box(0.6, 0.12, 0.34, WOOD, 0, 0.06, 0), box(0.58, 0.07, 0.32, WHITE, 0, 0.155, 0), box(0.12, 0.05, 0.22, '#dfe6ee', -0.22, 0.21, 0), box(0.04, 0.3, 0.34, WOOD, -0.3, 0.15, 0), box(0.3, 0.02, 0.32, o.c || BLUE, 0.1, 0.195, 0)); },
  newspaper(o) { const p = plate(o.text || 'EXTRA!', 0.4, 0.28, { bg: '#f3f0e6' }); p.rotation.x = -1.1; p.position.set(0, 0.14, 0); const g = G(box(0.4, 0.02, 0.06, '#e8e4d6', 0, 0.01, -0.02), p); return g; },
  scales(o) { const g = G(cyl(0.1, 0.12, 0.03, GOLD, 0, 0.015, 0), cyl(0.015, 0.015, 0.55, GOLD, 0, 0.29, 0), box(0.6, 0.02, 0.02, GOLD, 0, 0.56, 0)); const tilt = o.tilt || 0; g.children[2].rotation.z = tilt; [-0.28, 0.28].forEach((x, i) => { const y = 0.42 + (i ? -tilt : tilt) * 0.28; g.add(cyl(0.1, 0.06, 0.03, GOLD, x, y, 0), cyl(0.003, 0.003, 0.14, GREY, x, y + 0.07, 0)); }); return g; },
  gavel(o) { return G(rot(cyl(0.06, 0.06, 0.22, WOOD, 0, 0.14, 0), 0, 0, Math.PI / 2), rot(cyl(0.015, 0.015, 0.3, WOOD, 0.0, 0.14, 0.15), Math.PI / 2), cyl(0.12, 0.13, 0.04, WOOD, 0.25, 0.02, 0.1)); },
  crown(o) { const g = G(cyl(0.16, 0.16, 0.12, GOLD, 0, 0.06, 0, 16, { metalness: 0.7, roughness: 0.3 })); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; g.add(cone(0.035, 0.1, GOLD, Math.cos(a) * 0.15, 0.17, Math.sin(a) * 0.15, 6), sph(0.02, RED, Math.cos(a) * 0.15, 0.23, Math.sin(a) * 0.15)); } if (o.s) g.scale.setScalar(o.s); return g; },
  scroll(o) { const g = G(box(0.3, 0.36, 0.005, PAPER, 0, 0.24, 0), rot(cyl(0.025, 0.025, 0.36, WOOD, 0, 0.42, 0), 0, 0, Math.PI / 2), rot(cyl(0.025, 0.025, 0.36, WOOD, 0, 0.06, 0), 0, 0, Math.PI / 2)); if (o.text) { const p = plate(o.text, 0.27, 0.3, { bg: PAPER }); p.position.set(0, 0.24, 0.004); g.add(p); } return g; },
  book(o) { const c = o.c || '#7b241c'; const g = G(box(0.3, 0.06, 0.22, c, 0, 0.03, 0), box(0.285, 0.05, 0.205, PAPER, 0.01, 0.03, 0)); if (o.open) { g.children[0].visible = false; g.children[1].visible = false; g.add(rot(box(0.22, 0.01, 0.3, PAPER, -0.11, 0.04, 0), 0, 0, 0.12), rot(box(0.22, 0.01, 0.3, PAPER, 0.11, 0.04, 0), 0, 0, -0.12)); } if (o.text) { const p = plate(o.text, 0.26, 0.12, { bg: o.open ? PAPER : c, ink: o.open ? '#111' : '#fff' }); p.rotation.x = -Math.PI / 2; p.position.set(0, o.open ? 0.06 : 0.061, 0); g.add(p); } return g; },
  confessional(o) { const g = G(box(0.5, 0.7, 0.32, WOOD, 0, 0.35, 0), box(0.18, 0.5, 0.01, '#5b3a1e', -0.12, 0.3, 0.161), box(0.12, 0.12, 0.01, '#d4b483', 0.12, 0.45, 0.161), cone(0.32, 0.12, '#5b3a1e', 0, 0.76, 0, 4)); g.children[3].rotation.y = Math.PI / 4; g.children[3].scale.set(1.1, 1, 0.75); return g; },
  heart(o) { const c = o.c || '#e74c3c'; const g = G(sph(0.09, c, -0.06, 0.3, 0), sph(0.09, c, 0.06, 0.3, 0), rot(cone(0.13, 0.2, c, 0, 0.18, 0, 4), Math.PI, Math.PI / 4)); return g; },
  eraser(o) { const g = G(box(0.32, 0.12, 0.16, '#f5a7b8', 0, 0.06, 0), box(0.2, 0.121, 0.161, '#2e86c1', 0.06, 0.06, 0)); if (o.text) { const p = plate(o.text, 0.18, 0.08, { bg: '#2e86c1', ink: '#fff' }); p.position.set(0.06, 0.06, 0.082); g.add(p); } return g; },
  shield(o) { const c = o.c || '#2e86c1'; const sh = new THREE.Shape(); sh.moveTo(-0.18, 0.25); sh.lineTo(0.18, 0.25); sh.lineTo(0.18, 0.02); sh.quadraticCurveTo(0.15, -0.18, 0, -0.25); sh.quadraticCurveTo(-0.15, -0.18, -0.18, 0.02); sh.lineTo(-0.18, 0.25); const m = mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }), c, 0, 0.3, -0.02); const g = G(m); if (o.text) { const p = plate(o.text, 0.3, 0.12, { bg: c, ink: '#fff' }); p.position.set(0, 0.36, 0.025); g.add(p); } return g; },
  ladder(o) { const h = o.h || 0.8; const g = G(box(0.03, h, 0.03, WOOD, -0.12, h / 2, 0), box(0.03, h, 0.03, WOOD, 0.12, h / 2, 0)); for (let y = 0.1; y < h; y += 0.14) g.add(box(0.24, 0.02, 0.02, WOOD, 0, y, 0)); return g; },
  chair(o) { const c = o.c || '#7b241c'; const big = o.throne; return G(box(0.3, 0.05, 0.3, c, 0, 0.22, 0), box(0.3, big ? 0.5 : 0.32, 0.05, c, 0, big ? 0.47 : 0.38, -0.13), ...[[-0.13, -0.13], [0.13, -0.13], [-0.13, 0.13], [0.13, 0.13]].map(([x, z]) => box(0.035, 0.22, 0.035, WOOD, x, 0.11, z)), big ? sph(0.04, GOLD, 0, 0.75, -0.13) : null); },
  desk(o) { return G(box(0.6, 0.04, 0.32, WOOD, 0, 0.3, 0), box(0.04, 0.3, 0.3, WOOD, -0.27, 0.15, 0), box(0.04, 0.3, 0.3, WOOD, 0.27, 0.15, 0)); },
  medal(o) { const c = o.c || '#c0c0c0'; const g = G(cyl(0.1, 0.1, 0.02, c, 0, 0.3, 0, 20, { metalness: 0.7, roughness: 0.3 }), box(0.06, 0.2, 0.005, BLUE, -0.04, 0.48, 0), box(0.06, 0.2, 0.005, RED, 0.04, 0.48, 0)); g.children[0].rotation.x = Math.PI / 2; if (o.text) { const p = plate(o.text, 0.12, 0.12, { bg: c }); p.position.set(0, 0.3, 0.012); g.add(p); } return g; },
  trophy(o) { return G(cyl(0.08, 0.1, 0.05, BLACK, 0, 0.025, 0), cyl(0.02, 0.02, 0.12, GOLD, 0, 0.11, 0), cyl(0.12, 0.05, 0.16, GOLD, 0, 0.25, 0, 16, { metalness: 0.7, roughness: 0.3 }), tor(0.05, 0.012, GOLD, -0.13, 0.27, 0), tor(0.05, 0.012, GOLD, 0.13, 0.27, 0)); },
  puppet(o) { const p = P.person({ role: o.role || 'civilian', c: o.c }); const g = G(p, box(0.36, 0.02, 0.02, WOOD, 0, 0.92, 0), box(0.02, 0.02, 0.2, WOOD, 0, 0.92, 0)); [[-0.17, 0], [0.17, 0], [0, 0.0]].forEach(([x, z], i) => g.add(cyl(0.002, 0.002, i === 2 ? 0.32 : 0.55, '#ddd', x, i === 2 ? 0.76 : 0.64, z))); if (o.handText) { const h = P.sign({ text: o.handText, post: false, py: 1.02, w: 0.36, h: 0.1 }); g.add(h); } return g; },
  telescope(o) { return G(...[[-0.1, -0.06], [0.1, -0.06], [0, 0.11]].map(([x, z]) => rot(cyl(0.01, 0.01, 0.4, BLACK, x * 0.8, 0.19, z * 0.8), z > 0 ? -0.25 : 0.25, 0, x > 0 ? -0.2 : x < 0 ? 0.2 : 0)), rot(cyl(0.04, 0.06, 0.5, '#d4d8dd', 0.05, 0.45, 0), 0, 0, -0.9)); },
  megaphone(o) { return G(rot(cyl(0.12, 0.04, 0.3, o.c || RED, 0, 0.2, 0), 0, 0, Math.PI / 2), box(0.04, 0.12, 0.04, BLACK, -0.06, 0.1, 0)); },
  pill(o) { const g = G(rot(cyl(0.06, 0.06, 0.12, o.c || RED, 0.06, 0.08, 0), 0, 0, Math.PI / 2), rot(cyl(0.06, 0.06, 0.12, WHITE, -0.06, 0.08, 0), 0, 0, Math.PI / 2), sph(0.06, o.c || RED, 0.12, 0.08, 0), sph(0.06, WHITE, -0.12, 0.08, 0)); return g; },
  calendar(o) { const g = G(box(0.3, 0.34, 0.03, WHITE, 0, 0.2, 0), box(0.3, 0.08, 0.032, RED, 0, 0.33, 0)); const p = plate(o.text || '60', 0.26, 0.22, { bg: WHITE }); p.position.set(0, 0.16, 0.017); g.add(p); return g; },
  dollar(o) { const p = plate(o.text || '$', 0.22, 0.22, { bg: '#6aa84f', ink: '#fff' }); p.position.y = 0.2; return G(p); },
  bomb(o) { return G(sph(0.14, BLACK, 0, 0.14, 0), cyl(0.03, 0.03, 0.06, GREY, 0, 0.29, 0), cone(0.02, 0.06, '#ffcc00', 0.02, 0.34, 0, 6, { emissive: '#ff8800', emissiveIntensity: 1 })); },
  cloud(o) { const c = o.c || '#ecf0f1'; return G(sph(0.12, c, 0, 0.5, 0), sph(0.1, c, 0.13, 0.47, 0), sph(0.09, c, -0.13, 0.47, 0), sph(0.08, c, 0.05, 0.58, 0)); },
  arrow(o) { const c = o.c || '#27ae60'; return G(box(0.32, 0.06, 0.04, c, -0.06, 0.4, 0), rot(cone(0.09, 0.14, c, 0.17, 0.4, 0, 3), 0, 0, -Math.PI / 2)); },
  cross(o) { const c = o.c || RED; return G(rot(box(0.5, 0.07, 0.05, c, 0, 0.4, 0), 0, 0, 0.785), rot(box(0.5, 0.07, 0.05, c, 0, 0.4, 0), 0, 0, -0.785)); },
  check(o) { const c = o.c || '#27ae60'; return G(rot(box(0.16, 0.06, 0.05, c, -0.08, 0.34, 0), 0, 0, -0.785), rot(box(0.34, 0.06, 0.05, c, 0.07, 0.42, 0), 0, 0, 0.9)); },
  dam(o) { const g = G(box(0.6, 0.3, 0.12, '#bdc3c7', 0, 0.15, -0.05), box(0.6, 0.02, 0.26, '#3498db', 0, 0.25, -0.2, { transparent: true, opacity: 0.8 })); return g; },
};

export function buildMnemonic(spec) {
  const g = new THREE.Group();
  for (const p of spec.props || []) {
    const f = P[p.t]; if (!f) { console.warn('unknown prop', p.t); continue; }
    const o = f(p);
    o.position.set(p.x || 0, p.y || 0, p.z || 0);
    if (p.ry) o.rotation.y = p.ry;
    if (p.rz) o.rotation.z = p.rz;
    if (p.rx) o.rotation.x = p.rx;
    if (p.s) o.scale.multiplyScalar(p.s);
    g.add(o);
  }
  return g;
}
export const PROP_TYPES = Object.keys(P);

// The walker seen in third person: an Ateneo-blue student with a backpack.
export function makeAvatar() {
  const g = new THREE.Group();
  const p = P.person({ role: 'civilian', c: '#1d3f8f', hair: '#1b1b1b' }); p.scale.setScalar(2.9); g.add(p);
  const bag = box(0.34, 0.45, 0.16, '#f2c230', 0, 1.0, -0.36); g.add(bag);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
