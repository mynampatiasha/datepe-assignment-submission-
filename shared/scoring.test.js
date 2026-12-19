// Quick checks for the scoring rules:  npm test
import assert from 'node:assert/strict';
import { analyze, rankPhotos } from './scoring.js';
import { sanitizeObservations } from './observations.js';
import { WEIGHTS } from './config.js';

const base = {
  width: 1080, height: 1350,
  exposure: { mean: 130, std: 55, clipLow: 0.01, clipHigh: 0.01 },
  saturation: 0.3,
  sharpness: { global: 250, face: 120, background: 30 },
  bgBusyness: 0.05,
  faces: [{ box: { x: 0.35, y: 0.2, w: 0.3, h: 0.25 }, score: 0.9, areaRatio: 0.075 }],
  main: { box: { x: 0.35, y: 0.2, w: 0.3, h: 0.25 }, areaRatio: 0.075, centerX: 0.5, centerY: 0.32, eyeLineY: 0.3, rollDeg: 2, cutOff: false, clipLow: 0, clipHigh: 0 },
  faceDetector: 'ok',
};
const goodAi = sanitizeObservations({
  people_count: 1, main_face_visible: true, face_obstructions: [], eye_contact: 'direct', expression: 'genuine_smile',
  shot_type: 'head_and_shoulders', selfie_type: 'not_selfie', camera_angle: 'eye_level', lighting: 'soft_even',
  focus: 'sharp', background: 'clean', authenticity_issues: [], safety_flags: [],
});
const withAi = (patch) => ({ ...goodAi, ...patch });

let n = 0;
const test = (name, fn) => { fn(); n++; console.log('✓', name); };

test('weights add up to 100', () => assert.equal(Object.values(WEIGHTS).reduce((a, b) => a + b, 0), 100));

test('a strong photo scores 9+ and is a lead photo', () => {
  const r = analyze(base, goodAi);
  assert.ok(r.score >= 9, r.score);
  assert.equal(r.verdict.id, 'lead');
});

test('sunglasses stop it being a lead photo', () => {
  const r = analyze(base, withAi({ face_obstructions: ['sunglasses'] }));
  assert.ok(r.score <= 6.5);
  assert.equal(r.fixes[0].id, 'sunglasses');
});

test('no face = do not use', () => {
  const r = analyze({ ...base, main: null, faces: [] }, withAi({ main_face_visible: false, people_count: 0 }));
  assert.equal(r.verdict.id, 'dont_use');
});

test('severe safety flag = do not use', () => {
  const r = analyze(base, withAi({ safety_flags: ['weapon'] }));
  assert.equal(r.verdict.id, 'dont_use');
  assert.ok(r.score <= 2);
});

test('group photo is capped', () => {
  const r = analyze(base, withAi({ people_count: 4 }));
  assert.ok(r.score <= 5.5);
  assert.ok(r.checks.length > 0, 'disagreement with detector is logged');
});

test('measurement beats the AI on blur', () => {
  const blurry = { ...base, sharpness: { global: 10, face: 5, background: 5 } };
  const r = analyze(blurry, withAi({ focus: 'sharp' }));
  assert.ok(r.factors.find((f) => f.id === 'focus').score < 4);
  assert.ok(r.checks.some((c) => c.includes('Kept the measurement')));
});

test('unknown AI values are dropped, not trusted', () => {
  const o = sanitizeObservations({ ...goodAi, expression: 'gorgeous', attractiveness: 10 });
  assert.equal(o.expression, null);
  assert.ok(!('attractiveness' in o));
});

test('fixes raise the projected score', () => {
  const r = analyze({ ...base, exposure: { mean: 50, std: 30, clipLow: 0.3, clipHigh: 0 } }, withAi({ expression: 'serious', eye_contact: 'away' }));
  const last = r.fixes.at(-1);
  assert.ok(last.scoreAfter > r.score);
});

test('ranking puts the best photo first', () => {
  const a = analyze(base, goodAi);
  const b = analyze(base, withAi({ face_obstructions: ['sunglasses'] }));
  const ranked = rankPhotos([{ id: 'b', result: b }, { id: 'a', result: a }]);
  assert.equal(ranked[0].id, 'a');
});

test('a half-visible face at the edge is not a group photo', () => {
  const edge = { box: { x: 0, y: 0.3, w: 0.08, h: 0.12 }, score: 0.6, areaRatio: 0.01, atEdge: true };
  const r = analyze({ ...base, faces: [...base.faces, edge] }, goodAi);
  assert.ok(!r.cap || r.cap.id !== 'group');
  assert.ok(r.factors.find((f) => f.id === 'background').issues.includes('distracting_people'));
});

test('sunglasses the detector misses are still scored from the AI', () => {
  const r = analyze({ ...base, main: null, faces: [] }, withAi({ face_obstructions: ['sunglasses'] }));
  assert.notEqual(r.verdict.id, 'dont_use');
  assert.equal(r.fixes[0].id, 'sunglasses');
});

console.log(`\n${n} checks passed`);
