import { useEffect, useRef } from 'react';
import coin from '../assets/botrix-coin.svg';
import './brand3d.css';

const EDGE_SLICES = 36;

// The Botrix coin as a real 3D object (CSS 3D): front face, back face and a gold rim made of
// slices, spinning continuously. Faster spin while its `.bx-brand` parent is hovered.
export function Logo3D({ size = 40 }) {
  const radius = size * 0.476; // coin rim radius inside the SVG
  const thick = Math.max(3, size * 0.11);
  const segLength = (2 * Math.PI * radius) / EDGE_SLICES + 0.8;
  return (
    <span className="bx-logo3d" style={{ '--size': `${size}px` }} aria-hidden="true">
      <span className="bx-logo3d-spin">
        <img className="bx-logo3d-face bx-logo3d-front" src={coin} alt="" />
        <img className="bx-logo3d-face bx-logo3d-back" src={coin} alt="" />
        <span className="bx-logo3d-edge">
          {Array.from({ length: EDGE_SLICES }, (_, i) => (
            <span
              key={i}
              style={{
                width: thick,
                height: segLength,
                marginLeft: -thick / 2,
                marginTop: -segLength / 2,
                transform: `rotateZ(${(360 / EDGE_SLICES) * i}deg) rotateY(90deg) translateZ(${radius}px)`,
              }}
            />
          ))}
        </span>
      </span>
    </span>
  );
}

// "BOTRIX" with every letter extruded in gold and riding a 3D wave; flips on brand hover.
export function Word3D({ text = 'BOTRIX', fontSize = 18, style }) {
  return (
    <span className="bx-word3d" aria-label={text} style={{ fontSize, ...style }}>
      {[...text].map((ch, i) => (
        <span key={i} className="bx-w3d-l" style={{ '--i': i }} aria-hidden="true">
          {ch}
        </span>
      ))}
    </span>
  );
}

// WebGL auto-swapping coin banner. Pass `anchorRef` to centre the coin on an element.
export function CoinBanner({ anchorRef, fx, fy, size, minis, stars, className, style }) {
  const ref = useRef(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return undefined;
    let dispose = null;
    let cancelled = false;
    // three.js is loaded on demand, so pages without a banner never download it
    import('../three/coinBanner').then(({ createCoinBanner }) => {
      if (cancelled) return;
      dispose = createCoinBanner(canvas, {
        anchor: anchorRef ? () => anchorRef.current : null,
        fx,
        fy,
        size,
        minis,
        stars,
      });
    });
    return () => {
      cancelled = true;
      if (dispose) dispose();
    };
  }, [anchorRef, fx, fy, size, minis, stars]);
  return <canvas ref={ref} className={`bx-coin-canvas ${className || ''}`} style={style} aria-hidden="true" />;
}
