// Exterior: Loyola Heights campus, roads, landmarks, trees, sky.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { BUILDINGS, DISTRICT_STYLE, FIELD, EAGLE, BOUNDS, NODES } from './campus.js';
import { segments, buildingLayout, nearestRoad } from './layout.js';
import { tex, facadeRepeat, repeated, signTexture, bannerTexture } from './textures.js';

const M = (o) => new THREE.MeshStandardMaterial(o);

export function buildWorld(palace) {
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xcfe0ee, 180, 720);
  const layout = buildingLayout();
  const byId = {};
  for (const D of palace.districts) for (const B of D.buildings) byId[B.id] = { ...B, district: D };

  // ---- Sky & light ----
  const sky = new Sky(); sky.scale.setScalar(4000); scene.add(sky);
  const su = sky.material.uniforms;
  su.turbidity.value = 6; su.rayleigh.value = 1.6; su.mieCoefficient.value = 0.004; su.mieDirectionalG.value = 0.85;
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(48), THREE.MathUtils.degToRad(215));
  su.sunPosition.value.copy(sunDir);
  scene.add(new THREE.HemisphereLight(0xdcecff, 0x5d6b45, 1.15));
  const sun = new THREE.DirectionalLight(0xfff1dc, 2.6);
  sun.position.copy(sunDir).multiplyScalar(220);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera; sc.left = -110; sc.right = 110; sc.top = 110; sc.bottom = -110; sc.near = 10; sc.far = 600;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.6;
  scene.add(sun, sun.target);

  // ---- Ground ----
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(2400, 2400), M({ map: repeated('grass', 300, 300), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

  // ---- Roads ----
  const roadMat = M({ map: tex.asphalt(), roughness: 0.95 });
  const curbMat = M({ map: tex.concrete(), roughness: 0.9 });
  const dashMat = M({ map: tex.dash(), transparent: true, roughness: 0.8, depthWrite: false });
  const strip = (a, b, width, y, mat, uvScale = 8) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz);
    const g = new THREE.PlaneGeometry(width, L);
    const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * width / uvScale, uv.getY(i) * L / uvScale);
    const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.rotation.z = Math.atan2(dx, dz) + Math.PI;
    m.position.set((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2); m.receiveShadow = true; scene.add(m); return m;
  };
  const disc = (p, r, y, mat) => { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 28), mat); m.rotation.x = -Math.PI / 2; m.position.set(p[0], y, p[1]); m.receiveShadow = true; scene.add(m); };
  for (const s of segments()) {
    strip(s.a, s.b, s.w + 3, 0.03, curbMat, 4);
    strip(s.a, s.b, s.w, 0.06, roadMat, 10);
    if (s.w >= 9) strip(s.a, s.b, 0.35, 0.075, dashMat, 1);
  }
  // fix dash uvs: dash texture repeats along length every 6 m
  scene.traverse(o => { if (o.material === dashMat) { const g = o.geometry, uv = g.attributes.uv, L = g.parameters.height; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) > 0 ? 1 : 0, uv.getY(i) > 0 ? L / 6 : 0); uv.needsUpdate = true; } });
  for (const [k, p] of Object.entries(NODES)) { disc(p, 7.2, 0.035, curbMat); disc(p, 5.6, 0.065, roadMat); }

  // ---- Field + track ----
  const track = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.w + 16, FIELD.d + 16), M({ map: repeated('track', 10, 6), roughness: 1 }));
  track.rotation.x = -Math.PI / 2; track.position.set(FIELD.x, 0.04, FIELD.z); track.receiveShadow = true; scene.add(track);
  const fc = document.createElement('canvas'); fc.width = 1024; fc.height = 560; const fx = fc.getContext('2d');
  for (let i = 0; i < 12; i++) { fx.fillStyle = i % 2 ? '#3f8a35' : '#4a9a3e'; fx.fillRect(i * 1024 / 12, 0, 1024 / 12 + 1, 560); }
  fx.strokeStyle = '#f4f4ee'; fx.lineWidth = 6; fx.strokeRect(10, 10, 1004, 540); fx.beginPath(); fx.moveTo(512, 10); fx.lineTo(512, 550); fx.stroke(); fx.beginPath(); fx.arc(512, 280, 70, 0, 7); fx.stroke();
  fx.strokeRect(10, 170, 110, 220); fx.strokeRect(904, 170, 110, 220);
  const ftex = new THREE.CanvasTexture(fc); ftex.colorSpace = THREE.SRGBColorSpace;
  const field = new THREE.Mesh(new THREE.PlaneGeometry(FIELD.w, FIELD.d), M({ map: ftex, roughness: 1 }));
  field.rotation.x = -Math.PI / 2; field.position.set(FIELD.x, 0.06, FIELD.z); field.receiveShadow = true; scene.add(field);

  // ---- Buildings ----
  const colliders = [];   // OBBs {x,z,hw,hd,rot}
  const doors = [];       // {id, x, z, approach, label}
  const footprints = [];  // for minimap
  const roofMat = M({ map: tex.roof(), roughness: 0.95 });
  const whiteMat = M({ color: 0xf2f1ec, roughness: 0.6 });
  const glassMat = M({ color: 0x5d7e99, roughness: 0.15, metalness: 0.6 });
  const darkMat = M({ color: 0x2a2d31, roughness: 0.7 });

  for (const [id, L] of Object.entries(layout)) {
    const B = byId[id];
    if (!B) { console.warn('no palace data for building', id); continue; }
    const color = DISTRICT_STYLE[B.district.id].color;
    const accent = M({ color, roughness: 0.5 });
    const g = new THREE.Group(); g.position.set(L.x, 0, L.z); g.rotation.y = L.rot; scene.add(g);
    const floorsShown = Math.max(L.h || 2, Math.min(7, B.floors.length));
    const H = floorsShown * 4;
    const add = (geo, mat, x = 0, y = 0, z = 0, cast = true) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true; g.add(m); return m; };
    const facadeBox = (w, h, d, y = 0, style = L.style) => {
      const fz = facadeRepeat(style, w / 4, Math.round(h / 4)), fx = facadeRepeat(style, d / 4, Math.round(h / 4));
      const mats = [M({ map: fx, roughness: 0.8 }), M({ map: fx, roughness: 0.8 }), roofMat, roofMat, M({ map: fz, roughness: 0.8 }), M({ map: fz, roughness: 0.8 })];
      return add(new THREE.BoxGeometry(w, h, d), mats, 0, y + h / 2, 0);
    };
    const shape = L.shape || 'box';
    if (shape === 'box' || shape === 'library') {
      facadeBox(L.w, H, L.d);
      add(new THREE.BoxGeometry(L.w + 0.6, 0.9, L.d + 0.6), accent, 0, H + 0.45, 0);           // district-coloured parapet band
      add(new THREE.BoxGeometry(L.w * 0.3, 2.2, L.d * 0.3), roofMat, L.w * 0.18, H + 1.5, -L.d * 0.1); // rooftop plant
      if (shape === 'library') {
        add(new THREE.BoxGeometry(L.w + 6, 0.8, 7), whiteMat, 0, 8.4, L.d / 2 + 3.5);
        for (let i = -3; i <= 3; i++) add(new THREE.CylinderGeometry(0.45, 0.45, 8, 12), whiteMat, i * (L.w / 7), 4, L.d / 2 + 6);
      }
    } else if (shape === 'gym') {
      facadeBox(L.w, 8, L.d);
      const roof = add(new THREE.CylinderGeometry(L.d / 2, L.d / 2, L.w + 1, 32, 1, false, 0, Math.PI), M({ color: 0xc9ccd0, roughness: 0.4, metalness: 0.5 }), 0, 8, 0);
      roof.rotation.z = Math.PI / 2; roof.scale.set(0.45, 1, 1);
      add(new THREE.BoxGeometry(L.w + 0.6, 0.9, L.d + 0.6), accent, 0, 8.4, 0);
    } else if (shape === 'gesu') {
      // Sloping white tent-like roof rising toward the back, with a tall cross.
      const s = new THREE.Shape(); s.moveTo(-L.d / 2, 0); s.lineTo(L.d / 2, 0); s.lineTo(L.d / 2, 7); s.lineTo(-L.d / 2, 30); s.lineTo(-L.d / 2, 0);
      const geo = new THREE.ExtrudeGeometry(s, { depth: L.w, bevelEnabled: false }); geo.translate(0, 0, -L.w / 2);
      const m = add(geo, M({ color: 0xf7f6f1, roughness: 0.55 })); m.rotation.y = -Math.PI / 2;
      add(new THREE.BoxGeometry(L.w * 0.6, 6, 0.4), glassMat, 0, 3, L.d / 2 + 0.1);
      add(new THREE.BoxGeometry(0.8, 14, 0.8), whiteMat, 0, 37, -L.d / 2 + 1);
      add(new THREE.BoxGeometry(6, 0.8, 0.8), whiteMat, 0, 40, -L.d / 2 + 1);
      add(new THREE.BoxGeometry(L.w + 1, 0.6, 0.6), accent, 0, 7.3, L.d / 2);
    } else if (shape === 'dome') {
      facadeBox(L.w, H, L.d);
      add(new THREE.SphereGeometry(Math.min(L.w, L.d) * 0.32, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M({ color: 0xdfe3e6, roughness: 0.3, metalness: 0.6 }), 0, H, -2);
      add(new THREE.BoxGeometry(L.w + 0.6, 0.9, L.d + 0.6), accent, 0, H + 0.45, 0);
    } else if (shape === 'courts') {
      add(new THREE.BoxGeometry(L.w, 0.2, L.d), M({ color: 0x2f6f8f, roughness: 0.7 }), 0, 0.1, 0, false);
      for (const sx of [-1, 1]) for (let i = -2; i <= 2; i++) add(new THREE.CylinderGeometry(0.35, 0.35, 9, 10), darkMat, sx * (L.w / 2 - 0.5), 4.5, i * (L.d / 4.4));
      const r = add(new THREE.BoxGeometry(L.w + 3, 0.6, L.d + 3), M({ color: 0xb9bec4, roughness: 0.45, metalness: 0.5 }), 0, 9.3, 0); r.rotation.z = 0.04;
      add(new THREE.BoxGeometry(L.w + 3.2, 0.7, 0.7), accent, 0, 9.6, L.d / 2 + 1.5);
      add(new THREE.BoxGeometry(L.w * 0.5, 3, 4), M({ map: facadeRepeat('concrete', 5, 1) }), 0, 1.5, L.d / 2 - 2); // entrance kiosk
    } else if (shape === 'pavilion') {
      add(new THREE.BoxGeometry(L.w, 0.4, L.d), M({ map: tex.paving() }), 0, 0.2, 0, false);
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) add(new THREE.BoxGeometry(0.8, 6, 0.8), whiteMat, sx * (L.w / 2 - 1), 3, sz * (L.d / 2 - 1));
      add(new THREE.BoxGeometry(L.w + 2, 0.8, L.d + 2), accent, 0, 6.4, 0);
      facadeBox(L.w * 0.5, 4, L.d * 0.5);
    } else if (shape === 'grandstand') {
      for (let i = 0; i < 6; i++) add(new THREE.BoxGeometry(L.w, 1.2 * (i + 1), 2.6), M({ color: i % 2 ? 0xc4c1b9 : 0xb4b1a9, roughness: 0.9 }), 0, 0.6 * (i + 1), -L.d / 2 + 1.3 + i * 2.6 - 0.2);
      add(new THREE.BoxGeometry(L.w, 0.5, L.d), M({ color: 0x9aa2aa, metalness: 0.4, roughness: 0.4 }), 0, 11, 0);
      for (let i = -3; i <= 3; i++) add(new THREE.CylinderGeometry(0.3, 0.3, 11, 8), darkMat, i * L.w / 7, 5.5, L.d / 2 - 0.4);
      add(new THREE.BoxGeometry(L.w + 0.4, 0.8, 0.8), accent, 0, 11.4, L.d / 2);
    }
    // Entrance: canopy, glowing door frame, sign
    const front = L.d / 2;
    if (shape !== 'courts' && shape !== 'pavilion') {
      add(new THREE.BoxGeometry(5.5, 0.35, 3), whiteMat, 0, 3.6, front + 1.5);
      add(new THREE.BoxGeometry(3.2, 3.2, 0.25), M({ color: 0x1b2633, roughness: 0.2, metalness: 0.5 }), 0, 1.6, front + 0.05, false);
      add(new THREE.BoxGeometry(3.6, 0.25, 0.3), M({ color, emissive: color, emissiveIntensity: 0.8 }), 0, 3.3, front + 0.1, false);
    }
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(10, 3.75), new THREE.MeshBasicMaterial({ map: signTexture({ accent: color, kicker: L.name, title: B.topic, lines: [`${B.floors.length} floor${B.floors.length > 1 ? 's' : ''} · ${B.floors.reduce((n, f) => n + f.rooms.length, 0)} rooms · ${B.district.name}`], titleSize: 70 }), toneMapped: false }));
    sign.position.set(0, shape === 'gesu' ? 10 : Math.min(H, 8) + (shape === 'grandstand' ? 0 : 2.2), front + (shape === 'courts' ? 1.8 : shape === 'pavilion' ? 1.2 : 0.3));
    if (shape === 'gym') sign.position.y = 10.5;
    if (shape === 'grandstand') sign.position.set(0, 14, front);
    g.add(sign);
    // Door pad marker (ground ring)
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 32), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.85, depthWrite: false }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.12, front + 2.5 + (L.porch || 0) / 2); g.add(ring);
    // Footpath from door to road
    const r = nearestRoad([L.approach.x, L.approach.z]);
    if (r.d > 4) strip([L.door.x, L.door.z], [r.x, r.z], 3.2, 0.045, M({ map: tex.paving(), roughness: 0.9 }), 3);

    const colShrink = shape === 'courts' ? 0.95 : 1;
    colliders.push({ x: L.x, z: L.z, hw: L.hw * colShrink, hd: L.hd * colShrink, rot: L.rot, id });
    doors.push({ id, x: L.door.x + L.fx * (2.5 + (L.porch || 0) / 2), z: L.door.z + L.fz * (2.5 + (L.porch || 0) / 2), approach: L.approach, label: L.name, topic: B.topic, color });
    footprints.push({ id, x: L.x, z: L.z, w: L.w, d: L.d, rot: L.rot, color, name: L.name, short: L.short, district: B.district.id });
  }

  // ---- Gate 2 arch on the entry road ----
  {
    const gx = NODES.G2[0] + 6, gz = NODES.G2[1];
    const gm = M({ color: 0xf1efe8, roughness: 0.6 });
    for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(2, 8, 2), gm); p.position.set(gx, 4, gz + s * 8.5); p.castShadow = true; scene.add(p); colliders.push({ x: gx, z: gz + s * 8.5, hw: 1, hd: 1, rot: 0 }); }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 19), M({ color: 0x1d3f8f, roughness: 0.5 })); beam.position.set(gx, 8.6, gz); beam.castShadow = true; scene.add(beam);
    const lab = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.5), new THREE.MeshBasicMaterial({ map: bannerTexture('GATE 2', '#1d3f8f'), transparent: true, toneMapped: false }));
    lab.position.set(gx - 1.25, 8.6, gz); lab.rotation.y = -Math.PI / 2; scene.add(lab);
    const lab2 = lab.clone(); lab2.position.x = gx + 1.25; lab2.rotation.y = Math.PI / 2; scene.add(lab2);
  }

  // ---- Blue Eagle statue ----
  {
    const g = new THREE.Group(); g.position.set(EAGLE.x, 0, EAGLE.z); scene.add(g);
    const stone = M({ color: 0xd8d2c4, roughness: 0.8 }), bronze = M({ color: 0x2c4f9e, roughness: 0.35, metalness: 0.7 });
    const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    add(new THREE.CylinderGeometry(4, 4.6, 1, 24), stone, 0, 0.5, 0);
    add(new THREE.BoxGeometry(2.6, 3.4, 2.6), stone, 0, 2.7, 0);
    const body = add(new THREE.SphereGeometry(1, 20, 14), bronze, 0, 5.6, 0); body.scale.set(0.9, 1.4, 0.8);
    add(new THREE.SphereGeometry(0.55, 16, 12), bronze, 0, 7.3, 0.2);
    const beak = add(new THREE.ConeGeometry(0.22, 0.7, 10), M({ color: 0xd9a21b, metalness: 0.6, roughness: 0.3 }), 0, 7.2, 0.85); beak.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) { const w = add(new THREE.BoxGeometry(3.6, 0.18, 1.3), bronze, s * 2.2, 6.4, -0.1); w.rotation.z = s * 0.55; const w2 = add(new THREE.BoxGeometry(2.2, 0.14, 0.9), bronze, s * 4.2, 7.9, -0.2); w2.rotation.z = s * 0.95; }
    colliders.push({ x: EAGLE.x, z: EAGLE.z, hw: 4.3, hd: 4.3, rot: 0 });
    const plaza = new THREE.Mesh(new THREE.CircleGeometry(15, 40), M({ map: repeated('paving', 6, 6), roughness: 0.9 }));
    plaza.rotation.x = -Math.PI / 2; plaza.position.set(EAGLE.x, 0.04, EAGLE.z); plaza.receiveShadow = true; scene.add(plaza);
  }

  // ---- District banners (float above each district's centre) ----
  const banners = [];
  for (const D of palace.districts) {
    const pts = D.buildings.filter(b => b.id !== 'gesu').map(b => layout[b.id]).filter(Boolean);
    if (!pts.length) continue;
    const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length, cz = pts.reduce((s, p) => s + p.z, 0) / pts.length;
    const st = DISTRICT_STYLE[D.id];
    const spr = new THREE.Sprite(new THREE.SpriteMaterial({ map: bannerTexture(`${D.part}. ${D.name}`, st.color), transparent: true, depthWrite: false, fog: false }));
    spr.scale.set(64, 16, 1); spr.position.set(cx, 52, cz); spr.renderOrder = 5; scene.add(spr);
    banners.push({ id: D.id, x: cx, z: cz, sprite: spr });
  }

  // ---- Trees (instanced) ----
  {
    const N = 650, rand = mulberry(42);
    const trunk = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.25, 0.4, 1, 7), M({ color: 0x5a4330, roughness: 1 }), N);
    const crown = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 1), M({ color: 0xffffff, roughness: 0.95, flatShading: true }), N);
    trunk.castShadow = crown.castShadow = true; crown.receiveShadow = true;
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color();
    let n = 0, tries = 0;
    const blocked = (x, z) => {
      if (nearestRoad([x, z]).d < 9) return true;
      for (const c of colliders) { const dx = x - c.x, dz = z - c.z, cs = Math.cos(c.rot), sn = Math.sin(c.rot); const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs; if (Math.abs(lx) < c.hw + 6 && Math.abs(lz) < c.hd + 9) return true; }
      if (Math.abs(x - FIELD.x) < FIELD.w / 2 + 12 && Math.abs(z - FIELD.z) < FIELD.d / 2 + 12) return true;
      if (Math.hypot(x - EAGLE.x, z - EAGLE.z) < 18) return true;
      return false;
    };
    while (n < N && tries++ < 20000) {
      const x = BOUNDS.minX + rand() * (BOUNDS.maxX - BOUNDS.minX), z = BOUNDS.minZ + rand() * (BOUNDS.maxZ - BOUNDS.minZ);
      if (Math.abs(x - NODES.KN[0]) < 14) continue;
      if (blocked(x, z)) continue;
      const h = 4 + rand() * 4, cr = 3 + rand() * 3.5;
      m4.compose(new THREE.Vector3(x, h / 2, z), q.identity(), new THREE.Vector3(1, h, 1)); trunk.setMatrixAt(n, m4);
      m4.compose(new THREE.Vector3(x, h + cr * 0.35, z), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rand() * 6), new THREE.Vector3(cr, cr * (0.55 + rand() * 0.25), cr)); crown.setMatrixAt(n, m4);
      crown.setColorAt(n, col.setHSL(0.24 + rand() * 0.08, 0.45 + rand() * 0.2, 0.22 + rand() * 0.1));
      n++;
    }
    trunk.count = crown.count = n; scene.add(trunk, crown);
  }

  // ---- Off-campus city across Katipunan (backdrop) ----
  {
    const rand = mulberry(7), N = 60;
    const box = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), M({ map: facadeRepeat('concrete', 3, 4), roughness: 0.9 }), N);
    const m4 = new THREE.Matrix4(), q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) {
      const w = 14 + rand() * 18, h = 10 + rand() * 40, d = 14 + rand() * 14;
      m4.compose(new THREE.Vector3(NODES.KN[0] - 42 - rand() * 60, h / 2, BOUNDS.minZ - 10 + i * (BOUNDS.maxZ - BOUNDS.minZ + 20) / N), q, new THREE.Vector3(w, h, d)); box.setMatrixAt(i, m4);
    }
    box.castShadow = true; scene.add(box);
  }

  // ---- Car ----
  const car = makeCar();
  scene.add(car);

  const sunOffset = sunDir.clone().multiplyScalar(220);
  return { scene, sun, sunOffset, colliders, doors, footprints, layout, banners, car, byId };
}

function makeCar() {
  const g = new THREE.Group();
  const paint = M({ color: 0x1d3f8f, roughness: 0.35, metalness: 0.5 }), glass = M({ color: 0x1a2430, roughness: 0.1, metalness: 0.8 });
  const add = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
  add(new THREE.BoxGeometry(2.0, 0.8, 4.4), paint, 0, 0.75, 0);
  add(new THREE.BoxGeometry(1.8, 0.7, 2.3), glass, 0, 1.45, -0.25);
  add(new THREE.BoxGeometry(1.84, 0.12, 2.2), paint, 0, 1.84, -0.25);
  add(new THREE.BoxGeometry(2.05, 0.18, 0.2), M({ color: 0xffffff }), 0, 0.85, 2.21);
  for (const s of [-1, 1]) {
    add(new THREE.BoxGeometry(0.4, 0.2, 0.05), M({ color: 0xfff6d8, emissive: 0xfff2c0, emissiveIntensity: 1 }), s * 0.65, 0.85, 2.21);
    add(new THREE.BoxGeometry(0.4, 0.2, 0.05), M({ color: 0xb51b1b, emissive: 0x8a0000, emissiveIntensity: 1 }), s * 0.65, 0.85, -2.21);
  }
  const wheelGeo = new THREE.CylinderGeometry(0.38, 0.38, 0.3, 16); wheelGeo.rotateZ(Math.PI / 2);
  const tire = M({ color: 0x151515, roughness: 0.9 });
  g.userData.wheels = [];
  for (const [x, z] of [[-0.95, 1.4], [0.95, 1.4], [-0.95, -1.4], [0.95, -1.4]]) g.userData.wheels.push(add(wheelGeo, tire, x, 0.38, z));
  g.visible = false;
  return g;
}

function mulberry(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
