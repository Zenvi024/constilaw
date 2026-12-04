import * as THREE from 'three';
import { buildWorld } from './world.js';
import { buildInterior, floorPlan, SRC_LABEL } from './interior.js';
import { Controls } from './controls.js';
import { DISTRICT_STYLE, BOUNDS, NODES, EDGES, FIELD, EAGLE, SPAWN } from './campus.js';
import { pushOutOBB, routeBetween, nearestRoad } from './layout.js';
import { makeAvatar } from './mnemonics.js';
import { tex, setAnisotropy } from './textures.js';
import { Store } from './store.js';

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const setLoad = (p) => { $('loadbar').style.width = Math.round(p * 100) + '%'; };

{
  // ---------------- boot ----------------
  setLoad(0.1);
  const palace = await (await fetch('data/palace.json')).json();
  setLoad(0.3);
  try { await Promise.race([Promise.all(['800 40px Archivo', '700 40px Archivo', '600 20px Archivo', '500 20px Archivo', 'italic 26px "Source Serif 4"', '400 22px "Source Serif 4"', '600 24px "Source Serif 4"'].map(f => document.fonts.load(f))), new Promise(r => setTimeout(r, 2500))]); } catch (e) { /* fall back to system fonts */ }
  setLoad(0.45);

  const store = new Store();
  const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.setSize(innerWidth, innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.95;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  setAnisotropy(Math.min(8, renderer.capabilities.getMaxAnisotropy()));
  const camera = new THREE.PerspectiveCamera(70, innerWidth / innerHeight, 0.1, 3000);
  addEventListener('resize', () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); });

  const W = buildWorld(palace);
  setLoad(0.85);
  const controls = new Controls(camera, $('c'));
  controls.avatar = makeAvatar(); controls.avatar.visible = false; W.scene.add(controls.avatar);
  controls.roadAt = (x, z) => { const r = nearestRoad([x, z]); if (!r) return null; const s = r.seg; return { d: r.d, w: s.w, heading: Math.atan2(s.b[0] - s.a[0], s.b[1] - s.a[1]) }; };
  let lastZoom = '';
  const zoomBy = (d) => { controls.zoom(d); };

  // ---------------- indexes ----------------
  const stops = [];            // guided tour: every room in syllabus order
  const buildings = {};        // id -> {B, D}
  const caseById = {};
  for (const D of palace.districts) for (const B of D.buildings) {
    buildings[B.id] = { B, D };
    B.floors.forEach((F, fi) => F.rooms.forEach((R, ri) => {
      stops.push({ D, B, F, fi, R, ri });
      R.cases.forEach((C, ci) => { caseById[C.id] = { C, R, F, fi, B, D, ci }; });
    }));
  }
  const roomStop = Object.fromEntries(stops.map((s, i) => [s.R.id, i]));
  const allPlacements = Object.keys(caseById).length;
  const color = (did) => DISTRICT_STYLE[did].color;
  const landmark = (bid) => W.layout[bid].name;

  // ---------------- state ----------------
  const S = { where: 'out', bid: null, fi: 0, interior: null, scene: W.scene, nearest: null, room: null, tour: { on: false, i: store.data.tour || 0 }, overlay: null, pathKey: '', lastPathAt: 0 };

  function progressOf(x) {
    if (x.cases) { const total = x.cases.length; const mastered = x.cases.filter(c => store.status(c.id) === 2).length; return { total, mastered }; }
    return { status: store.status(x.id) };
  }

  // ---------------- collisions ----------------
  function collideOut(x, z, r) {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) for (const c of W.colliders) {
      if (Math.abs(x - c.x) > c.hw + c.hd + r + 1 || Math.abs(z - c.z) > c.hw + c.hd + r + 1) continue;
      const p = pushOutOBB(x, z, r, c.x, c.z, c.hw, c.hd, c.rot); if (p.hit) { x = p.x; z = p.z; hit = true; }
    }
    const nx = THREE.MathUtils.clamp(x, BOUNDS.minX - 60, BOUNDS.maxX + 20), nz = THREE.MathUtils.clamp(z, BOUNDS.minZ - 20, BOUNDS.maxZ + 20);
    return { x: nx, z: nz, hit: hit || nx !== x || nz !== z };
  }
  function collideIn(x, z, r) {
    let hit = false;
    for (let pass = 0; pass < 2; pass++) for (const b of S.interior.colliders) {
      const cx = THREE.MathUtils.clamp(x, b.x0, b.x1), cz = THREE.MathUtils.clamp(z, b.z0, b.z1);
      const dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz;
      if (d2 >= r * r) continue;
      hit = true;
      if (d2 > 1e-8) { const d = Math.sqrt(d2); x = cx + dx / d * r; z = cz + dz / d * r; }
      else { const l = x - b.x0, rr = b.x1 - x, t = z - b.z0, bb = b.z1 - z, m = Math.min(l, rr, t, bb); if (m === l) x = b.x0 - r; else if (m === rr) x = b.x1 + r; else if (m === t) z = b.z0 - r; else z = b.z1 + r; }
    }
    return { x, z, hit };
  }
  const collide = (x, z, r) => S.where === 'out' ? collideOut(x, z, r) : collideIn(x, z, r);

  // ---------------- transitions ----------------
  const fade = (() => { const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;background:#0d1117;opacity:0;pointer-events:none;transition:opacity .18s;z-index:8'; document.body.appendChild(d); return (fn) => { d.style.opacity = 1; setTimeout(() => { fn(); requestAnimationFrame(() => { d.style.opacity = 0; }); }, 180); }; })();

  function goOutside(x, z, yaw) {
    if (S.interior) { S.interior.dispose(); S.interior = null; }
    S.where = 'out'; S.bid = null; S.room = null; S.scene = W.scene; controls.indoor = false;
    if (controls.mode === 'drive') { controls.car.x = x; controls.car.z = z; controls.car.h = yaw + Math.PI; controls.car.v = 0; controls.camPos.set(0, 0, 0); }
    controls.place(x, z, yaw);
    S.pathKey = ''; refreshHUD();
  }
  function goInside(bid, fi, spot) {
    if (controls.mode === 'drive') { controls.setMode('walk', W.car); }
    if (S.interior) S.interior.dispose();
    const { B, D } = buildings[bid];
    S.interior = buildInterior(B, fi, { color: color(D.id), progressOf, districtName: D.name, landmark: landmark(bid) });
    S.where = 'in'; S.bid = bid; S.fi = fi; S.scene = S.interior.scene; controls.indoor = true; S.room = null;
    if (spot) controls.place(spot.x, spot.z, spot.yaw); else controls.place(0, 2.2, Math.PI);
    S.pathKey = ''; refreshHUD();
  }
  function enterBuilding(bid) { fade(() => goInside(bid, 0)); toast(`${landmark(bid)}: ${buildings[bid].B.topic}`); }
  function exitBuilding() {
    if (S.where !== 'in') return; const L = W.layout[S.bid];
    fade(() => goOutside(L.approach.x, L.approach.z, L.rot + Math.PI));
  }
  function changeFloor(fi) { const bid = S.bid; fade(() => goInside(bid, fi, { x: -6.2, z: 6, yaw: -Math.PI / 2 })); }

  // Teleport targets
  function teleportBuilding(bid) { const a = W.layout[bid].approach; fade(() => { if (S.where === 'in') { S.interior.dispose(); S.interior = null; } goOutside(a.x, a.z, a.yaw); }); }
  function teleportRoom(bid, fi, roomId) {
    const { B } = buildings[bid]; const { plan } = floorPlan(B.floors[fi]); const p = plan.find(q => q.room.id === roomId);
    fade(() => goInside(bid, fi, p ? p.outside : null));
  }
  function teleportCase(caseId) {
    const k = caseById[caseId]; if (!k) return;
    const { plan } = floorPlan(k.F); const p = plan.find(q => q.room.id === k.R.id); const s = p.pedestals[k.ci];
    const yaw = s.wallYaw; const spot = { x: s.x + Math.sin(yaw) * 2.3, z: s.z + Math.cos(yaw) * 2.3, yaw };
    fade(() => { goInside(k.B.id, k.fi, spot); controls.pitch = 0.12; });
  }

  // ---------------- HUD ----------------
  let toastT = 0;
  function toast(msg) { const t = $('toast'); t.textContent = msg; t.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(() => { t.style.opacity = 0; }, 2600); }

  function refreshHUD() {
    const crumb = $('crumb');
    if (S.where === 'out') {
      const near = nearestBuilding();
      $('where').textContent = near && near.d < 70 ? landmark(near.id) : 'Loyola Heights campus';
      $('path').textContent = near && near.d < 70 ? `${buildings[near.id].D.part}. ${buildings[near.id].D.name} › ${buildings[near.id].B.topic}` : 'Constitutional Edition';
      crumb.style.borderLeftColor = near && near.d < 70 ? color(buildings[near.id].D.id) : 'var(--blue)';
      $('minicap').textContent = 'Campus';
    } else {
      const { B, D } = buildings[S.bid]; const F = B.floors[S.fi];
      $('where').textContent = S.room ? `Room ${S.room.num}: ${S.room.room.name}` : `${landmark(S.bid)}: Floor ${S.fi + 1}`;
      $('path').textContent = `${D.part}. ${D.name} › ${B.topic} › ${F.name}`;
      crumb.style.borderLeftColor = color(D.id);
      $('minicap').textContent = `${landmark(S.bid)} · ${S.fi + 1}F`;
    }
    $('modecap').textContent = controls.mode === 'drive' ? 'Driving' : 'Walking';
    $('b-drive').classList.toggle('on', controls.mode === 'drive');
    $('b-exit').classList.toggle('hidden', S.where !== 'in');
    $('b-drive').classList.toggle('hidden', S.where === 'in');
    $('b-tour').classList.toggle('on', S.tour.on);
    renderTourBar();
  }

  function nearestBuilding() {
    let best = null; const p = controls.pos;
    for (const d of W.doors) { const dd = Math.hypot(d.x - p.x, d.z - p.z); if (!best || dd < best.d) best = { id: d.id, d: dd }; }
    return best;
  }

  // ---------------- interaction ----------------
  function findNearest() {
    const p = controls.pos;
    if (S.where === 'out') {
      let best = null;
      for (const d of W.doors) { const dd = Math.hypot(d.x - p.x, d.z - p.z); if (dd < (controls.mode === 'drive' ? 9 : 5) && (!best || dd < best.d)) best = { kind: 'door', id: d.id, d: dd }; }
      return best;
    }
    // prefer what you are looking at: distance plus a penalty for things off to the side
    let best = null; const fx = -Math.sin(controls.yaw), fz = -Math.cos(controls.yaw);
    for (const it of S.interior.interact) {
      const dx = it.x - p.x, dz = it.z - p.z, dd = Math.hypot(dx, dz); if (dd >= it.r) continue;
      const score = dd + 2.2 * (1 - (dx * fx + dz * fz) / (dd || 1));
      if (!best || score < best.score) best = { ...it, d: dd, score };
    }
    return best;
  }
  function renderPrompt() {
    const n = S.nearest, el = $('prompt');
    if (!n || S.overlay) { el.classList.add('hidden'); return; }
    let html = '';
    if (n.kind === 'door') html = `<span class="kbd">E</span><span>Enter ${esc(landmark(n.id))}</span><span class="sub">${esc(buildings[n.id].B.topic)}</span>`;
    else if (n.kind === 'exit') html = `<span class="kbd">E</span><span>Exit to campus</span>`;
    else if (n.kind === 'lift') html = `<span class="kbd">E</span><span>Use the lift</span><span class="sub">${buildings[S.bid].B.floors.length} floors</span>`;
    else if (n.kind === 'plaque') html = `<span class="kbd">E</span><span>Read the plaque</span><span class="sub">Room ${esc(n.num)}</span>`;
    else if (n.kind === 'case') { const st = store.status(n.caseData.id); html = `<span class="kbd">E</span><span>${esc(n.num)}. ${esc(n.caseData.name)}</span><span class="kbd">F</span><span class="sub">${st === 2 ? 'Mastered ✓ (F to undo)' : 'Mark mastered'}</span>`; }
    el.innerHTML = html; el.classList.remove('hidden');
  }
  function interact() {
    const n = S.nearest; if (!n) return;
    if (n.kind === 'door') enterBuilding(n.id);
    else if (n.kind === 'exit') exitBuilding();
    else if (n.kind === 'lift') openLift();
    else if (n.kind === 'plaque') openRoomCard(n.room, n.num);
    else if (n.kind === 'case') openCase(n.caseData.id);
  }

  // ---------------- overlays ----------------
  function openOverlay(id) {
    closeOverlay(); S.overlay = id; $(id).classList.remove('hidden'); controls.enabled = false; controls.keys.clear();
    if (document.pointerLockElement) document.exitPointerLock();
    renderPrompt();
  }
  function closeOverlay() {
    if (!S.overlay) return; $(S.overlay).classList.add('hidden'); S.overlay = null; controls.enabled = true; $('maptip').classList.add('hidden');
    $('c').focus();
  }
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeOverlay));
  document.querySelectorAll('.veil').forEach(v => v.addEventListener('mousedown', e => { if (e.target === v && v.id !== 'start') closeOverlay(); }));

  // Lift
  function openLift() {
    const { B } = buildings[S.bid];
    $('lifth').textContent = `${landmark(S.bid)}: choose a floor`;
    $('floors').innerHTML = B.floors.map((F, i) => {
      const cs = F.rooms.reduce((n, r) => n + r.cases.length, 0);
      const m = F.rooms.reduce((n, r) => n + r.cases.filter(c => store.status(c.id) === 2).length, 0);
      return `<button data-f="${i}" class="${i === S.fi ? 'cur' : ''}"><span class="fn">${i + 1}F</span><span><b>${esc(F.name)}</b><br><span style="color:var(--mute);font-size:13px">${F.rooms.length} room${F.rooms.length > 1 ? 's' : ''} · ${cs} cases</span></span><span class="num" style="color:var(--mute);font-size:13px">${m}/${cs}</span></button>`;
    }).join('');
    $('floors').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { const f = +b.dataset.f; closeOverlay(); if (f !== S.fi) changeFloor(f); }));
    openOverlay('liftv');
  }

  // Case drawer
  function statusSeg(id) {
    const st = store.status(id);
    return `<div class="seg" data-id="${esc(id)}">${[['0', 'Not yet'], ['1', 'Learning'], ['2', 'Mastered']].map(([s, l]) => `<button data-s="${s}" class="${+s === st ? 'on' : ''}">${l}</button>`).join('')}</div>`;
  }
  function wireSeg(root) {
    root.querySelectorAll('.seg button').forEach(b => b.addEventListener('click', () => { const id = b.closest('.seg').dataset.id; store.setStatus(id, +b.dataset.s); b.parentElement.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); afterStatusChange(); }));
  }
  function openCase(id) {
    const k = caseById[id]; const C = k.C, ct = C.content;
    $('casehead').innerHTML = `<span class="chip" style="background:${color(k.D.id)}">${esc(k.D.part)}</span> Case ${k.ci + 1} of ${k.R.cases.length}`;
    const sec = (l, t) => t ? `<div class="sec"><b>${l}</b><p>${esc(t)}</p></div>` : '';
    const also = C.also.map(a => caseById[a]).filter(Boolean);
    $('casebody').innerHTML = `<h3>${esc(C.name)}</h3><div class="cite">${esc(C.cite)}</div>
      <div class="cite" style="margin-top:6px">${esc(landmark(k.B.id))} › ${esc(k.F.name)} › Room ${k.fi + 1}.${k.F.rooms.indexOf(k.R) + 1}: ${esc(k.R.name)}</div>
      ${statusSeg(id)}
      ${ct ? (ct.src ? `<div class="src src-${esc(ct.src)}">${esc(SRC_LABEL[ct.src] || '')}</div>` : '') + sec('Mnemonic scene', ct.mnemonic && ct.mnemonic.hook) + sec('Doctrine', ct.doctrine) + sec('Facts', ct.facts) + sec('Issue', ct.issue) + sec('Ruling', ct.ruling) : `<div class="sec"><p style="color:var(--mute)"><i>The digest card and the absurd mnemonic scene for this case arrive when this district is filled in. For now, learn its spot: pedestal ${k.ci + 1} in Room ${k.fi + 1}.${k.F.rooms.indexOf(k.R) + 1}.</i></p></div>`}
      ${also.length ? `<div class="sec"><b>Also appears at</b>${also.map(a => `<div><button class="linkish" data-go="${esc(a.C.id)}">${esc(landmark(a.B.id))} › ${esc(a.R.name)}</button></div>`).join('')}</div>` : ''}`;
    wireSeg($('casebody'));
    $('casebody').querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => { closeOverlay(); teleportCase(b.dataset.go); }));
    openOverlay('cased');
  }
  function openRoomCard(R, num) {
    $('casehead').textContent = `Room ${num}`;
    $('casebody').innerHTML = `<h3>${esc(R.name)}</h3>
      ${R.provision ? `<div class="sec"><b>Provision</b><p>${esc(R.provision)}</p></div>` : ''}
      ${R.readings.map(r => `<div class="sec"><b>Reading</b><p>${esc(r)}</p></div>`).join('')}
      ${R.notes.map(r => `<div class="sec"><b>Note</b><p>${esc(r)}</p></div>`).join('')}
      <div class="sec"><b>Cases in walking order</b>${R.cases.length ? R.cases.map((c, i) => `<div style="display:flex;gap:8px;align-items:baseline;margin:4px 0"><span class="kbd">${i + 1}</span><button class="linkish" data-case="${esc(c.id)}">${esc(c.name)}</button>${store.status(c.id) === 2 ? '<span style="color:var(--ok);font-weight:800">✓</span>' : ''}</div>`).join('') : '<p>None assigned: black-letter topic.</p>'}</div>`;
    $('casebody').querySelectorAll('[data-case]').forEach(b => b.addEventListener('click', () => openCase(b.dataset.case)));
    openOverlay('cased');
  }
  function afterStatusChange() {
    // rebuild the current floor so wall cards and door signs reflect progress
    if (S.where === 'in') { const p = controls.pos, y = controls.yaw, pt = controls.pitch; goInside(S.bid, S.fi, { x: p.x, z: p.z, yaw: y }); controls.pitch = pt; }
    if (S.overlay === 'progressd') renderProgress();
  }
  function toggleMastered() {
    const n = S.nearest; if (!n || n.kind !== 'case') return;
    const st = store.status(n.caseData.id) === 2 ? 0 : 2; store.setStatus(n.caseData.id, st);
    toast(st === 2 ? `✓ Mastered: ${n.caseData.name}` : `Unmarked: ${n.caseData.name}`); afterStatusChange();
  }

  // Progress drawer
  function renderProgress() {
    let tot = 0, mas = 0, lea = 0;
    const rows = palace.districts.map(D => {
      let t = 0, m = 0, l = 0, rv = 0, rt = 0;
      const bl = D.buildings.map(B => {
        let bt = 0, bm = 0, bl_ = 0;
        for (const F of B.floors) for (const R of F.rooms) { rt++; if (store.data.visited[R.id]) rv++; for (const C of R.cases) { bt++; const s = store.status(C.id); if (s === 2) bm++; else if (s === 1) bl_++; } }
        t += bt; m += bm; l += bl_;
        return `<div class="brow" data-b="${B.id}"><span><b>${esc(landmark(B.id))}</b> · ${esc(B.topic)}</span><span class="num">${bm}/${bt}</span><div class="bar" style="grid-column:1/-1"><i style="width:${bt ? bm / bt * 100 : 0}%;background:${color(D.id)}"></i><i style="width:${bt ? bl_ / bt * 100 : 0}%;background:${color(D.id)}55"></i></div></div>`;
      }).join('');
      tot += t; mas += m; lea += l;
      return `<div class="drow"><div class="top" data-d="${D.id}"><span><span class="chip" style="background:${color(D.id)}">${esc(D.part)}</span> ${esc(D.name)}</span><span class="num">${m}/${t} · ${rv}/${rt} rooms</span></div><div class="bar" style="margin-top:6px"><i style="width:${t ? m / t * 100 : 0}%;background:${color(D.id)}"></i><i style="width:${t ? l / t * 100 : 0}%;background:${color(D.id)}55"></i></div><div class="bl hidden">${bl}</div></div>`;
    }).join('');
    $('progbody').innerHTML = `<div style="display:flex;justify-content:space-between;font-weight:800;font-size:18px"><span>${mas} of ${tot} mastered</span><span style="color:var(--mute)">${Math.round(mas / Math.max(1, tot) * 100)}%</span></div>
      <div class="bar" style="height:12px;margin:8px 0 4px"><i style="width:${mas / tot * 100}%;background:var(--ok)"></i><i style="width:${lea / tot * 100}%;background:#f59e0b"></i></div>
      <div style="color:var(--mute);font-size:13px;margin-bottom:6px">${lea} learning · tap a district to see its buildings, then tap a building to go there.</div>${rows}
      <div style="margin-top:14px;display:flex;gap:8px;flex-wrap:wrap"><button class="btn" id="resetp">Reset progress</button></div>`;
    $('progbody').querySelectorAll('[data-d]').forEach(el => el.addEventListener('click', () => el.parentElement.querySelector('.bl').classList.toggle('hidden')));
    $('progbody').querySelectorAll('[data-b]').forEach(el => el.addEventListener('click', () => { closeOverlay(); teleportBuilding(el.dataset.b); }));
    const rb = $('resetp'); rb.addEventListener('click', () => { if (rb.dataset.armed) { store.reset(); renderProgress(); toast('Progress reset'); } else { rb.dataset.armed = 1; rb.textContent = 'Tap again to confirm reset'; rb.style.background = '#fee2e2'; } });
  }

  // Search
  const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ');
  const index = [];
  for (const D of palace.districts) for (const B of D.buildings) {
    index.push({ ty: 'Building', l: `${landmark(B.id)}`, d: `${B.topic} · ${D.name}`, c: color(D.id), go: () => teleportBuilding(B.id) });
    B.floors.forEach((F, fi) => {
      if (F.rooms.length > 1 || F.rooms[0].name !== F.name) index.push({ ty: 'Floor', l: F.name, d: `${landmark(B.id)} · Floor ${fi + 1}`, c: color(D.id), go: () => fade(() => goInside(B.id, fi)) });
      F.rooms.forEach((R, ri) => {
        index.push({ ty: 'Room', l: R.name, d: `${landmark(B.id)} › ${F.name} · Room ${fi + 1}.${ri + 1}`, c: color(D.id), go: () => teleportRoom(B.id, fi, R.id) });
        R.cases.forEach(C => index.push({ ty: 'Case', l: C.name, d: `${C.cite} · ${R.name} · ${landmark(B.id)}`, k: C.content ? [C.content.doctrine, C.content.mnemonic && C.content.mnemonic.hook].join(' ') : '', c: color(D.id), go: () => teleportCase(C.id) }));
      });
    });
  }
  index.forEach(e => { e.n = norm(e.l); e.nd = norm(e.d); e.nk = norm(e.k || ''); });
  let sel = 0, hits = [];
  function runSearch() {
    const q = norm($('q').value).trim(); const toks = q.split(/\s+/).filter(Boolean);
    hits = !toks.length ? index.filter(e => e.ty === 'Building') : index.map(e => {
      let sc = 0; for (const t of toks) { if (e.n.includes(t)) sc += e.n.startsWith(t) ? 5 : (e.n.includes(' ' + t) ? 3 : 2); else if (e.nd.includes(t)) sc += 1; else if (e.nk.includes(t)) sc += 0.5; else return null; }
      return { e, sc: sc + ({ Case: 0.3, Room: 0.6, Floor: 0.4, Building: 0.8 }[e.ty]) };
    }).filter(Boolean).sort((a, b) => b.sc - a.sc).slice(0, 40).map(x => x.e);
    sel = 0; drawResults();
  }
  function drawResults() {
    $('results').innerHTML = hits.map((e, i) => `<li data-i="${i}" class="${i === sel ? 'sel' : ''}"><span class="ty" style="background:${e.c}">${e.ty}</span><span><div class="l">${esc(e.l)}</div><div class="d">${esc(e.d)}</div></span></li>`).join('') || '<li><span></span><span class="d">No match. Try a party name, doctrine or building.</span></li>';
    $('results').querySelectorAll('li[data-i]').forEach(li => li.addEventListener('click', () => pick(+li.dataset.i)));
    const s = $('results').querySelector('.sel'); if (s) s.scrollIntoView({ block: 'nearest' });
  }
  function pick(i) { const e = hits[i]; if (!e) return; closeOverlay(); e.go(); }
  $('q').addEventListener('input', runSearch);
  $('q').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { sel = Math.min(hits.length - 1, sel + 1); drawResults(); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { sel = Math.max(0, sel - 1); drawResults(); e.preventDefault(); }
    else if (e.key === 'Enter') pick(sel);
    else if (e.key === 'Escape') closeOverlay();
  });
  function openSearch() { openOverlay('searchv'); $('q').value = ''; runSearch(); setTimeout(() => $('q').focus(), 30); }

  // ---------------- tour ----------------
  function renderTourBar() {
    $('tourbar').classList.toggle('hidden', !S.tour.on);
    if (!S.tour.on) return;
    const s = stops[S.tour.i];
    $('tourn').textContent = `${S.tour.i + 1}`;
    $('tourt').textContent = `${s.R.name}`;
    $('tours').textContent = `Stop ${S.tour.i + 1} of ${stops.length} · ${landmark(s.B.id)}, ${s.fi + 1}F · ${s.R.cases.length} case${s.R.cases.length === 1 ? '' : 's'}`;
    $('tourbar').style.borderTop = `4px solid ${color(s.D.id)}`;
  }
  function setTour(i) { S.tour.i = (i + stops.length) % stops.length; store.data.tour = S.tour.i; store.save(); S.pathKey = ''; renderTourBar(); const s = stops[S.tour.i]; toast(`Next stop: ${s.R.name}`); }
  function toggleTour(on = !S.tour.on) { S.tour.on = on; S.pathKey = ''; refreshHUD(); if (on) toast(`Guided tour: follow the gold arrows. N for next, G to teleport.`); }
  function goTourStop() { const s = stops[S.tour.i]; teleportRoom(s.B.id, s.fi, s.R.id); }

  // Route ribbon
  const ribbonMat = new THREE.MeshBasicMaterial({ map: tex.chevron().clone(), transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false });
  ribbonMat.map.needsUpdate = true; ribbonMat.map.wrapS = ribbonMat.map.wrapT = THREE.RepeatWrapping;
  let ribbon = null, beacon = null;
  function clearRoute() { if (ribbon) { ribbon.parent && ribbon.parent.remove(ribbon); ribbon.geometry.dispose(); ribbon = null; } if (beacon) { beacon.parent && beacon.parent.remove(beacon); beacon = null; } }
  function makeRibbon(pts, width, y) {
    const pos = [], uv = [], idx = []; let acc = 0;
    for (let i = 0; i < pts.length; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let dx = b[0] - a[0], dz = b[1] - a[1]; const L = Math.hypot(dx, dz) || 1; dx /= L; dz /= L;
      if (i > 0) acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      const nx = -dz * width / 2, nz = dx * width / 2;
      pos.push(pts[i][0] + nx, y, pts[i][1] + nz, pts[i][0] - nx, y, pts[i][1] - nz);
      uv.push(0, -acc / (width * 1.4), 1, -acc / (width * 1.4));
      if (i > 0) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
    const m = new THREE.Mesh(g, ribbonMat); m.renderOrder = 3; return m;
  }
  function makeBeacon(x, z, h, col) {
    const g = new THREE.Group();
    const c = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, h, 20, 1, true), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    c.position.y = h / 2; if (h > 5) g.add(c);
    const r = new THREE.Mesh(new THREE.RingGeometry(1.4, 2.0, 32), new THREE.MeshBasicMaterial({ color: 0xffd640, transparent: true, opacity: 0.9, depthWrite: false })); r.rotation.x = -Math.PI / 2; r.position.y = 0.16; g.add(r);
    g.position.set(x, 0, z); return g;
  }
  function tourTarget() {
    // returns {pts, beacon:{x,z,h}} in the current scene's coordinates
    const s = stops[S.tour.i]; const p = [controls.pos.x, controls.pos.z];
    if (S.where === 'out') {
      const L = W.layout[s.B.id]; const route = routeBetween(p, [L.approach.x, L.approach.z]); route.push([L.door.x, L.door.z]);
      return { pts: route, beacon: { x: L.approach.x, z: L.approach.z, h: 70 }, y: 0.16 };
    }
    if (S.bid !== s.B.id) return { pts: [...interiorPathTo(p, [0, 0.8])], beacon: { x: 0, z: 0.9, h: 3.5 }, y: 0.05, label: 'exit' };
    if (S.fi !== s.fi) return { pts: interiorPathTo(p, [-7.4, 6]), beacon: { x: -7.6, z: 6, h: 3.5 }, y: 0.05 };
    const pl = S.interior.plan.find(q => q.room.id === s.R.id);
    return { pts: interiorPathTo(p, [pl.side * (2.5 + 3.4), pl.zc + 1.6], pl), beacon: { x: pl.door.x, z: pl.door.z, h: 3.2 }, y: 0.05 };
  }
  function interiorPathTo(p, q, targetRoom) {
    const pts = [p]; const plan = S.interior.plan;
    const inRoom = plan.find(r => p[0] >= Math.min(r.x0, r.x1) && p[0] <= Math.max(r.x0, r.x1) && p[1] >= r.z0 && p[1] <= r.z1);
    if (inRoom && inRoom !== targetRoom) { pts.push([inRoom.side * 2.5 + inRoom.side * 1.2, inRoom.zc], [0, inRoom.zc]); }
    if (!inRoom || inRoom !== targetRoom) {
      if (targetRoom) { if (p[1] < 12 && !inRoom) pts.push([0, 12.5]); pts.push([0, targetRoom.zc], [targetRoom.side * 2.5, targetRoom.zc]); }
      else { if (p[1] > 12 || inRoom) pts.push([0, 11.5]); }
    }
    pts.push(q); return pts;
  }
  function updateRoute(t) {
    if (!S.tour.on) { if (ribbon || beacon) clearRoute(); return; }
    if (t - S.lastPathAt < 250) return; S.lastPathAt = t;
    const tg = tourTarget();
    const key = S.where + S.bid + S.fi + S.tour.i + tg.pts.map(q => q.map(v => Math.round(v / 2)).join(',')).join(';');
    if (key === S.pathKey && ribbon && ribbon.parent === S.scene) return;
    S.pathKey = key; clearRoute();
    const s = stops[S.tour.i];
    if (tg.pts.length >= 2) { ribbon = makeRibbon(tg.pts, S.where === 'out' ? 2.2 : 0.9, tg.y); S.scene.add(ribbon); }
    beacon = makeBeacon(tg.beacon.x, tg.beacon.z, tg.beacon.h, color(s.D.id)); S.scene.add(beacon);
    tourArrivalCheck();
  }
  function tourArrivalCheck() {
    const s = stops[S.tour.i];
    if (S.where === 'in' && S.room && S.room.room.id === s.R.id && S.tour.arrived !== S.tour.i) { S.tour.arrived = S.tour.i; toast(`Arrived: ${s.R.name}. Walk the pedestals clockwise, then press N.`); }
  }

  // ---------------- minimap ----------------
  const mini = $('minimap'), mctx = mini.getContext('2d');
  function drawCampus(ctx, W2, H2, cx, cz, scale, opts = {}) {
    ctx.save(); ctx.clearRect(0, 0, W2, H2);
    ctx.fillStyle = '#5f8546'; ctx.fillRect(0, 0, W2, H2);
    const tx = (x) => W2 / 2 + (x - cx) * scale, tz = (z) => H2 / 2 + (z - cz) * scale;
    ctx.fillStyle = '#4c7a3b'; ctx.fillRect(tx(FIELD.x - FIELD.w / 2), tz(FIELD.z - FIELD.d / 2), FIELD.w * scale, FIELD.d * scale);
    ctx.lineCap = 'round';
    for (const [a, b, w] of EDGES) { ctx.strokeStyle = '#d9d4c7'; ctx.lineWidth = Math.max(2, (w + 3) * scale); ctx.beginPath(); ctx.moveTo(tx(NODES[a][0]), tz(NODES[a][1])); ctx.lineTo(tx(NODES[b][0]), tz(NODES[b][1])); ctx.stroke(); }
    for (const [a, b, w] of EDGES) { ctx.strokeStyle = '#3b3e43'; ctx.lineWidth = Math.max(1.5, w * scale); ctx.beginPath(); ctx.moveTo(tx(NODES[a][0]), tz(NODES[a][1])); ctx.lineTo(tx(NODES[b][0]), tz(NODES[b][1])); ctx.stroke(); }
    ctx.fillStyle = '#c9b9a0'; ctx.beginPath(); ctx.arc(tx(EAGLE.x), tz(EAGLE.z), 15 * scale, 0, 7); ctx.fill();
    for (const f of W.footprints) {
      ctx.save(); ctx.translate(tx(f.x), tz(f.z)); ctx.rotate(-f.rot);
      const tourHere = S.tour.on && stops[S.tour.i].B.id === f.id;
      ctx.fillStyle = f.color; ctx.globalAlpha = opts.hover === f.id ? 1 : 0.92; ctx.fillRect(-f.w / 2 * scale, -f.d / 2 * scale, f.w * scale, f.d * scale); ctx.globalAlpha = 1;
      // progress fill (white stripe proportional to mastered)
      const pr = buildingProgress(f.id); if (pr > 0) { ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fillRect(-f.w / 2 * scale, f.d / 2 * scale - 4 * scale, f.w * scale * pr, 4 * scale); }
      ctx.strokeStyle = tourHere ? '#ffd640' : 'rgba(0,0,0,.35)'; ctx.lineWidth = tourHere ? 3 : 1; ctx.strokeRect(-f.w / 2 * scale, -f.d / 2 * scale, f.w * scale, f.d * scale);
      ctx.fillStyle = '#fff'; ctx.fillRect(-1.6 * scale, f.d / 2 * scale - 0.5, 3.2 * scale, 2); // door mark
      ctx.restore();
      if (opts.labels) { ctx.fillStyle = '#fff'; ctx.font = `700 ${Math.max(11, 13 * scale)}px Archivo, sans-serif`; ctx.textAlign = 'center'; ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 4; ctx.fillText(f.short || f.name, tx(f.x), tz(f.z) + 4, 180 * scale + 60); ctx.shadowBlur = 0; }
    }
    if (ribbon && S.where === 'out' && S.tour.on) {
      const pts = ribbon.geometry.attributes.position.array; ctx.strokeStyle = '#ffd640'; ctx.lineWidth = 3; ctx.setLineDash([6, 5]); ctx.beginPath();
      for (let i = 0; i < pts.length; i += 6) { const x = (pts[i] + pts[i + 3]) / 2, z = (pts[i + 2] + pts[i + 5]) / 2; i ? ctx.lineTo(tx(x), tz(z)) : ctx.moveTo(tx(x), tz(z)); } ctx.stroke(); ctx.setLineDash([]);
    }
    ctx.restore();
    return { tx, tz };
  }
  const bpCache = {}; let bpVer = -1;
  function buildingProgress(bid) {
    if (bpVer !== store.ver) { for (const k in bpCache) delete bpCache[k]; bpVer = store.ver; }
    if (bid in bpCache) return bpCache[bid];
    const { B } = buildings[bid]; let t = 0, m = 0; for (const F of B.floors) for (const R of F.rooms) for (const C of R.cases) { t++; if (store.status(C.id) === 2) m++; }
    return (bpCache[bid] = t ? m / t : 0);
  }
  function drawArrow(ctx, x, y, yaw, size, fill = '#ffffff') {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-yaw);
    ctx.fillStyle = fill; ctx.strokeStyle = '#111'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(0, -size); ctx.lineTo(size * 0.7, size * 0.8); ctx.lineTo(0, size * 0.4); ctx.lineTo(-size * 0.7, size * 0.8); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  function drawMini() {
    const Wm = mini.width, Hm = mini.height;
    const yawDisp = controls.mode === 'drive' ? controls.car.h + Math.PI : controls.yaw;
    if (S.where === 'out') {
      const { tx, tz } = drawCampus(mctx, Wm, Hm, controls.pos.x, controls.pos.z, 0.75);
      if (controls.mode === 'walk' && W.car.visible) { mctx.fillStyle = '#1d3f8f'; mctx.strokeStyle = '#fff'; mctx.lineWidth = 2; mctx.beginPath(); mctx.arc(tx(controls.car.x), tz(controls.car.z), 6, 0, 7); mctx.fill(); mctx.stroke(); }
      drawArrow(mctx, Wm / 2, Hm / 2, yawDisp, 13);
    } else {
      const plan = S.interior.plan, end = S.interior.end;
      const minX = -15, maxX = 15, minZ = -1, maxZ = end + 1; const sc = Math.min(Wm / (maxX - minX), Hm / (maxZ - minZ)) * 0.92;
      const tx = (x) => Wm / 2 + x * sc, tz = (z) => Hm / 2 + (z - (minZ + maxZ) / 2) * sc;
      mctx.fillStyle = '#1b1d22'; mctx.fillRect(0, 0, Wm, Hm);
      const col = color(buildings[S.bid].D.id);
      mctx.fillStyle = '#d9d3c7'; mctx.fillRect(tx(-9), tz(0), 18 * sc, 12 * sc);
      mctx.fillStyle = '#8b8577'; mctx.fillRect(tx(-2.5), tz(12), 5 * sc, (end - 12) * sc);
      const target = S.tour.on && stops[S.tour.i].B.id === S.bid && stops[S.tour.i].fi === S.fi ? stops[S.tour.i].R.id : null;
      for (const p of plan) {
        const x0 = Math.min(p.x0, p.x1);
        mctx.fillStyle = target === p.room.id ? '#ffd640' : col; mctx.globalAlpha = S.room && S.room.room.id === p.room.id ? 1 : 0.75;
        mctx.fillRect(tx(x0), tz(p.z0), DEPTH_MAP * sc, (p.z1 - p.z0) * sc); mctx.globalAlpha = 1;
        mctx.strokeStyle = '#111'; mctx.lineWidth = 2; mctx.strokeRect(tx(x0), tz(p.z0), DEPTH_MAP * sc, (p.z1 - p.z0) * sc);
        mctx.fillStyle = target === p.room.id ? '#111' : '#fff'; mctx.font = `800 ${Math.max(14, Math.min(26, sc * 3))}px Archivo, sans-serif`; mctx.textAlign = 'center'; mctx.textBaseline = 'middle';
        mctx.fillText(`${S.fi + 1}.${p.idx + 1}`, tx(x0 + DEPTH_MAP / 2), tz(p.zc));
      }
      drawArrow(mctx, tx(controls.pos.x), tz(controls.pos.z), yawDisp, 12);
    }
  }
  const DEPTH_MAP = 12;
  mini.addEventListener('click', () => openMap());

  // Big map
  const mapc = $('mapc'), bctx = mapc.getContext('2d');
  const mapView = { cx: 0, cz: 0, sc: 1 };
  function drawBigMap(hover) {
    mapView.cx = (BOUNDS.minX + BOUNDS.maxX) / 2 - 10; mapView.cz = (BOUNDS.minZ + BOUNDS.maxZ) / 2;
    mapView.sc = Math.min(mapc.width / (BOUNDS.maxX - BOUNDS.minX + 40), mapc.height / (BOUNDS.maxZ - BOUNDS.minZ + 40));
    const { tx, tz } = drawCampus(bctx, mapc.width, mapc.height, mapView.cx, mapView.cz, mapView.sc, { labels: true, hover });
    if (S.where === 'out') drawArrow(bctx, tx(controls.pos.x), tz(controls.pos.z), controls.mode === 'drive' ? controls.car.h + Math.PI : controls.yaw, 18, '#ffd640');
    else { const L = W.layout[S.bid]; drawArrow(bctx, tx(L.door.x), tz(L.door.z), 0, 18, '#ffd640'); }
    bctx.fillStyle = '#fff'; bctx.font = '800 30px Archivo, sans-serif'; bctx.textAlign = 'left'; bctx.fillText('Katipunan Ave', tx(NODES.KN[0] - 12), tz(BOUNDS.minZ + 8)); bctx.fillText('N ↑', mapc.width - 80, 50);
  }
  function mapHit(e) {
    const r = mapc.getBoundingClientRect(); const px = (e.clientX - r.left) * mapc.width / r.width, pz = (e.clientY - r.top) * mapc.height / r.height;
    const x = mapView.cx + (px - mapc.width / 2) / mapView.sc, z = mapView.cz + (pz - mapc.height / 2) / mapView.sc;
    for (const f of W.footprints) { const p = pushOutOBB(x, z, 0, f.x, f.z, f.w / 2 + 3, f.d / 2 + 3, f.rot); if (p.hit) return f; }
    return null;
  }
  mapc.addEventListener('mousemove', e => {
    const f = mapHit(e); drawBigMap(f && f.id); const tip = $('maptip');
    if (!f) { tip.classList.add('hidden'); return; }
    const { B, D } = buildings[f.id];
    tip.innerHTML = `<b>${esc(f.name)}</b><br>${esc(D.part)}. ${esc(B.topic)}<br><span style="color:var(--mute)">${B.floors.length} floors · ${Math.round(buildingProgress(f.id) * 100)}% mastered</span>`;
    tip.style.left = Math.min(innerWidth - 310, e.clientX + 14) + 'px'; tip.style.top = (e.clientY + 14) + 'px'; tip.classList.remove('hidden');
  });
  mapc.addEventListener('click', e => { const f = mapHit(e); if (f) { closeOverlay(); teleportBuilding(f.id); } });
  function openMap() { openOverlay('bigmap'); drawBigMap(); }

  // Legends & stats
  const legend = palace.districts.map(D => `<span class="chip" style="background:${color(D.id)}">${esc(D.part)}. ${esc(D.name)}</span>`).join('');
  $('legend').innerHTML = legend; $('legend2').innerHTML = legend;
  const st = palace.stats;
  $('stats').innerHTML = [`${st.districts} districts`, `${st.buildings} buildings`, `${st.rooms} rooms`, `${st.placements} case placements`, `${store.masteredCount()} mastered`].map(s => `<span class="chip" style="background:#334155">${s}</span>`).join('');
  $('helpbody').innerHTML = `
    <p><b>How the palace is organized:</b> District = a part of the syllabus · Building = a topic · Floor = a subtopic · Room = a doctrine · Pedestal = a case, numbered in syllabus order, walked clockwise from the door.</p>
    <p><b>Walking:</b> WASD to move, Shift to run. Look around with the mouse (click the view to capture it; Esc releases it), by dragging, or with the arrow keys: ← → turn, ↑ ↓ look up and down.</p>
    <p><b>Zoom:</b> scroll or pinch, the <span class="kbd">+</span>/<span class="kbd">−</span> keys, or the buttons under the minimap. Zoom in for a closer look at a card; outdoors, keep zooming out to go third person and then bird's-eye.</p>
    <p><b>Driving:</b> <span class="kbd">C</span> gets in the car. W/S or ↑/↓ for gas and reverse, A/D or ←/→ to steer, Space to brake, Shift to boost. The car straightens itself along roads when you let go of the steering, and slides along walls instead of bouncing. Drag to look around the car; scroll to pull the camera back. Walk up to a door ring and press <span class="kbd">E</span>.</p>
    <p><b>Inside:</b> the lift is on the left wall of the lobby (<span class="kbd">E</span>), and the directory is on the right. Each room's plaque by the door lists its readings. At a pedestal, <span class="kbd">E</span> opens the case and <span class="kbd">F</span> marks it mastered. <span class="kbd">X</span> exits the building.</p>
    <p><b>Guided tour:</b> <span class="kbd">T</span> turns on gold arrows to the next room in syllabus order. <span class="kbd">N</span>/<span class="kbd">B</span> move to the next or previous stop, and <span class="kbd">G</span> teleports you there.</p>
    <p><b>Search:</b> <span class="kbd">/</span> finds any case, room or building and teleports you there. <b>Map:</b> <span class="kbd">M</span>; click a building to go there.</p>
    <p><b>Memory method:</b> walk the same route every time. At each pedestal, say the case and its doctrine out loud before you open the card. Your progress is saved in this browser only.</p>`;

  // ---------------- keys & buttons ----------------
  addEventListener('keydown', e => {
    if ($('start').classList.contains('hidden') === false) return;
    if (e.target && e.target.tagName === 'INPUT') return;
    if (e.code === 'Escape') { closeOverlay(); return; }
    if (S.overlay === 'liftv' && /^Digit[1-9]$/.test(e.code)) { const f = +e.code.slice(5) - 1; if (f < buildings[S.bid].B.floors.length) { closeOverlay(); if (f !== S.fi) changeFloor(f); } return; }
    if (S.overlay && !['KeyP', 'KeyM', 'KeyH', 'Slash'].includes(e.code)) return;
    switch (e.code) {
      case 'KeyE': interact(); break;
      case 'KeyF': toggleMastered(); break;
      case 'KeyC': toggleDrive(); break;
      case 'KeyX': exitBuilding(); break;
      case 'Slash': e.preventDefault(); S.overlay === 'searchv' ? closeOverlay() : openSearch(); break;
      case 'KeyT': toggleTour(); break;
      case 'KeyN': if (S.tour.on) setTour(S.tour.i + 1); break;
      case 'KeyB': if (S.tour.on) setTour(S.tour.i - 1); break;
      case 'KeyG': if (S.tour.on) goTourStop(); break;
      case 'KeyP': S.overlay === 'progressd' ? closeOverlay() : (renderProgress(), openOverlay('progressd')); break;
      case 'KeyM': S.overlay === 'bigmap' ? closeOverlay() : openMap(); break;
      case 'KeyH': S.overlay === 'helpv' ? closeOverlay() : openOverlay('helpv'); break;
    }
  });
  function toggleDrive() {
    if (S.where !== 'out') { toast('Drive outside: exit the building first (X)'); return; }
    if (controls.mode === 'walk') {
      const c = controls.car; const far = !W.car.visible || Math.hypot(c.x - controls.pos.x, c.z - controls.pos.z) > 10;
      controls.setMode('drive', W.car);
      const nb = nearestBuilding(); if (nb && nb.d < 16) controls.car.h = W.layout[nb.id].rot; // nose toward the road
      if (!far) { /* hop into parked car */ }
      controls.camPos.set(0, 0, 0); toast('Driving: WASD, Space to brake, C to get out');
    } else { controls.setMode('walk', W.car); toast('Parked. Walk up to a door and press E'); }
    refreshHUD();
  }
  $('b-search').onclick = openSearch; $('b-tour').onclick = () => toggleTour(); $('b-progress').onclick = () => { renderProgress(); openOverlay('progressd'); };
  $('b-map').onclick = openMap; $('b-drive').onclick = toggleDrive; $('b-exit').onclick = exitBuilding; $('b-help').onclick = () => openOverlay('helpv');
  $('zin').onclick = () => zoomBy(-1); $('zout').onclick = () => zoomBy(1);
  $('tourprev').onclick = () => setTour(S.tour.i - 1); $('tournext').onclick = () => setTour(S.tour.i + 1); $('tourgo').onclick = goTourStop;
  $('c').addEventListener('click', () => { if (!S.overlay && controls.enabled && !controls.locked) controls.requestLock(); });

  // ---------------- start ----------------
  const saved = store.data.pos;
  if (saved) $('startcont').classList.remove('hidden');
  function begin(how) {
    $('start').classList.add('hidden'); $('hud').classList.remove('hidden'); controls.enabled = true; controls.requestLock();
    if (how === 'continue' && saved) {
      if (saved.where === 'in' && buildings[saved.bid] && buildings[saved.bid].B.floors[saved.fi]) goInside(saved.bid, saved.fi, saved);
      else goOutside(saved.x, saved.z, saved.yaw);
    } else goOutside(SPAWN.x, SPAWN.z, SPAWN.yaw);
    if (how === 'tour') { toggleTour(true); }
    $('c').focus();
  }
  $('startnew').onclick = () => begin('new'); $('startcont').onclick = () => begin('continue'); $('starttour').onclick = () => begin('tour');
  goOutside(SPAWN.x, SPAWN.z, SPAWN.yaw);
  $('start').classList.remove('hidden');
  setLoad(1); setTimeout(() => $('loading').classList.add('hidden'), 150);

  // ---------------- loop ----------------
  const clock = new THREE.Clock(); let lastSave = 0, lastHud = 0;
  const shadowTarget = new THREE.Vector3();
  function frame() {
    const dt = Math.min(0.05, clock.getDelta()); const t = performance.now();
    controls.update(dt, collide, W.car);
    if (S.debugCam) { camera.position.set(...S.debugCam.pos); camera.lookAt(...S.debugCam.at); }
    if (S.where === 'out') {
      shadowTarget.set(controls.pos.x, 0, controls.pos.z);
      W.sun.target.position.copy(shadowTarget); W.sun.position.copy(shadowTarget).add(W.sunOffset);
    } else {
      for (const o of S.interior.anim) { if (o.userData.scene) { o.userData.base ??= o.rotation.y; o.rotation.y = o.userData.base + Math.sin(t / 1600 + o.position.x) * 0.45; } else o.rotation.y += dt * o.userData.spin; }
      const p = controls.pos; const r = S.interior.roomInfo.find(q => p.x >= Math.min(q.x0, q.x1) && p.x <= Math.max(q.x0, q.x1) && p.z >= q.z0 && p.z <= q.z1) || null;
      if (r !== S.room) { S.room = r; if (r && !store.data.visited[r.room.id]) { store.data.visited[r.room.id] = Date.now(); store.save(); } refreshHUD(); tourArrivalCheck(); }
    }
    if (ribbon) ribbonMat.map.offset.y += dt * 0.9;
    { const zl = controls.zoomLabel(); if (zl !== lastZoom) { lastZoom = zl; $('zlab').textContent = zl; } }
    S.nearest = controls.enabled ? findNearest() : null;
    if (t - lastHud > 120) { lastHud = t; renderPrompt(); drawMini(); if (S.where === 'out') refreshHUDLite(); }
    updateRoute(t);
    if (t - lastSave > 2000 && controls.enabled) { lastSave = t; store.data.pos = { where: S.where, bid: S.bid, fi: S.fi, x: controls.pos.x, z: controls.pos.z, yaw: controls.yaw }; store.save(); }
    renderer.render(S.scene, camera);
    requestAnimationFrame(frame);
  }
  let lastNearB = null;
  function refreshHUDLite() { const n = nearestBuilding(); const id = n && n.d < 70 ? n.id : null; if (id !== lastNearB) { lastNearB = id; refreshHUD(); } }
  window.__palace = { S, controls, stops, teleportCase, teleportRoom, teleportBuilding, toggleTour, setTour, store, W };
  requestAnimationFrame(frame);
}
