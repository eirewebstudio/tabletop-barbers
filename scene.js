// Scroll story: one 3D barber pole stays on screen and tumbles as you scroll, with a tool for each service.
// Drag spins it. Falls back to the CSS pole if WebGL is missing.
(() => {
  const story = document.querySelector(".story"), root = document.documentElement, canvas = document.getElementById("pole3d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch (e) { return; }
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  cam.position.z = 24;

  // Studio: dark room with bright softboxes, for crisp reflections
  const room = new THREE.Scene(); room.background = new THREE.Color(0x4a5670);
  const lamp = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  lamp(0xffffff, 9, 3.4, 13, -8, 1, 5); lamp(0xffffff, 7, 1.2, 13, 8, 1, 4); lamp(0xffffff, 5, 11, 5, 0, 10, 2);
  lamp(0xffffff, 3, 5, 9, 7, 2, -7); lamp(0xffffff, 2.5, 5, 9, -7, -2, -7); lamp(0xffffff, 1.2, 9, 3, 0, -9, 3); lamp(0xffffff, 2, 3, 3, 3, 3, 10);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(room, 0.015).texture;

  const sun = new THREE.DirectionalLight(0xffffff, 1.15); sun.position.set(-7, 9, 13);
  sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.radius = 6; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 9, bottom: -9, near: 1, far: 40 });
  scene.add(sun, new THREE.HemisphereLight(0xffffff, 0x8890a8, 0.42));

  const gloss = (color, o = {}) => new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color).convertSRGBToLinear(), roughness: 0.38, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 0.5, ...o });
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe9ebef, metalness: 1, roughness: 0.09, envMapIntensity: 1.05 });
  const steel = new THREE.MeshPhysicalMaterial({ color: 0x8f99ab, metalness: 0.5, roughness: 0.34, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 0.8 });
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
  const drum = add(pole, new THREE.CylinderGeometry(1.22, 1.22, H, 80, 1, true), gloss(0xffffff, { map: tex, envMapIntensity: 0.35, clearcoat: 0.3 }));
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1.36, 1.36, H, 80, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.1, roughness: 0.02, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.7, depthWrite: false })); pole.add(glass);
  const cap = lathe([[0, 0], [1.42, 0], [1.5, 0.07], [1.5, 0.34], [1.42, 0.42], [1.28, 0.46], [1.28, 0.58], [1.38, 0.66], [1.38, 0.8], [1.26, 0.9], [1.1, 1.18], [0.8, 1.44], [0.42, 1.58], [0.28, 1.64], [0.28, 1.8], [0, 1.82]]);
  for (const s of [1, -1]) {
    const m = add(pole, cap, chrome, 0, s * (H / 2 - 0.12)); if (s < 0) m.rotation.x = Math.PI;
    add(pole, new THREE.SphereGeometry(0.5, 48, 32), chrome, 0, s * (H / 2 + 2.02));
  }

  // Scissors: two halves that really snip
  const scissors = new THREE.Group(), halves = [1, -1].map(s => {
    const h = new THREE.Group(), b = new THREE.Shape();
    b.moveTo(-0.17 * s, -0.35); b.lineTo(0.17 * s, -0.35); b.lineTo(0.2 * s, 0.2); b.quadraticCurveTo(0.2 * s, 1.7, 0.02 * s, 2.75); b.lineTo(-0.03 * s, 2.75); b.lineTo(-0.12 * s, 0.3); b.closePath();
    add(h, new THREE.ExtrudeGeometry(b, { depth: 0.07, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 3 }), steel, 0, 0, s * 0.075 - 0.035);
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

  // Hair clippings that fall while the scissors snip, foam that rises round the brush
  const many = (geo, mat, n) => { const m = new THREE.InstancedMesh(geo, mat, n); m.frustumCulled = false; m.seed = Array.from({ length: n }, () => [Math.random(), Math.random(), Math.random(), Math.random()]); scene.add(m); return m; };
  const hairs = many(new THREE.TorusGeometry(0.34, 0.028, 6, 14, 1.5), gloss(0x3a2013), 46), foam = many(new THREE.SphereGeometry(1, 24, 18), gloss(0xffffff, { envMapIntensity: 0.7 }), 26), dummy = new THREE.Object3D();
  scene.add(scissors, comb, brush, tin);

  // Keyframes per scroll scene: [x (share of half width), y, scale, turn x, turn y, turn z]. Turns are in full circles.
  const wide = [
    [pole, [0, -4.7, 1, 0.02, 0, -0.02], [0.4, -0.2, 0.86, 0.94, 0, 0.43], [-0.5, 0.1, 0.86, 1.11, 0, 0.62], [0, -6.1, 1, 1.02, 0, 0.98]],
    [scissors, [0.62, -1.6, 0.8, 0, -0.04, -0.09], [0.66, -0.5, 1.5, 0, 0.94, 0.07], [0.3, 11, 1, 0, 0.6, 0.6], [0.52, -1.9, 0.95, 0, 0.95, 0.93]],
    [comb, [-0.22, -1.6, 0.66, 0.02, 0.05, 0.2], [0.12, -3.6, 0.8, 0.02, 0.1, 0.36], [-1.5, -3, 0.8, 0.3, 0.4, 0.9], [-0.5, -2.2, 0.85, 0.03, 0.05, 1.17]],
    [brush, [1.5, 2, 0.8, 0, 0, 0.2], [1.4, 5, 0.9, 0, 0, 0.5], [-0.2, -0.9, 1.6, 0.04, 0, 0.92], [0.24, -1.5, 0.75, 0.05, 0, 0.93]],
    [tin, [-1.5, 3, 0.8, 0.1, 0, 0], [-1.4, 6, 0.8, 0.3, 0, 0.2], [-0.86, -2.7, 0.95, 0.16, 0, 1.04], [-0.24, -1.4, 0.7, 0.17, 0, 1.05]]
  ];
  const phone = [
    [pole, [0, -4.7, 0.82, 0.02, 0, -0.03], [0.35, -2.1, 0.62, 0.94, 0, 0.42], [-0.4, -2.0, 0.62, 1.11, 0, 0.62], [0, -5.0, 0.78, 1.02, 0, 0.98]],
    [scissors, [0.66, -1.7, 0.5, 0, -0.04, -0.08], [-0.2, -2.2, 0.92, 0, 0.94, 0.06], [0.3, 11, 0.6, 0, 0.6, 0.6], [0.62, -2.4, 0.52, 0, 0.95, 0.93]],
    [comb, [-0.64, -2.2, 0.42, 0.02, 0.05, 0.14], [0.5, -4.6, 0.42, 0.02, 0.1, 0.4], [-2.4, -3, 0.5, 0.3, 0.4, 0.9], [-0.64, -2.9, 0.42, 0.03, 0.05, 1.17]],
    [brush, [2.4, 2, 0.5, 0, 0, 0.2], [2.4, 5, 0.5, 0, 0, 0.5], [0.35, -2.2, 0.98, 0.04, 0, 0.94], [0.4, -0.3, 0.38, 0.05, 0, 0.93]],
    [tin, [-2.4, 3, 0.5, 0.1, 0, 0], [-2.4, 6, 0.5, 0.3, 0, 0.2], [-0.62, -5.3, 0.5, 0.16, 0, 1.04], [-0.42, -0.4, 0.4, 0.17, 0, 1.05]]
  ];
  const skies = [["#9ccbff", 0], ["#ffc42e", 1], ["#ff8f7a", 2], ["#0f1f4d", 3]].map(([c]) => new THREE.Color(c)), ink = document.querySelectorAll(".scene").length - 1;
  const ease = u => u * u * (3 - 2 * u), hold = u => ease(Math.min(1, Math.max(0, (u - 0.14) / 0.72)));

  let W = 0, Ht = 0;
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === Ht)) return;
    W = w; Ht = h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, w < 861 ? 2 : 1.6)); renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  };
  const place = () => { // how many scenes have scrolled past
    const tops = [...document.querySelectorAll(".scene")].map(e => e.offsetTop), y = -story.getBoundingClientRect().top;
    return Math.min(ink, Math.max(0, y / (tops[1] - tops[0])));
  };

  let drag = 0, vel = 0, down = false, lx = 0, mx = 0, my = 0, sx = 0, sy = 0, p = place();
  story.addEventListener("pointerdown", e => { if (!e.target.closest("a,button")) { down = true; vel = 0; lx = e.clientX; } });
  addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }
    if (down) { vel = (e.clientX - lx) * 0.01; drag += vel; lx = e.clientX; if (calm) draw(0); }
  });
  for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => { down = false; });

  let last = 0, time = 0;
  const now = new THREE.Color(), cream = new THREE.Color("#fff3d6");
  const draw = dt => {
    size(); time += dt;
    const goal = place(); p = calm || !dt ? goal : p + (goal - p) * (1 - Math.exp(-dt * 7));
    if (!down) { drag += vel; vel *= 0.95; }
    sx += (mx - sx) * 0.06; sy += (my - sy) * 0.06;
    const i = Math.min(ink - 1, Math.floor(p)), u = p - i, k = hold(u), half = 24 * Math.tan(Math.PI / 12) * cam.aspect, enter = calm ? 1 : 1 - Math.pow(1 - Math.min(1, time / 1.4), 4);
    const mix = Math.min(1, Math.max(0, (u - (i === ink - 1 ? 0.45 : 0.32)) / (i === ink - 1 ? 0.1 : 0.36))); // first change goes through cream, so blue and yellow never turn muddy
    if (i) now.copy(skies[i]).lerp(skies[i + 1], ease(mix)); else if (mix < 0.5) now.copy(skies[0]).lerp(cream, mix * 2); else now.copy(cream).lerp(skies[1], mix * 2 - 1);
    root.style.setProperty("--now", now.getStyle()); root.classList.toggle("night", p > ink - 0.5);

    (W / Ht < 0.85 ? phone : wide).forEach(([o, ...keys], n) => {
      const a = keys[i], b = keys[i + 1], v = a.map((q, j) => q + (b[j] - q) * k), T = Math.PI * 2, f = 0.8 + n * 0.13;
      o.position.set(v[0] * half + sx * 0.7, v[1] + Math.sin(time * f + n * 2) * 0.16 - (1 - enter) * (7 + n * 2), n ? 2.6 : 0);
      o.scale.setScalar(v[2]);
      o.rotation.set(v[3] * T + Math.sin(time * 0.6 + n) * (n ? 0.1 : 0.03) + sy * 0.3, v[4] * T + sx * 0.6 + (n ? Math.sin(time * 0.5 + n * 2) * 0.22 + Math.sin(drag) * 0.6 : 0), v[5] * T + Math.sin(time * 0.55 + n * 1.7) * (n ? 0.06 : 0.025) - (1 - enter) * 1.2);
    });
    drum.rotation.y = time * 0.55 + drag + p * 2.4; tex.offset.y = -time * 0.1;
    const c = time % 2.4, snip = calm ? 0.8 : c < 1.2 ? Math.abs(Math.cos(c / 1.2 * Math.PI * 2)) : 1; // two quick snips, then a rest
    halves[0].rotation.z = 0.03 + snip * 0.25; halves[1].rotation.z = -halves[0].rotation.z;

    const near = s => Math.max(0, 1 - Math.abs(p - s) * 1.9), small = W / Ht < 0.85 ? 0.62 : 1;
    const scatter = (m, s, step) => {
      const on = Math.min(1, near(s) * 1.6); m.visible = on > 0; if (!on) return;
      m.seed.forEach((q, j) => { step(q, j, (q[1] + time * (0.05 + q[2] * 0.05) + p * 0.35) % 1, on); dummy.updateMatrix(); m.setMatrixAt(j, dummy.matrix); }); m.instanceMatrix.needsUpdate = true;
    };
    scatter(hairs, 1, (q, j, f, on) => { const o = scissors.position; dummy.position.set(o.x + (q[0] - 0.5) * 9 * small + Math.sin(f * 7 + j) * 0.4, (small < 1 ? 1 : 7.4) - f * (small < 1 ? 8 : 15), 1 + q[3] * 4); dummy.rotation.set(time * q[2] + j, f * 9 + j, j); dummy.scale.setScalar(on * (0.6 + q[2] * 0.7) * small); });
    scatter(foam, 2, (q, j, f, on) => { const o = brush.position; dummy.position.set(o.x + (q[0] - 0.5) * 10 * small + Math.sin(f * 6 + j) * 0.5, -7.4 + f * (small < 1 ? 8 : 15), q[3] * 5 - 1); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(on * (0.08 + q[2] * q[2] * 0.42) * small); });
    renderer.render(scene, cam);
  };
  window.__draw = draw;

  let seen = true, raf = 0;
  const loop = t => { raf = 0; const dt = last ? Math.min(0.05, (t - last) / 1000) : 0.016; last = t; draw(dt); go(); };
  const go = () => { if (!raf && seen && !document.hidden && !calm && !window.__still) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(e => { seen = e[0].isIntersecting; last = 0; go(); }).observe(story);
  document.addEventListener("visibilitychange", () => { last = 0; go(); });
  // With "reduce motion" on, nothing moves by itself: the scene only follows the scroll
  for (const n of ["resize", "scroll"]) addEventListener(n, () => { if (calm) requestAnimationFrame(() => draw(0)); }, { passive: true });
  canvas.addEventListener("webglcontextlost", () => story.classList.remove("live"));
  draw(0.016); story.classList.add("live"); go();
})();
