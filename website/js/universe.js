/* Botrix Universe — auto-swapping 3D banner coin (three.js, global THREE).
 *
 * Like a banner slider, the coin changes by itself every few seconds (BOTRIX → BTC → ETH → …):
 *   rotate (face-on dwell + flip) → slice into 3D slabs + shake → BLAST (flash, shockwave,
 *   sparks, tiny coins pop across the whole screen) while the next coin swipes in from the right.
 * Scrolling only moves the coin to each section's side and softens the canvas behind content.
 */
(function () {
  const canvas = document.getElementById('universe');
  if (!canvas || !window.THREE) return;
  const THREE = window.THREE;

  let renderer;
  try {
    // MSAA on for HD coin edges; fill-rate is kept in budget by small glow sprites,
    // a light starfield and a high resolution floor (see adapt()).
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch (e) {
    canvas.remove();
    return;
  }

  const small = window.innerWidth < 900;
  const DPR_MAX = Math.min(window.devicePixelRatio || 1, 2);
  const DPR_MIN = Math.min(DPR_MAX, 1); // never render below native 1x — keeps the coin HD
  renderer.setPixelRatio(DPR_MAX);
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const BASE_FOV = 45;
  const camera = new THREE.PerspectiveCamera(BASE_FOV, 1, 0.1, 400);
  camera.position.set(0, 0, 16);

  /* ---------- easing helpers ---------- */
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const smooth = (t) => t * t * (3 - 2 * t);
  const lerp = (a, b, t) => a + (b - a) * t;
  const outExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const outBack = (t) => {
    const c1 = 1.9;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  // deterministic pseudo-random so the blast pattern is identical every time
  let seed = 7;
  const rand = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;

  /* ---------- Environment + lights (navy + gold reflections) ---------- */
  (function buildEnvironment() {
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 256;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#0a1230');
    grad.addColorStop(0.42, '#3d7bff');
    grad.addColorStop(0.5, '#fff3cf');
    grad.addColorStop(0.58, '#e0a92e');
    grad.addColorStop(1, '#03050c');
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 256);
    [[90, 70, 60], [330, 60, 80], [430, 180, 50]].forEach(([x, y, r]) => {
      const rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'rgba(255,248,225,0.95)');
      rg.addColorStop(1, 'rgba(255,248,225,0)');
      g.fillStyle = rg;
      g.fillRect(x - r, y - r, r * 2, r * 2);
    });
    const tex = new THREE.CanvasTexture(c);
    tex.mapping = THREE.EquirectangularReflectionMapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromEquirectangular(tex).texture;
    tex.dispose();
    pmrem.dispose();
  })();

  scene.add(new THREE.AmbientLight(0xd4e2ff, 0.35));
  const key = new THREE.DirectionalLight(0xfff1d6, 1.6);
  key.position.set(6, 8, 12);
  scene.add(key);
  const coinLight = new THREE.PointLight(0xffd27a, 40, 40, 1.6);
  scene.add(coinLight);

  const MAX_ANISO = renderer.capabilities.getMaxAnisotropy();

  /* ---------- Textures ---------- */
  function glowTexture() {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d');
    const rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,255,255,1)');
    rg.addColorStop(0.2, 'rgba(255,255,255,0.55)');
    rg.addColorStop(0.5, 'rgba(255,255,255,0.12)');
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  const GLOW = glowTexture();

  function cryptoFaceTexture(coin) {
    const c = document.createElement('canvas');
    c.width = c.height = 1024;
    const g = c.getContext('2d');
    g.scale(2, 2); // HD: 1024px face, drawn in 512-unit coordinates
    const rg = g.createRadialGradient(190, 170, 20, 256, 256, 256);
    rg.addColorStop(0, coin.light);
    rg.addColorStop(0.55, coin.color);
    rg.addColorStop(1, coin.dark);
    g.fillStyle = rg;
    g.beginPath();
    g.arc(256, 256, 256, 0, Math.PI * 2);
    g.fill();
    g.lineWidth = 14;
    g.strokeStyle = 'rgba(255,255,255,0.45)';
    g.beginPath();
    g.arc(256, 256, 226, 0, Math.PI * 2);
    g.stroke();
    g.lineWidth = 4;
    g.strokeStyle = 'rgba(0,0,0,0.25)';
    g.beginPath();
    g.arc(256, 256, 205, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#ffffff';
    g.shadowColor = 'rgba(0,0,0,0.45)';
    g.shadowBlur = 18;
    g.shadowOffsetY = 6;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 250px Sora, Inter, Arial, sans-serif';
    g.fillText(coin.glyph, 256, 270);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = MAX_ANISO;
    return t;
  }

  // Botrix logo face (drawn from the inlined SVG; gold placeholder until it decodes)
  function botrixFaceTexture() {
    const c = document.createElement('canvas');
    const S = 2048; // HD logo face
    c.width = c.height = S;
    const g = c.getContext('2d');
    g.scale(S / 1024, S / 1024);
    const rg = g.createRadialGradient(400, 360, 40, 512, 512, 512);
    rg.addColorStop(0, '#fbd978');
    rg.addColorStop(0.6, '#e0a92e');
    rg.addColorStop(1, '#8a5a10');
    g.fillStyle = rg;
    g.beginPath();
    g.arc(512, 512, 512, 0, Math.PI * 2);
    g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = MAX_ANISO;
    const img = new Image();
    img.onload = () => {
      // botrix-coin.svg: 484-unit viewBox, coin rim at r=236 -> scale so the coin fills the face
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.imageSmoothingQuality = 'high';
      const size = S * (484 / 472);
      const off = (S - size) / 2;
      g.clearRect(0, 0, S, S);
      g.drawImage(img, off, off, size, size);
      t.needsUpdate = true;
    };
    img.src = window.BOTRIX_COIN_URI || 'img/botrix-coin.svg';
    return t;
  }

  /* ---------- Coin definitions ---------- */
  const DEFS = {
    BOTRIX: { glyph: 'B', color: '#e0a92e', light: '#fbd978', dark: '#8a5a10', rim: '#c98e22', botrix: true },
    BTC: { glyph: '₿', color: '#f7931a', light: '#ffd08a', dark: '#a85a00', rim: '#c46f0a' },
    ETH: { glyph: 'Ξ', color: '#7b7ff0', light: '#c9cbff', dark: '#3a3d9e', rim: '#4a4fc0' },
    SOL: { glyph: '◎', color: '#14c38e', light: '#9ff7d6', dark: '#0b6e50', rim: '#0f8f68' },
    BNB: { glyph: 'B', color: '#f0b90b', light: '#fff0a8', dark: '#9c7600', rim: '#c79600' },
    DOGE: { glyph: 'Ð', color: '#d9a52e', light: '#ffe6a3', dark: '#8c6414', rim: '#b5861f' },
    LTC: { glyph: 'Ł', color: '#3d8bf2', light: '#a9d0ff', dark: '#1b4c96', rim: '#2a6cc8' },
    USDT: { glyph: '₮', color: '#26a17b', light: '#a3ecd4', dark: '#12614a', rim: '#1b8262' },
  };
  // one coin per section transition; the final section returns to the Botrix coin, whole
  const SEQUENCE = ['BOTRIX', 'BTC', 'ETH', 'SOL', 'BNB', 'DOGE', 'LTC', 'USDT'];

  const SLICES = 7;
  const MINIS = small ? 60 : 120;

  // A coin cut into vertical slabs (each slab = the part of the disc between two x-lines)
  function slabGeometry(R, T, x0, x1) {
    const shape = new THREE.Shape();
    const n = 28; // arc segments per slab: 7 slabs x 28 = very round HD silhouette
    for (let i = 0; i <= n; i++) {
      const x = x0 + ((x1 - x0) * i) / n;
      const y = Math.sqrt(Math.max(0, R * R - x * x));
      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    for (let i = 0; i <= n; i++) {
      const x = x1 - ((x1 - x0) * i) / n;
      shape.lineTo(x, -Math.sqrt(Math.max(0, R * R - x * x)));
    }
    const geo = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false, steps: 1 });
    const cx = (x0 + x1) / 2;
    geo.translate(-cx, 0, -T / 2); // pivot each slab around its own centre
    // Map the face texture across the whole coin (not per slab): UV from the original x/y
    const p = geo.attributes.position;
    const uv = geo.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      uv.setXY(i, (p.getX(i) + cx + R) / (2 * R), (p.getY(i) + R) / (2 * R));
    }
    return { geo, cx };
  }

  function buildCoin(def, R) {
    const T = R * 0.16;
    const face = def.botrix ? botrixFaceTexture() : cryptoFaceTexture(def);
    const faceMat = new THREE.MeshStandardMaterial({
      map: face,
      metalness: 0.25,
      roughness: 0.42,
      emissive: 0xffffff,
      emissiveMap: face,
      emissiveIntensity: 0.3,
    });
    const rimMat = new THREE.MeshStandardMaterial({ color: def.rim, metalness: 1, roughness: 0.3, emissive: def.color, emissiveIntensity: 0.18 });

    const holder = new THREE.Group();
    const spinner = new THREE.Group();
    holder.add(spinner);

    const slabs = [];
    for (let j = 0; j < SLICES; j++) {
      const x0 = -R + (2 * R * j) / SLICES;
      const x1 = -R + (2 * R * (j + 1)) / SLICES;
      const { geo, cx } = slabGeometry(R, T, x0, x1);
      // ExtrudeGeometry groups: 0 = front/back caps, 1 = cut + rim sides
      const mesh = new THREE.Mesh(geo, [faceMat, rimMat]);
      mesh.position.x = cx;
      spinner.add(mesh);
      const dir = new THREE.Vector3(cx / R + (rand() - 0.5) * 0.6, (rand() - 0.5) * 1.6, (rand() - 0.3) * 1.4).normalize();
      slabs.push({ mesh, cx, dir, spin: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).multiplyScalar(14) });
    }

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: GLOW, color: new THREE.Color(def.color), transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    glow.scale.setScalar(R * 3.6);
    holder.add(glow);

    // swarm of tiny coins (instanced): same face, small and chunky
    const miniGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.08, 32);
    miniGeo.rotateX(Math.PI / 2);
    const minis = new THREE.InstancedMesh(miniGeo, [rimMat, faceMat, faceMat], MINIS);
    minis.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    minis.frustumCulled = false;
    minis.visible = false;
    scene.add(minis);
    const miniData = Array.from({ length: MINIS }, () => ({
      delay: rand() * 0.1,
      size: 0.55 + rand() * 0.9,
      axis: new THREE.Vector3(rand() - 0.5, rand() - 0.5, rand() - 0.5).normalize(),
      speed: 1.5 + rand() * 4,
      phase: rand() * Math.PI * 2,
      fx: rand() * 2 - 1, // normalized screen target
      fy: rand() * 2 - 1,
      z: -8 + rand() * 14,
      target: new THREE.Vector3(),
    }));

    holder.visible = false;
    scene.add(holder);
    return { def, R, holder, spinner, slabs, glow, minis, miniData };
  }

  const coins = {};
  Object.keys(DEFS).forEach((k) => (coins[k] = buildCoin(DEFS[k], k === 'BOTRIX' ? (small ? 1.7 : 2.3) : small ? 1.5 : 2)));

  /* ---------- Shared blast FX: flash, shockwave ring, sparks ---------- */
  const flash = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: GLOW, color: 0xfff3cf, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending })
  );
  scene.add(flash);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.92, 1, 96),
    new THREE.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide })
  );
  scene.add(ring);

  const SPARKS = small ? 160 : 300;
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkDir = Array.from({ length: SPARKS }, () => {
    const u = rand() * 2 - 1;
    const t = rand() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    return { x: s * Math.cos(t), y: s * Math.sin(t), z: u * 0.6, dist: 5 + rand() * 13 };
  });
  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
  const sparkMat = new THREE.PointsMaterial({ size: 0.22, map: GLOW, color: 0xffe08a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  scene.add(sparks);

  /* ---------- Starfield ---------- */
  const stars = (function starfield() {
    const n = small ? 800 : 1500;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const palette = [new THREE.Color('#ffffff'), new THREE.Color('#cfe0ff'), new THREE.Color('#3d7bff'), new THREE.Color('#f5c84c')];
    for (let i = 0; i < n; i++) {
      const r = 40 + Math.random() * 120;
      const u = Math.random() * 2 - 1;
      const t = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      pos[i * 3] = r * s * Math.cos(t);
      pos[i * 3 + 1] = r * s * Math.sin(t);
      pos[i * 3 + 2] = r * u - 30;
      const c = palette[i % 4 === 0 ? 2 + (i % 8 === 0 ? 1 : 0) : Math.random() < 0.5 ? 0 : 1];
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const p = new THREE.Points(
      geo,
      new THREE.PointsMaterial({ size: 0.32, map: GLOW, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending })
    );
    scene.add(p);
    return p;
  })();

  /* ---------- Section anchors (cached; offsetTop ignores CSS transforms) ---------- */
  const SELECTORS = ['.hero', '#about', '#how', '#features', '#packages', '#referral', '#testimonials', '#faq', '.cta-banner', '.footer'];
  let anchors = [];
  function absTop(el) {
    let t = 0;
    for (let n = el; n; n = n.offsetParent) t += n.offsetTop;
    return t;
  }
  function measure() {
    const els = SELECTORS.map((s) => document.querySelector(s)).filter(Boolean);
    const lead = window.innerHeight * 0.35;
    anchors = els.map((el, i) => (i === 0 ? 0 : Math.max(0, absTop(el) - lead)));
  }

  // Coins alternate sides on every swap: right → left → right … (hero coin starts right)
  function basePos(i, mobile) {
    const side = i % 2 ? -1 : 1;
    if (mobile) return { x: side * 1.2, y: i === 0 ? -3.4 : -0.4 };
    return { x: side * (i === 0 ? 5.2 : 4.8), y: i === 0 ? -0.2 : 0 };
  }

  /* ---------- Mini-coin screen targets (fill the whole viewport) ---------- */
  function placeMiniTargets() {
    const aspect = window.innerWidth / window.innerHeight;
    const camZ = 19; // camera distance when the swarm is fully out
    const tanH = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2));
    Object.values(coins).forEach((c) =>
      c.miniData.forEach((m) => {
        const halfH = tanH * (camZ - m.z);
        m.target.set(m.fx * halfH * aspect * 0.98, m.fy * halfH * 0.98, m.z);
      })
    );
  }

  /* ---------- Input / resize ---------- */
  const mouse = { x: 0, y: 0 };
  window.addEventListener('pointermove', (e) => {
    mouse.x = e.clientX / window.innerWidth - 0.5;
    mouse.y = e.clientY / window.innerHeight - 0.5;
  });

  let dpr = DPR_MAX;
  function resize() {
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    placeMiniTargets();
    measure();
  }
  window.addEventListener('resize', resize);
  window.addEventListener('load', measure);
  if (window.ResizeObserver) new ResizeObserver(measure).observe(document.body);
  resize();

  /* ---------- Adaptive quality (hold ~60fps) ---------- */
  let windowFrames = 0;
  let windowSlow = 0;
  let cleanWindows = 0;
  function setDpr(v) {
    dpr = v;
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight, false);
  }
  function adapt(dt) {
    windowFrames++;
    if (dt > 1 / 48) windowSlow++;
    if (windowFrames < 60) return;
    const slowShare = windowSlow / windowFrames;
    windowFrames = 0;
    windowSlow = 0;
    if (slowShare > 0.1 && dpr > DPR_MIN) {
      setDpr(Math.max(DPR_MIN, dpr - 0.25));
      cleanWindows = 0;
    } else if (slowShare < 0.02) {
      if (++cleanWindows >= 10 && dpr < DPR_MAX) {
        setDpr(Math.min(DPR_MAX, dpr + 0.25));
        cleanWindows = 0;
      }
    } else cleanWindows = 0;
  }

  /* ---------- Warm-up: compile every shader + upload every texture now, so the first
     time a coin, swarm or blast appears mid-scroll there is no hitch ---------- */
  (function warmUp() {
    const toggled = [];
    scene.traverse((o) => {
      if (!o.visible) {
        o.visible = true;
        toggled.push(o);
      }
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      mats.forEach((m) => {
        if (m.map) renderer.initTexture(m.map);
        if (m.emissiveMap) renderer.initTexture(m.emissiveMap);
      });
    });
    renderer.compile(scene, camera);
    toggled.forEach((o) => (o.visible = false));
  })();

  /* ---------- Per-frame sequence ---------- */
  const dummy = new THREE.Object3D();
  const tmpV = new THREE.Vector3();
  let smoothScroll = window.scrollY;
  let lastScroll = window.scrollY;
  let velocity = 0;
  let time = 0;
  let lastOpacity = -1;
  let lastFov = BASE_FOV;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function segmentAt(y) {
    const n = anchors.length;
    if (n < 2) return { i: 0, p: 0, last: true };
    if (y <= anchors[0]) return { i: 0, p: 0, last: false };
    for (let i = 0; i < n - 1; i++) {
      if (y < anchors[i + 1]) return { i, p: (y - anchors[i]) / Math.max(1, anchors[i + 1] - anchors[i]), last: i === n - 2 };
    }
    return { i: n - 2, p: 1, last: true };
  }

  // Pose one coin. slice/tension/blast are 0..1 phases; scale lets a coin pop in.
  function poseCoin(c, x, y, scale, spinY, slice, tension, blast) {
    c.holder.visible = blast < 1 && scale > 0.001;
    if (!c.holder.visible) return;
    c.holder.position.set(x, y, 0);
    c.holder.scale.setScalar(scale);
    c.spinner.rotation.y = lerp(spinY, spinY + 0.55, slice);
    c.spinner.rotation.x = lerp(Math.sin(time * 0.4) * 0.1, -0.28, slice);
    c.spinner.rotation.z = Math.sin(time * 45) * 0.03 * tension * (1 - blast);
    const mid = (SLICES - 1) / 2;
    const blastOut = outExpo(blast);
    const shrink = 1 - smooth(clamp01((blast - 0.35) / 0.65));
    const jitter = tension * (1 - blast);
    c.slabs.forEach((s, j) => {
      const m = j - mid;
      s.mesh.position.set(
        s.cx + s.cx * 0.8 * slice + s.dir.x * blastOut * 16,
        Math.sin(time * 38 + j) * 0.05 * jitter + s.dir.y * blastOut * 12,
        (j % 2 ? 0.4 : -0.4) * slice + s.dir.z * blastOut * 10
      );
      s.mesh.rotation.set(
        Math.sin(time * 30 + j * 2) * 0.06 * jitter + s.spin.x * blast,
        m * 0.18 * slice + s.spin.y * blast,
        m * 0.03 * slice + s.spin.z * blast
      );
      s.mesh.scale.setScalar(Math.max(0.0001, (1 + 0.06 * jitter) * shrink));
    });
    c.glow.material.opacity = (0.45 + tension * 0.7) * (1 - blast);
    c.glow.scale.setScalar(c.R * (3.6 + tension * 2.2));
  }

  // whole-coin idle spin: face-on dwell, then a quick full flip
  function idleSpin() {
    const cyc = time * 0.16;
    const ph = cyc % 1;
    return Math.PI * 2 * (Math.floor(cyc) + (ph < 0.55 ? 0 : smooth((ph - 0.55) / 0.45))) + Math.sin(time * 0.7) * 0.18;
  }

  const clock = new THREE.Clock();
  // Auto-swap banner timing (seconds): rotate, slice + shake, then BLAST while the next coin swipes in
  const CYCLE = 4.4;
  const pos = { x: 0, y: 0, init: false };
  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    const sy = window.scrollY;
    velocity += (Math.abs(sy - lastScroll) / Math.max(dt, 0.001) / 1000 - velocity) * 0.12;
    lastScroll = sy;
    const warp = reduceMotion ? 0 : Math.min(velocity, 6);
    time += dt * (reduceMotion ? 0.2 : 1);

    smoothScroll += (sy - smoothScroll) * (1 - Math.pow(0.0008, dt));
    const { i, p, last } = segmentAt(smoothScroll);
    const mobile = window.innerWidth < 900;

    // ---- which coin is showing, and where we are in its swap cycle (time-driven, not scroll) ----
    const idx = Math.floor(time / CYCLE);
    const q = (time % CYCLE) / CYCLE;
    const c = coins[SEQUENCE[idx % SEQUENCE.length]];
    const nxt = coins[SEQUENCE[(idx + 1) % SEQUENCE.length]];
    Object.values(coins).forEach((k) => {
      if (k !== c && k !== nxt) {
        k.holder.visible = false;
        k.minis.visible = false;
      }
    });

    // the banner coin sits on the right in the hero; further down it glides to each section's side
    const target = basePos(i, mobile);
    if (!pos.init) {
      pos.x = target.x;
      pos.y = target.y;
      pos.init = true;
    }
    const follow = 1 - Math.pow(0.02, dt);
    pos.x += (target.x - pos.x) * follow;
    pos.y += (target.y - pos.y) * follow;
    const base = pos;

    // ---- phases of one swap ----
    const slice = smooth(clamp01((q - 0.56) / 0.14));
    const tension = clamp01((q - 0.64) / 0.1);
    const blast = clamp01((q - 0.74) / 0.24);
    const swapIn = clamp01((q - 0.74) / 0.2);
    const fadeAll = smooth(clamp01((q - 0.9) / 0.1));
    const push = smooth(clamp01((q - 0.56) / 0.18));
    const pull = smooth(clamp01((q - 0.74) / 0.1));
    const settle = smooth(clamp01((q - 0.84) / 0.16));

    // ---- camera: lean in while it slices, kick back at the blast, settle ----
    let camZ = lerp(16, 13.5, push);
    camZ = lerp(camZ, 17.5, pull);
    camZ = lerp(camZ, 16, settle);
    camera.position.x += (mouse.x * 1.4 - camera.position.x) * 0.05;
    camera.position.y += (-mouse.y * 0.9 - camera.position.y) * 0.05;
    camera.position.z = camZ;
    const fov = BASE_FOV + warp * 2 + tension * (1 - blast) * 3;
    if (Math.abs(fov - lastFov) > 0.01) {
      lastFov = fov;
      camera.fov = fov;
      camera.updateProjectionMatrix();
    }
    camera.lookAt(0, 0, 0);

    // ---- current coin: rotating, then slices, shakes and blasts ----
    const spin = idleSpin();
    poseCoin(c, base.x, base.y, 1, spin, slice, tension, blast);

    // ---- next coin: swipes in from the right (like a banner slide) as the old one blasts ----
    nxt.holder.visible = swapIn > 0;
    if (swapIn > 0) {
      const k = outExpo(swapIn);
      const from = mobile ? 6 : 10;
      poseCoin(nxt, base.x + (1 - k) * from, base.y, lerp(0.55, 1, outBack(swapIn)), spin + (1 - k) * 8, 0, 0, 0);
    }

    coinLight.position.set(base.x, base.y, 3);
    coinLight.intensity = 40 + tension * 60 + (blast > 0 && blast < 0.3 ? 200 * (1 - blast / 0.3) : 0);

    // ---- blast FX on the exploding coin ----
    const blastOut = outExpo(blast);
    const flashK = blast <= 0 ? 0 : blast < 0.08 ? blast / 0.08 : 1 - clamp01((blast - 0.08) / 0.35);
    flash.visible = flashK > 0;
    flash.position.set(base.x, base.y, 0.5);
    flash.scale.setScalar(4 + blastOut * 22);
    flash.material.opacity = flashK * 0.7;
    flash.material.color.set(c.def.light);

    ring.visible = blast > 0 && blast < 1;
    ring.position.set(base.x, base.y, 0);
    ring.scale.setScalar(1 + blastOut * 26);
    ring.material.opacity = (1 - blast) * 0.85;
    ring.material.color.set(c.def.light);

    sparks.visible = blast > 0 && blast < 1;
    if (sparks.visible) {
      for (let k = 0; k < SPARKS; k++) {
        const d = sparkDir[k];
        const r = blastOut * d.dist;
        sparkPos[k * 3] = base.x + d.x * r;
        sparkPos[k * 3 + 1] = base.y + d.y * r - blast * blast * 2.5;
        sparkPos[k * 3 + 2] = d.z * r;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkMat.opacity = 1 - blast;
      sparkMat.color.set(c.def.light);
    }

    // ---- tiny coins popping out across the whole screen ----
    const swarmOn = q > 0.74 && fadeAll < 1;
    c.minis.visible = swarmOn;
    if (swarmOn) {
      for (let k = 0; k < MINIS; k++) {
        const m = c.miniData[k];
        const kk = clamp01((q - 0.74 - m.delay * 0.6) / 0.1);
        const travel = outExpo(kk);
        tmpV.set(base.x, base.y, 0).lerp(m.target, travel);
        tmpV.y += Math.sin(time * 1.3 + m.phase) * 0.25 * travel - fadeAll * 1.5; // drift down as they fade
        tmpV.x += Math.cos(time * 0.9 + m.phase) * 0.18 * travel;
        dummy.position.copy(tmpV);
        dummy.quaternion.setFromAxisAngle(m.axis, time * m.speed + m.phase);
        dummy.scale.setScalar(Math.max(0.0001, m.size * outBack(kk) * (1 - fadeAll)));
        dummy.updateMatrix();
        c.minis.setMatrixAt(k, dummy.matrix);
      }
      c.minis.instanceMatrix.needsUpdate = true;
    }

    // ---- canvas opacity: full in the hero, softer behind content, punchy during the blast ----
    let op = i === 0 ? lerp(1, 0.62, smooth(clamp01(p / 0.5))) : last ? lerp(0.62, 1, smooth(clamp01(p / 0.6))) : 0.62;
    if (mobile) op = Math.min(op, 0.75);
    op = Math.min(1, op + flashK * 0.35 + (swarmOn ? 0.15 * (1 - fadeAll) : 0));
    if (Math.abs(op - lastOpacity) > 0.004) {
      lastOpacity = op;
      canvas.style.opacity = op.toFixed(3);
    }

    stars.rotation.y = time * 0.004;
    stars.rotation.x = Math.sin(time * 0.05) * 0.02;

    renderer.render(scene, camera);
    adapt(dt);
    if (!useTicker) requestAnimationFrame(frame);
  }

  // Share GSAP's ticker (the clock driving Lenis + ScrollTrigger): one loop, no drift.
  const useTicker = !!(window.gsap && window.gsap.ticker);
  if (useTicker) window.gsap.ticker.add(frame);
  else requestAnimationFrame(frame);
  document.documentElement.classList.add('has-universe');
})();
