import { gsap } from 'gsap';
import * as THREE from 'three';
const _c = new THREE.Color();
export const tweenColor = (col, hex, d, tl, at = 0) => { _c.set(hex); tl.to(col, { r: _c.r, g: _c.g, b: _c.b, duration: d, ease: 'power2.inOut' }, at); };

/** Timeline reversible del reloj: borde, anillo de energía, expansión, botones radiales y etiquetas escalonadas. */
export function createMenuTimeline(m) {
  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power3.out' } });
  tl.to(m.border.material, { opacity: 1, duration: .25 }, 0)
    .to(m.panel.scale, { x: 1, y: 1, z: 1, duration: .5 }, 0)
    .fromTo(m.energy.scale, { x: .5, y: .5, z: .5 }, { x: 1.2, y: 1.2, z: 1.2, duration: .55, ease: 'expo.out' }, 0)
    .fromTo(m.energy.material, { opacity: .9 }, { opacity: 0, duration: .5 }, .1)
    .to(m.health.scale, { x: 1, y: 1, z: 1, duration: .4, ease: 'back.out(2)' }, .25);
  m.buttons.forEach((b, i) => {
    const at = .15 + i * .06;
    tl.to(b.group.position, { x: b.target.x, y: b.target.y, duration: .45, ease: 'back.out(1.7)' }, at)
      .to(b.group.scale, { x: 1, y: 1, z: 1, duration: .35 }, at)
      .to(b.icon.material, { opacity: 1, duration: .3 }, at + .15);
  });
  return tl;
}
export function pressAnim(b) {
  gsap.timeline().to(b.group.scale, { x: .8, y: .8, z: .8, duration: .08 })
    .to(b.group.scale, { x: 1, y: 1, z: 1, duration: .35, ease: 'elastic.out(1,.5)' });
}
/** Transición ARI: pulso radial, viñeta, niebla, fondo, acentos de mesa/guantes/pilares y lluvia. */
export function playTransition(c, th) {
  const tl = gsap.timeline();
  c.pulse.visible = true; c.pulse.material.color.set(th.accent);
  tl.fromTo(c.pulse.scale, { x: .1, y: .1, z: .1 }, { x: 16, y: 16, z: 16, duration: 1.6, ease: 'power2.out' }, 0)
    .fromTo(c.pulse.material, { opacity: .9 }, { opacity: 0, duration: 1.6, onComplete: () => (c.pulse.visible = false) }, 0);
  tweenColor(c.scene.background, th.bg, 1.2, tl); tweenColor(c.scene.fog.color, th.bg, 1.2, tl);
  tl.to(c.scene.fog, { density: th.fog, duration: 1.2 }, 0);
  c.tint.forEach(m => tweenColor(m.color, th.accent, .9, tl, .15));
  c.lights.forEach(l => tweenColor(l.color, th.accent, .9, tl, .15));
  tl.to(c.rain.material, { opacity: .75 * th.rain, duration: 1 }, .2)
    .fromTo(c.rain.userData, { boost: 5 }, { boost: 1, duration: 2 }, 0);
  document.documentElement.style.setProperty('--accent', '#' + new THREE.Color(th.accent).getHexString());
  const v = document.getElementById('vignette'); v.classList.remove('flash'); void v.offsetWidth; v.classList.add('flash');
  return tl;
}
