// Asks a vision model to DESCRIBE the photo (never to score it).
// Works with Gemini, OpenAI or Anthropic — whichever key is in .env.
// With no key, returns null and the app scores from measurements only.
import { OPTIONS, sanitizeObservations } from '../shared/observations.js';

const list = (k) => OPTIONS[k].map((x) => `"${x}"`).join(' | ');

export const PROMPT = `You are a photo-quality inspector for a dating app's profile-photo checker.
Describe the PHOTO, not the person. Never judge attractiveness, body, age, gender,
race, skin tone, weight or any personal trait. Do not identify who the person is.

Answer with ONLY a JSON object with exactly these keys:
{
  "people_count": integer (number of people clearly visible),
  "main_face_visible": boolean (is one main person's face clearly visible?),
  "face_obstructions": array of zero or more of [${list('face_obstructions')}],
  "eye_contact": one of ${list('eye_contact')},
  "expression": one of ${list('expression')},
  "shot_type": one of ${list('shot_type')},
  "selfie_type": one of ${list('selfie_type')},
  "camera_angle": one of ${list('camera_angle')},
  "lighting": one of ${list('lighting')},
  "focus": one of ${list('focus')},
  "background": one of ${list('background')},
  "authenticity_issues": array of zero or more of [${list('authenticity_issues')}],
  "safety_flags": array of zero or more of [${list('safety_flags')}]
}
Rules: regular glasses are NOT an obstruction. "child_present" means a child is visible in the photo.
"contact_info" means phone numbers, emails or social handles are written in the image.
Use empty arrays when nothing applies. No extra keys, no commentary.`;

const TIMEOUT_MS = 25000;

function provider() {
  if (process.env.GEMINI_API_KEY) return 'gemini';
  if (process.env.OPENAI_API_KEY) return 'openai';
  if (process.env.ANTHROPIC_API_KEY) return 'anthropic';
  return null;
}

export const visionStatus = () => ({ provider: provider() });

function splitDataUrl(dataUrl) {
  const m = /^data:(image\/[a-z+]+);base64,(.+)$/i.exec(dataUrl || '');
  if (!m) throw new Error('Image must be a base64 data URL');
  return { mime: m[1], b64: m[2] };
}

async function post(url, headers, body) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify(body), signal: ctrl.signal });
    const json = await res.json();
    if (!res.ok) throw new Error(json?.error?.message || `HTTP ${res.status}`);
    return json;
  } finally {
    clearTimeout(timer);
  }
}

const CALLERS = {
  async gemini({ mime, b64 }) {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const json = await post(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
      { 'x-goog-api-key': process.env.GEMINI_API_KEY },
      {
        contents: [{ parts: [{ text: PROMPT }, { inline_data: { mime_type: mime, data: b64 } }] }],
        generationConfig: { temperature: 0, responseMimeType: 'application/json' },
      },
    );
    return json.candidates?.[0]?.content?.parts?.map((p) => p.text).join('') ?? '';
  },

  async openai({ mime, b64 }) {
    const model = process.env.OPENAI_MODEL || 'gpt-4o-mini';
    const json = await post(
      'https://api.openai.com/v1/chat/completions',
      { authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
      {
        model, temperature: 0, response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: [{ type: 'text', text: PROMPT }, { type: 'image_url', image_url: { url: `data:${mime};base64,${b64}` } }] }],
      },
    );
    return json.choices?.[0]?.message?.content ?? '';
  },

  async anthropic({ mime, b64 }) {
    const model = process.env.ANTHROPIC_MODEL || 'claude-haiku-5-5';
    const json = await post(
      'https://api.anthropic.com/v1/messages',
      { 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
      {
        model, max_tokens: 600, temperature: 0,
        messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: mime, data: b64 } }, { type: 'text', text: PROMPT }] }],
      },
    );
    return json.content?.map((c) => c.text).join('') ?? '';
  },
};

/** Returns { observations, provider, error } — observations may be null. */
export async function observe(dataUrl) {
  const p = provider();
  if (!p) return { observations: null, provider: null, error: null };
  try {
    const text = await CALLERS[p](splitDataUrl(dataUrl));
    // Models sometimes wrap JSON in ```fences``` — strip them.
    const cleaned = text.replace(/```(?:json)?/g, '').trim();
    const parsed = JSON.parse(cleaned.slice(cleaned.indexOf('{'), cleaned.lastIndexOf('}') + 1));
    const observations = sanitizeObservations(parsed);
    if (!observations) return { observations: null, provider: p, error: 'The vision model’s answer was incomplete, so it was ignored.' };
    return { observations, provider: p, error: null };
  } catch (err) {
    return { observations: null, provider: p, error: `Vision model unavailable (${err.message}).` };
  }
}
