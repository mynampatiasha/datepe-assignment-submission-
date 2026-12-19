// DatePe Photo Check — API server.
//   POST /api/analyze  { image: dataURL, metrics }      -> one report
//   POST /api/compare  { photos: [{ id, name, image, metrics }] } -> ranked reports
import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { observe, visionStatus } from './vision.js';
import { analyze, rankPhotos } from '../shared/scoring.js';

const app = express();
app.use(express.json({ limit: '15mb' }));

function validMetrics(m) {
  return m && Number.isFinite(m.width) && Number.isFinite(m.height) && m.exposure && m.sharpness && Array.isArray(m.faces);
}

async function analyzeOne({ image, metrics }) {
  if (!validMetrics(metrics)) throw Object.assign(new Error('Missing or invalid photo measurements.'), { status: 400 });
  const vision = await observe(image);
  const report = analyze(metrics, vision.observations);
  return { ...report, vision: { provider: vision.provider, used: !!vision.observations, note: vision.error, observations: vision.observations } };
}

app.get('/api/health', (_req, res) => res.json({ ok: true, ...visionStatus() }));

app.post('/api/analyze', async (req, res) => {
  try {
    res.json(await analyzeOne(req.body));
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

app.post('/api/compare', async (req, res) => {
  try {
    const photos = req.body?.photos;
    if (!Array.isArray(photos) || photos.length < 2 || photos.length > 3) {
      return res.status(400).json({ error: 'Send 2 or 3 photos to compare.' });
    }
    const results = [];
    for (const p of photos) results.push(await analyzeOne(p));
    const ranked = rankPhotos(photos.map((p, i) => ({ id: p.id, name: p.name, result: results[i] })));
    res.json({ ranked });
  } catch (err) {
    res.status(err.status || 500).json({ error: err.message });
  }
});

// In production, serve the built frontend from the same port.
const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, '..', 'client', 'dist');
app.use(express.static(dist));
app.get(/^(?!\/api).*/, (_req, res, next) => res.sendFile(path.join(dist, 'index.html'), (e) => e && next()));

const port = Number(process.env.PORT) || 8787;
app.listen(port, () => {
  const { provider } = visionStatus();
  console.log(`DatePe Photo Check API on http://localhost:${port}  (vision model: ${provider ?? 'off — measurements only'})`);
});
