/* Botrix coin banner — the website's auto-swapping 3D coin, packaged for the React app.
 *
 * Every CYCLE seconds the coin (BOTRIX → BTC → ETH → …) rotates, slices into 3D slabs,
 * shakes, then BLASTS (flash, shockwave, sparks, tiny coins popping across the canvas)
 * while the next coin swipes in from the right.
 *
 *   const stop = createCoinBanner(canvas, { anchor: () => el, fx: 0.75, fy: 0.5, size: 0.32 });
 *
 * The canvas renders at its own CSS size. The coin is centred on the `anchor` element if one
 * is given (else at fx/fy of the canvas), and its radius is `size` × the anchor/canvas height.
 * Returns a cleanup function.
 */
import * as THREE from 'three';
import coinUrl from '../assets/botrix-coin.svg';

export function createCoinBanner(canvas, opts = {}) {
  const { anchor = null, fx = 0.75, fy = 0.5, size = 0.3, minis: miniCount, stars: showStars = true } = opts;

  let renderer;
  try {
    // MSAA on for HD coin edges; fill-rate is kept in budget by small glow sprites,
    // a light starfield and a high resolution floor (see adapt()).
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  } catch {
    return () => {};
  }

  const small = window.innerWidth < 900 || canvas.clientHeight < 300;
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
    img.src = coinUrl;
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
  const MINIS = miniCount ?? (small ? 50 : 110);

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
  const stars = !showStars ? null : (function starfield() {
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


  /* ---------- Sizing ---------- */
  const CAM_Z = 16;
  const tanH = Math.tan(THREE.MathUtils.degToRad(BASE_FOV / 2));
  let W = 1;
  let H = 1;
  function placeMiniTargets() {
    const aspect = W / H;
    Object.values(coins).forEach((c) =>
      c.miniData.forEach((m) => {
        const halfH = tanH * (CAM_Z + 2 - m.z);
        m.target.set(m.fx * halfH * aspect * 0.98, m.fy * halfH * 0.98, m.z);
      })
    );
  }
  let dpr = DPR_MAX;
  function resize() {
    W = Math.max(1, canvas.clientWidth);
    H = Math.max(1, canvas.clientHeight);
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    placeMiniTargets();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  // where the coin goes, in world units at z = 0, and how big
  const worldPerPx = () => (2 * tanH * CAM_Z) / H;
  function coinPlacement() {
    const el = typeof anchor === 'function' ? anchor() : anchor;
    const cr = canvas.getBoundingClientRect();
    let px = cr.width * fx;
    let py = cr.height * fy;
    let ph = cr.height;
    if (el) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 && r.height === 0) return null; // anchor hidden (e.g. mobile layout)
      px = r.left + r.width / 2 - cr.left;
      py = r.top + r.height / 2 - cr.top;
      ph = Math.min(r.height, r.width);
    }
    const k = worldPerPx();
    return { x: (px - cr.width / 2) * k, y: -(py - cr.height / 2) * k, r: ph * size * k };
  }

  /* ---------- Input ---------- */
  const mouse = { x: 0, y: 0 };
  const onMove = (e) => {
    mouse.x = e.clientX / window.innerWidth - 0.5;
    mouse.y = e.clientY / window.innerHeight - 0.5;
  };
  window.addEventListener('pointermove', onMove);

  /* ---------- Adaptive quality (hold ~60fps) ---------- */
  let windowFrames = 0;
  let windowSlow = 0;
  let cleanWindows = 0;
  function setDpr(v) {
    dpr = v;
    renderer.setPixelRatio(dpr);
    renderer.setSize(W, H, false);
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

  /* ---------- Warm-up: compile shaders + upload textures now (no hitch at the first blast) ---------- */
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

  /* ---------- Per-frame ---------- */
  const dummy = new THREE.Object3D();
  const tmpV = new THREE.Vector3();
  let time = 0;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  function idleSpin() {
    const cyc = time * 0.16;
    const ph = cyc % 1;
    return Math.PI * 2 * (Math.floor(cyc) + (ph < 0.55 ? 0 : smooth((ph - 0.55) / 0.45))) + Math.sin(time * 0.7) * 0.18;
  }

  const CYCLE = 4.4;
  const clock = new THREE.Clock();
  let raf = 0;
  let onScreen = true;
  const io = new IntersectionObserver(([e]) => {
    onScreen = e.isIntersecting;
    if (onScreen && !raf) {
      clock.getDelta();
      raf = requestAnimationFrame(frame);
    }
  });
  io.observe(canvas);

  function frame() {
    raf = 0;
    if (!onScreen) return; // paused while scrolled away; IntersectionObserver restarts it
    const dt = Math.min(clock.getDelta(), 0.05);
    time += dt * (reduceMotion ? 0.2 : 1);

    const place = coinPlacement();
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

    if (!place) {
      c.holder.visible = nxt.holder.visible = c.minis.visible = false;
      flash.visible = ring.visible = sparks.visible = false;
    } else {
      const base = place;
      const sc = (k) => place.r / k.R; // coin radius follows the anchor size

      const slice = smooth(clamp01((q - 0.56) / 0.14));
      const tension = clamp01((q - 0.64) / 0.1);
      const blast = clamp01((q - 0.74) / 0.24);
      const swapIn = clamp01((q - 0.74) / 0.2);
      const fadeAll = smooth(clamp01((q - 0.9) / 0.1));

      camera.position.x += (mouse.x * 0.8 - camera.position.x) * 0.05;
      camera.position.y += (-mouse.y * 0.5 - camera.position.y) * 0.05;
      camera.lookAt(0, 0, 0);

      const spin = idleSpin();
      poseCoin(c, base.x, base.y, sc(c), spin, slice, tension, blast);

      nxt.holder.visible = swapIn > 0;
      if (swapIn > 0) {
        const k = outExpo(swapIn);
        const from = place.r * 4.5;
        poseCoin(nxt, base.x + (1 - k) * from, base.y, sc(nxt) * lerp(0.55, 1, outBack(swapIn)), spin + (1 - k) * 8, 0, 0, 0);
      }

      coinLight.position.set(base.x, base.y, 3);
      coinLight.intensity = 40 + tension * 60 + (blast > 0 && blast < 0.3 ? 200 * (1 - blast / 0.3) : 0);

      const R = place.r / 2; // FX scale relative to a radius-2 coin
      const blastOut = outExpo(blast);
      const flashK = blast <= 0 ? 0 : blast < 0.08 ? blast / 0.08 : 1 - clamp01((blast - 0.08) / 0.35);
      flash.visible = flashK > 0;
      flash.position.set(base.x, base.y, 0.5);
      flash.scale.setScalar((4 + blastOut * 22) * R);
      flash.material.opacity = flashK * 0.7;
      flash.material.color.set(c.def.light);

      ring.visible = blast > 0 && blast < 1;
      ring.position.set(base.x, base.y, 0);
      ring.scale.setScalar((1 + blastOut * 26) * R);
      ring.material.opacity = (1 - blast) * 0.85;
      ring.material.color.set(c.def.light);

      sparks.visible = blast > 0 && blast < 1;
      if (sparks.visible) {
        for (let k = 0; k < SPARKS; k++) {
          const d = sparkDir[k];
          const r = blastOut * d.dist * R;
          sparkPos[k * 3] = base.x + d.x * r;
          sparkPos[k * 3 + 1] = base.y + d.y * r - blast * blast * 2.5 * R;
          sparkPos[k * 3 + 2] = d.z * r;
        }
        sparkGeo.attributes.position.needsUpdate = true;
        sparkMat.opacity = 1 - blast;
        sparkMat.color.set(c.def.light);
      }

      const swarmOn = q > 0.74 && fadeAll < 1;
      c.minis.visible = swarmOn;
      if (swarmOn) {
        const ms = Math.min(1, R * 1.2) ; // smaller mini coins on small banners
        for (let k = 0; k < MINIS; k++) {
          const m = c.miniData[k];
          const kk = clamp01((q - 0.74 - m.delay * 0.6) / 0.1);
          const travel = outExpo(kk);
          tmpV.set(base.x, base.y, 0).lerp(m.target, travel);
          tmpV.y += Math.sin(time * 1.3 + m.phase) * 0.25 * travel - fadeAll * 1.5;
          tmpV.x += Math.cos(time * 0.9 + m.phase) * 0.18 * travel;
          dummy.position.copy(tmpV);
          dummy.quaternion.setFromAxisAngle(m.axis, time * m.speed + m.phase);
          dummy.scale.setScalar(Math.max(0.0001, m.size * ms * outBack(kk) * (1 - fadeAll)));
          dummy.updateMatrix();
          c.minis.setMatrixAt(k, dummy.matrix);
        }
        c.minis.instanceMatrix.needsUpdate = true;
      }
    }

    if (stars) {
      stars.rotation.y = time * 0.004;
      stars.rotation.x = Math.sin(time * 0.05) * 0.02;
    }
    renderer.render(scene, camera);
    adapt(dt);
    raf = requestAnimationFrame(frame);
  }
  raf = requestAnimationFrame(frame);

  return function dispose() {
    cancelAnimationFrame(raf);
    raf = 0;
    onScreen = false;
    io.disconnect();
    ro.disconnect();
    window.removeEventListener('pointermove', onMove);
    scene.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      const mats = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
      mats.forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
    });
    if (scene.environment) scene.environment.dispose();
    renderer.dispose();
  };
}
