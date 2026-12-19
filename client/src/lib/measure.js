// Measures the photo in the browser: size, exposure, sharpness, face
// position. Only face DETECTION + landmark models are loaded — no face
// recognition, age, gender or expression models are shipped or used.
import * as faceapi from '@vladmandic/face-api';

let modelsReady = null;
export function loadFaceModels() {
  if (!modelsReady) {
    const base = `${import.meta.env.BASE_URL}models`;
    modelsReady = Promise.all([
      faceapi.nets.tinyFaceDetector.loadFromUri(base),
      faceapi.nets.faceLandmark68TinyNet.loadFromUri(base),
    ]).then(() => true).catch((e) => { console.warn('Face models failed to load', e); return false; });
  }
  return modelsReady;
}

let ssdReady = null;
function loadSsdModel() {
  if (!ssdReady) {
    ssdReady = faceapi.nets.ssdMobilenetv1.loadFromUri(`${import.meta.env.BASE_URL}models`).then(() => true).catch(() => false);
  }
  return ssdReady;
}

const ACCEPTED =['image/jpeg', 'image/png', 'image/webp'];

export function loadImage(file) {
  return new Promise((resolve, reject) => {
    if (!file) return reject(new Error('No file selected.'));
    if (!ACCEPTED.includes(file.type)) return reject(new Error('Use a JPG, PNG or WebP photo. iPhone HEIC photos: share them as JPG first.'));
    if (file.size > 20 * 1024 * 1024) return reject(new Error('That file is over 20 MB. Choose a smaller photo.'));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => resolve({ img, url });
    img.onerror = () => reject(new Error('This file could not be opened as an image.'));
    img.src = url;
  });
}

function toCanvas(img, longSide) {
  const s = Math.min(1, longSide / Math.max(img.naturalWidth, img.naturalHeight));
  const c = document.createElement('canvas');
  c.width = Math.round(img.naturalWidth * s);
  c.height = Math.round(img.naturalHeight * s);
  c.getContext('2d', { willReadFrequently: true }).drawImage(img, 0, 0, c.width, c.height);
  return c;
}

// Greyscale + global stats in one pass.
function pixelStats(canvas) {
  const { width: w, height: h } = canvas;
  const d = canvas.getContext('2d').getImageData(0, 0, w, h).data;
  const gray = new Float32Array(w * h);
  let sum = 0, sum2 = 0, low = 0, high = 0, sat = 0;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    const r = d[i], g = d[i + 1], b = d[i + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    gray[p] = y;
    sum += y; sum2 += y * y;
    if (y < 8) low++;
    if (y > 247) high++;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    sat += mx === 0 ? 0 : (mx - mn) / mx;
  }
  const n = w * h;
  const mean = sum / n;
  return {
    gray, w, h,
    exposure: { mean, std: Math.sqrt(Math.max(0, sum2 / n - mean * mean)), clipLow: low / n, clipHigh: high / n },
    saturation: sat / n,
  };
}

// Variance of the Laplacian inside / outside a rectangle (pixel coords).
// Also returns edge density = share of pixels with a strong edge.
function laplacian(gray, w, h, rect, inside = true) {
  let n = 0, s = 0, s2 = 0, edges = 0;
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const inRect = rect && x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
      if (rect && inRect !== inside) continue;
      const i = y * w + x;
      const L = 4 * gray[i] - gray[i - 1] - gray[i + 1] - gray[i - w] - gray[i + w];
      s += L; s2 += L * L; n++;
      if (Math.abs(L) > 24) edges++;
    }
  }
  if (n < 50) return { variance: null, edgeDensity: null };
  const m = s / n;
  return { variance: s2 / n - m * m, edgeDensity: edges / n };
}

// Sharpness that doesn't change with brightness: we scale the region to a
// fixed contrast before measuring, so a dark photo isn't called "blurry".
function sharpness(gray, w, h, rect, inside = true) {
  let n = 0, s = 0, s2 = 0;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const inRect = rect && x >= rect.x && x < rect.x + rect.w && y >= rect.y && y < rect.y + rect.h;
      if (rect && inRect !== inside) continue;
      const v = gray[y * w + x]; s += v; s2 += v * v; n++;
    }
  }
  if (n < 50) return null;
  const m = s / n;
  const std = Math.sqrt(Math.max(1, s2 / n - m * m));
  const lap = laplacian(gray, w, h, rect, inside).variance;
  return lap == null ? null : lap * (50 / std) ** 2;
}

function clipping(gray, w, rect) {
  let n = 0, low = 0, high = 0;
  for (let y = Math.max(0, rect.y); y < rect.y + rect.h; y++) {
    for (let x = Math.max(0, rect.x); x < rect.x + rect.w; x++) {
      const v = gray[y * w + x];
      if (v === undefined) continue;
      n++;
      if (v < 8) low++;
      if (v > 247) high++;
    }
  }
  return n ? { clipLow: low / n, clipHigh: high / n } : { clipLow: 0, clipHigh: 0 };
}

/**
 * Measure everything. `onStep(id)` is called as each stage starts so the
 * UI can show real progress.
 */
export async function measurePhoto(img, onStep = () => {}) {
  const W = img.naturalWidth, H = img.naturalHeight;

  onStep('read');
  const small = toCanvas(img, 512);
  const stats = pixelStats(small);

  onStep('face');
  const detectCanvas = toCanvas(img, 1024);
  let detections = [];
  let faceDetector = 'ok';
  if (await loadFaceModels()) {
    try {
      // First pass is fast; if it finds nothing, look again at full detail
      // so small faces in wide shots aren't missed.
      for (const inputSize of [608, 1024]) {
        detections = await faceapi
          .detectAllFaces(detectCanvas, new faceapi.TinyFaceDetectorOptions({ inputSize, scoreThreshold: 0.4 }))
          .withFaceLandmarks(true);
        if (detections.length) break;
      }
      // Still nothing? Try the slower but sturdier SSD detector. It copes
      // better with sunglasses, hats and side angles.
      if (!detections.length && (await loadSsdModel())) {
        detections = await faceapi
          .detectAllFaces(detectCanvas, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.35 }))
          .withFaceLandmarks(true);
      }
    } catch (e) {
      console.warn(e);
      faceDetector = 'failed';
    }
  } else {
    faceDetector = 'failed';
  }

  const dw = detectCanvas.width, dh = detectCanvas.height;
  const faces = detections
    .map((d) => {
      const b = d.detection.box;
      const box = { x: b.x / dw, y: b.y / dh, w: b.width / dw, h: b.height / dh };
      const atEdge = box.x < 0.01 || box.y < 0.01 || box.x + box.w > 0.99 || box.y + box.h > 0.99;
      return { box, score: d.detection.score, areaRatio: box.w * box.h, atEdge, landmarks: d.landmarks };
    })
    .filter((f) => f.areaRatio > 0.002)
    .sort((a, b) => b.areaRatio - a.areaRatio);

  onStep('quality');
  let main = null;
  let faceSharp = null;
  let bg = laplacian(stats.gray, stats.w, stats.h, null);
  let bgSharp = null;
  if (faces.length) {
    const f = faces[0];
    const le = f.landmarks.getLeftEye(), re = f.landmarks.getRightEye();
    const avg = (pts) => pts.reduce((a, p) => ({ x: a.x + p.x / pts.length, y: a.y + p.y / pts.length }), { x: 0, y: 0 });
    const L = avg(le), R = avg(re);
    const rollDeg = (Math.atan2(R.y - L.y, R.x - L.x) * 180) / Math.PI;
    const eyeLineY = (L.y + R.y) / 2 / dh;
    const edge = 0.004;
    const cutOff = f.box.x < edge || f.box.y < edge || f.box.x + f.box.w > 1 - edge || f.box.y + f.box.h > 1 - edge;

    // Face rect in the 512px stats image.
    const rect = { x: Math.round(f.box.x * stats.w), y: Math.round(f.box.y * stats.h), w: Math.round(f.box.w * stats.w), h: Math.round(f.box.h * stats.h) };
    faceSharp = sharpness(stats.gray, stats.w, stats.h, rect, true);
    // Background = outside a generous box around the head and shoulders.
    const pad = { x: rect.x - rect.w * 0.8, y: rect.y - rect.h * 0.6, w: rect.w * 2.6, h: rect.h * 4 };
    bg = laplacian(stats.gray, stats.w, stats.h, pad, false);
    bgSharp = sharpness(stats.gray, stats.w, stats.h, pad, false);

    main = {
      box: f.box,
      areaRatio: f.areaRatio,
      centerX: f.box.x + f.box.w / 2,
      centerY: f.box.y + f.box.h / 2,
      eyeLineY,
      rollDeg,
      cutOff,
      ...clipping(stats.gray, stats.w, rect),
    };
  }

  const metrics = {
    width: W,
    height: H,
    exposure: stats.exposure,
    saturation: stats.saturation,
    sharpness: {
      global: sharpness(stats.gray, stats.w, stats.h, null),
      face: faceSharp,
      background: bgSharp,
    },
    bgBusyness: bg.edgeDensity ?? 0,
    faces: faces.map(({ box, score, areaRatio, atEdge }) => ({ box, score, areaRatio, atEdge })),
    main,
    faceDetector,
  };
  return metrics;
}

/** Smaller JPEG copy to send to the server / vision model. */
export function uploadCopy(img) {
  return toCanvas(img, 1024).toDataURL('image/jpeg', 0.85);
}
