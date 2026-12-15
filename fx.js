// Sentiment site effects (three.js). Three scenes, each paused when off screen:
//  1. hero: a night highway behind the masthead, light trails streaming past
//  2. slaps: the window slaps floating as vinyl cards; tap one to pull it forward
//  3. magazine: the 12 pages on a turning ring; drag to spin, tap a page to open it
// Skipped for reduced motion or when WebGL is missing; the plain page stays as it is.
import * as THREE from 'three';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const gl = (() => { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; } })();
if (!gl) throw new Error('no webgl');
document.documentElement.classList.add('fx');

// one helper: a canvas that fills a host element, renders only while visible
function stage(host, { alpha = true, fov = 40, onFrame, onResize }) {
  const r = new THREE.WebGLRenderer({ antialias: true, alpha, powerPreference: 'low-power' });
  r.setPixelRatio(Math.min(devicePixelRatio, 1.5)); r.outputColorSpace = THREE.SRGBColorSpace;
  r.domElement.className = 'fx-canvas'; host.prepend(r.domElement);
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(fov, 1, 0.1, 400);
  const size = () => { const w = host.clientWidth, h = host.clientHeight; r.setSize(w, h, false); r.domElement.style.width = w + 'px'; r.domElement.style.height = h + 'px'; cam.aspect = w / Math.max(h, 1); cam.updateProjectionMatrix(); onResize?.(w, h); };
  new ResizeObserver(size).observe(host); size();
  const clock = new THREE.Clock(); let on = false;
  const loop = () => { const dt = Math.min(clock.getDelta(), 0.05); onFrame(dt, clock.elapsedTime); r.render(scene, cam); };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; clock.getDelta(); r.setAnimationLoop(on ? loop : null); }, { rootMargin: '80px' }).observe(host);
  if (reduce) { requestAnimationFrame(() => { onFrame(0, 0); r.render(scene, cam); }); }
  return { r, scene, cam, el: r.domElement };
}
const pointer = { x: 0, y: 0 };
addEventListener('pointermove', e => { pointer.x = e.clientX / innerWidth * 2 - 1; pointer.y = e.clientY / innerHeight * 2 - 1; }, { passive: true });
const TL = new THREE.TextureLoader();
const tex = src => { const t = TL.load(src); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };

// ───────────── 1. hero: night highway ─────────────
{
  const host = document.querySelector('header.mast');
  const { scene, cam } = stage(host, {
    fov: 55, onFrame(dt, t) {
      for (const L of lanes) {
        const a = L.mesh.instanceMatrix.array;
        for (let i = 0; i < L.n; i++) {
          L.z[i] += L.v[i] * dt * (reduce ? 0 : 1);
          if (L.dir > 0 && L.z[i] > 12) L.z[i] -= 260; if (L.dir < 0 && L.z[i] < -250) L.z[i] += 260;
          a[i * 16 + 14] = L.z[i];
        }
        L.mesh.instanceMatrix.needsUpdate = true;
      }
      for (const p of poles) { p.position.z += 26 * dt * (reduce ? 0 : 1); if (p.position.z > 10) p.position.z -= 240; }
      cam.position.x += (pointer.x * 1.6 - cam.position.x) * 0.04; cam.position.y += (3.1 - pointer.y * 0.8 - cam.position.y) * 0.04;
      cam.lookAt(0, 1.4, -60);
    }
  });
  scene.fog = new THREE.Fog(0x0C0D10, 20, 210); cam.position.set(0, 3.1, 8);
  // road: dark asphalt with dashed white lines and a red rumble edge
  const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
  g.fillStyle = '#121318'; g.fillRect(0, 0, 256, 512);
  g.fillStyle = '#F3F1EC'; for (let y = 0; y < 512; y += 128) { g.fillRect(84, y, 4, 64); g.fillRect(168, y, 4, 64); }
  g.fillStyle = '#D7261E'; for (let y = 0; y < 512; y += 32) { g.fillRect(2, y, 8, 16); g.fillRect(246, y + 16, 8, 16); }
  const rt = new THREE.CanvasTexture(c); rt.wrapT = THREE.RepeatWrapping; rt.repeat.set(1, 18); rt.colorSpace = THREE.SRGBColorSpace; rt.anisotropy = 8;
  const road = new THREE.Mesh(new THREE.PlaneGeometry(18, 260), new THREE.MeshBasicMaterial({ map: rt, transparent: true, opacity: 0.55 }));
  road.rotation.x = -Math.PI / 2; road.position.z = -120; scene.add(road);
  const scrollRoad = () => { rt.offset.y -= 0.0025; requestAnimationFrame(scrollRoad); }; if (!reduce) scrollRoad();
  // light trails: instanced thin glowing bars, red tail lights away, pearl head lights towards
  const lanes = [];
  const trail = (n, x0, x1, col, dir, speed) => {
    const m = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 1), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55, blending: THREE.AdditiveBlending, depthWrite: false }), n);
    const L = { mesh: m, n, z: [], v: [], dir };
    const M = new THREE.Matrix4();
    for (let i = 0; i < n; i++) {
      const len = 2 + Math.random() * 8, x = x0 + Math.random() * (x1 - x0), y = 0.35 + Math.random() * 0.5;
      L.z[i] = -250 + Math.random() * 260; L.v[i] = dir * speed * (0.7 + Math.random() * 0.6);
      M.makeScale(1, 1, len).setPosition(x, y, L.z[i]); m.setMatrixAt(i, M);
    }
    scene.add(m); lanes.push(L);
  };
  trail(70, -7.5, -1.5, 0xD7261E, -1, 30);   // our side, driving away: tail lights
  trail(70, 1.5, 7.5, 0xF3F1EC, 1, 46);      // the other side, coming at us: head lights
  trail(14, -8, 8, 0xFFD200, 1, 20);         // a few yellow fog lamps
  // street light poles with sodium glow
  const poles = []; const pm = new THREE.MeshBasicMaterial({ color: 0x2A2D34 }), lm = new THREE.MeshBasicMaterial({ color: 0xFFD27A });
  for (let i = 0; i < 12; i++) for (const s of [-1, 1]) {
    const p = new THREE.Group(); p.add(new THREE.Mesh(new THREE.BoxGeometry(0.15, 7, 0.15), pm)); p.children[0].position.y = 3.5;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(2, 0.1, 0.1), pm); arm.position.set(-s, 7, 0); p.add(arm);
    const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.08, 0.25), lm); lamp.position.set(-s * 1.8, 6.92, 0); p.add(lamp);
    p.position.set(s * 10.5, 0, -i * 20); scene.add(p); poles.push(p);
  }
}

// ───────────── 2. window slaps: floating vinyl cards ─────────────
{
  const sec = document.querySelector('#stickers .wrap'), grid = sec.querySelector('.slaps');
  const host = document.createElement('div'); host.className = 'fx-slaps'; host.setAttribute('aria-hidden', 'true');
  host.innerHTML = '<span class="fx-tip mono">TAP A SLAP</span>'; sec.insertBefore(host, grid);
  const imgs = [...grid.querySelectorAll('img')].map(i => i.getAttribute('src'));
  const cards = []; let pick = null;
  const { scene, cam, el } = stage(host, {
    fov: 35, onFrame(dt, t) {
      for (const k of cards) {
        const want = k === pick;
        k.f += ((want ? 1 : 0) - k.f) * Math.min(1, dt * 5);
        const bx = k.home.x + Math.sin(t * 0.3 + k.ph) * 0.25, by = k.home.y + Math.cos(t * 0.4 + k.ph) * 0.18;
        k.m.position.set(THREE.MathUtils.lerp(bx, 0, k.f), THREE.MathUtils.lerp(by, 0, k.f), THREE.MathUtils.lerp(k.home.z, 6.5, k.f));
        k.m.rotation.set(THREE.MathUtils.lerp(Math.sin(t * 0.5 + k.ph) * 0.25, pointer.y * 0.15, k.f), THREE.MathUtils.lerp(Math.cos(t * 0.35 + k.ph) * 0.5, pointer.x * 0.3, k.f), THREE.MathUtils.lerp(k.rz, 0, k.f));
      }
      scene.rotation.y += ((pointer.x * 0.12) - scene.rotation.y) * 0.05; scene.rotation.x += ((pointer.y * 0.06) - scene.rotation.x) * 0.05;
    }
  });
  cam.position.set(0, 0, 14);
  scene.add(new THREE.AmbientLight(0xffffff, 1.6)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(3, 4, 6); scene.add(dl);
  imgs.forEach((src, i) => {
    const geo = new THREE.PlaneGeometry(3.2, 3.2 * 0.3, 24, 1);
    // a slight vinyl curl
    const pa = geo.attributes.position; for (let j = 0; j < pa.count; j++) { const x = pa.getX(j); pa.setZ(j, -0.04 * x * x); } geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.32, metalness: 0.05, side: THREE.DoubleSide });
    TL.load(src, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mat.map = t; mat.needsUpdate = true; geo.scale(1, t.image.height / t.image.width / 0.3, 1); });
    const m = new THREE.Mesh(geo, mat);
    const col = i % 5, row = Math.floor(i / 5);
    const k = { m, home: new THREE.Vector3((col - 2) * 3.4 + (row % 2) * 1.2, 1.9 - row * 1.9, -Math.random() * 3), ph: Math.random() * 6, rz: (Math.random() - 0.5) * 0.3, f: 0 };
    m.userData.k = k; scene.add(m); cards.push(k);
  });
  const ray = new THREE.Raycaster(), v = new THREE.Vector2();
  el.addEventListener('click', e => {
    const b = el.getBoundingClientRect(); v.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height * 2 - 1));
    ray.setFromCamera(v, cam); const h = ray.intersectObjects(cards.map(k => k.m))[0];
    pick = h && h.object.userData.k !== pick ? h.object.userData.k : null;
  });
  el.addEventListener('pointermove', e => {
    const b = el.getBoundingClientRect(); v.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height * 2 - 1));
    ray.setFromCamera(v, cam); el.style.cursor = ray.intersectObjects(cards.map(k => k.m)).length ? 'pointer' : '';
  });
}

// ───────────── 3. magazine: page ring ─────────────
{
  const sec = document.querySelector('#magazine .wrap'), rail = sec.querySelector('#rail');
  const host = document.createElement('div'); host.className = 'fx-mag'; host.setAttribute('aria-hidden', 'true');
  host.innerHTML = '<span class="fx-tip mono">DRAG TO FLIP THROUGH · TAP A PAGE TO OPEN</span>'; sec.insertBefore(host, rail);
  const PG = [1, 2, 3, 4, 6, 7, 8, 10, 11, 12], N = PG.length, R = 6.2, pages = []; let rot = 0, vel = reduce ? 0 : 0.12, drag = null, moved = 0;
  const { scene, cam, el } = stage(host, {
    fov: 32, onFrame(dt) {
      if (!drag) { rot += vel * dt; vel += ((reduce ? 0 : 0.12) - vel) * Math.min(1, dt * 0.8); }
      ring.rotation.y = rot;
      for (const p of pages) { const w = p.getWorldPosition(new THREE.Vector3()); p.material.opacity = THREE.MathUtils.clamp((w.z + R) / (2 * R) * 1.1, 0.18, 1); }
      cam.position.x += (pointer.x * 0.8 - cam.position.x) * 0.05; cam.lookAt(0, 0, 0);
    }
  });
  cam.position.set(0, 1.4, 17.5);
  const ring = new THREE.Group(); scene.add(ring);
  for (let i = 0; i < N; i++) {
    const n = String(PG[i]).padStart(2, '0');
    const m = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6 * 1273 / 900), new THREE.MeshBasicMaterial({ map: tex(`mg/p${n}.jpg`), transparent: true, side: THREE.DoubleSide }));
    const a = i / N * Math.PI * 2; m.position.set(Math.sin(a) * R, 0, Math.cos(a) * R); m.rotation.y = a; m.userData.n = n;
    ring.add(m); pages.push(m);
  }
  // reflection floor line
  const fl = new THREE.Mesh(new THREE.RingGeometry(R - 1.6, R + 1.6, 96), new THREE.MeshBasicMaterial({ color: 0xFFD200, transparent: true, opacity: 0.06, side: THREE.DoubleSide }));
  fl.rotation.x = -Math.PI / 2; fl.position.y = -2.05; scene.add(fl);
  el.style.touchAction = 'pan-y';
  el.addEventListener('pointerdown', e => { drag = { x: e.clientX, r: rot, t: performance.now() }; moved = 0; el.setPointerCapture(e.pointerId); });
  el.addEventListener('pointermove', e => { if (!drag) return; const dx = e.clientX - drag.x; moved = Math.max(moved, Math.abs(dx)); const nr = drag.r + dx * 0.006; vel = (nr - rot) / Math.max(0.016, (performance.now() - drag.t) / 1000); drag.t = performance.now(); rot = nr; });
  const ray = new THREE.Raycaster(), v = new THREE.Vector2();
  el.addEventListener('pointerup', e => {
    drag = null; vel = THREE.MathUtils.clamp(vel, -3, 3);
    if (moved < 6) {
      const b = el.getBoundingClientRect(); v.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height * 2 - 1));
      ray.setFromCamera(v, cam); const h = ray.intersectObjects(pages)[0]; if (h) open(`mg/p${h.object.userData.n}.jpg`, '_blank', 'noopener');
    }
  });
}
