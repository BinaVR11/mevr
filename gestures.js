import * as THREE from 'three';
const TIPS = [9, 14, 19, 24];
export class Gestures {
  constructor() { this.s = { left: this.#n(), right: this.#n() }; this.cb = { pinchstart: [], pinchend: [] }; }
  #n() { return { pinch: false, dist: 1, open: 1, fist: false, contact: [false, false, false, false] }; }
  on(t, f) { this.cb[t].push(f); }
  #emit(t, side) { this.cb[t].forEach(f => f(side)); }
  update(side, h) {
    const s = this.s[side];
    if (!h.valid) { if (s.pinch) { s.pinch = false; this.#emit('pinchend', side); } return s; }
    const p = h.positions;
    s.dist = p[4].distanceTo(p[9]);
    const was = s.pinch; s.pinch = was ? s.dist < .035 : s.dist < .022;
    s.open = Math.min(1, TIPS.reduce((a, i) => a + p[i].distanceTo(p[0]), 0) / 4 / .17);
    s.fist = s.open < .55;
    s.contact = TIPS.map(i => p[4].distanceTo(p[i]) < .02);
    if (s.pinch !== was) this.#emit(s.pinch ? 'pinchstart' : 'pinchend', side);
    return s;
  }
}
