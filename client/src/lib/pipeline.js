// The full analysis flow for one photo, with progress callbacks.
import { loadImage, measurePhoto, uploadCopy } from './measure.js';
import { analyzePhoto, comparePhotos } from './api.js';

export const STEPS = [
  { id: 'read', label: 'Reading size and exposure' },
  { id: 'face', label: 'Finding your face' },
  { id: 'quality', label: 'Checking focus and background' },
  { id: 'vision', label: 'Checking expression, eye contact and safety' },
  { id: 'score', label: 'Scoring and writing your fixes' },
];

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

export async function prepare(file, onStep) {
  const { img, url } = await loadImage(file);
  const metrics = await measurePhoto(img, onStep);
  window.__lastMetrics = metrics; // handy for debugging in the console
  return { img, url, metrics, image: uploadCopy(img) };
}

export async function runSingle(file, onStep) {
  const started = Date.now();
  const p = await prepare(file, onStep);
  onStep('vision');
  const result = await analyzePhoto({ image: p.image, metrics: p.metrics });
  onStep('score');
  // Keep the "developing" moment readable even when everything is fast.
  await wait(Math.max(350, 2000 - (Date.now() - started)));
  return { url: p.url, metrics: p.metrics, result };
}

export async function runCompare(files, onStep) {
  const started = Date.now();
  const prepared = [];
  for (const [i, f] of files.entries()) {
    prepared.push(await prepare(f.file, (s) => onStep(s, i)));
  }
  onStep('vision');
  const ranked = await comparePhotos(prepared.map((p, i) => ({ id: files[i].id, name: files[i].file.name, image: p.image, metrics: p.metrics })));
  onStep('score');
  await wait(Math.max(350, 2200 - (Date.now() - started)));
  return ranked.map((r) => {
    const i = files.findIndex((f) => f.id === r.id);
    return { ...r, url: prepared[i].url, metrics: prepared[i].metrics };
  });
}
