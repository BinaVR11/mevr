import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { HandsInput, synth, makeHand } from './hands.js';
import { Gloves } from './gloves.js';
import { WristMenu } from './wrist-menu.js';
import { Gestures } from './gestures.js';
import { Interactions, blip } from './interactions.js';
import { playTransition } from './animations.js';
import { gsap } from 'gsap';

const $ = id => document.getElementById(id), logs = [];
const log = m => { logs.unshift(`${new Date().toLocaleTimeString()} ${m}`); logs.length = Math.min(logs.length, 6); };
const say = m => ($('status').textContent = m);
window.addEventListener('error', e => log('error: ' + e.message));
window.addEventListener('unhandledrejection', e => log('promesa: ' + (e.reason?.message || e.reason)));

export const THEMES = {
  noir: { name: 'Noir Rain', bg: 0x04070b, accent: 0x2de2ff, fog: .045, rain: 1 },
  cyber: { name: 'Cyber Grid', bg: 0x0b0418, accent: 0xff3df0, fog: .03, rain: .35 },
  solar: { name: 'Solar Lab', bg: 0x120a03, accent: 0xffb02e, fog: .025, rain: 0 },
  jade: { name: 'Jade Sanctum', bg: 0x03120d, accent: 0x3dffb0, fog: .035, rain: .15 } };
const keys = Object.keys(THEMES); let themeI = 0; const T0 = THEMES.noir;

// ── Renderer / escena ─────────────────────────────────────────────
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(innerWidth, innerHeight);
renderer.xr.enabled = true; renderer.xr.setReferenceSpaceType('local-floor'); renderer.xr.setFoveation(1);
document.body.prepend(renderer.domElement);
document.body.appendChild(VRButton.createButton(renderer, { optionalFeatures: ['local-floor', 'bounded-floor', 'hand-tracking'] }));
const scene = new THREE.Scene(); scene.background = new THREE.Color(T0.bg); scene.fog = new THREE.FogExp2(T0.bg, T0.fog);
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, .02, 60); camera.position.set(0, 1.5, .55);
const controls = new OrbitControls(camera, renderer.domElement); controls.target.set(0, .9, -.45); controls.enablePan = false;
controls.minDistance = .4; controls.maxDistance = 3; controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: null };
const tint = [], mk = (c, o = {}) => { const m = new THREE.MeshBasicMaterial({ color: T0.accent, transparent: true, depthWrite: false, ...o }); c && tint.push(m); return m; };

// ── Mesa holográfica ARI ──────────────────────────────────────────
let tH = +(localStorage.getItem('ari.h') || .78), tZ = +(localStorage.getItem('ari.z') || -.55);
const table = new THREE.Group(), flat = new THREE.Group(); flat.rotation.x = -Math.PI / 2; flat.position.y = .021; table.add(flat); scene.add(table);
const place = () => { table.position.set(0, tH, tZ); try { localStorage.setItem('ari.h', tH); localStorage.setItem('ari.z', tZ); } catch (e) {} };
place();
table.add(new THREE.Mesh(new THREE.CylinderGeometry(.75, .75, .04, 64), new THREE.MeshPhysicalMaterial({ color: 0x07131c, metalness: .6, roughness: .12, transparent: true, opacity: .74 })));
const ped = new THREE.Mesh(new THREE.CylinderGeometry(.12, .3, 1, 24), new THREE.MeshStandardMaterial({ color: 0x0a0f16, metalness: .9, roughness: .4 })); ped.position.y = -.52; table.add(ped);
const edge = new THREE.Mesh(new THREE.TorusGeometry(.75, .006, 8, 96), mk(true, { opacity: 1 })); edge.rotation.x = Math.PI / 2; edge.position.y = .02; table.add(edge);
[.25, .45].forEach(r => flat.add(new THREE.Mesh(new THREE.RingGeometry(r, r + .005, 64), mk(true, { opacity: .6 }))));
const scan = new THREE.Mesh(new THREE.RingGeometry(.2, .212, 64), mk(true, { opacity: .5 })); flat.add(scan);
gsap.fromTo(scan.scale, { x: 1, y: 1 }, { x: 3.5, y: 3.5, duration: 3, repeat: -1, ease: 'none' });
gsap.fromTo(scan.material, { opacity: .6 }, { opacity: 0, duration: 3, repeat: -1, ease: 'power1.in' });
const pyl = new THREE.CylinderGeometry(.012, .025, .22, 8), emit = new THREE.SphereGeometry(.02, 10, 8), pm = new THREE.MeshStandardMaterial({ color: 0x0d141c, metalness: .9, roughness: .3 }), em = mk(true, { opacity: 1 });
for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2, g = new THREE.Group(); g.position.set(Math.cos(a) * .82, .1, Math.sin(a) * .82);
  const e = new THREE.Mesh(emit, em); e.position.set(0, .13, 0); g.add(new THREE.Mesh(pyl, pm), e); table.add(g); }

// ── Entorno: suelo, grilla, pilares, luces, lluvia ────────────────
const floor = new THREE.Mesh(new THREE.CircleGeometry(14, 64), new THREE.MeshStandardMaterial({ color: 0x06090d, metalness: .85, roughness: .22 })); floor.rotation.x = -Math.PI / 2; scene.add(floor);
const gm = new THREE.LineBasicMaterial({ color: T0.accent, vertexColors: true, transparent: true, opacity: .35, depthWrite: false }); tint.push(gm); const grid = new THREE.GridHelper(28, 56, 0xffffff, 0xffffff); grid.material = gm; grid.position.y = .002; scene.add(grid);
const pc = 24, pil = new THREE.InstancedMesh(new THREE.BoxGeometry(.3, 1, .3), pm, pc), strip = new THREE.InstancedMesh(new THREE.BoxGeometry(.04, 1, .04), mk(true, { opacity: 1 }), pc), M = new THREE.Matrix4();
for (let i = 0; i < pc; i++) { const a = i / pc * Math.PI * 2, h = 3 + Math.random() * 5, x = Math.cos(a) * 9, z = Math.sin(a) * 9;
  pil.setMatrixAt(i, M.compose(new THREE.Vector3(x, h / 2, z), new THREE.Quaternion(), new THREE.Vector3(1, h, 1)));
  strip.setMatrixAt(i, M.compose(new THREE.Vector3(x * .985, h / 2, z * .985), new THREE.Quaternion(), new THREE.Vector3(1, h, 1))); }
scene.add(pil, strip);
const lights = [new THREE.PointLight(T0.accent, 1.6, 6), new THREE.DirectionalLight(T0.accent, .6)]; lights[0].position.set(0, 2, tZ); lights[1].position.set(2, 4, 2);
scene.add(...lights, new THREE.HemisphereLight(0x6f8aa8, 0x05070a, .5));
const RN = 1800, rp = new Float32Array(RN * 3); for (let i = 0; i < RN; i++) rp.set([(Math.random() - .5) * 20, Math.random() * 10, (Math.random() - .5) * 20], i * 3);
const rainMat = new THREE.PointsMaterial({ color: T0.accent, size: .03, transparent: true, opacity: .75, depthWrite: false }); tint.push(rainMat);
const rain = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rp, 3)), rainMat); rain.userData.boost = 1; rain.frustumCulled = false; scene.add(rain);
const pulse = new THREE.Mesh(new THREE.RingGeometry(.97, 1, 96), mk(true, { opacity: 0, side: THREE.DoubleSide })); pulse.rotation.x = -Math.PI / 2; pulse.position.y = .03; pulse.visible = false; scene.add(pulse);

// ── Sistemas ──────────────────────────────────────────────────────
const hands = new HandsInput(renderer, scene, log), gestures = new Gestures(), gloves = new Gloves(scene, T0.accent, log), menu = new WristMenu(scene, T0.accent);
tint.push(gloves.led, ...menu.tint);
const spawned = [], objGeo = new THREE.IcosahedronGeometry(.05, 1), objMat = mk(true, { opacity: .85, wireframe: true });
const setTheme = i => { themeI = (i + keys.length) % keys.length; const th = THEMES[keys[themeI]]; playTransition({ scene, tint, lights, rain, pulse }, th); hands.haptic('right', .5, 60); blip(300, 220); say(`Entorno: ${th.name}`); };
const actions = {
  inicio: () => { menu.close(); tH = .78; tZ = -.55; place(); },
  nav: () => setTheme(themeI + 1),
  apps: () => $('dbgToggle').click(),
  objetos: () => { const o = new THREE.Mesh(objGeo, objMat); o.position.set((Math.random() - .5) * .6, tH + .2, tZ + (Math.random() - .5) * .6); scene.add(o); spawned.push(o);
    gsap.from(o.scale, { x: 0, y: 0, z: 0, duration: .6, ease: 'back.out(2)' }); gsap.to(o.rotation, { y: 6.28, duration: 8, repeat: -1, ease: 'none' });
    if (spawned.length > 6) { const old = spawned.shift(); gsap.killTweensOf(old.rotation); old.removeFromParent(); } },
  herr: () => { inter.ray = !inter.ray; say(`Rayo selector: ${inter.ray ? 'activado' : 'desactivado'}`); },
  config: () => { tH = tH >= .98 ? .68 : tH + .05; place(); say(`Altura de mesa: ${tH.toFixed(2)} m`); } };
const inter = new Interactions({ menu, hands, gestures, actions, say, getHead: () => { const c = renderer.xr.isPresenting ? renderer.xr.getCamera() : camera; return c.getWorldPosition(new THREE.Vector3()); } });

// ── Modo escritorio ───────────────────────────────────────────────
const sim = { pose: 'point', pinch: false, mouse: new THREE.Vector2() }, rc = new THREE.Raycaster(), qL = new THREE.Quaternion().setFromEuler(new THREE.Euler(1.2, 0, -.25)), qR = new THREE.Quaternion(), tgt = new THREE.Vector3(), cp = new THREE.Vector3();
addEventListener('pointermove', e => sim.mouse.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1));
addEventListener('keydown', e => { const k = e.key.toLowerCase();
  if (k === ' ') { sim.pinch = true; e.preventDefault(); } else if (k === 'm') menu.toggle(); else if (k === 't') setTheme(themeI + 1);
  else if (k === 'f') sim.pose = { point: 'open', open: 'fist', fist: 'point' }[sim.pose]; else if (k === 'r') actions.herr(); else if (k === 'd') $('dbgToggle').click();
  else if (k === '[') { tH -= .02; place(); } else if (k === ']') { tH += .02; place(); } else if (k === ',') { tZ += .03; place(); } else if (k === '.') { tZ -= .03; place(); } });
addEventListener('keyup', e => e.key === ' ' && (sim.pinch = false));
function desktop() {
  synth(hands.left, 'left', new THREE.Vector3(-.28, .95, -.3), qL, { indexCurl: .1, curl: .15, pinch: 0 });
  const p = sim.pinch ? 1 : 0, pose = { point: { indexCurl: p ? .35 : 0, curl: .95, pinch: p }, open: { indexCurl: .05, curl: .05, pinch: p }, fist: { indexCurl: 1, curl: 1, pinch: 0 } }[sim.pose];
  menu.panelCenter(cp); rc.setFromCamera(sim.mouse, camera); tgt.copy(rc.ray.origin).addScaledVector(rc.ray.direction, camera.position.distanceTo(cp));
  synth(hands.right, 'right', null, qR, pose, tgt);
}

// ── Bucle principal con aislamiento de errores ────────────────────
let last = 0, fps = 60, hudT = 0; const tmp = new THREE.Vector3();
renderer.setAnimationLoop((t, frame) => {
  const dt = Math.min((t - last) / 1000 || .016, .1); last = t; fps += (1 / Math.max(dt, .001) - fps) * .05;
  try {
    const xr = renderer.xr.isPresenting;
    if (xr) { if (renderer.xr.getReferenceSpace()) hands.update(); } else { desktop(); controls.update(); }
    ['left', 'right'].forEach(s => { gestures.update(s, hands[s]); gloves.update(s, hands[s]); });
    menu.update(hands.left, xr ? renderer.xr.getCamera() : camera, t / 1000); inter.update(dt);
    const a = rain.geometry.attributes.position, sp = 7 * rain.userData.boost * dt, tips = [hands.left, hands.right].filter(h => h.valid).map(h => h.positions[9]);
    for (let i = 0; i < RN; i++) { let y = a.getY(i) - sp; if (y < 0) y += 10;
      for (const tp of tips) { const dx = a.getX(i) - tp.x, dz = a.getZ(i) - tp.z; if (dx * dx + dz * dz < .04 && Math.abs(y - tp.y) < .2) a.setX(i, a.getX(i) + dx * .12); }
      a.setY(i, y); }
    a.needsUpdate = true; lights[0].position.z = tZ;
    if (t - hudT > 250) { hudT = t; const s = renderer.xr.getSession?.();
      $('dbg').textContent = `FPS ${fps.toFixed(0)}\nManos: ${hands.status()}\nSesión: ${xr ? 'XR' : 'escritorio'}\nRefSpace: ${xr ? (renderer.xr.getReferenceSpace() ? (s?.enabledFeatures?.includes('local-floor') ? 'local-floor' : 'local') : 'pendiente') : 'n/a'}\nMesa: h ${tH.toFixed(2)} z ${tZ.toFixed(2)}\n${logs.join('\n')}`; }
  } catch (e) { log('frame: ' + e.message); }
  try { renderer.render(scene, camera); } catch (e) { log('render: ' + e.message); }
});

// ── Ciclo de vida ─────────────────────────────────────────────────
renderer.xr.addEventListener('sessionstart', () => { const s = renderer.xr.getSession(); log('sessionstart'); say('Sesión XR iniciada');
  s.addEventListener('inputsourceschange', e => log(`inputsourceschange +${e.added.length} -${e.removed.length}`)); });
renderer.xr.addEventListener('sessionend', () => { log('sessionend'); hands.left.valid = hands.right.valid = false; });
$('dbgToggle').addEventListener('click', () => { const h = $('dbg').classList.toggle('hidden'); $('dbgToggle').setAttribute('aria-expanded', !h); });
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); renderer.setSize(innerWidth, innerHeight); });
addEventListener('pointerdown', () => blip(1, 1, 0), { once: true });
addEventListener('beforeunload', () => { renderer.dispose(); [objGeo, ...tint].forEach(x => x.dispose?.()); });
