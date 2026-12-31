// 3D barber pole behind the hero. Drag to spin. Falls back to the CSS pole if WebGL is missing.
(() => {
  const hero = document.querySelector(".hero"), canvas = document.getElementById("pole3d");
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let renderer;
  try { renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true }); } catch (e) { return; }
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(26, 1, 0.1, 200);
  cam.position.z = 30;

  // Studio lights for the reflections
  const room = new THREE.Scene();
  room.background = new THREE.Color(0x07080a);
  const lamp = (color, power, w, h, x, y, z) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(power), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); room.add(m);
  };
  lamp(0xffffff, 9, 3, 16, -8, 2, 6); lamp(0xffffff, 4, 1.2, 14, 7, 0, 7);
  lamp(0x4a7dff, 5, 5, 12, 10, 0, -4); lamp(0xff4238, 4, 5, 12, -10, -2, -5); lamp(0xffffff, 3, 10, 4, 0, 12, 0);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(room, 0.02).texture;

  const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(-5, 6, 9);
  scene.add(key, new THREE.AmbientLight(0xffffff, 0.35));

  // Stripes: one tile wraps once round the pole, so the helix has no seam
  const S = 512, c = document.createElement("canvas"); c.width = c.height = S;
  const g = c.getContext("2d");
  g.fillStyle = "#fbfbfd"; g.fillRect(0, 0, S, S);
  const band = (from, to, color) => {
    g.fillStyle = color;
    for (let k = -1; k < 3; k++) {
      const a = (from + k) * S, b = (to + k) * S;
      g.beginPath(); g.moveTo(a, 0); g.lineTo(b, 0); g.lineTo(b - S, S); g.lineTo(a - S, S); g.fill();
    }
  };
  band(0.04, 0.28, "#c80d0a"); band(0.54, 0.78, "#0a2f9c");
  const tex = new THREE.CanvasTexture(c);
  tex.encoding = THREE.sRGBEncoding; tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(1, 1.25);
  tex.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const H = 6.4, pole = new THREE.Group(), spin = new THREE.Group();
  const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.84, H, 72, 1, true), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.55, envMapIntensity: 0.35, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.1 }));
  spin.add(drum);
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, H, 72, 1, true), new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: 0.09, roughness: 0.03, clearcoat: 1, clearcoatRoughness: 0.02, envMapIntensity: 1.6, depthWrite: false }));
  const chrome = new THREE.MeshStandardMaterial({ color: 0xe9ebf0, metalness: 1, roughness: 0.13, envMapIntensity: 1.25 });
  const cap = new THREE.LatheGeometry([[0, 0], [1.2, 0], [1.26, 0.06], [1.26, 0.3], [1.2, 0.36], [1.1, 0.4], [1.1, 0.52], [1.17, 0.58], [1.17, 0.7], [1.08, 0.78], [0.98, 1.06], [0.74, 1.34], [0.4, 1.5], [0.26, 1.56], [0.26, 1.7], [0, 1.72]].map(p => new THREE.Vector2(...p)), 72);
  const top = new THREE.Mesh(cap, chrome), bottom = new THREE.Mesh(cap, chrome);
  top.position.y = H / 2 - 0.12; bottom.position.y = -H / 2 + 0.12; bottom.rotation.x = Math.PI;
  const ball = new THREE.SphereGeometry(0.46, 48, 32), b1 = new THREE.Mesh(ball, chrome), b2 = new THREE.Mesh(ball, chrome);
  b1.position.y = H / 2 + 1.95; b2.position.y = -b1.position.y;
  pole.add(spin, glass, top, bottom, b1, b2);
  scene.add(pole);
  const FULL = H + 4.8;

  // Soft dust drifting in the light
  const N = 46, pos = new Float32Array(N * 3), seed = [];
  for (let i = 0; i < N; i++) seed.push([Math.random(), Math.random(), Math.random()]);
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const dc = document.createElement("canvas"); dc.width = dc.height = 64;
  const dg = dc.getContext("2d"), rg = dg.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, "rgba(255,255,255,1)"); rg.addColorStop(1, "rgba(255,255,255,0)"); dg.fillStyle = rg; dg.fillRect(0, 0, 64, 64);
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(dc), size: 0.13, transparent: true, opacity: 0.4, depthWrite: false }));
  scene.add(dust);

  let W = 0, Ht = 0, tilt = 0.15;
  const size = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === W && h === Ht)) return;
    W = w; Ht = h; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(w, h, false);
    cam.aspect = w / h; cam.updateProjectionMatrix();
    const unit = 2 * cam.position.z * Math.tan(cam.fov * Math.PI / 360) / h; // world units per CSS pixel
    const phone = w <= 860, card = document.getElementById("book").getBoundingClientRect(), left = canvas.getBoundingClientRect().left;
    const tall = phone ? 370 : Math.min(h * 0.9, w * 0.56);
    const px = phone ? w - Math.min(58, w * 0.14) : card.left - left - tall * 0.125;
    pole.position.set((px - w / 2) * unit, phone ? (h / 2 - 205) * unit : 0, 0);
    pole.scale.setScalar(tall * unit / FULL); tilt = phone ? 0.1 : 0.15;
  };

  let drag = 0, vel = 0, down = false, lx = 0, mx = 0, my = 0, sx = 0, sy = 0;
  canvas.addEventListener("pointerdown", e => { down = true; lx = e.clientX; canvas.setPointerCapture(e.pointerId); });
  addEventListener("pointermove", e => {
    if (e.pointerType === "mouse") { mx = e.clientX / innerWidth - 0.5; my = e.clientY / innerHeight - 0.5; }
    if (down) { vel = (e.clientX - lx) * 0.012; drag += vel; lx = e.clientX; if (calm) draw(0); }
  });
  for (const t of ["pointerup", "pointercancel"]) addEventListener(t, () => { down = false; });

  let last = 0, time = 0;
  const draw = dt => {
    size(); time += dt;
    if (!down) { drag += vel; vel *= 0.95; }
    sx += (mx - sx) * 0.06; sy += (my - sy) * 0.06;
    spin.rotation.y = time * 0.55 + drag;
    tex.offset.y = -time * 0.1;
    const enter = calm ? 1 : 1 - Math.pow(1 - Math.min(1, time / 1.1), 3);
    pole.rotation.set(sy * 0.22, sx * 0.5, -tilt + sx * 0.12 + Math.sin(time * 0.7) * 0.012 + (1 - enter) * 0.5);
    const vh = 2 * cam.position.z * Math.tan(cam.fov * Math.PI / 360), vw = vh * cam.aspect;
    seed.forEach((s, i) => {
      pos[i * 3] = (s[0] - 0.5) * vw + Math.sin(time * 0.3 + s[2] * 9) * 0.3;
      pos[i * 3 + 1] = ((s[1] + time * (0.008 + s[2] * 0.014)) % 1 - 0.5) * vh;
      pos[i * 3 + 2] = -2 - s[2] * 4;
    });
    dustGeo.attributes.position.needsUpdate = true;
    renderer.render(scene, cam);
  };
  window.__draw = draw;

  let seen = true, raf = 0;
  const loop = now => { raf = 0; const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now; draw(dt); go(); };
  const go = () => { if (!raf && seen && !document.hidden && !calm && !window.__still) raf = requestAnimationFrame(loop); };
  new IntersectionObserver(e => { seen = e[0].isIntersecting; last = 0; go(); }).observe(hero);
  document.addEventListener("visibilitychange", () => { last = 0; go(); });
  addEventListener("resize", () => { if (calm) draw(0); });
  canvas.addEventListener("webglcontextlost", () => hero.classList.remove("live"));
  draw(calm ? 2 : 0.016); hero.classList.add("live"); go();
})();
