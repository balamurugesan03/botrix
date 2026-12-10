// Point these at your deployed app/API before going live.
const APP_LOGIN_URL = 'https://velocityx.info/login';
const APP_REGISTER_URL = 'https://velocityx.info/register';
const API_BASE_URL = 'https://velocityx.info/api';

document.querySelectorAll('[data-login-link]').forEach((el) => (el.href = APP_LOGIN_URL));
document.querySelectorAll('[data-register-link]').forEach((el) => (el.href = APP_REGISTER_URL));
document.getElementById('year').textContent = new Date().getFullYear();

// ---------- 3D "BOTRIX" wordmark ----------
// Splits each wordmark into letters so every letter can be extruded and animated in 3D
// (a travelling wave + shimmer, and a full flip when the brand is hovered).
document.querySelectorAll('.brand-word, .loader-word').forEach((word) => {
  const text = word.textContent.trim().toUpperCase();
  word.setAttribute('aria-label', text);
  word.classList.add('word3d');
  word.innerHTML = [...text]
    .map((ch, i) => `<span class="w3d-l" style="--i:${i}" data-ch="${ch}" aria-hidden="true">${ch}</span>`)
    .join('');
});

gsap.registerPlugin(ScrollTrigger);
gsap.config({ force3D: true });
ScrollTrigger.config({ ignoreMobileResize: true });

// ---------- Smooth scrolling (Lenis) driven by GSAP's ticker ----------
// One shared clock for Lenis, ScrollTrigger and every tween keeps scroll-linked
// animation locked to the display's refresh rate (no double rAF, no jitter).
const reduceMotionScroll = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (window.Lenis && !reduceMotionScroll) {
  const lenis = new Lenis({ duration: 1.1, easing: (t) => 1 - Math.pow(1 - t, 4), smoothWheel: true, anchors: { offset: -70 } });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
  window.__lenis = lenis;
}

// ---------- 3D coin edge geometry ----------
// Builds the beveled rim of each .coin3d as a ring of thin rotated slices, forming a
// true cylinder (front face + back face + edge) so the coin has real depth as it spins,
// instead of a flat circle faking rotation.
// The coin's faces are discs facing the camera (normal along Z), spinning around a
// vertical Y axis — like a coin twirled between two fingers, not a can standing on end.
// Each rim slice must therefore have its OWN normal pointing radially outward (in the
// XY plane) with its "height" running tangentially and its "width" running along Z
// (the coin's thickness) — that's what rotateZ(angle) rotateY(90deg) translateZ(radius)
// produces. (rotateY(angle) translateZ(radius) alone builds a cylinder standing on its
// end, which is the wrong orientation and pokes slices straight out at the camera.)
document.querySelectorAll('.coin3d-edge').forEach((edge) => {
  const radius = parseFloat(edge.dataset.radius) || 26;
  const thickness = parseFloat(edge.dataset.thickness) || 9;
  const count = parseInt(edge.dataset.slices, 10) || 18;
  const segLength = (2 * Math.PI * radius) / count + 0.8;

  for (let i = 0; i < count; i++) {
    const angle = (360 / count) * i;
    const slice = document.createElement('span');
    slice.style.width = `${thickness}px`;
    slice.style.height = `${segLength}px`;
    slice.style.marginLeft = `${-thickness / 2}px`;
    slice.style.marginTop = `${-segLength / 2}px`;
    slice.style.transform = `rotateZ(${angle}deg) rotateY(90deg) translateZ(${radius}px)`;
    edge.appendChild(slice);
  }
});


// ---------- Loader ----------
window.addEventListener('load', () => {
  gsap.to('#loader', {
    opacity: 0,
    duration: 0.5,
    delay: 0.2,
    onComplete: () => document.getElementById('loader').remove(),
  });
});

// ---------- Nav (glass + hide on scroll down / show on scroll up) ----------
const nav = document.getElementById('nav');
ScrollTrigger.create({
  start: 'top -60',
  onUpdate: (self) => {
    nav.classList.toggle('scrolled', self.scroll() > 60);
    if (!nav.classList.contains('open')) {
      const goingDown = self.direction === 1;
      nav.classList.toggle('nav-hidden', goingDown && self.scroll() > 220);
    }
  },
});

const navToggle = document.getElementById('navToggle');
navToggle.addEventListener('click', () => nav.classList.toggle('open'));
document.querySelectorAll('.nav-links a').forEach((a) =>
  a.addEventListener('click', () => nav.classList.remove('open'))
);

// ---------- Scroll progress bar ----------
const scrollProgress = document.getElementById('scrollProgress');
if (scrollProgress) {
  gsap.to(scrollProgress, {
    scaleX: 1,
    ease: 'none',
    scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 0.3 },
  });
}

// ---------- Hero entrance (fade + scale 0.8→1 + y 80→0 + Power4/Expo, 1.2s) ----------
gsap.set('.hero-title .w', { yPercent: 120, opacity: 0 });
gsap.set('.reveal-hero', { y: 80, scale: 0.9, opacity: 0 });

const heroTl = gsap.timeline({ defaults: { ease: 'expo.out' } });

heroTl
  .to('.hero-title .w', { yPercent: 0, opacity: 1, duration: 0.9, stagger: 0.03, ease: 'power4.out' })
  .to('.reveal-hero', { opacity: 1, y: 0, scale: 1, duration: 1.2, stagger: 0.12 }, '-=0.5');


// ---------- Scroll reveals ----------
gsap.set('.reveal', { y: 40, scale: 0.96 });
gsap.utils.toArray('.reveal').forEach((el) => {
  gsap.to(el, {
    opacity: 1,
    y: 0,
    scale: 1,
    duration: 1,
    ease: 'power4.out',
    scrollTrigger: { trigger: el, start: 'top 85%' },
  });
});

// Staggered grid children
function staggerGrid(selector) {
  document.querySelectorAll(selector).forEach((grid) => {
    const items = grid.children;
    gsap.set(items, { opacity: 0, y: 36 });
    gsap.to(items, {
      opacity: 1,
      y: 0,
      duration: 0.8,
      stagger: 0.1,
      ease: 'power4.out',
      scrollTrigger: { trigger: grid, start: 'top 85%' },
    });
  });
}
staggerGrid('.steps');
staggerGrid('.features-grid');
loadPackages();

// ---------- Live packages (admin-managed, from the trading platform API) ----------
function escapeHtml(str) {
  const div = document.createElement('div');
  div.textContent = str ?? '';
  return div.innerHTML;
}

function formatUsd(amount) {
  return Number(amount).toLocaleString('en-US', { maximumFractionDigits: 0 });
}

async function loadPackages() {
  const grid = document.getElementById('packagesGrid');
  try {
    const res = await fetch(`${API_BASE_URL}/packages/public`);
    if (!res.ok) throw new Error(`Request failed: ${res.status}`);
    const data = await res.json();
    const packages = data.packages || [];
    if (!packages.length) throw new Error('No active packages returned');

    const desc = document.getElementById('packagesDesc');
    if (desc) {
      desc.textContent =
        'Live packages configured by our team. Every package includes full dashboard access, daily ROI tracking, and referral eligibility.';
    }

    grid.innerHTML = packages
      .map(
        (pkg) => `
      <div class="package-card">
        <span class="package-name">${escapeHtml(pkg.name)}</span>
        <div class="package-range">$${formatUsd(pkg.minAmount)} <span>–</span> $${formatUsd(pkg.maxAmount)}</div>
        <p class="package-desc">${escapeHtml(pkg.description) || 'A curated investment tier with daily ROI and referral eligibility.'}</p>
        <ul class="package-features">
          <li>Daily ROI accrual</li>
          <li>Dashboard &amp; wallet access</li>
          <li>Referral income eligible</li>
        </ul>
        <a href="${APP_REGISTER_URL}" class="btn btn-outline btn-block">Get Started</a>
      </div>`
      )
      .join('');
  } catch (err) {
    // Backend unreachable or no active packages yet — keep the static sample cards already in the HTML.
  } finally {
    staggerGrid('.packages-grid');
  }
}

// ---------- Counters ----------
document.querySelectorAll('[data-counter]').forEach((el) => {
  const target = parseFloat(el.getAttribute('data-counter'));
  const prefix = el.getAttribute('data-prefix') || '';
  const suffix = el.getAttribute('data-suffix') || '';
  const counter = { val: 0 };

  ScrollTrigger.create({
    trigger: el,
    start: 'top 90%',
    once: true,
    onEnter: () => {
      gsap.to(counter, {
        val: target,
        duration: 1.8,
        ease: 'power2.out',
        onUpdate: () => {
          el.textContent = prefix + Math.floor(counter.val).toLocaleString('en-US') + suffix;
        },
      });
    },
  });
});

// ---------- FAQ accordion ----------
document.querySelectorAll('.faq-item').forEach((item) => {
  const q = item.querySelector('.faq-q');
  const a = item.querySelector('.faq-a');

  q.addEventListener('click', () => {
    const isOpen = item.classList.contains('open');

    document.querySelectorAll('.faq-item.open').forEach((openItem) => {
      if (openItem !== item) {
        openItem.classList.remove('open');
        gsap.to(openItem.querySelector('.faq-a'), { height: 0, duration: 0.35, ease: 'power2.inOut' });
      }
    });

    if (isOpen) {
      item.classList.remove('open');
      gsap.to(a, { height: 0, duration: 0.35, ease: 'power2.inOut' });
    } else {
      item.classList.add('open');
      gsap.set(a, { height: 'auto' });
      const full = a.offsetHeight;
      gsap.fromTo(a, { height: 0 }, { height: full, duration: 0.4, ease: 'power2.inOut' });
    }
  });
});

// ---------- Testimonial carousel ----------
const track = document.getElementById('testiTrack');
const dotsWrap = document.getElementById('testiDots');
const slides = track.children.length;
let current = 0;

for (let i = 0; i < slides; i++) {
  const dot = document.createElement('button');
  if (i === 0) dot.classList.add('active');
  dot.addEventListener('click', () => goTo(i));
  dotsWrap.appendChild(dot);
}

function goTo(index) {
  current = (index + slides) % slides;
  gsap.to(track, { xPercent: -100 * current, duration: 0.6, ease: 'power3.inOut' });
  [...dotsWrap.children].forEach((d, i) => d.classList.toggle('active', i === current));
}

let autoplay = setInterval(() => goTo(current + 1), 5500);
[track, dotsWrap].forEach((el) =>
  el.addEventListener('mouseenter', () => clearInterval(autoplay))
);
[track, dotsWrap].forEach((el) =>
  el.addEventListener('mouseleave', () => (autoplay = setInterval(() => goTo(current + 1), 5500)))
);

const finePointer = window.matchMedia('(pointer: fine)').matches;

// ---------- 3D section transitions ----------
// Each section tilts up out of depth as it enters, holds flat while read, then tilts away
// as it leaves - like panels floating past the camera in the Botrix universe behind them.
const reduceMotionSections = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
if (!reduceMotionSections) {
  gsap.utils.toArray('.section > .container, .cta-banner > .container').forEach((inner) => {
    const section = inner.parentElement;
    const tl = gsap.timeline({
      scrollTrigger: { trigger: section, start: 'top bottom', end: 'bottom top', scrub: true }, // Lenis already smooths
    });
    tl.fromTo(
      inner,
      { rotateX: 16, z: -260, y: 90, opacity: 0.15, transformOrigin: '50% 0%' },
      { rotateX: 0, z: 0, y: 0, opacity: 1, ease: 'power2.out', duration: 0.35 }
    )
      .to(inner, { duration: 0.4 })
      .to(inner, { rotateX: -10, z: -180, y: -50, opacity: 0.25, ease: 'power2.in', duration: 0.25 });

    // golden warp line sweeping across the top edge as the section arrives
    const line = document.createElement('div');
    line.className = 'warp-line';
    section.prepend(line);
    gsap
      .timeline({ scrollTrigger: { trigger: section, start: 'top 85%', toggleActions: 'play none none reverse' } })
      .to(line, { scaleX: 1, opacity: 1, duration: 0.7, ease: 'expo.out' })
      .to(line, { opacity: 0.18, duration: 1.2, ease: 'power2.out' });
  });

  // Package cards flip in from 3D, one after another
  ScrollTrigger.create({
    trigger: '#packagesGrid',
    start: 'top 82%',
    once: true,
    onEnter: () =>
      gsap.fromTo(
        '#packagesGrid > *',
        { rotateY: -75, z: -200, opacity: 0, transformOrigin: '0% 50%' },
        { rotateY: 0, z: 0, opacity: 1, duration: 1.1, stagger: 0.12, ease: 'expo.out', clearProps: 'transform' }
      ),
  });
}

// ---------- Cursor glow (desktop only) ----------
const cursorGlow = document.getElementById('cursorGlow');
if (cursorGlow && finePointer) {
  const glowX = gsap.quickTo(cursorGlow, 'x', { duration: 0.5, ease: 'power3.out' });
  const glowY = gsap.quickTo(cursorGlow, 'y', { duration: 0.5, ease: 'power3.out' });
  window.addEventListener('mousemove', (e) => {
    cursorGlow.classList.add('active');
    glowX(e.clientX);
    glowY(e.clientY);
  });
  document.addEventListener('mouseleave', () => cursorGlow.classList.remove('active'));
}

// ---------- Magnetic buttons ----------
if (finePointer) {
  document.querySelectorAll('.btn').forEach((btn) => {
    const btnX = gsap.quickTo(btn, 'x', { duration: 0.4, ease: 'power3.out' });
    const btnY = gsap.quickTo(btn, 'y', { duration: 0.4, ease: 'power3.out' });
    btn.addEventListener('mousemove', (e) => {
      const rect = btn.getBoundingClientRect();
      const x = e.clientX - rect.left - rect.width / 2;
      const y = e.clientY - rect.top - rect.height / 2;
      btnX(x * 0.25);
      btnY(y * 0.35);
    });
    btn.addEventListener('mouseleave', () => { btnX(0); btnY(0); });
  });
}

// ---------- Interactive 3D tilt cards ----------
if (finePointer) {
  document.querySelectorAll('.feature-card, .package-card, .step, .testimonial-card').forEach((card) => {
    card.style.transformPerspective = '900px';
    card.addEventListener('mousemove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width - 0.5;
      const y = (e.clientY - rect.top) / rect.height - 0.5;
      gsap.to(card, { rotateY: x * 8, rotateX: -y * 8, duration: 0.4, ease: 'power2.out' });
    });
    card.addEventListener('mouseleave', () => {
      gsap.to(card, { rotateY: 0, rotateX: 0, duration: 0.5, ease: 'power2.out' });
    });
  });
}

// ---------- Footer reveal (fade upward + line draw) ----------
const footer = document.querySelector('.footer');
if (footer) {
  gsap.set('.footer-grid, .footer-bottom', { opacity: 0, y: 40 });
  ScrollTrigger.create({
    trigger: footer,
    start: 'top 90%',
    once: true,
    onEnter: () => {
      footer.classList.add('line-drawn');
      gsap.to('.footer-grid, .footer-bottom', { opacity: 1, y: 0, duration: 1, stagger: 0.15, ease: 'power4.out' });
    },
  });
}

// ---------- Background particles ----------
(function initParticles() {
  const canvas = document.getElementById('particlesCanvas');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  let particles = [];
  let width, height;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Dual-tone palette — particles alternate between the brand cyan and violet accent.
  const PARTICLE_COLORS = [
    { dot: 'rgba(121, 166, 255, 0.6)', line: 'rgba(61, 123, 255,' },
    { dot: 'rgba(255, 224, 138, 0.6)', line: 'rgba(245, 200, 76,' },
  ];

  function resize() {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    const count = Math.min(70, Math.floor((width * height) / 22000));
    particles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.6 + 0.6,
      vx: (Math.random() - 0.5) * 0.25,
      vy: (Math.random() - 0.5) * 0.25,
      c: PARTICLE_COLORS[i % 2],
    }));
  }

  function tick() {
    ctx.clearRect(0, 0, width, height);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      if (p.x < 0 || p.x > width) p.vx *= -1;
      if (p.y < 0 || p.y > height) p.vy *= -1;

      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fillStyle = p.c.dot;
      ctx.fill();

      for (let j = i + 1; j < particles.length; j++) {
        const q = particles[j];
        const dx = p.x - q.x, dy = p.y - q.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < 120) {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(q.x, q.y);
          ctx.strokeStyle = `${p.c.line} ${0.12 * (1 - dist / 120)})`;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
    }
    if (!reduceMotion) requestAnimationFrame(tick);
  }

  window.addEventListener('resize', resize);
  resize();
  tick();

  // gentle scroll-linked parallax drift
  gsap.to(canvas, {
    yPercent: 8,
    ease: 'none',
    scrollTrigger: { trigger: document.body, start: 'top top', end: 'bottom bottom', scrub: 1 },
  });
})();
