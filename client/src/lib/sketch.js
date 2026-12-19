// Hand-drawn "grease pencil" shapes for the photo markup.
function rng(seed) {
  let s = seed % 2147483647 || 1;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

// Smooth path through points (Catmull-Rom -> cubic Bézier).
function smooth(pts) {
  let d = `M${pts[0][0].toFixed(1)},${pts[0][1].toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i], p1 = pts[i], p2 = pts[i + 1], p3 = pts[i + 2] || p2;
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += ` C${c1[0].toFixed(1)},${c1[1].toFixed(1)} ${c2[0].toFixed(1)},${c2[1].toFixed(1)} ${p2[0].toFixed(1)},${p2[1].toFixed(1)}`;
  }
  return d;
}

/** A loose circle that overshoots where it started, like a real pen mark. */
export function roughEllipse(cx, cy, rx, ry, seed = 7) {
  const r = rng(seed);
  const start = -Math.PI * (0.6 + r() * 0.3);
  const turns = 1.12 + r() * 0.08;
  const steps = 22;
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const a = start + t * turns * Math.PI * 2;
    const wobble = 1 + (r() - 0.5) * 0.06 + t * 0.06; // spirals out slightly
    pts.push([cx + Math.cos(a) * rx * wobble, cy + Math.sin(a) * ry * wobble]);
  }
  return smooth(pts);
}

/** Four L-shaped crop corners. */
export function cropCorners(x, y, w, h, len) {
  const l = Math.min(len, w / 3, h / 3);
  return [
    `M${x},${y + l} L${x},${y} L${x + l},${y}`,
    `M${x + w - l},${y} L${x + w},${y} L${x + w},${y + l}`,
    `M${x + w},${y + h - l} L${x + w},${y + h} L${x + w - l},${y + h}`,
    `M${x + l},${y + h} L${x},${y + h} L${x},${y + h - l}`,
  ].join(' ');
}

/** A quick tick mark. */
export function tick(x, y, s) {
  return `M${x},${y} q${s * 0.25},${s * 0.35} ${s * 0.4},${s * 0.45} q${s * 0.25},-${s * 0.7} ${s * 0.75},-${s}`;
}

/** Underline stroke with a little hook. */
export function underline(w, seed = 3) {
  const r = rng(seed);
  return `M2,${6 + r() * 2} C${w * 0.3},${2 + r() * 3} ${w * 0.6},${8 + r() * 2} ${w - 4},${3 + r() * 3}`;
}
