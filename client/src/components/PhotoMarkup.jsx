import { useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import FilmFrame from './FilmFrame.jsx';
import { buildMarks } from '../lib/marks.js';
import { roughEllipse, cropCorners } from '../lib/sketch.js';

const draw = (delay) => ({
  initial: { pathLength: 0, opacity: 0 },
  animate: { pathLength: 1, opacity: 1 },
  transition: { pathLength: { duration: 0.8, delay, ease: 'easeInOut' }, opacity: { duration: 0.01, delay } },
});
const write = (delay) => ({
  initial: { opacity: 0, y: 6 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, delay },
});

// The photo with grease-pencil marks, a thirds grid, a crop preview and a loupe.
export default function PhotoMarkup({ url, metrics, result, frame = '1', compact = false }) {
  const [view, setView] = useState({ marks: true, grid: false, crop: false });
  const [loupe, setLoupe] = useState(null);
  const box = useRef(null);

  const W = 1000;
  const H = Math.round((1000 * metrics.height) / metrics.width);
  const marks = useMemo(() => buildMarks(metrics, result), [metrics, result]);
  const crop = result.crop?.usable ? result.crop : null;
  const stroke = Math.max(5, W * 0.007);
  const fontSize = Math.max(38, Math.min(W, H) * 0.06);

  const onMove = (e) => {
    if (compact || e.pointerType !== 'mouse') return;
    const r = box.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
    setLoupe(x < 0 || x > 1 || y < 0 || y > 1 ? null : { x, y, px: e.clientX - r.left, py: e.clientY - r.top });
  };

  return (
    <div className={`markup ${compact ? 'markup--compact' : ''}`}>
      <FilmFrame frame={frame}>
        <div
          ref={box}
          className="markup__photo"
          style={{ aspectRatio: `${metrics.width} / ${metrics.height}`, '--ratio': metrics.width / metrics.height }}
          onPointerMove={onMove}
          onPointerLeave={() => setLoupe(null)}
        >
          <img src={url} alt="Your analysed photo" draggable="false" />
          <svg className="markup__svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" aria-hidden="true">
            {view.grid && (
              <g className="mk-grid">
                {[1, 2].map((i) => <line key={`v${i}`} x1={(W * i) / 3} x2={(W * i) / 3} y1="0" y2={H} />)}
                {[1, 2].map((i) => <line key={`h${i}`} y1={(H * i) / 3} y2={(H * i) / 3} x1="0" x2={W} />)}
              </g>
            )}

            {view.crop && crop && (
              <motion.path
                className="mk-shade"
                fillRule="evenodd"
                d={`M0,0H${W}V${H}H0Z M${crop.x * W},${crop.y * H}h${crop.w * W}v${crop.h * H}h${-crop.w * W}Z`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
              />
            )}

            {view.marks && marks.map((m, i) => {
              const delay = 0.25 + i * 0.35;
              if (m.kind === 'face' || m.kind === 'other') {
                const cx = (m.box.x + m.box.w / 2) * W, cy = (m.box.y + m.box.h / 2) * H;
                const rx = m.box.w * W * 0.72, ry = m.box.h * H * 0.75;
                const right = cx + rx + fontSize * 5 < W;
                const lx = right ? cx + rx * 0.85 : cx - rx * 0.85;
                const ly = Math.max(fontSize, cy - ry * 0.95);
                return (
                  <g key={i} className={`mk mk--${m.kind === 'other' ? 'bad' : m.tone}`}>
                    <motion.path d={roughEllipse(cx, cy, rx, ry, 9 + i)} strokeWidth={m.kind === 'other' ? stroke * 0.7 : stroke} {...draw(delay)} />
                    <motion.text x={lx} y={ly} fontSize={m.kind === 'other' ? fontSize * 0.9 : fontSize} textAnchor={right ? 'start' : 'end'} {...write(delay + 0.6)}>
                      {m.kind === 'other' ? '?' : m.label}
                    </motion.text>
                  </g>
                );
              }
              if (m.kind === 'missing') {
                return (
                  <g key={i} className="mk mk--bad">
                    <motion.path d={roughEllipse(W / 2, H / 2, W * 0.28, H * 0.22, 5)} strokeWidth={stroke} {...draw(delay)} />
                    <motion.text x={W / 2} y={H / 2 + fontSize * 0.35} fontSize={fontSize * 1.1} textAnchor="middle" {...write(delay + 0.6)}>{m.label}</motion.text>
                  </g>
                );
              }
              if (m.kind === 'tilt') {
                const cx = (m.box.x + m.box.w / 2) * W, cy = m.eyeY * H;
                const a = (m.roll * Math.PI) / 180, len = m.box.w * W * 1.1;
                return (
                  <g key={i} className="mk mk--bad">
                    <motion.path d={`M${cx - Math.cos(a) * len},${cy - Math.sin(a) * len} L${cx + Math.cos(a) * len},${cy + Math.sin(a) * len}`} strokeWidth={stroke * 0.6} strokeDasharray="1 0" {...draw(delay)} />
                    <motion.path className="mk-level" d={`M${cx - len},${cy} L${cx + len},${cy}`} strokeWidth={stroke * 0.5} {...draw(delay + 0.3)} />
                  </g>
                );
              }
              if (m.kind === 'crop') {
                const c = m.crop;
                return (
                  <g key={i} className="mk mk--crop">
                    <motion.path d={cropCorners(c.x * W, c.y * H, c.w * W, c.h * H, W * 0.08)} strokeWidth={stroke} {...draw(delay)} />
                    <motion.rect x={c.x * W} y={c.y * H} width={c.w * W} height={c.h * H} className="mk-dash" strokeWidth={stroke * 0.4} {...write(delay + 0.4)} />
                    <motion.text x={c.x * W + fontSize * 0.4} y={(c.y + c.h) * H - fontSize * 0.5} fontSize={fontSize * 0.85} {...write(delay + 0.7)}>crop here</motion.text>
                  </g>
                );
              }
              return null;
            })}
          </svg>

          {loupe && (
            <div
              className="loupe"
              style={{
                left: loupe.px, top: loupe.py,
                backgroundImage: `url(${url})`,
                backgroundSize: `${box.current.offsetWidth * 3}px ${box.current.offsetHeight * 3}px`,
                backgroundPosition: `${-loupe.x * box.current.offsetWidth * 3 + 80}px ${-loupe.y * box.current.offsetHeight * 3 + 80}px`,
              }}
              aria-hidden="true"
            />
          )}
        </div>
      </FilmFrame>

      {!compact && (
        <div className="markup__tools" role="group" aria-label="Photo overlays">
          <Toggle on={view.marks} onClick={() => setView((v) => ({ ...v, marks: !v.marks }))}>Marks</Toggle>
          <Toggle on={view.grid} onClick={() => setView((v) => ({ ...v, grid: !v.grid }))}>Thirds grid</Toggle>
          {crop && <Toggle on={view.crop} onClick={() => setView((v) => ({ ...v, crop: !v.crop }))}>Crop preview</Toggle>}
          <span className="markup__hint">Hover the photo to inspect focus</span>
        </div>
      )}
    </div>
  );
}

function Toggle({ on, onClick, children }) {
  return (
    <button type="button" className={`chip ${on ? 'is-on' : ''}`} aria-pressed={on} onClick={onClick}>
      <span className="chip__box" aria-hidden="true" />
      {children}
    </button>
  );
}
