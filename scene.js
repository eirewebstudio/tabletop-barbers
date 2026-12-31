// 3D barber pole with floating tools. Drag to spin. Falls back to the CSS pole if WebGL is missing.
(() => {
  const box = document.querySelector(".stage"), canvas = document.getElementById("pole3d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch (e) { return; }
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  cam.position.set(0, 1.7, 24.6); cam.lookAt(0, 0, 0);

  // Studio lights for the reflections
  const room = new THREE.Scene(); room.background = new THREE.Color(0x2c4a78);
  const lamp = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  lamp(0xffffff, 5, 4, 12, -8, 3, 6); lamp(0xffffff, 3, 2, 12, 9, 2, 5); lamp(0xffffff, 3, 12, 5, 0, 10, 1);
  lamp(0x0c1c3d, 1, 3, 14, 4, 0, 10); lamp(0x0c1c3d, 1, 12, 4, 0, -9, 3);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.02).texture;

  const sun = new THREE.DirectionalLight(0xffffff, 0.95); sun.position.set(-6, 9, 13);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 8; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04;
  Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  scene.add(sun, new THREE.AmbientLight(0xffffff, 0.22));
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ color: 0x0d3f86, opacity: 0.3 }));
  wall.position.z = -4.4; wall.receiveShadow = true; scene.add(wall);

  const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).convertSRGBToLinear(), roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.12, envMapIntensity: 0.4, ...o });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe4e8f0, metalness: 1, roughness: 0.13, envMapIntensity: 1.0 });
  const add = (parent, geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; parent.add(m); return m; };
  const lathe = pts => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(...p)), 72);

  // Pole. One stripe tile wraps once round it, so the helix has no seam
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, S, S);
  const band = (from, to, color) => {
    g.fillStyle = color;
    for (let k = -1; k < 3; k++) {
      const a = (from + k) * S, b = (to + k) * S;
      g.beginPath(); g.moveTo(a, 0); g.lineTo(b, 0); g.lineTo(b - S, S); g.lineTo(a - S, S); g.fill();
    }
  };
  band(0.02, 0.29, "#e0201b"); band(0.52, 0.79, "#173a9e");
  const tex = new THREE.CanvasTexture(c); tex.encoding = THREE.sRGBEncoding; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1); tex.anisotropy = 8;
  const H = 5.2, pole = new THREE.Group(); scene.add(pole);
  const drum = add(pole, new THREE.CylinderGeometry(1.22, 1.22, H, 80, 1, true), gloss(0xffffff, { map: tex, envMapIntensity: 0.3 }));
  const cap = lathe([[0, 0], [1.42, 0], [1.5, 0.07], [1.5, 0.34], [1.42, 0.42], [1.28, 0.46], [1.28, 0.58], [1.38, 0.66], [1.38, 0.8], [1.26, 0.9], [1.1, 1.18], [0.8, 1.44], [0.42, 1.58], [0.28, 1.64], [0.28, 1.8], [0, 1.82]]);
  for (const s of [1, -1]) {
    const m = add(pole, cap, chrome, 0, s * (H / 2 - 0.12)); if (s < 0) m.rotation.x = Math.PI;
    add(pole, new THREE.SphereGeometry(0.5, 48, 32), chrome, 0, s * (H / 2 + 2.02));
  }

  // Scissors: two halves that really snip
  const scissors = new THREE.Group(), halves = [1, -1].map(s => {
    const h = new THREE.Group(), b = new THREE.Shape();
    b.moveTo(-0.17 * s, -0.35); b.lineTo(0.17 * s, -0.35); b.lineTo(0.2 * s, 0.2); b.quadraticCurveTo(0.2 * s, 1.7, 0.02 * s, 2.75); b.lineTo(-0.03 * s, 2.75); b.lineTo(-0.12 * s, 0.3); b.closePath();
    add(h, new THREE.ExtrudeGeometry(b, { depth: 0.07, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), chrome, 0, 0, s * 0.075 - 0.035);
    add(h, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, -0.25], [0.02 * s, -0.75], [0.14 * s, -1.2]].map(p => new THREE.Vector3(p[0], p[1], s * 0.05))), 24, 0.135, 16), chrome);
    const r = add(h, new THREE.TorusGeometry(0.46, 0.135, 20, 56), gloss(0xd81f1b), 0.3 * s, -1.7, s * 0.05); r.scale.y = 1.2;
    scissors.add(h); return h;
  });
  const screw = add(scissors, new THREE.CylinderGeometry(0.12, 0.12, 0.36, 28), gloss(0xffc531, { metalness: 0.7 })); screw.rotation.x = Math.PI / 2;

  // Comb
  const comb = new THREE.Group(), cs = new THREE.Shape(), L = 4.4;
  cs.moveTo(-L / 2, 0.42); cs.quadraticCurveTo(0, 0.6, L / 2, 0.42); cs.lineTo(L / 2, -0.62); cs.lineTo(L / 2 - 0.2, -0.62);
  for (let x = L / 2 - 0.2; x > -L / 2 + 0.25;) {
    const wide = x < 0, gap = wide ? 0.11 : 0.06, tooth = wide ? 0.11 : 0.065;
    cs.lineTo(x, 0.06); cs.lineTo(x - gap, 0.06); cs.lineTo(x - gap, -0.6); cs.lineTo(x - gap - tooth, -0.6); x -= gap + tooth;
  }
  cs.lineTo(-L / 2, -0.62); cs.closePath();
  add(comb, new THREE.ExtrudeGeometry(cs, { depth: 0.13, bevelSize: 0.012, bevelThickness: 0.03, bevelSegments: 2 }), gloss(0xffbe1a, { envMapIntensity: 0.3 }), 0, 0, -0.065);

  // Shaving brush
  const brush = new THREE.Group();
  add(brush, lathe([[0, -1.5], [0.6, -1.5], [0.7, -1.42], [0.7, -1.25], [0.5, -1.0], [0.38, -0.65], [0.46, -0.3], [0.62, -0.08], [0.62, 0.02], [0, 0.02]]), gloss(0xd81f1b));
  add(brush, lathe([[0.5, 0], [0.6, 0], [0.62, 0.05], [0.62, 0.2], [0.58, 0.25], [0, 0.25]]), chrome);
  const hc = document.createElement("canvas"); hc.width = 512; hc.height = 128;
  const hg = hc.getContext("2d"), fade = hg.createLinearGradient(0, 128, 0, 0);
  fade.addColorStop(0, "#d9c3a0"); fade.addColorStop(0.3, "#54382a"); fade.addColorStop(0.55, "#a58a6c"); fade.addColorStop(0.8, "#fff4e2"); hg.fillStyle = fade; hg.fillRect(0, 0, 512, 128);
  for (let i = 0; i < 512; i += 2) { hg.fillStyle = `rgba(${i % 4 ? "255,255,255" : "50,30,20"},${Math.random() * 0.22})`; hg.fillRect(i, 0, 1, 128); }
  const hair = new THREE.CanvasTexture(hc); hair.encoding = THREE.sRGBEncoding;
  add(brush, lathe([[0.5, 0.2], [0.56, 0.5], [0.7, 0.9], [0.82, 1.25], [0.84, 1.45], [0.74, 1.68], [0.5, 1.84], [0.22, 1.91], [0, 1.93]]), new THREE.MeshStandardMaterial({ map: hair, roughness: 0.9, envMapIntensity: 0.35 }));

  // Tin of hair wax
  const tin = new THREE.Group();
  add(tin, lathe([[0, -0.36], [0.94, -0.36], [1, -0.3], [1, 0.02], [0, 0.02]]), gloss(0x15307d));
  add(tin, lathe([[0, 0], [1.04, 0], [1.08, 0.05], [1.08, 0.3], [1.02, 0.36], [0.86, 0.36], [0.82, 0.33], [0, 0.33]]), chrome);
  add(tin, new THREE.CylinderGeometry(0.78, 0.78, 0.05, 56), gloss(0xffffff), 0, 0.345);
  add(tin, new THREE.CylinderGeometry(0.46, 0.46, 0.05, 56), gloss(0xd81f1b), 0, 0.375);

  // group, side, height, scale, resting rotation
  const tools = [[scissors, 3.15, 1.75, 0.95, [-0.1, -0.25, -0.5]], [comb, -3.0, -2.0, 0.8, [0.15, 0.35, 0.95]], [brush, 3.0, -2.55, 0.85, [0.35, 0, -0.42]], [tin, -2.85, 2.35, 0.8, [1.0, 0, 0.35]]]
    .map(([o, x, y, s, r], i) => { o.scale.setScalar(s); scene.add(o); return { o, x, y, r, i }; });

  let W = 0, Ht = 0;
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === Ht)) return;
    W = w; Ht = h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  let drag = 0, vel = 0, down = false, lx = 0, mx = 0, my = 0, sx = 0, sy = 0, orbit = 0;
  canvas.addEventListener("pointerdown", e => { down = true; vel = 0; lx = e.clientX; canvas.setPointerCapture(e.pointerId); });
  addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }
    if (down) { vel = (e.clientX - lx) * 0.011; drag += vel; orbit += vel; lx = e.clientX; if (calm) draw(0); }
  });
  for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => { down = false; });

  let last = 0, time = 0;
  const draw = dt => {
    size(); time += dt;
    if (!down) {
      drag += vel; orbit += vel; vel *= 0.95;
      const home = Math.round(orbit / (2 * Math.PI)) * 2 * Math.PI; // tools drift back to their places
      if (Math.abs(vel) < 0.02) orbit += (home - orbit) * Math.min(1, dt * 1.6);
    }
    sx += (mx - sx) * 0.06; sy += (my - sy) * 0.06;
    const enter = calm ? 1 : 1 - Math.pow(1 - Math.min(1, time / 1.1), 3);
    drum.rotation.y = time * 0.5 + drag; tex.offset.y = -time * 0.09;
    pole.rotation.set(0.08 + sy * 0.25, sx * 0.4, -0.3 + sx * 0.15 + Math.sin(time * 0.7) * 0.02 + (1 - enter) * 0.9);
    pole.position.y = Math.sin(time * 0.9) * 0.1 - (1 - enter) * 9;
    for (const { o, x, y, r, i } of tools) {
      const f = calm ? 1 : Math.min(1, Math.max(0, time - 0.25 - 0.13 * i) / 0.9), pop = 1 - Math.pow(1 - f, 3), a = orbit + sx * 0.3;
      o.position.set(Math.cos(a) * x * (2.2 - 1.2 * pop), y + Math.sin(time * 0.95 + i * 1.6) * 0.17, 0.4 + Math.sin(a) * x);
      o.rotation.set(r[0] + Math.sin(time * 0.7 + i) * 0.12 + sy * 0.4, r[1] + Math.sin(time * 0.55 + i * 2) * 0.28 + sx * 0.7, r[2] + Math.sin(time * 0.6 + i * 1.3) * 0.07 + (1 - pop) * 2);
      o.visible = f > 0;
    }
    const t = time % 3.4, snip = t < 1.1 ? Math.abs(Math.cos(t / 1.1 * Math.PI * 2)) : 1; // two quick snips, then a rest
    halves[0].rotation.z = 0.03 + snip * 0.25; halves[1].rotation.z = -halves[0].rotation.z;
    renderer.render(scene, cam);
  };
  window.__draw = draw;

  let seen = true, raf = 0;
  const loop = now => { raf = 0; const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; draw(dt); go(); };
  const go = () => { if (!raf && seen && !document.hidden && !calm && !window.__still) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(e => { seen = e[0].isIntersecting; last = 0; go(); }).observe(canvas);
  document.addEventListener("visibilitychange", () => { last = 0; go(); });
  addEventListener("resize", () => { if (calm) draw(0); });
  canvas.addEventListener("webglcontextlost", () => box.classList.remove("live"));
  draw(calm ? 2 : 0.016); box.classList.add("live"); go();
})();
