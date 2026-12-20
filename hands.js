import * as THREE from 'three';
const F = ['index-finger','middle-finger','ring-finger','pinky-finger'];
export const JOINTS = ['wrist','thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip',
  ...F.flatMap(f => [`${f}-metacarpal`,`${f}-phalanx-proximal`,`${f}-phalanx-intermediate`,`${f}-phalanx-distal`,`${f}-tip`])];
const FD = [[.03,.078,.042,.024,.02],[.01,.08,.047,.028,.02],[-.01,.074,.043,.026,.019],[-.03,.065,.032,.019,.017]];
const _d = new THREE.Vector3(), _t = new THREE.Vector3();
export const makeHand = () => ({ positions: Array.from({length:25}, () => new THREE.Vector3()),
  wristPos: new THREE.Vector3(), wristQuat: new THREE.Quaternion(), mode: 'none', valid: false });

/** Mano sintética de 25 articulaciones (escritorio y fallback de mandos).
 *  Espacio local: dedos hacia -Z, dorso +Y. p = {indexCurl, curl, pinch, mode}. */
export function synth(o, side, pos, quat, p, tipTarget) {
  const s = side === 'left' ? 1 : -1, P = o.positions;
  FD.forEach((d, k) => {
    const b = 5 + k * 5, x = s * d[0], c = k === 0 ? p.indexCurl : p.curl;
    const a1 = c * 1.1, a2 = a1 + c * 1.2, a3 = a2 + c * .6;
    P[b].set(x, 0, -.02); P[b+1].set(x, 0, -.02 - d[1]);
    [[2,a1,d[2]],[3,a2,d[3]],[4,a3,d[4]]].forEach(([i,a,l]) => {
      _d.set(0, -Math.sin(a), -Math.cos(a));
      P[b+i].copy(P[b+i-1]).addScaledVector(_d, l);
    });
  });
  const d1 = new THREE.Vector3(s * .5, -.2, -.84).normalize();
  P[1].set(s * .025, -.004, -.02);
  P[2].copy(P[1]).addScaledVector(d1, .045); P[3].copy(P[2]).addScaledVector(d1, .032); P[4].copy(P[3]).addScaledVector(d1, .027);
  _t.lerpVectors(P[7], P[9], p.pinch);
  const w = Math.max(p.pinch, p.curl * .6);
  P[4].lerp(_t, w); P[3].lerp(_t, w * .55); P[2].lerp(_t, w * .2);
  P[0].set(0, 0, 0);
  P.forEach(v => v.applyQuaternion(quat));
  const delta = tipTarget ? _t.copy(tipTarget).sub(P[9]) : pos;
  P.forEach(v => v.add(delta));
  o.wristPos.copy(P[0]); o.wristQuat.copy(quat); o.valid = true; o.mode = p.mode || 'sim';
}

export class HandsInput {
  constructor(renderer, scene, log) {
    this.r = renderer; this.log = log; this.left = makeHand(); this.right = makeHand(); this.srcs = [null, null];
    this.xr = [0, 1].map(i => {
      const o = { hand: renderer.xr.getHand(i), grip: renderer.xr.getControllerGrip(i), ray: renderer.xr.getController(i) };
      scene.add(o.hand, o.grip, o.ray);
      o.ray.addEventListener('connected', e => { this.srcs[i] = e.data; log(`input ${i}: ${e.data.handedness} ${e.data.hand ? 'hand' : 'controller'}`); });
      o.ray.addEventListener('disconnected', () => { this.srcs[i] = null; log(`input ${i} desconectado`); });
      return o;
    });
    this._p = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3();
  }
  update() {
    this.left.valid = this.right.valid = false;
    this.srcs.forEach((src, i) => {
      if (!src || src.handedness === 'none') return;
      const o = src.handedness === 'left' ? this.left : this.right, x = this.xr[i];
      const j = x.hand.joints;
      if (src.hand && j.wrist && j.wrist.jointRadius !== undefined) {
        JOINTS.forEach((n, k) => j[n] && j[n].getWorldPosition(o.positions[k]));
        j.wrist.getWorldQuaternion(o.wristQuat); o.wristPos.copy(o.positions[0]); o.valid = true; o.mode = 'hand';
      } else if (!src.hand && x.grip.visible) {
        x.grip.matrixWorld.decompose(this._p, this._q, this._s);
        const b = src.gamepad?.buttons || [], tr = b[0]?.value || 0, sq = b[1]?.value || 0;
        synth(o, src.handedness, this._p, this._q, { indexCurl: .15, curl: .6 + sq * .35, pinch: tr, mode: 'controller' });
      }
    });
  }
  haptic(side, intensity = .5, ms = 40) {
    this.srcs.forEach(s => { if (s?.handedness === side && s.gamepad) {
      try { s.gamepad.hapticActuators?.[0]?.pulse(intensity, ms) ?? s.gamepad.vibrationActuator?.playEffect('dual-rumble', { duration: ms, strongMagnitude: intensity, weakMagnitude: intensity }); } catch (e) {}
    }});
  }
  status() { return `izq:${this.left.valid ? this.left.mode : '-'} der:${this.right.valid ? this.right.mode : '-'}`; }
}
