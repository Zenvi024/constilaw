// Interior generator: one floor of a building at a time.
// Layout (local coordinates, +z = deeper into the building):
//   Lobby  x∈[-9,9], z∈[0,12]  (exit door at z=0, lift on the west wall, directory on the east wall)
//   Corridor x∈[-2.5,2.5] from z=12 onward. Rooms go up the LEFT side in syllabus order, then come back down the RIGHT side.
import * as THREE from 'three';
import { tex, repeated, signTexture, FONT, SERIF, wrap, disposeTex } from './textures.js';
import { buildMnemonic } from './mnemonics.js';

export const SRC_LABEL = { digest: 'From your Nov 3 digest', midterm: 'From your midterm digest masterfile', claude: 'Claude’s summary: verify against the full text', reviewer: 'Doctrine from your DG reviewer; facts are Claude’s summary: verify', 'claude-low': 'Claude’s summary, LOW confidence: check the full text', pending: 'No summary yet: add your own digest' };

const WALL_H = 4.2, CORR = 2.5, DEPTH = 12, DOOR_W = 2.6, DOOR_H = 3.0, T = 0.24;
const M = (o) => new THREE.MeshStandardMaterial(o);

export function roomWidth(n) { return n <= 1 ? 10 : Math.max(12, 3.3 * n - 12); }

// Pure plan (no meshes): used by the interior builder, the minimap and teleport targets.
export function floorPlan(floor) {
  const rooms = floor.rooms; const n = rooms.length;
  const nLeft = n === 1 ? 1 : Math.ceil(n / 2);
  const widths = rooms.map(r => roomWidth(r.cases.length));
  const leftLen = widths.slice(0, nLeft).reduce((a, b) => a + b, 0);
  const rightLen = widths.slice(nLeft).reduce((a, b) => a + b, 0);
  const L = Math.max(leftLen, rightLen, 10);
  const plan = []; let z = 12;
  for (let i = 0; i < nLeft; i++) { plan.push({ room: rooms[i], idx: i, side: -1, z0: z, z1: z + widths[i] }); z += widths[i]; }
  z = 12 + L;
  for (let i = nLeft; i < n; i++) { plan.push({ room: rooms[i], idx: i, side: 1, z0: z - widths[i], z1: z }); z -= widths[i]; }
  for (const p of plan) {
    p.zc = (p.z0 + p.z1) / 2;
    p.x0 = p.side < 0 ? -CORR - DEPTH : CORR; p.x1 = p.side < 0 ? -CORR : CORR + DEPTH;
    p.door = { x: p.side * CORR, z: p.zc };
    p.outside = { x: -p.side * 0.6, z: p.zc, yaw: p.side < 0 ? Math.PI / 2 : -Math.PI / 2 }; // stand in corridor facing the door
    p.pedestals = pedestalSpots(p, p.room.cases.length);
  }
  return { plan, L, end: 12 + L };
}

// Pedestals run clockwise along a U: near side wall -> back wall -> far side wall.
function pedestalSpots(p, n) {
  const inset = 1.9, sideLen = DEPTH - 4.5, backLen = (p.z1 - p.z0) - 2 * inset;
  const total = 2 * sideLen + backLen;
  const out = [];
  const backX = p.side * (CORR + DEPTH - inset);
  for (let i = 0; i < n; i++) {
    let s = n === 1 ? sideLen + backLen / 2 : (total * (i + 0.5)) / n;
    let x, z, face; // face = card normal yaw (= the yaw a visitor uses to look at the card)
    // walking order: enter room, turn to the side wall at lower z (left side) or higher z (right side)
    const zA = p.side < 0 ? p.z0 + inset : p.z1 - inset; // first side wall
    const zB = p.side < 0 ? p.z1 - inset : p.z0 + inset; // last side wall
    const dirZ = Math.sign(zB - zA);
    if (s < sideLen) { x = p.side * (CORR + 2.6 + s); z = zA; face = zA < p.zc ? 0 : Math.PI; }
    else if (s < sideLen + backLen) { x = backX; z = zA + dirZ * (s - sideLen); face = p.side < 0 ? Math.PI / 2 : -Math.PI / 2; }
    else { const t = s - sideLen - backLen; x = p.side * (CORR + 2.6 + sideLen - t); z = zB; face = zB < p.zc ? 0 : Math.PI; }
    // visitor yaw: looking toward the wall from the room centre
    out.push({ x, z, wallYaw: face, i });
  }
  return out;
}

export function buildInterior(building, floorIndex, ctx) {
  const { color, progressOf, districtName, landmark } = ctx;
  const floor = building.floors[floorIndex];
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x1b1d22);
  scene.fog = new THREE.Fog(0x1b1d22, 40, 120);
  const textures = [];
  const T2 = (t) => { textures.push(t); return t; };
  const { plan, end } = floorPlan(floor);
  const colliders = []; // axis-aligned boxes {x0,x1,z0,z1}
  const interact = [];  // {x,z,r,kind,...}
  const anim = [];

  scene.add(new THREE.HemisphereLight(0xfff8ee, 0x40382e, 1.5));
  scene.add(new THREE.AmbientLight(0xffffff, 0.35));
  const dl = new THREE.DirectionalLight(0xfff3e0, 0.9); dl.position.set(6, 20, 4); scene.add(dl);

  const wallMat = M({ map: repeated('wallpaint', 4, 2), roughness: 0.9 });
  const accentMat = M({ color, roughness: 0.6 });
  const baseMat = M({ color: 0x2b2e33, roughness: 0.7 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); scene.add(m); return m; };
  const wall = (x0, z0, x1, z1, mat = wallMat, col = true) => {
    const w = Math.max(T, Math.abs(x1 - x0)), d = Math.max(T, Math.abs(z1 - z0));
    add(new THREE.BoxGeometry(w, WALL_H, d), mat, (x0 + x1) / 2, WALL_H / 2, (z0 + z1) / 2);
    add(new THREE.BoxGeometry(w + 0.02, 0.18, d + 0.02), baseMat, (x0 + x1) / 2, 0.09, (z0 + z1) / 2);
    if (col) colliders.push({ x0: Math.min(x0, x1) - (w === T ? T / 2 : 0), x1: Math.max(x0, x1) + (w === T ? T / 2 : 0), z0: Math.min(z0, z1) - (d === T ? T / 2 : 0), z1: Math.max(z0, z1) + (d === T ? T / 2 : 0) });
  };
  // wall along z at x, from za to zb, with a door gap centred at zd
  const wallZDoor = (x, za, zb, zd, mat) => {
    wall(x, za, x, zd - DOOR_W / 2, mat); wall(x, zd + DOOR_W / 2, x, zb, mat);
    add(new THREE.BoxGeometry(T, WALL_H - DOOR_H, DOOR_W), mat, x, DOOR_H + (WALL_H - DOOR_H) / 2, zd);
  };
  const floorPlane = (x0, x1, z0, z1, map) => {
    const m = add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), M({ map, roughness: 0.6 }), (x0 + x1) / 2, 0, (z0 + z1) / 2); m.rotation.x = -Math.PI / 2;
    const c = add(new THREE.PlaneGeometry(x1 - x0, z1 - z0), M({ color: 0xf4f2ec, roughness: 1 }), (x0 + x1) / 2, WALL_H, (z0 + z1) / 2); c.rotation.x = Math.PI / 2;
  };
  const panel = (texture, w, h, x, y, z, yaw) => { const m = add(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: T2(texture), toneMapped: false }), x, y, z); m.rotation.y = yaw; return m; };
  const light = (x, z, w, d) => add(new THREE.BoxGeometry(w, 0.06, d), M({ color: 0xffffff, emissive: 0xfff6e6, emissiveIntensity: 1.4 }), x, WALL_H - 0.04, z);

  // ---- Lobby ----
  floorPlane(-9, 9, 0, 12, repeated('terrazzo', 4.5, 3));
  wall(-9, 0, -9, 12); wall(9, 0, 9, 12);
  wall(-9, 12, -CORR, 12); wall(CORR, 12, 9, 12);
  if (floorIndex === 0) {
    wall(-9, 0, -1.6, 0); wall(1.6, 0, 9, 0);
    add(new THREE.BoxGeometry(3.2, WALL_H - DOOR_H, T), wallMat, 0, DOOR_H + (WALL_H - DOOR_H) / 2, 0);
    add(new THREE.BoxGeometry(3.2, DOOR_H, 0.1), M({ color: 0x9fc4e8, emissive: 0x6fa8dc, emissiveIntensity: 0.6, transparent: true, opacity: 0.55 }), 0, DOOR_H / 2, -0.05);
    colliders.push({ x0: -1.6, x1: 1.6, z0: -0.4, z1: 0.0 });
    panel(signTexture({ w: 512, h: 160, accent: '#0f172a', kicker: 'EXIT', title: 'Back to campus', titleSize: 44 }), 2.4, 0.75, 0, 3.55, 0.14, 0);
    interact.push({ kind: 'exit', x: 0, z: 1.2, r: 2.0, label: 'Exit to campus' });
  } else {
    wall(-9, 0, 9, 0);
    panel(signTexture({ w: 768, h: 288, accent: color, kicker: 'FLOOR ' + (floorIndex + 1), title: floor.name, titleSize: 54 }), 6, 2.25, 0, 2.4, 0.14, 0);
  }
  for (let i = 0; i < 3; i++) light(0, 3 + i * 3.5, 6, 0.6);
  // Lift on the west wall
  add(new THREE.BoxGeometry(0.12, 3.2, 3), M({ color: 0xb7bcc2, metalness: 0.8, roughness: 0.25 }), -8.86, 1.6, 6);
  add(new THREE.BoxGeometry(0.14, 0.05, 3), M({ color: 0x777777 }), -8.85, 1.6, 6);
  panel(signTexture({ w: 512, h: 192, accent: '#334155', kicker: 'LIFT', title: `Floors 1–${building.floors.length}`, titleSize: 48 }), 2.6, 0.97, -8.86, 3.7, 6, Math.PI / 2);
  interact.push({ kind: 'lift', x: -7.4, z: 6, r: 2.2, label: 'Use the lift' });
  // Directory on the east wall
  panel(directoryTexture(building, floorIndex, color, landmark, districtName), 7.5, 3.75, 8.86, 2.2, 6, -Math.PI / 2);
  // Floor title above corridor entrance
  panel(signTexture({ w: 1024, h: 256, accent: color, kicker: `${landmark} · FLOOR ${floorIndex + 1} OF ${building.floors.length}`, title: floor.name, titleSize: 64 }), 5, 1.25, 0, 3.55, 12 - 0.14, Math.PI);

  // ---- Corridor ----
  floorPlane(-CORR, CORR, 12, end, repeated('carpet', 2, (end - 12) / 2.5, shade(color)));
  wall(-CORR, end, CORR, end);
  for (let z = 14; z < end - 1; z += 5) light(0, z, 1.2, 2.4);
  // corridor side walls with door gaps
  for (const side of [-1, 1]) {
    const rooms = plan.filter(p => p.side === side).sort((a, b) => a.z0 - b.z0);
    let z = 12;
    for (const p of rooms) { if (p.z0 > z) wall(side * CORR, z, side * CORR, p.z0); wallZDoor(side * CORR, p.z0, p.z1, p.zc, wallMat); z = p.z1; }
    if (z < end) wall(side * CORR, z, side * CORR, end);
  }

  // ---- Rooms ----
  const roomInfo = [];
  plan.forEach((p, k) => {
    const { room } = p; const x0 = p.x0, x1 = p.x1;
    const num = `${floorIndex + 1}.${p.idx + 1}`;
    floorPlane(x0, x1, p.z0, p.z1, repeated('wood', (x1 - x0) / 3, (p.z1 - p.z0) / 3));
    wall(p.side * (CORR + DEPTH), p.z0, p.side * (CORR + DEPTH), p.z1);
    wall(x0, p.z0, x1, p.z0); wall(x0, p.z1, x1, p.z1);
    light((x0 + x1) / 2, p.zc, 6, Math.max(2, (p.z1 - p.z0) - 4));
    // Door sign in the corridor
    const prog = progressOf(room);
    const sign = panel(roomSignTexture(num, room, color, prog), 2.8, 1.05, p.side * (CORR - 0.14), 3.55, p.zc, p.side < 0 ? Math.PI / 2 : -Math.PI / 2);
    // Accent door frame
    const frame = add(new THREE.BoxGeometry(0.1, 0.18, DOOR_W + 0.3), accentMat, p.side * (CORR - 0.13), DOOR_H + 0.05, p.zc);
    // Plaque stand facing the door
    const px = p.side * (CORR + 3.2), pz = p.zc + (p.side < 0 ? -1.2 : 1.2) * 0;
    add(new THREE.BoxGeometry(0.15, 1.1, 0.15), baseMat, px, 0.55, pz);
    const plaque = panel(plaqueTexture(num, room, building, floor, color), 2.4, 1.8, px + p.side * 0.05, 1.95, pz, p.side < 0 ? Math.PI / 2 : -Math.PI / 2);
    colliders.push({ x0: px - 0.15, x1: px + 0.15, z0: pz - 1.2, z1: pz + 1.2 });
    interact.push({ kind: 'plaque', x: p.side * (CORR + 1.4), z: pz, r: 1.6, room, num, label: `Room ${num}: ${room.name}` });
    // Pedestals
    room.cases.forEach((c, i) => {
      const s = p.pedestals[i];
      const ped = add(new THREE.BoxGeometry(1.1, 1.0, 1.1), M({ color: 0xe9e4d8, roughness: 0.5 }), s.x, 0.5, s.z);
      add(new THREE.BoxGeometry(1.2, 0.08, 1.2), accentMat, s.x, 1.04, s.z);
      colliders.push({ x0: s.x - 0.6, x1: s.x + 0.6, z0: s.z - 0.6, z1: s.z + 0.6 });
      const obj = mnemonicObject(c, color, i);
      if (obj.userData.scene) { obj.position.set(s.x, 1.08, s.z); obj.rotation.y = s.wallYaw; }
      else { obj.position.set(s.x, 1.55, s.z); obj.scale.setScalar(0.85); }
      scene.add(obj); anim.push(obj);
      // Wall card behind the pedestal
      const onBack = Math.abs(Math.abs(s.wallYaw) - Math.PI / 2) < 0.01;
      const wx = onBack ? p.side * (CORR + DEPTH - 0.14) : s.x;
      const wz = onBack ? s.z : (s.wallYaw === 0 ? p.z0 + 0.14 : p.z1 - 0.14);
      const cardYaw = s.wallYaw;
      panel(caseCardTexture(c, i + 1, color, progressOf(c)), 2.6, 2.25, wx, 2.95, wz, cardYaw);
      // number tag on pedestal
      const tagYaw = cardYaw;
      const tag = panel(tagTexture(i + 1, color), 0.6, 0.6, s.x + Math.sin(tagYaw) * 0.56, 0.62, s.z + Math.cos(tagYaw) * 0.56, tagYaw);
      // stand spot: 1.9 m in front of the pedestal, toward room centre
      const vx = s.x + Math.sin(tagYaw) * 1.9, vz = s.z + Math.cos(tagYaw) * 1.9;
      interact.push({ kind: 'case', x: s.x, z: s.z, r: 2.6, caseData: c, num: i + 1, room, stand: { x: vx, z: vz, yaw: cardYaw }, label: c.name });
    });
    if (!room.cases.length) {
      const lx = (x0 + x1) / 2 + p.side * 2.5;
      panel(signTexture({ w: 768, h: 384, accent: '#475569', kicker: 'BLACK-LETTER TOPIC', title: room.name, lines: room.provision ? [room.provision] : [...room.notes, 'Provision text arrives with this district’s fill.'], titleSize: 40 }), 3.6, 1.8, p.side * (CORR + DEPTH - 0.14), 2.2, p.zc, p.side < 0 ? Math.PI / 2 : -Math.PI / 2);
    }
    roomInfo.push({ ...p, num, sign, frame });
  });

  return { scene, colliders, interact, anim, plan, roomInfo, end, dispose() { scene.traverse(o => { if (o.geometry) o.geometry.dispose(); }); textures.forEach(disposeTex); } };
}

function shade(hex) { const c = new THREE.Color(hex); c.lerp(new THREE.Color('#2a2a2a'), 0.55); return '#' + c.getHexString(); }

// ---------- placeholder mnemonic objects (replaced per district fill) ----------
export function mnemonicObject(c, color, i) {
  const g = new THREE.Group();
  const mn = c.content && c.content.mnemonic;
  if (mn && mn.props && mn.props.length) {
    const s = buildMnemonic(mn); s.userData.spin = 0.18; s.userData.scene = true;
    return s;
  }
  const shapes = [new THREE.IcosahedronGeometry(0.42, 0), new THREE.OctahedronGeometry(0.45, 0), new THREE.TorusKnotGeometry(0.28, 0.1, 64, 8), new THREE.DodecahedronGeometry(0.42, 0)];
  const m = new THREE.Mesh(shapes[i % shapes.length], new THREE.MeshStandardMaterial({ color, roughness: 0.3, metalness: 0.4, emissive: color, emissiveIntensity: 0.15, flatShading: true }));
  g.add(m); g.userData.spin = 0.6 + (i % 3) * 0.2;
  return g;
}

// ---------- canvas textures ----------
function cnv(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; }
function mk(c) { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; }

function roomSignTexture(num, room, color, prog) {
  const [c, x] = cnv(768, 288);
  x.fillStyle = '#fbfaf6'; x.fillRect(0, 0, 768, 288);
  x.fillStyle = color; x.fillRect(0, 0, 200, 288);
  x.fillStyle = '#fff'; x.font = `800 76px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(num, 100, 130);
  x.font = `600 26px ${FONT}`; x.fillText('ROOM', 100, 200);
  x.textAlign = 'left'; x.fillStyle = '#111317';
  let size = 50; x.font = `800 ${size}px ${FONT}`; let lines = wrap(x, room.name, 530);
  while (lines.length > 3 && size > 28) { size -= 4; x.font = `800 ${size}px ${FONT}`; lines = wrap(x, room.name, 530); }
  let y = 144 - (lines.length * size * 1.05) / 2 - 12;
  for (const l of lines) { x.fillText(l, 224, y + size / 2); y += size * 1.05; }
  x.font = `600 24px ${FONT}`; x.fillStyle = '#4b5563';
  x.fillText(`${room.cases.length} case${room.cases.length === 1 ? '' : 's'}${prog.total ? ` · ${prog.mastered}/${prog.total} mastered` : ''}`, 224, 258);
  x.strokeStyle = 'rgba(0,0,0,.3)'; x.lineWidth = 6; x.strokeRect(3, 3, 762, 282);
  return mk(c);
}

function plaqueTexture(num, room, building, floor, color) {
  const [c, x] = cnv(800, 600);
  x.fillStyle = '#1f2430'; x.fillRect(0, 0, 800, 600);
  x.fillStyle = color; x.fillRect(0, 0, 800, 12);
  x.fillStyle = '#cbd5e1'; x.font = `600 24px ${FONT}`; x.fillText(`ROOM ${num} · ${floor.name}`.toUpperCase().slice(0, 60), 32, 52);
  x.fillStyle = '#ffffff'; let size = 46; x.font = `800 ${size}px ${FONT}`; let tl = wrap(x, room.name, 736);
  while (tl.length > 3 && size > 28) { size -= 4; x.font = `800 ${size}px ${FONT}`; tl = wrap(x, room.name, 736); }
  let y = 82; for (const l of tl) { x.fillText(l, 32, y + size); y += size * 1.1; }
  y += 18;
  x.fillStyle = '#e2e8f0';
  const items = [];
  if (room.provision) items.push(room.provision);
  for (const r of room.readings) items.push('Reading: ' + r);
  for (const n of room.notes) items.push(n);
  if (!items.length) items.push(room.cases.length ? `Walk the room clockwise: ${room.cases.length} case${room.cases.length === 1 ? '' : 's'}, numbered on each pedestal.` : 'Black-letter topic.');
  let fs = 26; const fit = () => { x.font = `italic ${fs}px ${SERIF}`; return items.reduce((n, it) => n + wrap(x, it, 736).length, 0) * fs * 1.3 + items.length * 6; };
  while (fit() > 580 - y && fs > 15) fs -= 1;
  for (const it of items) { for (const l of wrap(x, it, 736)) { if (y > 590 - fs) break; x.fillText(l, 32, y + fs); y += fs * 1.3; } y += 6; }
  return mk(c);
}

function directoryTexture(building, current, color, landmark, districtName) {
  const [c, x] = cnv(1200, 600);
  x.fillStyle = '#14171c'; x.fillRect(0, 0, 1200, 600);
  x.fillStyle = color; x.fillRect(0, 0, 1200, 84);
  x.fillStyle = '#fff'; x.font = `800 40px ${FONT}`; x.fillText(`${landmark} — Directory`, 28, 56, 1140);
  x.font = `600 22px ${FONT}`; x.fillStyle = '#9ca3af'; x.fillText(`${districtName} › ${building.topic}`, 28, 118, 1140);
  let y = 156; const rowsAvail = 600 - y - 10;
  const lines = [];
  building.floors.forEach((f, i) => { lines.push({ f: true, t: `${i + 1}F  ${f.name}`, cur: i === current }); f.rooms.forEach((r, j) => lines.push({ f: false, t: `${i + 1}.${j + 1}  ${r.name}`, cur: i === current })); });
  const lh = Math.max(15, Math.min(30, rowsAvail / lines.length));
  const twoCol = lines.length * lh > rowsAvail || lines.length > 18;
  const per = twoCol ? Math.ceil(lines.length / 2) : lines.length;
  const lhh = twoCol ? Math.max(14, Math.min(30, rowsAvail / per)) : lh;
  lines.forEach((l, k) => {
    const col = twoCol && k >= per ? 1 : 0; const yy = y + (k - col * per) * lhh;
    x.font = `${l.f ? 800 : 500} ${Math.round(lhh * 0.78)}px ${FONT}`;
    x.fillStyle = l.cur ? (l.f ? '#fde68a' : '#fef3c7') : (l.f ? '#ffffff' : '#cbd5e1');
    x.fillText(l.t, 28 + col * 590 + (l.f ? 0 : 22), yy + lhh * 0.8, 560);
  });
  return mk(c);
}

function caseCardTexture(cs, n, color, prog) {
  const H = 720;
  const [c, x] = cnv(832, H);
  x.fillStyle = '#fffdf8'; x.fillRect(0, 0, 832, H);
  x.fillStyle = color; x.fillRect(0, 0, 832, 10);
  x.fillStyle = color; x.beginPath(); x.arc(56, 66, 34, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = `800 36px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 56, 68);
  x.textAlign = 'left'; x.textBaseline = 'alphabetic';
  x.fillStyle = '#101317'; let size = 40; x.font = `800 ${size}px ${FONT}`; let tl = wrap(x, cs.name, 700);
  while (tl.length > 3 && size > 26) { size -= 3; x.font = `800 ${size}px ${FONT}`; tl = wrap(x, cs.name, 700); }
  let y = 44; for (const l of tl) { x.fillText(l, 106, y + size * 0.8); y += size * 1.08; }
  y = Math.max(y, 110) + 8;
  x.font = `500 22px ${FONT}`; x.fillStyle = '#5b6470'; for (const l of wrap(x, cs.cite, 770)) { x.fillText(l, 32, y + 20); y += 28; }
  y += 14; x.fillStyle = '#e5e1d6'; x.fillRect(32, y, 768, 2); y += 20;
  const ct = cs.content;
  x.fillStyle = '#1f2933';
  if (ct) {
    const lim = H - 50, y0 = y;
    const parts = [];
    if (ct.mnemonic && ct.mnemonic.hook) parts.push(['SCENE ON THE PEDESTAL', ct.mnemonic.hook, 'italic', 21, '#4b5563']);
    parts.push(['DOCTRINE', ct.doctrine, '600', 23, '#1f2933'], ['RULING', ct.ruling, '400', 21, '#1f2933'], ['FACTS', ct.facts, '400', 20, '#1f2933']);
    // pick the largest scale at which everything fits, then draw
    const run = (k, draw) => {
      y = y0;
      for (const [label, text, wt, fs, ink] of parts) {
        if (!text) continue;
        const f = Math.round(fs * k), lh = Math.round(f * 1.24);
        x.font = `800 ${Math.round(18 * Math.min(k, 1.15))}px ${FONT}`; if (draw) { x.fillStyle = color; x.fillText(label, 32, y + 17); } y += 24;
        x.font = `${wt} ${f}px ${SERIF}`; x.fillStyle = ink;
        for (const l of wrap(x, text, 768)) { if (draw && y + lh > lim) return false; if (draw) x.fillText(l, 32, y + lh - 6); y += lh; }
        y += 8;
      }
      return y <= lim;
    };
    let k = 1.4; while (k > 0.8 && !run(k, false)) k -= 0.05;
    run(k, true);
    const src = SRC_LABEL[ct.src] || '';
    if (src) { x.font = `700 17px ${FONT}`; x.fillStyle = (ct.src === 'digest' || ct.src === 'midterm') ? '#15803d' : ct.src === 'pending' ? '#b91c1c' : '#b45309'; x.fillText(src.toUpperCase(), 32, H - 22); }
  } else {
    x.font = `italic 26px ${SERIF}`; x.fillStyle = '#6b7280';
    for (const l of wrap(x, 'Digest card and mnemonic scene arrive with this district’s fill. Stand here and press E to open the case.', 768)) { x.fillText(l, 32, y + 26); y += 34; }
  }
  if (prog.status === 2) { x.fillStyle = '#15803d'; x.font = `800 22px ${FONT}`; x.textAlign = 'right'; x.fillText('✓ MASTERED', 800, H - 20); x.textAlign = 'left'; }
  x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 6; x.strokeRect(3, 3, 826, H - 6);
  return mk(c);
}

function tagTexture(n, color) {
  const [c, x] = cnv(128, 128);
  x.fillStyle = color; x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fill();
  x.fillStyle = '#fff'; x.font = `800 64px ${FONT}`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(n), 64, 68);
  return mk(c);
}
