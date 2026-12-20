import * as THREE from 'three';
import { OPTIONS } from './wrist-menu.js';
import { pressAnim } from './animations.js';
const w = new THREE.Vector3(), d = new THREE.Vector3(), n = new THREE.Vector3(), head = new THREE.Vector3();
let ac;
export const blip = (f = 660, ms = 70, v = .04) => { try { ac ||= new AudioContext(); const o = ac.createOscillator(), g = ac.createGain();
  o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(v, ac.currentTime); g.gain.exponentialRampToValueAtTime(1e-4, ac.currentTime + ms / 1000);
  o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + ms / 1000); } catch (e) {} };

/** Hover por proximidad (o rayo), pulsación por pinch, apertura automática con palma hacia la cabeza. */
export class Interactions {
  constructor({ menu, hands, gestures, actions, say, getHead }) {
    Object.assign(this, { menu, hands, actions, say, getHead }); this.hover = -1; this.ray = false; this.palmT = 0; this.auto = false;
    gestures.on('pinchstart', s => s === 'right' && this.#pinch());
  }
  feedback(i = 0) { this.hands.haptic('right', .6, 40); blip(520 + i * 70); }
  select(i) { const o = OPTIONS[i]; pressAnim(this.menu.buttons[i]); this.feedback(i); this.say(`${o.label} seleccionado`); this.actions[o.id]?.(); }
  #pinch() {
    if (this.hover >= 0) return this.select(this.hover);
    this.menu.panelCenter(w);
    if (this.hands.right.valid && this.hands.right.positions[9].distanceTo(w) < .06) { this.menu.toggle(); this.feedback(); this.say(this.menu.isOpen ? 'Reloj abierto' : 'Reloj cerrado'); }
  }
  update(dt) {
    const { menu, hands: { left: L, right: R } } = this; this.hover = -1;
    if (L.valid && R.valid && menu.openAmt > .6) {
      const tip = R.positions[9]; d.copy(tip).sub(R.positions[8]).normalize(); let best = this.ray ? .03 : .04;
      menu.buttons.forEach((_, i) => { menu.buttonPos(i, w);
        let dist; if (this.ray) { const t = w.clone().sub(tip).dot(d); dist = t < 0 ? 9 : tip.clone().addScaledVector(d, t).distanceTo(w); } else dist = tip.distanceTo(w);
        if (dist < best) { best = dist; this.hover = i; } });
    }
    menu.setHover(this.hover);
    if (L.valid && L.mode !== 'sim') {
      n.set(0, -1, 0).applyQuaternion(L.wristQuat); head.copy(this.getHead()).sub(L.wristPos).normalize();
      this.palmT = THREE.MathUtils.clamp(this.palmT + (n.dot(head) > .6 ? dt : -dt * 2), 0, 1);
      if (this.palmT > .5 && !menu.isOpen) { menu.open(); this.auto = true; } else if (this.palmT <= 0 && menu.isOpen && this.auto) { menu.close(); this.auto = false; }
    }
  }
}
