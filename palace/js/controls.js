// Walking (first person) and driving (third person chase cam).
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

    addEventListener('keydown', e => { if (this.typing(e)) return; this.keys.add(e.code); if (this.enabled && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault(); });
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
  look(dx, dy) {
    if (this.mode === 'drive') { this.camOrbit = THREE.MathUtils.clamp((this.camOrbit || 0) - dx * 0.004, -2.5, 2.5); return; }
    this.yaw -= dx * 0.0022; this.pitch = THREE.MathUtils.clamp(this.pitch - dy * 0.0022, -1.35, 1.35);
  }
  place(x, z, yaw) { this.pos.set(x, 1.7, z); this.yaw = yaw; this.pitch = 0; if (this.mode === 'drive') { this.car.x = x; this.car.z = z; this.car.h = yaw + Math.PI; this.car.v = 0; } }
  k(...codes) { return codes.some(c => this.keys.has(c)); }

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
        if (this.k('KeyW', 'ArrowUp')) f += 1; if (this.k('KeyS', 'ArrowDown')) f -= 1;
        if (this.k('KeyD')) s += 1; if (this.k('KeyA')) s -= 1;
        if (this.k('ArrowLeft')) this.yaw += 2.0 * dt; if (this.k('ArrowRight')) this.yaw -= 2.0 * dt;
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
      cam.position.set(this.pos.x, 1.7 + Math.sin(this.bob) * 0.035 * (f || s ? 1 : 0), this.pos.z);
      cam.rotation.set(this.pitch, this.yaw, 0);
    } else {
      const c = this.car;
      let thr = 0, st = 0;
      if (this.enabled) {
        if (this.k('KeyW', 'ArrowUp')) thr += 1; if (this.k('KeyS', 'ArrowDown')) thr -= 1;
        if (this.k('KeyA', 'ArrowLeft')) st += 1; if (this.k('KeyD', 'ArrowRight')) st -= 1;
        thr -= this.touch.mz; st -= this.touch.mx;
      }
      const boost = this.k('ShiftLeft', 'ShiftRight') ? 1.6 : 1;
      const max = 24 * boost;
      if (thr > 0) c.v += (c.v < 0 ? 22 : 10 * boost) * thr * dt;
      else if (thr < 0) c.v += (c.v > 0 ? 22 : 7) * thr * dt;
      else c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 4 * dt);
      if (this.k('Space')) c.v -= Math.sign(c.v) * Math.min(Math.abs(c.v), 30 * dt);
      c.v = THREE.MathUtils.clamp(c.v, -8, max);
      c.steer += (st * 0.55 - c.steer) * Math.min(1, dt * 6);
      c.h += (c.v / 2.8) * Math.tan(c.steer) * dt * (1 / (1 + Math.abs(c.v) / 30));
      const nx = c.x + Math.sin(c.h) * c.v * dt, nz = c.z + Math.cos(c.h) * c.v * dt;
      const r = collide(nx, nz, 2.0);
      if (r.hit) c.v *= -0.25;
      c.x = r.x; c.z = r.z;
      carMesh.position.set(c.x, 0, c.z); carMesh.rotation.y = c.h;
      for (const w of carMesh.userData.wheels) w.rotation.x += c.v * dt / 0.38;
      this.pos.set(c.x, 1.7, c.z); this.yaw = c.h + Math.PI;
      // chase camera
      const ang = c.h + (this.camOrbit || 0);
      if (!this.keys.size && !this.drag && !this.locked) this.camOrbit = (this.camOrbit || 0) * (1 - Math.min(1, dt * 1.5));
      const want = new THREE.Vector3(c.x - Math.sin(ang) * 10, 4.6, c.z - Math.cos(ang) * 10);
      if (!this.camPos.lengthSq()) this.camPos.copy(want);
      this.camPos.lerp(want, Math.min(1, dt * 5));
      cam.position.copy(this.camPos);
      cam.lookAt(c.x + Math.sin(c.h) * 4, 1.4, c.z + Math.cos(c.h) * 4);
    }
  }
}
