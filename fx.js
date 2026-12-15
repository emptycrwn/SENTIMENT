// Sentiment site effects (three.js). Three scenes, each paused when off screen:
//  1. hero: ALL ROADS LEAD TO GRASSROOTS scrolling in layered 3D bands behind the masthead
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
  const size = () => { const w = host.clientWidth, h = host.clientHeight; r.setSize(w, h, false); r.domElement.style.width = w + 'px'; r.domElement.style.height = h + 'px'; cam.aspect = w / Math.max(h, 1); cam.updateProjectionMatrix(); onResize?.(w, h, cam); };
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

// ───────────── 1. hero: "ALL ROADS LEAD TO GRASSROOTS" scrolling in 3D bands ─────────────
{
  const host = document.querySelector('header.mast');
  const PHRASE = 'ALL ROADS LEAD TO GRASSROOTS';
  const bands = [];
  const { scene, cam } = stage(host, {
    fov: 50, onFrame(dt) {
      for (const b of bands) b.tex.offset.x += b.speed * dt * (reduce ? 0 : 1);
      cam.position.x += (pointer.x * 0.9 - cam.position.x) * 0.04; cam.position.y += (0.6 - pointer.y * 0.5 - cam.position.y) * 0.04;
      cam.lookAt(0, 0, -6);
    }
  });
  cam.position.set(0, 0.6, 9);
  scene.fog = new THREE.Fog(0x0C0D10, 8, 30);
  const make = (style) => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), H = 256;
    g.font = `${style.italic ? 'italic ' : ''}900 ${H * 0.62}px ${style.font}`;
    const unit = PHRASE + '  ·  ', w = Math.ceil(g.measureText(unit).width);
    c.width = w; c.height = H; g.font = `${style.italic ? 'italic ' : ''}900 ${H * 0.62}px ${style.font}`; g.textBaseline = 'middle';
    if (style.outline) { g.lineWidth = 4; g.strokeStyle = style.color; g.strokeText(unit, 0, H / 2); }
    else { g.fillStyle = style.color; g.fillText(unit, 0, H / 2); }
    const t = new THREE.CanvasTexture(c); t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return { t, aspect: w / H };
  };
  const rows = [
    { y: 3.2, z: -10, h: 1.5, speed: 0.025, font: '"Archivo Black",sans-serif', color: '#2A2D34', outline: true },
    { y: 1.6, z: -6, h: 1.3, speed: -0.04, font: '"Playfair Display",Georgia,serif', color: '#3a3d44' },
    { y: 0.1, z: -3, h: 1.25, speed: 0.06, font: '"Archivo Black",sans-serif', color: '#D7261E', italic: true },
    { y: -1.4, z: -6, h: 1.3, speed: -0.035, font: '"Archivo Black",sans-serif', color: '#F3F1EC', outline: true },
    { y: -3.0, z: -10, h: 1.5, speed: 0.02, font: '"Playfair Display",Georgia,serif', color: '#2A2D34' },
  ];
  const build = () => {
    for (const b of bands) { scene.remove(b.mesh); b.tex.dispose(); } bands.length = 0;
    for (const r of rows) {
      const { t, aspect } = make(r), W = 60;
      t.repeat.x = W / (r.h * aspect);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(W, r.h), new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: r.color === '#F3F1EC' ? 0.35 : 0.85, depthWrite: false }));
      m.position.set(0, r.y, r.z); m.rotation.z = -0.06; m.rotation.y = -0.08; scene.add(m); bands.push({ mesh: m, tex: t, speed: r.speed });
    }
  };
  build();
  document.fonts?.ready.then(build);
}

// ───────────── 2. window slaps: floating vinyl cards ─────────────
{
  const sec = document.querySelector('#stickers .wrap'), grid = sec.querySelector('.slaps');
  const host = document.createElement('div'); host.className = 'fx-slaps'; host.setAttribute('aria-hidden', 'true');
  host.innerHTML = '<span class="fx-tip mono">TAP A SLAP</span>'; sec.insertBefore(host, grid);
  const imgs = [...grid.querySelectorAll('img')].map(i => i.getAttribute('src'));
  const cards = []; let pick = null;
  const { scene, cam, el } = stage(host, {
    fov: 35, onResize(w, h, c) { const nar = w < 600; c.position.z = nar ? Math.max(16.7, 17.4 / (w / h)) : Math.max(14, 25 / (w / h)); }, onFrame(dt, t) {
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
  cam.position.x = 0; cam.position.y = 0; if (!cam.position.z) cam.position.z = 14;
  scene.add(new THREE.AmbientLight(0xffffff, 1.6)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(3, 4, 6); scene.add(dl);
  imgs.forEach((src, i) => {
    const geo = new THREE.PlaneGeometry(3.2, 3.2 * 0.3, 24, 1);
    // a slight vinyl curl
    const pa = geo.attributes.position; for (let j = 0; j < pa.count; j++) { const x = pa.getX(j); pa.setZ(j, -0.04 * x * x); } geo.computeVertexNormals();
    const mat = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.32, metalness: 0.05, side: THREE.DoubleSide });
    TL.load(src, t => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; mat.map = t; mat.needsUpdate = true; geo.scale(1, t.image.height / t.image.width / 0.3, 1); });
    const m = new THREE.Mesh(geo, mat);
    const NC = host.clientWidth < 600 ? 3 : 5, col = i % NC, row = Math.floor(i / NC), NR = Math.ceil(imgs.length / NC);
    const k = { m, home: new THREE.Vector3((col - (NC - 1) / 2) * 3.4 + (row % 2) * (NC === 3 ? 0.5 : 1.2), (NR - 1) / 2 * 1.9 - row * 1.9, -Math.random() * 3), ph: Math.random() * 6, rz: (Math.random() - 0.5) * 0.3, f: 0 };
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
    fov: 32, onResize(w, h, c) { c.position.z = Math.max(17.5, 24 / (w / h)); }, onFrame(dt) {
      if (!drag) { rot += vel * dt; vel += ((reduce ? 0 : 0.12) - vel) * Math.min(1, dt * 0.8); }
      ring.rotation.y = rot;
      for (const p of pages) { const w = p.getWorldPosition(new THREE.Vector3()); p.material.opacity = THREE.MathUtils.clamp((w.z + R) / (2 * R) * 1.1, 0.18, 1); }
      cam.position.x += (pointer.x * 0.8 - cam.position.x) * 0.05; cam.lookAt(0, 0, 0);
    }
  });
  cam.position.x = 0; cam.position.y = 1.4; if (!cam.position.z) cam.position.z = 17.5;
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
