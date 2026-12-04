// Walking (first person, or third person when zoomed out) and driving (chase cam).
// Zoom: mouse wheel / trackpad pinch / + and - keys. Zooming in narrows the field of view; zooming out
// widens it, then (outdoors) pulls the camera back behind you, up to a bird's-eye view.
import * as THREE from 'three';

export class Controls {
  constructor(camera, canvas) {
    this.camera = camera; this.canvas = canvas;
    camera.rotation.order = 'YXZ';
    this.pos = new THREE.Vector3(0, 1.7, 0);
    this.yaw = 0; this.pitch = 0;
    this.mode = 'walk';           // walk | drive
    this.car = { x: 0, z: 0, h: 0, v: 0, steer: 0 };
    this.keys = new Set();
    this.enabled = false;         // false while overlays are open
    this.indoor = false;
    this.locked = false;
    this.drag = null;
    this.touch = { move: null, look: null, mx: 0, mz: 0 };
    this.camPos = new THREE.Vector3();
    this.fov = 70; this.dist = 0;           // walk zoom: field of view and third-person boom length
    this.chase = 11; this.camElev = 0.42;   // drive camera
    this.avatar = null;                     // set by main: a mesh shown in third person
    this.roadAt = null;                     // set by main: (x, z) => { d, heading } for lane assist
    this.wheelAcc = 0;
    canvas.addEventListener('wheel', e => {
      if (!this.enabled) return; e.preventDefault();
      this.wheelAcc += e.deltaY * (e.ctrlKey ? 3 : 1);
      while (Math.abs(this.wheelAcc) >= 60) { this.zoom(Math.sign(this.wheelAcc)); this.wheelAcc -= Math.sign(this.wheelAcc) * 60; }
    }, { passive: false });

    addEventListener('keydown', e => {
      if (this.typing(e)) return; this.keys.add(e.code);
      if (this.enabled && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'PageUp', 'PageDown'].includes(e.code)) e.preventDefault();
      if (this.enabled && ['Equal', 'NumpadAdd'].includes(e.code)) this.zoom(-1);
      if (this.enabled && ['Minus', 'NumpadSubtract'].includes(e.code)) this.zoom(1);
    });
    addEventListener('keyup', e => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    document.addEventListener('pointerlockchange', () => { this.locked = document.pointerLockElement === canvas; });
    document.addEventListener('mousemove', e => {
      if (!this.enabled) return;
      if (this.locked) this.look(e.movementX, e.movementY);
      else if (this.drag) { this.look(e.clientX - this.drag.x, e.clientY - this.drag.y); this.drag = { x: e.clientX, y: e.clientY }; }
    });
    canvas.addEventListener('mousedown', e => { if (!this.enabled) return; this.drag = { x: e.clientX, y: e.clientY }; });
    addEventListener('mouseup', () => { this.drag = null; });
    // Touch: left half = move stick, right half = look
    canvas.addEventListener('touchstart', e => { for (const t of e.changedTouches) { const left = t.clientX < innerWidth / 2; if (left && !this.touch.move) this.touch.move = { id: t.identifier, x0: t.clientX, y0: t.clientY }; else if (!left && !this.touch.look) this.touch.look = { id: t.identifier, x: t.clientX, y: t.clientY }; } }, { passive: true });
    canvas.addEventListener('touchmove', e => { for (const t of e.changedTouches) { if (this.touch.move && t.identifier === this.touch.move.id) { this.touch.mx = THREE.MathUtils.clamp((t.clientX - this.touch.move.x0) / 50, -1, 1); this.touch.mz = THREE.MathUtils.clamp((t.clientY - this.touch.move.y0) / 50, -1, 1); } if (this.touch.look && t.identifier === this.touch.look.id) { this.look((t.clientX - this.touch.look.x) * 1.6, (t.clientY - this.touch.look.y) * 1.6); this.touch.look.x = t.clientX; this.touch.look.y = t.clientY; } } }, { passive: true });
    const end = e => { for (const t of e.changedTouches) { if (this.touch.move && t.identifier === this.touch.move.id) { this.touch.move = null; this.touch.mx = this.touch.mz = 0; } if (this.touch.look && t.identifier === this.touch.look.id) this.touch.look = null; } };
    canvas.addEventListener('touchend', end); canvas.addEventListener('touchcancel', end);
  }
  typing(e) { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA'); }
  requestLock() { try { const p = this.canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) { /* drag-to-look fallback */ } }
  // dir > 0 zooms out, dir < 0 zooms in
  zoom(dir) {
    if (this.mode === 'drive') { this.chase = THREE.MathUtils.clamp(this.chase * (dir > 0 ? 1.3 : 1 / 1.3), 6, 160); return; }
    if (dir < 0) {
      if (this.dist > 0) this.dist = this.dist <= 3.5 ? 0 : this.dist / 1.35;
      else this.fov = Math.max(22, this.fov - 8);
    } else {
      if (this.fov < 70) this.fov = Math.min(70, this.fov + 8);
      else if (this.indoor) this.fov = Math.min(100, this.fov + 8);
      else this.dist = this.dist ? Math.min(220, this.dist * 1.35) : 3.5;
    }
    if (this.fov > 70 && !this.indoor && this.dist) this.fov = 70;
  }
  zoomLabel() {
    if (this.mode === 'drive') return `Chase cam ${Math.round(this.chase)} m`;
    if (this.dist && !this.indoor) return this.dist > 60 ? `Bird's-eye ${Math.round(this.dist)} m` : `Third person ${Math.round(this.dist)} m`;
    return this.fov < 70 ? `Zoom ${(70 / this.fov).toFixed(1)}×` : this.fov > 70 ? 'Wide view' : 'First person';
  }
  look(dx, dy) {
    if (this.mode === 'drive') { this.camOrbit = THREE.MathUtils.clamp((this.camOrbit || 0) - dx * 0.004, -2.5, 2.5); this.camElev = THREE.MathUtils.clamp(this.camElev + dy * 0.003, 0.08, 1.45); return; }
    this.yaw -= dx * 0.0022; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0022, -1.35, 1.35);
  }
  place(x, z, yaw) { this.pos.set(x, 1.7, z); this.yaw = yaw; this.pitch = 0; if (this.mode === 'drive') { this.car.x = x; this.car.z = z; this.car.h = yaw + Math.PI; this.car.v = 0; } }
  k(...codes) { return codes.some(c => this.keys.has(c)); }
  setFov(f) { if (Math.abs(this.camera.fov - f) > 0.01) { this.camera.fov = f; this.camera.updateProjectionMatrix(); } }

  setMode(mode, carMesh) {
    if (mode === this.mode) return;
    if (mode === 'drive') {
      this.mode = 'drive';
      Object.assign(this.car, { x: this.pos.x, z: this.pos.z, h: this.yaw + Math.PI, v: 0, steer: 0 });
      this.camOrbit = 0;
      carMesh.visible = true;
    } else {
      this.mode = 'walk';
      // step out to the driver's side
      const sx = Math.cos(this.car.h) * 2.2, sz = -Math.sin(this.car.h) * 2.2;
      this.pos.set(this.car.x + sx, 1.7, this.car.z + sz);
      this.yaw = this.car.h + Math.PI; this.pitch = 0;
      // car stays parked where you left it
    }
  }

  update(dt, collide, carMesh) {
    const cam = this.camera;
    if (this.mode === 'walk') {
      let f = 0, s = 0;
      if (this.enabled) {
        if (this.k('KeyW')) f += 1; if (this.k('KeyS')) f -= 1;
        if (this.k('KeyD')) s += 1; if (this.k('KeyA')) s -= 1;
        if (this.k('ArrowLeft')) this.yaw += 2.0 * dt; if (this.k('ArrowRight')) this.yaw -= 2.0 * dt;
        if (this.k('ArrowUp', 'PageUp')) this.pitch = Math.min(1.35, this.pitch + 1.4 * dt);
        if (this.k('ArrowDown', 'PageDown')) this.pitch = Math.max(-1.35, this.pitch - 1.4 * dt);
        f -= this.touch.mz; s += this.touch.mx;
      }
      const run = this.k('ShiftLeft', 'ShiftRight');
      const speed = (this.indoor ? 3.6 : 6) * (run ? (this.indoor ? 1.8 : 2.6) : 1);
      const len = Math.hypot(f, s) || 1;
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      const vx = (-sin * f + cos * s) / Math.max(1, len) * speed, vz = (-cos * f - sin * s) / Math.max(1, len) * speed;
      // sub-step to avoid tunnelling through thin walls
      const steps = Math.ceil(Math.hypot(vx, vz) * dt / 0.15) || 1;
      for (let i = 0; i < steps; i++) {
        const r = collide(this.pos.x + vx * dt / steps, this.pos.z + vz * dt / steps, 0.4);
        this.pos.x = r.x; this.pos.z = r.z;
      }
      this.bob = (this.bob || 0) + Math.hypot(vx, vz) * dt * 1.6;
      const d = this.indoor ? 0 : this.dist;
      this.setFov(this.indoor ? this.fov : Math.min(70, this.fov));
      if (this.avatar) { this.avatar.visible = d > 0; this.avatar.position.set(this.pos.x, 0, this.pos.z); this.avatar.rotation.y = this.yaw + Math.PI; }
      if (d > 0) {
        // third person: orbit behind the walker; looking up lowers the camera, looking down raises it
        const elev = THREE.MathUtils.clamp(0.32 - this.pitch + Math.min(0.7, d / 160), 0.06, 1.5);
        const bx = Math.sin(this.yaw), bz = Math.cos(this.yaw);
        cam.position.set(this.pos.x + bx * Math.cos(elev) * d, 1.6 + Math.sin(elev) * d, this.pos.z + bz * Math.cos(elev) * d);
        cam.lookAt(this.pos.x, 1.6, this.pos.z);
      } else {
        cam.position.set(this.pos.x, 1.7 + Math.sin(this.bob) * 0.035 * (f || s ? 1 : 0), this.pos.z);
        cam.rotation.set(this.pitch, this.yaw, 0);
      }
    } else {
      const c = this.car;
      let thr = 0, st = 0;
      if (this.enabled) {
        if (this.k('KeyW', 'ArrowUp')) thr += 1; if (this.k('KeyS', 'ArrowDown')) thr -= 1;
        if (this.k('KeyA', 'ArrowLeft')) st += 1; if (this.k('KeyD', 'ArrowRight')) st -= 1;
        thr -= this.touch.mz; st -= this.touch.mx;
      }
      const boost = this.k('ShiftLeft', 'ShiftRight') ? 1.5 : 1;
      const max = 20 * boost;
      if (thr > 0) c.v += (c.v < 0 ? 26 : 13 * boost) * thr * dt;
      else if (thr < 0) c.v += (c.v > 0 ? 26 : 9) * thr * dt;
      else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 6 * dt);
      if (this.k('Space')) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 32 * dt);
      c.v = THREE.MathUtils.clamp(c.v, -8, max);
      // Easy steering: a smooth turn rate that is gentle at speed and still turns when crawling
      c.steer += (st - c.steer) * Math.min(1, dt * 5);
      const sp = Math.abs(c.v), rate = 1.9 * Math.min(1, sp / 5) / (1 + sp / 35);
      c.h += c.steer * rate * Math.sign(c.v || 1) * dt;
      // Lane assist: with no steering input, gently line up with the road you're on
      if (this.roadAt && Math.abs(st) < 0.05 && sp > 3) {
        const r0 = this.roadAt(c.x, c.z);
        if (r0 && r0.d < r0.w / 2 + 3) {
          let diff = Math.atan2(Math.sin(r0.heading - c.h), Math.cos(r0.heading - c.h));
          if (Math.abs(diff) > Math.PI / 2) diff = Math.atan2(Math.sin(r0.heading + Math.PI - c.h), Math.cos(r0.heading + Math.PI - c.h));
          if (Math.abs(diff) < 0.5) c.h += diff * Math.min(1, dt * 1.6);
        }
      }
      const nx = c.x + Math.sin(c.h) * c.v * dt, nz = c.z + Math.cos(c.h) * c.v * dt;
      const r = collide(nx, nz, 1.8);
      if (r.hit) {
        // slide along walls instead of bouncing: lose speed in proportion to how head-on the hit was
        const want = Math.abs(c.v) * dt || 1e-6, got = Math.hypot(r.x - c.x, r.z - c.z);
        c.v *= 0.35 + 0.65 * Math.min(1, got / want);
      }
      c.x = r.x; c.z = r.z;
      carMesh.position.set(c.x, 0, c.z); carMesh.rotation.y = c.h;
      for (const w of carMesh.userData.wheels) w.rotation.x += c.v * dt / 0.38;
      this.pos.set(c.x, 1.7, c.z); this.yaw = c.h + Math.PI;
      // chase camera
      if (this.avatar) this.avatar.visible = false;
      this.setFov(70);
      const ang = c.h + (this.camOrbit || 0);
      if (!this.drag && Math.abs(c.v) > 1) this.camOrbit = (this.camOrbit || 0) * (1 - Math.min(1, dt * 1.5));
      const e = THREE.MathUtils.clamp(this.camElev + Math.min(0.6, this.chase / 200), 0.08, 1.5);
      const want = new THREE.Vector3(c.x - Math.sin(ang) * Math.cos(e) * this.chase, 1.2 + Math.sin(e) * this.chase, c.z - Math.cos(ang) * Math.cos(e) * this.chase);
      if (!this.camPos.lengthSq()) this.camPos.copy(want);
      this.camPos.lerp(want, Math.min(1, dt * 5));
      cam.position.copy(this.camPos);
      cam.lookAt(c.x + Math.sin(c.h) * 4, 1.4, c.z + Math.cos(c.h) * 4);
    }
  }
}
