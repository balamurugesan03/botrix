import { useEffect, useRef } from 'react';
import classes from './Card3D.module.css';

const MAX_RY = 9; // left/right tilt, degrees
const MAX_RX = 7; // up/down tilt, degrees
const EDGE_LAYERS = 6; // stacked slabs that give the card its visible thickness

/**
 * Purely visual 3D card: follows the pointer with a spring tilt, has real thickness,
 * a cursor-tracking sheen, a rotating gold rim and floating parallax chips.
 * header: rendered on the front face, floating highest above the surface.
 */
export default function Card3D({ children, header }) {
  const cardRef = useRef(null);
  const tiltRef = useRef(null);

  useEffect(() => {
    const el = tiltRef.current;
    const card = cardRef.current;
    if (!el || !card) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const coarse = window.matchMedia('(pointer: coarse)').matches;
    const target = { x: 0, y: 0, mx: 50, my: 30 };
    const cur = { x: 0, y: 0, mx: 50, my: 30 };
    let damp = 1; // calmer while the user is typing
    let curDamp = 1;
    let raf = 0;

    const onMove = (e) => {
      const r = card.getBoundingClientRect();
      const nx = (e.clientX - (r.left + r.width / 2)) / (r.width * 0.9);
      const ny = (e.clientY - (r.top + r.height / 2)) / (r.height * 0.9);
      target.x = Math.max(-1, Math.min(1, nx));
      target.y = Math.max(-1, Math.min(1, ny));
      target.mx = Math.max(0, Math.min(100, ((e.clientX - r.left) / r.width) * 100));
      target.my = Math.max(0, Math.min(100, ((e.clientY - r.top) / r.height) * 100));
    };
    const onLeave = () => {
      target.x = 0;
      target.y = 0;
      target.mx = 50;
      target.my = 30;
    };
    const onFocusIn = (e) => {
      if (e.target.matches?.('input, textarea, select')) damp = 0.3;
    };
    const onFocusOut = () => {
      damp = 1;
    };

    const tick = (t) => {
      const k = 0.075;
      cur.x += (target.x - cur.x) * k;
      cur.y += (target.y - cur.y) * k;
      cur.mx += (target.mx - cur.mx) * k;
      cur.my += (target.my - cur.my) * k;
      curDamp += (damp - curDamp) * 0.05;

      // slow idle "breathing" drift so the card never looks frozen (and moves on touch screens)
      const s = t / 1000;
      const idleY = Math.sin(s * 0.7) * (coarse ? 4 : 1.4);
      const idleX = Math.cos(s * 0.55) * (coarse ? 3 : 1);

      const ry = (cur.x * MAX_RY + idleY) * curDamp;
      const rx = (-cur.y * MAX_RX + idleX) * curDamp;
      el.style.setProperty('--rx', `${rx.toFixed(3)}deg`);
      el.style.setProperty('--ry', `${ry.toFixed(3)}deg`);
      el.style.setProperty('--mx', `${cur.mx.toFixed(2)}%`);
      el.style.setProperty('--my', `${cur.my.toFixed(2)}%`);
      raf = requestAnimationFrame(tick);
    };

    if (!coarse) {
      window.addEventListener('pointermove', onMove, { passive: true });
      document.documentElement.addEventListener('pointerleave', onLeave);
    }
    card.addEventListener('focusin', onFocusIn);
    card.addEventListener('focusout', onFocusOut);
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', onMove);
      document.documentElement.removeEventListener('pointerleave', onLeave);
      card.removeEventListener('focusin', onFocusIn);
      card.removeEventListener('focusout', onFocusOut);
    };
  }, []);

  return (
    <div className={classes.scene}>
      <div className={classes.groundShadow} aria-hidden="true" />
      <div className={classes.enter}>
        <div ref={tiltRef} className={classes.tilt}>
          {Array.from({ length: EDGE_LAYERS }, (_, i) => (
            <div
              key={i}
              className={classes.edge}
              style={{ transform: `translateZ(${-(i + 1) * 3}px)` }}
              aria-hidden="true"
            />
          ))}

          <div ref={cardRef} className={classes.front}>
            <div className={classes.surface} aria-hidden="true">
              <div className={classes.grid} />
              <div className={classes.chart} />
              <div className={classes.sheen} />
              <div className={classes.glow} />
            </div>
            <div className={classes.rim} aria-hidden="true" />
            {header && <div className={classes.header}>{header}</div>}
            <div className={classes.content}>{children}</div>
          </div>

          {/* free-floating chips that hover in front of the card */}
          <div className={`${classes.chip} ${classes.chipCoin}`} aria-hidden="true">₿</div>
          <div className={`${classes.chip} ${classes.chipCandles}`} aria-hidden="true">
            <span style={{ height: 10 }} className={classes.cDown} />
            <span style={{ height: 16 }} className={classes.cUp} />
            <span style={{ height: 12 }} className={classes.cDown} />
            <span style={{ height: 22 }} className={classes.cUp} />
          </div>
          <div className={`${classes.chip} ${classes.chipLock}`} aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
              <rect x="5" y="11" width="14" height="10" rx="2" />
              <path d="M8 11V7a4 4 0 0 1 8 0v4" />
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
