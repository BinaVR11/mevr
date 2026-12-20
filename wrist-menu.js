import * as THREE from 'three';
import { createMenuTimeline } from './animations.js';
export const OPTIONS = [
  { id: 'inicio', label: 'Inicio', glyph: '⌂' }, { id: 'nav', label: 'Navegación', glyph: '◎' },
  { id: 'apps', label: 'Aplicaciones', glyph: '▦' }, { id: 'objetos', label: 'Objetos virtuales', glyph: '◇' },
  { id: 'herr', label: 'Herramientas', glyph: '✦' }, { id: 'config', label: 'Configuración', glyph: '⚙' }];
const cv = (w, h, fn) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); fn(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return { t, x, w, h }; };
const ui = m => (m.depthWrite = false, m.transparent = true, m);
const RX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2);
const _a = new THREE.Quaternion(), _b = new THREE.Quaternion(), _p = new THREE.Vector3(), _c = new THREE.Vector3(), _mt = new THREE.Matrix4(), _up = new THREE.Vector3(0, 1, 0);

export class WristMenu {
  constructor(scene, accent) {
    this.anchor = new THREE.Group(); this.panel = new THREE.Group(); this.anchor.add(this.panel); scene.add(this.anchor);
    this.panel.scale.setScalar(.55); this.buttons = []; this.tint = []; this.isOpen = false; this.sec = -1;
    const tm = (geo, o = {}) => { const m = new THREE.Mesh(geo, ui(new THREE.MeshBasicMaterial({ color: accent, ...o }))); m.renderOrder = 10; return m; };
    const face = tm(new THREE.CircleGeometry(.052, 48), { color: 0x05090f, opacity: .75 });
    this.border = tm(new THREE.RingGeometry(.05, .055, 64), { opacity: .6 });
    this.energy = tm(new THREE.RingGeometry(.098, .102, 64), { opacity: 0 });
    this.tint.push(this.border.material, this.energy.material);
    this.time = cv(256, 96, () => {}); this.timeMesh = tm(new THREE.PlaneGeometry(.07, .0263), { map: this.time.t, color: 0xffffff }); this.timeMesh.position.set(0, .016, .001);
    this.health = new THREE.Group(); this.health.scale.setScalar(.01); this.health.position.set(0, -.02, .002);
    const s = new THREE.Shape(); s.moveTo(0, -.5); s.bezierCurveTo(-.9, .1, -.5, .8, 0, .35); s.bezierCurveTo(.5, .8, .9, .1, 0, -.5);
    this.heart = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: .25, bevelEnabled: true, bevelSize: .05, bevelThickness: .05, bevelSegments: 2 }),
      new THREE.MeshStandardMaterial({ color: 0xff2a4a, emissive: 0xff1a3c, emissiveIntensity: .8, roughness: .4 }));
    this.heart.scale.setScalar(.016); this.heart.position.set(-.02, 0, 0);
    const lab = cv(192, 64, (x, w, h) => { x.fillStyle = '#e8fbff'; x.font = '600 38px Sora, system-ui'; x.textBaseline = 'middle'; x.fillText('Salud', 8, h / 2); });
    const labM = tm(new THREE.PlaneGeometry(.036, .012), { map: lab.t, color: 0xffffff }); labM.position.set(.014, 0, 0);
    this.health.add(this.heart, labM);
    this.panel.add(face, this.border, this.energy, this.timeMesh, this.health);
    OPTIONS.forEach((o, i) => {
      const g = new THREE.Group(), a = i * Math.PI / 3, target = new THREE.Vector3(Math.sin(a) * .082, Math.cos(a) * .082, .003);
      const discMat = ui(new THREE.MeshBasicMaterial({ color: 0x07121a, opacity: .85 }));
      const disc = new THREE.Mesh(new THREE.CircleGeometry(.03, 32), discMat), ring = tm(new THREE.RingGeometry(.029, .032, 32), { opacity: .9 });
      const lines = o.label.length > 12 ? o.label.split(' ') : [o.label];
      const ic = cv(128, 160, (x, w) => { x.textAlign = 'center'; x.fillStyle = '#fff'; x.font = '56px Sora, system-ui'; x.fillText(o.glyph, w / 2, 68);
        x.font = '600 17px Sora, system-ui'; lines.forEach((l, k) => x.fillText(l, w / 2, 108 + k * 20)); });
      const icon = tm(new THREE.PlaneGeometry(.06, .075), { map: ic.t, color: 0xffffff, opacity: 0 }); icon.position.z = .001;
      [disc, ring, icon].forEach(m => (m.renderOrder = 10)); this.tint.push(ring.material);
      g.add(disc, ring, icon); g.scale.setScalar(.01); this.panel.add(g);
      this.buttons.push({ ...o, group: g, target, discMat, icon, hover: 0 });
    });
    this.tl = createMenuTimeline(this);
  }
  get openAmt() { return this.tl.progress(); }
  open() { this.isOpen = true; this.tl.timeScale(1).play(); }
  close() { this.isOpen = false; this.tl.timeScale(1.4).reverse(); }
  toggle() { this.isOpen ? this.close() : this.open(); }
  buttonPos(i, out) { return this.buttons[i].group.getWorldPosition(out); }
  panelCenter(out) { return this.panel.getWorldPosition(out); }
  setHover(i) { this.buttons.forEach((b, k) => { const t = k === i ? 1 : 0; b.hover += (t - b.hover) * .3;
    b.discMat.color.setRGB(.03 + b.hover * .1, .07 + b.hover * .3, .1 + b.hover * .35); if (!b.group.userData.busy) b.group.scale.setScalar(this.openAmt > .9 ? 1 + b.hover * .22 : b.group.scale.x); }); }
  /** hand: datos de la muñeca izquierda; cam: cámara de la cabeza */
  update(hand, cam, t) {
    this.anchor.visible = hand.valid; if (!hand.valid) return;
    const o = this.openAmt; cam.getWorldPosition(_c);
    _p.set(0, 1, 0).applyQuaternion(hand.wristQuat);
    this.anchor.position.copy(hand.wristPos);
    const closedPos = _p.clone().multiplyScalar(.045);
    const openPos = new THREE.Vector3(0, .12, 0).addScaledVector(_c.clone().sub(hand.wristPos).normalize(), .05);
    this.panel.position.lerpVectors(closedPos, openPos, o);
    _a.copy(hand.wristQuat).multiply(RX);
    _mt.lookAt(_c, this.panel.position.clone().add(hand.wristPos), _up); _b.setFromRotationMatrix(_mt);
    this.panel.quaternion.copy(_a).slerp(_b, o);
    const sec = Math.floor(t);
    if (sec !== this.sec) { this.sec = sec; const d = new Date(), p2 = n => String(n).padStart(2, '0'), { x, w, h } = this.time;
      x.clearRect(0, 0, w, h); x.fillStyle = '#e8fbff'; x.font = '600 58px Sora, system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(`${p2(d.getHours())}:${p2(d.getMinutes())}:${p2(d.getSeconds())}`, w / 2, h / 2); this.time.t.needsUpdate = true; }
    this.heart.scale.setScalar(.016 * (1 + .14 * Math.pow(Math.max(0, Math.sin(t * 7.5)), 6)));
  }
}
