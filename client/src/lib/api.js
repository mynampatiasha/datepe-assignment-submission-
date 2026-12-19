import { analyze, rankPhotos } from '../../../shared/scoring.js';

async function postJson(url, body) {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const ct = res.headers.get('content-type') || '';
  if (!ct.includes('application/json')) throw Object.assign(new Error('No API server'), { offline: true });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error || `Request failed (${res.status})`);
  return json;
}

const OFFLINE_NOTE = 'The API server isn’t running, so this report uses measurements only. Start the server to add the vision model.';

function local(metrics) {
  return { ...analyze(metrics, null), vision: { provider: null, used: false, note: OFFLINE_NOTE, observations: null } };
}

export async function analyzePhoto({ image, metrics }) {
  try {
    return await postJson('/api/analyze', { image, metrics });
  } catch (e) {
    if (e.offline || e instanceof TypeError) return local(metrics);
    throw e;
  }
}

export async function comparePhotos(photos) {
  try {
    const { ranked } = await postJson('/api/compare', { photos });
    return ranked;
  } catch (e) {
    if (e.offline || e instanceof TypeError) {
      return rankPhotos(photos.map((p) => ({ id: p.id, name: p.name, result: local(p.metrics) })));
    }
    throw e;
  }
}

export async function health() {
  try {
    const r = await fetch('/api/health');
    if (!(r.headers.get('content-type') || '').includes('json')) return { ok: false };
    return await r.json();
  } catch {
    return { ok: false };
  }
}
