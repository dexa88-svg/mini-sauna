// 3D-сцена: показывает детали модели до выбранной фазы
const COL = { stone: 0x9ba1a6, pal: 0xd2a566, stud: 0xecca92, ply: 0xc99a5b, epdm: 0x26282b, memb: 0x9fc4ea, char: 0x2b2320, char2: 0x1d1816, pine: 0xf0cf9a, pine2: 0xd9ac6e, lath: 0xdcb582, wool: 0xe6c94a, foil: 0xdfe5ea, aspen: 0xf7e6c6, steel: 0x7d868d, glass: 0x9fd6d9, cable: 0xe5482d, box: 0xd7dbde, hole: 0x080808, stove: 0xa7aeb4, stove2: 0x33383c, rock: 0x55585b, led: 0xffd9a0, lead: 0x8f969c, gravel: 0x77736b, brace: 0xd9641e, mesh: 0x5f6b73 };
const WOOD = new Set(['pal', 'stud', 'ply', 'char', 'char2', 'pine', 'pine2', 'lath', 'aspen', 'brace']);
function makeScene(box) {
  const T3 = THREE, ren = new T3.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
  ren.setPixelRatio(Math.min(devicePixelRatio, 2)); ren.shadowMap.enabled = true; ren.shadowMap.type = T3.PCFSoftShadowMap; ren.outputEncoding = T3.sRGBEncoding;
  box.prepend(ren.domElement); ren.domElement.setAttribute('role', 'img'); ren.domElement.setAttribute('aria-label', '3D-модель бани: вращайте мышью или пальцем');
  const sc = new T3.Scene(); sc.background = new T3.Color(0x2f66b5); sc.fog = new T3.Fog(0x2f66b5, 9, 19);
  const cam = new T3.PerspectiveCamera(36, 1, .05, 60), ctl = new T3.OrbitControls(cam, ren.domElement);
  ctl.enablePan = false; ctl.minDistance = .9; ctl.maxDistance = 10; ctl.maxPolarAngle = 1.54; ctl.enableDamping = false;
  sc.add(new T3.HemisphereLight(0xe6f0ff, 0x8d8064, .75));
  const sun = new T3.DirectionalLight(0xfff1da, .95); sun.position.set(3.5, 6, 5); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -3.5, right: 3.5, top: 3.5, bottom: -3.5, near: 1, far: 15 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .01; sc.add(sun);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(90,60,30,${.03 + (i * 37 % 10) / 110})`; g.fillRect(0, (i * 29) % 64, 256, 1 + i % 2); }
  const grain = new T3.CanvasTexture(cv), geo = new T3.BoxGeometry(1, 1, 1), mats = {};
  for (const k in COL) mats[k] = new T3.MeshStandardMaterial({ color: 0xffffff, map: WOOD.has(k) ? grain : null, roughness: k === 'foil' || k === 'steel' || k === 'stove' ? .35 : .85, metalness: k === 'stove' || k === 'steel' ? .45 : k === 'foil' ? .3 : 0, transparent: k === 'glass' || k === 'mesh', opacity: k === 'glass' ? .45 : k === 'mesh' ? .55 : 1, emissive: k === 'led' ? 0xffc070 : 0, emissiveIntensity: 1 });
  const lamp = new T3.PointLight(0xffc27a, 0, 1.7); sc.add(lamp);
  const flat = (w, d, c, y) => { const m = new T3.Mesh(new T3.PlaneGeometry(w, d), new T3.MeshStandardMaterial({ color: new T3.Color(c).convertSRGBToLinear(), roughness: 1 })); m.rotation.x = -Math.PI / 2; m.position.y = y; m.receiveShadow = true; sc.add(m); return m; };
  flat(40, 40, 0x6f8f4e, -.012); const pave = flat(3.4, 3, 0xb9b4a8, -.004);
  const shed = new T3.Mesh(geo, new T3.MeshStandardMaterial({ roughness: 1 })); shed.receiveShadow = shed.castShadow = true; sc.add(shed);
  const bc = document.createElement('canvas'); bc.width = bc.height = 256; const b = bc.getContext('2d'); b.fillStyle = '#b9a595'; b.fillRect(0, 0, 256, 256);
  for (let r = 0; r < 8; r++) for (let c = -1; c < 4; c++) { b.fillStyle = `hsl(${10 + (r * 7 + c * 5) % 8},38%,${36 + (r * 5 + c * 11) % 9}%)`; b.fillRect(c * 64 + (r % 2) * 32 + 2, r * 32 + 2, 60, 28); }
  const bt = new T3.CanvasTexture(bc); bt.encoding = T3.sRGBEncoding; bt.wrapS = bt.wrapT = T3.RepeatWrapping; bt.repeat.set(4, 4); shed.material.map = bt;
  const dyn = new T3.Group(); sc.add(dyn); const labels = new T3.Group(); sc.add(labels);
  const label = (t, x, y, z) => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 72; const q = c.getContext('2d'); q.fillStyle = '#fff'; q.beginPath(); q.rect(8, 6, 240, 60); q.fill(); q.fillStyle = '#12213d'; q.font = '700 40px "Golos Text",Arial,sans-serif'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(t, 128, 38);
    const tx = new T3.CanvasTexture(c); tx.encoding = T3.sRGBEncoding; const s = new T3.Sprite(new T3.SpriteMaterial({ map: tx, depthTest: false, fog: false })); s.position.set(x, y, z); s.scale.set(.42, .118, 1); s.renderOrder = 9; labels.add(s);
  };
  const line = (...p) => { const l = new T3.Line(new T3.BufferGeometry().setFromPoints(p.map(q => new T3.Vector3(...q))), new T3.LineBasicMaterial({ color: 0xffffff, fog: false })); labels.add(l); };
  const M = new T3.Matrix4(), Q = new T3.Quaternion(), E = new T3.Euler(), V = new T3.Vector3(), S = new T3.Vector3(), c3 = new T3.Color(), hot = new T3.Color(0xe5482d);
  let m = null, ph = 1, cut = false, raf = 0, t0 = 0, sets = [];
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const pose = (p, dy) => {
    const th = m.ang;
    if (p.r) { const y = p.y, z = p.z; V.set(p.x, m.yp + m.hb + y * Math.cos(th) - z * Math.sin(th), y * Math.sin(th) + z * Math.cos(th)); E.set(th, 0, 0); }
    else { V.set(p.x, p.y, p.z); E.set(p.rx ? th : 0, p.ry || 0, 0); }
    V.x -= m.D / 2; V.z -= m.W / 2; V.multiplyScalar(.001); V.y += dy; S.set(p.w, p.h, p.d).multiplyScalar(.001);
    return M.compose(V, Q.setFromEuler(E), S);
  };
  const hide = p => cut === true && (p.side === 'front' || p.side === 'roof');
  // режим «Пол по слоям»: только пол, слои раздвинуты по высоте
  const LIFT = { epdm: .14, mesh: .3, pal: .48, pine2: .86 };
  const lift = p => cut === 'floor' ? LIFT[p.mat] || 0 : 0;
  const list = () => cut === 'floor' ? [...m.parts.filter(p => p.ph === 1 || p.side === 'floor'), { mat: 'mesh', ph: 2, x: m.D / 2, y: 46, z: m.W / 2, w: m.D, h: 2, d: m.W }] : m.parts.filter(p => p.ph <= ph && !hide(p));
  const rebuild = () => {
    for (const s of sets) s.mesh.dispose(); dyn.clear(); sets = []; const by = {};
    for (const p of list()) (by[p.mat] = by[p.mat] || []).push(p);
    for (const k in by) {
      const mesh = new T3.InstancedMesh(geo, mats[k], by[k].length); mesh.castShadow = k !== 'glass' && k !== 'led'; mesh.receiveShadow = true; mesh.frustumCulled = false;
      by[k].forEach((p, i) => { c3.set(COL[k]).convertSRGBToLinear(); const j = ((i * 7919) % 13) / 13; if (WOOD.has(k)) c3.multiplyScalar(.86 + j * .22); mesh.setColorAt(i, c3); mesh.setMatrixAt(i, pose(p, lift(p))); });
      dyn.add(mesh); sets.push({ mesh, ps: by[k] });
    }
    labels.visible = shed.visible = cut !== 'floor';
    lamp.intensity = ph >= 13 && cut !== 'floor' ? .9 : 0; lamp.position.set(0, 1.15, (-m.W / 2 + 500) / 1000);
  };
  const draw = () => { ren.render(sc, cam); };
  const step = now => {
    const k = Math.min(1, (now - t0) / 650);
    for (const s of sets) { let ch = false; s.ps.forEach((p, i) => { if (p.ph !== ph) return; ch = true; const e = Math.max(0, Math.min(1, k * 1.6 - (i / s.ps.length) * .6)); s.mesh.setMatrixAt(i, pose(p, (1 - e) ** 3 * .5)); }); if (ch) s.mesh.instanceMatrix.needsUpdate = true; }
    draw(); if (k < 1) raf = requestAnimationFrame(step);
  };
  const view = () => { if (cut === 'floor') { cam.position.set(2.1, 2, 2.9); ctl.target.set(0, .5, 0); ctl.update(); return; } const d = box.clientWidth < box.clientHeight * 1.1 ? 6.6 : 5.3; const a = cut ? .42 : .62; cam.position.set(Math.sin(a) * d * .86, cut ? 2.9 : 2.35, Math.cos(a) * d * .86); ctl.target.set(0, 1.02, 0); ctl.update(); };
  const size = () => { const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return; ren.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); draw(); };
  ctl.addEventListener('change', draw); const roView = new ResizeObserver(size); roView.observe(box);
  const setModel = nm => {
    m = nm; const w = m.outD / 1000, d = m.outW / 1000, h = m.outH / 1000; labels.clear();
    const y = .02, z = d / 2 + .16, x = w / 2 + .16;
    line([-w / 2, y, z], [w / 2, y, z]); label(`${Math.round(m.outD / 10)} см`, 0, y + .02, z + .1);
    line([x, y, -d / 2], [x, y, d / 2]); label(`${Math.round(m.outW / 10)} см`, x + .16, y + .02, 0);
    line([x, 0, -d / 2], [x, h, -d / 2]); label(`${Math.round(m.outH / 10)} см`, x + .14, h * .62, -d / 2);
    shed.scale.set(4.6, 2.55, .25); shed.position.set(-.35, 1.275, -d / 2 - .2);
  };
  return {
    show(nm, p, c, anim, reset) { setModel(nm); const was = cut; ph = p; cut = c; rebuild(); if (reset || was !== c) view(); cancelAnimationFrame(raf); if (anim && !still && c !== 'floor') { t0 = performance.now(); raf = requestAnimationFrame(step); } else draw(); },
    view() { view(); draw(); },
    level(dir) { const t = ctl.target, y = Math.max(.15, Math.min(1.9, t.y + dir * .25)), off = Math.max(.15, cam.position.y - t.y + dir * .3); t.y = y; cam.position.y = y + Math.min(off, 2.5); ctl.update(); draw(); },
    spin(a) { const v = cam.position.clone().sub(ctl.target).applyAxisAngle(new T3.Vector3(0, 1, 0), a); cam.position.copy(ctl.target).add(v); ctl.update(); draw(); }
  };
}
