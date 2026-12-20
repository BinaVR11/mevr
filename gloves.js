import * as THREE from 'three';
const CH = [[0,1,2,3,4],[5,6,7,8,9],[10,11,12,13,14],[15,16,17,18,19],[20,21,22,23,24]];
const EDGES = [...CH.flatMap(c => c.slice(1).map((v, i) => [c[i], v])), [0,5],[0,10],[0,15],[0,20],[1,5],[6,11],[11,16],[16,21]];
const PALM = [0, 1, 6, 11, 16, 21];
const Y = new THREE.Vector3(0, 1, 0), I = new THREE.Quaternion(), _m = new THREE.Matrix4(), _a = new THREE.Vector3(), _b = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _u = new THREE.Vector3(), _p = new THREE.Vector3();
const RX = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2);

/** Guantes procedurales PBR: geometrías y materiales compartidos entre ambas manos (instancing). */
export class Gloves {
  constructor(scene, accent, log) {
    this.log = log; this.extra = new THREE.Group(); scene.add(this.extra);
    this.metal = new THREE.MeshStandardMaterial({ color: 0x10151c, metalness: .92, roughness: .32, envMapIntensity: .7 });
    this.led = new THREE.MeshBasicMaterial({ color: accent });
    this.palmMat = new THREE.MeshStandardMaterial({ color: 0x0b0f15, metalness: .9, roughness: .4, side: THREE.DoubleSide });
    const sph = new THREE.SphereGeometry(.011, 12, 10), ledS = new THREE.SphereGeometry(.0055, 8, 6);
    const bone = new THREE.CylinderGeometry(.008, .008, 1, 10), ledB = new THREE.CylinderGeometry(.0028, .0028, 1, 6);
    const cuff = new THREE.CylinderGeometry(.036, .034, .05, 20, 1, true);
    this.led.userData.t = true;
    this.left = this.#hand(scene, sph, ledS, bone, ledB, cuff); this.right = this.#hand(scene, sph, ledS, bone, ledB, cuff);
    this.tryLoad('assets/gloves.glb');
  }
  #hand(scene, sph, ledS, bone, ledB, cuff) {
    const g = new THREE.Group(), n = EDGES.length;
    const mk = (geo, mat, c) => { const m = new THREE.InstancedMesh(geo, mat, c); m.frustumCulled = false; g.add(m); return m; };
    const h = { g, j: mk(sph, this.metal, 25), lj: mk(ledS, this.led, 25), b: mk(bone, this.metal, n), lb: mk(ledB, this.led, n),
      cuff: new THREE.Mesh(cuff, this.metal), palm: new THREE.Mesh(new THREE.BufferGeometry(), this.palmMat) };
    h.palm.geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(PALM.length * 3), 3));
    h.palm.geometry.setIndex([0,1,2,0,2,3,0,3,4,0,4,5]); h.palm.frustumCulled = false; h.cuff.frustumCulled = false;
    g.add(h.cuff, h.palm); g.visible = false; scene.add(g); return h;
  }
  update(side, d) {
    const h = this[side]; h.g.visible = d.valid; if (!d.valid) return;
    const P = d.positions; _u.set(0, 1, 0).applyQuaternion(d.wristQuat).multiplyScalar(.0085);
    for (let k = 0; k < 25; k++) {
      const sc = k === 0 ? 1.5 : k % 5 === 4 ? .8 : 1;
      h.j.setMatrixAt(k, _m.compose(P[k], I, _s.setScalar(sc)));
      h.lj.setMatrixAt(k, _m.compose(_p.copy(P[k]).add(_u), I, _s.setScalar(k % 5 === 4 || k % 5 === 2 ? 1 : .01)));
    }
    EDGES.forEach(([i, j], k) => {
      _a.copy(P[i]); _b.copy(P[j]).sub(_a); const len = _b.length() || 1e-4;
      _q.setFromUnitVectors(Y, _b.normalize()); _s.set(1, len, 1);
      h.b.setMatrixAt(k, _m.compose(_p.copy(_a).addScaledVector(_b, len / 2), _q, _s));
      h.lb.setMatrixAt(k, _m.compose(_p.add(_u), _q, _s));
    });
    ['j', 'lj', 'b', 'lb'].forEach(n => (h[n].instanceMatrix.needsUpdate = true));
    const pa = h.palm.geometry.attributes.position; PALM.forEach((i, k) => pa.setXYZ(k, P[i].x, P[i].y, P[i].z));
    pa.needsUpdate = true; h.palm.geometry.computeVertexNormals();
    _q.copy(d.wristQuat).multiply(RX); _p.set(0, 0, .03).applyQuaternion(d.wristQuat).add(d.wristPos);
    h.cuff.position.copy(_p); h.cuff.quaternion.copy(_q);
  }
  async tryLoad(url) {
    try {
      const { GLTFLoader } = await import('three/addons/loaders/GLTFLoader.js');
      const g = await Promise.race([new GLTFLoader().loadAsync(url), new Promise((_, r) => setTimeout(() => r(new Error('timeout')), 4000))]);
      this.extra.add(g.scene); this.log('GLB cargado');
    } catch (e) { this.log('GLB no disponible, se usa malla procedural'); }
  }
}
