// Procedural canvas textures (artifacts cannot load remote images).
import * as THREE from 'three';

const cache = new Map();
let maxAniso = 4;
export function setAnisotropy(a) { maxAniso = a; }

function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
function rnd(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function toTex(c, repeat = true, srgb = true) {
  const t = new THREE.CanvasTexture(c);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = maxAniso;
  return t;
}

function noise(ctx, w, h, base, amt, seed, count = w * h / 6, size = 2) {
  const r = rnd(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, w, h);
  for (let i = 0; i < count; i++) {
    const v = (r() - 0.5) * amt;
    ctx.fillStyle = v > 0 ? `rgba(255,255,255,${v})` : `rgba(0,0,0,${-v})`;
    ctx.fillRect(r() * w, r() * h, size * (0.5 + r()), size * (0.5 + r()));
  }
}

const cachedSet = new WeakSet();
function once(key, make) { if (!cache.has(key)) { const v = make(); cache.set(key, v); cachedSet.add(v); } return cache.get(key); }

export const tex = {
  grass: () => once('grass', () => {
    const c = canvas(512, 512), x = c.getContext('2d');
    noise(x, 512, 512, '#5b8a3a', 0.22, 7, 30000, 3);
    const r = rnd(9);
    for (let i = 0; i < 2500; i++) { x.strokeStyle = r() > 0.5 ? 'rgba(120,170,70,.35)' : 'rgba(40,70,25,.3)'; x.beginPath(); const px = r() * 512, py = r() * 512; x.moveTo(px, py); x.lineTo(px + (r() - .5) * 3, py - 4 - r() * 5); x.stroke(); }
    return toTex(c);
  }),
  asphalt: () => once('asphalt', () => {
    const c = canvas(512, 512), x = c.getContext('2d');
    noise(x, 512, 512, '#46484b', 0.25, 3, 40000, 2);
    return toTex(c);
  }),
  concrete: () => once('concrete', () => {
    const c = canvas(256, 256), x = c.getContext('2d');
    noise(x, 256, 256, '#b8b4aa', 0.14, 5, 9000, 2);
    x.strokeStyle = 'rgba(0,0,0,.18)'; x.lineWidth = 2; x.strokeRect(0, 0, 256, 256);
    return toTex(c);
  }),
  paving: () => once('paving', () => {
    const c = canvas(256, 256), x = c.getContext('2d');
    noise(x, 256, 256, '#c9b9a0', 0.12, 11, 6000, 2);
    x.strokeStyle = 'rgba(90,70,50,.35)'; x.lineWidth = 2;
    for (let i = 0; i <= 256; i += 64) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
    return toTex(c);
  }),
  roof: () => once('roof', () => {
    const c = canvas(256, 256), x = c.getContext('2d');
    noise(x, 256, 256, '#6f7173', 0.2, 13, 8000, 3);
    return toTex(c);
  }),
  dash: () => once('dash', () => {
    const c = canvas(64, 256), x = c.getContext('2d');
    x.clearRect(0, 0, 64, 256); x.fillStyle = '#f1e9c8'; x.fillRect(26, 0, 12, 140);
    return toTex(c);
  }),
  track: () => once('track', () => {
    const c = canvas(256, 256), x = c.getContext('2d');
    noise(x, 256, 256, '#a4493a', 0.15, 17, 8000, 2);
    return toTex(c);
  }),
  chevron: () => once('chevron', () => {
    const c = canvas(128, 128), x = c.getContext('2d');
    x.clearRect(0, 0, 128, 128);
    x.fillStyle = 'rgba(255,214,64,1)';
    x.beginPath(); x.moveTo(14, 20); x.lineTo(64, 58); x.lineTo(114, 20); x.lineTo(114, 52); x.lineTo(64, 90); x.lineTo(14, 52); x.closePath(); x.fill();
    return toTex(c, true, true);
  }),
  // Interior
  terrazzo: () => once('terrazzo', () => {
    const c = canvas(512, 512), x = c.getContext('2d');
    noise(x, 512, 512, '#d9d3c7', 0.18, 21, 26000, 2.5);
    x.strokeStyle = 'rgba(120,110,95,.35)'; x.lineWidth = 2;
    for (let i = 0; i <= 512; i += 128) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 512); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(512, i); x.stroke(); }
    return toTex(c);
  }),
  carpet: (hex) => once('carpet' + hex, () => {
    const c = canvas(256, 256), x = c.getContext('2d');
    noise(x, 256, 256, hex, 0.18, 23, 20000, 1.5);
    return toTex(c);
  }),
  wallpaint: () => once('wallpaint', () => {
    const c = canvas(256, 256), x = c.getContext('2d');
    noise(x, 256, 256, '#efece4', 0.05, 29, 5000, 3);
    return toTex(c);
  }),
  wood: () => once('wood', () => {
    const c = canvas(256, 256), x = c.getContext('2d');
    x.fillStyle = '#7a4f2c'; x.fillRect(0, 0, 256, 256);
    const r = rnd(31);
    for (let i = 0; i < 90; i++) { x.strokeStyle = `rgba(${40 + r() * 40},${20 + r() * 20},10,${0.15 + r() * 0.25})`; x.lineWidth = 1 + r() * 2; x.beginPath(); const y = r() * 256; x.moveTo(0, y); x.bezierCurveTo(80, y + (r() - .5) * 12, 170, y + (r() - .5) * 12, 256, y); x.stroke(); }
    return toTex(c);
  }),
};

// Facade tile: one structural bay (4 m) x one storey (4 m).
const FACADE = {
  white:    { wall: '#ecebe5', glass: ['#2c4d6e', '#6f93b3'], frame: '#9aa0a4', trim: '#d6d4cc' },
  cream:    { wall: '#e6d8b8', glass: ['#30475c', '#7f9db5'], frame: '#8b7d63', trim: '#cdbd98' },
  brick:    { wall: '#9a4a34', glass: ['#26394a', '#6a8aa6'], frame: '#e7e1d6', trim: '#7d3a28', brick: true },
  blue:     { wall: '#284b8c', glass: ['#152741', '#5c7fb0'], frame: '#dfe6f2', trim: '#1c3870' },
  glass:    { wall: '#7d97ad', glass: ['#2f4a62', '#9fbdd4'], frame: '#c8d0d6', trim: '#5f7a90', curtain: true },
  concrete: { wall: '#bdb9b0', glass: ['#2b3f52', '#7493ad'], frame: '#8a8780', trim: '#a39f96' },
};

export function facade(style) {
  return once('facade-' + style, () => {
    const s = FACADE[style] || FACADE.white;
    const c = canvas(256, 256), x = c.getContext('2d');
    noise(x, 256, 256, s.wall, 0.1, style.length * 37, 5000, 2);
    if (s.brick) {
      x.strokeStyle = 'rgba(230,210,190,.35)'; x.lineWidth = 1.5;
      for (let y = 0; y < 256; y += 10) { x.beginPath(); x.moveTo(0, y); x.lineTo(256, y); x.stroke(); for (let bx = (y / 10) % 2 ? 0 : 12; bx < 256; bx += 24) { x.beginPath(); x.moveTo(bx, y); x.lineTo(bx, y + 10); x.stroke(); } }
    }
    const g = x.createLinearGradient(0, 40, 0, 200); g.addColorStop(0, s.glass[1]); g.addColorStop(0.55, s.glass[0]); g.addColorStop(1, s.glass[1]);
    if (s.curtain) {
      x.fillStyle = g; x.fillRect(6, 6, 244, 222);
      x.strokeStyle = s.frame; x.lineWidth = 5; x.strokeRect(6, 6, 244, 222);
      x.beginPath(); x.moveTo(128, 6); x.lineTo(128, 228); x.moveTo(6, 120); x.lineTo(250, 120); x.stroke();
    } else {
      x.fillStyle = 'rgba(0,0,0,.18)'; x.fillRect(38, 58, 184, 128);
      x.fillStyle = g; x.fillRect(42, 54, 176, 126);
      x.strokeStyle = s.frame; x.lineWidth = 6; x.strokeRect(42, 54, 176, 126);
      x.lineWidth = 4; x.beginPath(); x.moveTo(130, 54); x.lineTo(130, 180); x.stroke();
      x.fillStyle = s.trim; x.fillRect(34, 182, 192, 10);
    }
    // floor slab line
    x.fillStyle = 'rgba(0,0,0,.22)'; x.fillRect(0, 248, 256, 8);
    return toTex(c);
  });
}

export function facadeRepeat(style, rx, ry) {
  const key = `facade-${style}-${rx.toFixed(2)}-${ry}`;
  return once(key, () => { const t = facade(style).clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t; });
}

export function repeated(name, rx, ry, arg) {
  const base = arg !== undefined ? tex[name](arg) : tex[name]();
  const t = base.clone(); t.needsUpdate = true; t.repeat.set(rx, ry); return t;
}

// ---------- Text panels ----------
export const FONT = '"Archivo", "Helvetica Neue", Arial, sans-serif';
export const SERIF = '"Source Serif 4", Georgia, serif';

export function wrap(ctx, text, maxW) {
  const words = String(text).split(/\s+/); const lines = []; let cur = '';
  for (const w of words) { const t = cur ? cur + ' ' + w : w; if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines;
}

// Generic sign: header band in accent colour + title + optional lines.
export function signTexture({ w = 1024, h = 384, accent = '#1d4ed8', kicker = '', title = '', lines = [], bg = '#fbfaf6', ink = '#111317', titleSize = 64 }) {
  const c = canvas(w, h), x = c.getContext('2d');
  x.fillStyle = bg; x.fillRect(0, 0, w, h);
  x.fillStyle = accent; x.fillRect(0, 0, w, Math.round(h * 0.2));
  x.fillStyle = '#fff'; x.font = `700 ${Math.round(h * 0.11)}px ${FONT}`; x.textBaseline = 'middle';
  x.fillText(kicker, 28, h * 0.1, w - 56);
  x.fillStyle = ink; x.textBaseline = 'top';
  let size = titleSize; x.font = `800 ${size}px ${FONT}`;
  let tl = wrap(x, title, w - 56);
  while (tl.length > 2 && size > 30) { size -= 4; x.font = `800 ${size}px ${FONT}`; tl = wrap(x, title, w - 56); }
  let y = h * 0.26;
  for (const l of tl.slice(0, 3)) { x.fillText(l, 28, y, w - 56); y += size * 1.08; }
  x.font = `500 ${Math.round(size * 0.48)}px ${FONT}`; x.fillStyle = '#3d4249';
  for (const l of lines) { for (const ll of wrap(x, l, w - 56)) { if (y > h - 20) break; x.fillText(ll, 28, y + 6, w - 56); y += size * 0.6; } }
  x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 6; x.strokeRect(3, 3, w - 6, h - 6);
  return toTex(c, false);
}

// Big floating district label
export function bannerTexture(text, color) {
  const c = canvas(1024, 256), x = c.getContext('2d');
  x.font = `800 92px ${FONT}`;
  const tw = Math.min(980, x.measureText(text).width + 80);
  const x0 = (1024 - tw) / 2;
  x.fillStyle = color; x.beginPath(); x.roundRect(x0, 40, tw, 150, 28); x.fill();
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, 512, 117, 940);
  return toTex(c, false);
}

export function disposeTex(t) { if (t && !cachedSet.has(t)) t.dispose(); }
