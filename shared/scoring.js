// =====================================================================
//  SCORING ENGINE
//  Input:  metrics  — numbers measured from the pixels in the browser
//          ai       — cleaned vision-model observations (or null)
//  Output: verdict, score /10, per-factor breakdown, reasons, fixes.
//
//  Rule of thumb used everywhere below:
//    * Things we can MEASURE (sharpness, size, exposure, face count)
//      come from the measurements. If the AI disagrees, we keep the
//      measurement and log the disagreement in `checks`.
//    * Things we can't measure reliably (smile, eye contact, sunglasses,
//      clutter, filters, safety) come from the AI — but only from a
//      fixed list of options (see observations.js).
// =====================================================================
import { WEIGHTS, FACTOR_LABELS, T, CAPS, BANDS } from './config.js';
import { FIXES, pct } from './fixes.js';

const clamp = (x, lo = 0, hi = 10) => Math.min(hi, Math.max(lo, x));
// 0 when x <= a, 1 when x >= b, linear in between.
const ramp = (x, a, b) => clamp((x - a) / (b - a), 0, 1);
const round1 = (x) => Math.round(x * 10) / 10;

// A small helper that each factor uses to collect its result.
function factor(id) {
  return {
    id,
    label: FACTOR_LABELS[id],
    weight: WEIGHTS[id],
    score: 10,
    good: [],   // short sentences: what works
    bad: [],    // short sentences: what holds it back
    issues: [], // ids from FIXES
    source: 'measured',
  };
}

// ---------------------------------------------------------------- face
const OBSTRUCTION_PENALTY = { sunglasses: 3.5, mask: 5, hand_or_phone: 3, hair: 1.5, hat_shadow: 1.5 };
const OBSTRUCTION_WORDS = { sunglasses: 'Sunglasses hide your eyes.', mask: 'A mask covers your face.', hand_or_phone: 'Something blocks part of your face.', hair: 'Hair covers your eyes.', hat_shadow: 'A hat shades your eyes.' };

function applyObstructions(f, obs, ctx) {
  for (const o of obs) {
    f.score -= OBSTRUCTION_PENALTY[o];
    f.bad.push(OBSTRUCTION_WORDS[o]);
    f.issues.push(o);
  }
  if (obs.includes('sunglasses')) ctx.caps.push({ id: 'sunglasses', why: 'sunglasses hide your eyes' });
  if (obs.includes('mask') || obs.includes('hand_or_phone')) {
    ctx.caps.push({ id: 'face_covered', why: 'your face is partly covered' });
  }
}

function scoreFace(m, ai, ctx) {
  const f = factor('face');
  f.source = ai ? 'measured + AI' : 'measured';
  const main = m.main;

  if (!main) {
    if (m.sharpness.global != null && m.sharpness.global < T.globalSharpBlurry) {
      // So blurry the detector can't find a face: the fix is focus, not the face.
      f.score = 3;
      f.bad.push('The photo is too blurry to make out your face clearly.');
      ctx.caps.push({ id: 'very_blurry', why: 'the photo is too blurry' });
      return f;
    }
    if (ai?.main_face_visible && (ai.people_count ?? 1) >= 1) {
      f.score = 7;
      ctx.checks.push('Face detector found no face, but the vision model did. Used the vision model’s answer.');
      const obs = ai.face_obstructions ?? [];
      applyObstructions(f, obs, ctx);
      if (!obs.length) {
        f.score = 5.5;
        f.bad.push('Your face is hard to pick out — it may be turned away or very small.');
        f.issues.push('face_angle');
      }
      f.score = clamp(f.score);
    } else {
      f.score = 1;
      f.bad.push('We could not find a clear face in this photo.');
      f.issues.push('no_face');
      ctx.caps.push({ id: 'no_face', why: 'no clear face was found' });
    }
    return f;
  }

  // Size of the face in the frame.
  const a = main.areaRatio;
  let size;
  if (a < T.faceTiny) size = 3;
  else if (a < 0.04) size = 3 + 4 * ramp(a, T.faceTiny, 0.04);
  else if (a < 0.08) size = 7 + 3 * ramp(a, 0.04, 0.08);
  else if (a <= T.faceTooClose) size = 10;
  else size = 10 - 3 * ramp(a, T.faceTooClose, 0.7);
  f.score = size;

  if (a < T.faceTiny) ctx.caps.push({ id: 'tiny_face', why: 'your face is very small in the frame' });
  if (a < T.faceSmall) {
    f.bad.push(`Your face is small — about ${pct(a)} of the photo.`);
    f.issues.push('face_small');
  } else if (a > T.faceTooClose) {
    f.bad.push('The crop is very tight on your face.');
    f.issues.push('face_too_close');
  } else {
    f.good.push(`Your face is a good size in the frame (${pct(a)}).`);
  }

  if (main.cutOff) {
    f.score -= 2;
    f.bad.push('Part of your face is cut off by the edge.');
    f.issues.push('face_cut');
  }

  // Things covering the face — only the AI can see these.
  const obs = ai?.face_obstructions ?? [];
  applyObstructions(f, obs, ctx);
  if (ai && obs.length === 0) f.good.push('Nothing is covering your face or eyes.');

  f.score = clamp(f.score);
  return f;
}

// ---------------------------------------------------------------- focus
function scoreFocus(m, ai, ctx) {
  const f = factor('focus');
  const g = ramp(m.sharpness.global, T.globalSharpBlurry, T.globalSharpGood) * 10;
  let measured = g;
  if (m.sharpness.face != null) {
    const fs = ramp(m.sharpness.face, T.faceSharpBlurry, T.faceSharpGood) * 10;
    measured = 0.7 * fs + 0.3 * g; // the face matters more than the rest
    if (m.sharpness.face < T.faceSharpBlurry) {
      ctx.caps.push({ id: 'very_blurry', why: 'your face is blurry' });
    }
  }
  f.score = Math.max(2, measured);

  // Cross-check with the model. Measurements win, but log disagreement.
  if (ai?.focus) {
    if (ai.focus === 'blurry' && measured >= 7) {
      ctx.checks.push('Vision model said "blurry", but measured sharpness is high. Kept the measurement (−0.5 in case of motion blur).');
      f.score -= 0.5;
    } else if (ai.focus === 'sharp' && measured < 4) {
      ctx.checks.push('Vision model said "sharp", but measured sharpness is low. Kept the measurement.');
    }
  }

  if (f.score < 5.5) { f.bad.push('Your face looks soft or blurry.'); f.issues.push('blurry'); }
  else if (f.score >= 8) f.good.push('The photo is sharp and in focus.');

  // Resolution.
  const short = Math.min(m.width, m.height);
  if (short < T.minShortSide) {
    f.score -= 2;
    f.bad.push(`Low resolution (${m.width}×${m.height}px) — it will look pixelated.`);
    f.issues.push('low_res');
    ctx.caps.push({ id: 'low_res', why: 'the image is very low resolution' });
  } else if (short < T.goodShortSide) {
    f.score -= 1.5 * (1 - ramp(short, T.minShortSide, T.goodShortSide));
  } else {
    f.good.push(`High resolution (${m.width}×${m.height}px).`);
  }

  f.score = clamp(f.score);
  return f;
}

// ---------------------------------------------------------------- light
function scoreLight(m, ai, ctx) {
  const f = factor('light');
  f.source = ai ? 'measured + AI' : 'measured';
  const e = m.exposure;
  let s = 9;
  let dark = false;

  if (e.mean < T.meanLow || e.clipLow > T.clipLowBad) {
    s -= 1.5 + 2.5 * Math.max(ramp(T.meanLow - e.mean, 0, 40), ramp(e.clipLow, T.clipLowBad, 0.45));
    f.bad.push('The photo is underexposed — shadows have lost detail.');
    f.issues.push('underexposed');
    dark = true;
  }
  if (e.mean > T.meanHigh || e.clipHigh > T.clipHighBad) {
    s -= 1.5 + 2.5 * Math.max(ramp(e.mean - T.meanHigh, 0, 40), ramp(e.clipHigh, T.clipHighBad, 0.35));
    f.bad.push('Bright areas are blown out to pure white.');
    f.issues.push('overexposed');
  }
  if (e.mean < 45 || e.clipLow > 0.4 || e.mean > 220 || e.clipHigh > 0.3) {
    ctx.caps.push({ id: 'bad_exposure', why: 'the exposure is far off' });
  }
  if (e.std < T.flatContrast) {
    s -= 1.5;
    f.bad.push('Low contrast — the photo looks hazy.');
    f.issues.push('flat');
  }

  // Backlight: crushed shadows on the face while the scene has blown
  // highlights. Uses lost detail (clipping), not skin brightness.
  const measuredBacklit = m.main && m.main.clipLow > 0.12 && e.clipHigh > 0.06;
  const aiBacklit = ai?.lighting === 'backlit';
  if (measuredBacklit || aiBacklit) {
    s -= measuredBacklit ? 2.5 : 1.5;
    f.bad.push('You are backlit, so your face is in shadow.');
    f.issues.push('backlit');
    if (aiBacklit && !measuredBacklit) ctx.checks.push('Vision model saw backlight; measurements only partly agree, so a smaller penalty was used.');
  }

  if (ai?.lighting) {
    const L = ai.lighting;
    if (L === 'soft_even' || L === 'natural_daylight') {
      s += 1;
      f.good.push(L === 'soft_even' ? 'Soft, even light on your face.' : 'Natural daylight.');
    } else if (L === 'harsh_shadows') {
      s -= 2.5; f.bad.push('Harsh light casts strong shadows.'); f.issues.push('harsh_light');
    } else if (L === 'dim') {
      s -= dark ? 0.5 : 1.5; // don't punish the same darkness twice
      if (!dark) { f.bad.push('The scene is dim.'); f.issues.push('dim'); }
    } else if (L === 'flash') {
      s -= 1.5; f.bad.push('Direct flash flattens the face.'); f.issues.push('flash');
    } else if (L === 'mixed') {
      s -= 0.5;
    }
  }
  if (f.bad.length === 0 && !ai) f.good.push('Exposure is well balanced.');

  f.score = clamp(s);
  return f;
}

// ---------------------------------------------------------------- expression
function scoreExpression(m, ai) {
  const f = factor('expression');
  f.source = 'AI';
  if (!ai || (!ai.eye_contact && !ai.expression)) {
    f.score = 6;
    f.source = 'not assessed';
    f.bad.push('Expression wasn’t checked — the vision model is off.');
    return f;
  }
  const eye = { direct: 10, partial: 7, away: 5, eyes_not_visible: 3 }[ai.eye_contact] ?? 6;
  const exp = { genuine_smile: 10, soft_smile: 8.5, neutral: 6.5, serious: 5.5, forced: 5, eyes_closed: 3 }[ai.expression] ?? 6;
  f.score = clamp(0.45 * eye + 0.55 * exp);

  if (ai.eye_contact === 'direct') f.good.push('Direct eye contact with the camera.');
  if (ai.eye_contact === 'away' || ai.eye_contact === 'partial') { f.bad.push('You’re looking away from the camera.'); f.issues.push('eye_away'); }

  if (ai.expression === 'genuine_smile') f.good.push('A genuine, relaxed smile.');
  else if (ai.expression === 'soft_smile') f.good.push('A warm, soft smile.');
  else if (ai.expression === 'neutral' || ai.expression === 'serious') { f.bad.push('Your expression is serious, which can feel distant.'); f.issues.push('no_smile'); }
  else if (ai.expression === 'forced') { f.bad.push('The smile looks a little posed.'); f.issues.push('forced_smile'); }
  else if (ai.expression === 'eyes_closed') { f.bad.push('Your eyes are closed.'); f.issues.push('eyes_closed'); }
  return f;
}

// ---------------------------------------------------------------- framing
function scoreFraming(m, ai) {
  const f = factor('framing');
  f.source = ai ? 'measured + AI' : 'measured';

  // Aspect ratio: apps show tall cards (roughly 4:5 to 9:16).
  const r = m.width / m.height;
  let aspect = 10;
  if (r > 1.6) aspect = 5;
  else if (r > 1.1) aspect = 7;
  else if (r > 0.9) aspect = 9;
  else if (r < 0.45) aspect = 7;
  if (r > 1.1) { f.bad.push('Wide photo — the app will crop it into a tall card.'); f.issues.push('wide_aspect'); }

  // Where the eyes sit. Classic portrait rule: about a third from the top.
  let position = 8;
  if (m.main) {
    const y = m.main.eyeLineY;
    position = 10;
    if (y > 0.55) { position = 10 - 5 * ramp(y, 0.55, 0.8); f.bad.push('Lots of empty space above your head.'); f.issues.push('low_in_frame'); }
    else if (y < 0.15) { position = 6; f.bad.push('Your head is pressed against the top edge.'); f.issues.push('too_high'); }
    else if (y >= 0.25 && y <= 0.45) f.good.push('Your eyes sit near the upper third — a classic portrait crop.');

    if (Math.abs(m.main.centerX - 0.5) > 0.3) position -= 1.5;
    if (Math.abs(m.main.rollDeg) > T.tiltDeg) {
      position -= 1.5;
      f.bad.push('The photo is tilted.');
      f.issues.push('tilt');
    }
  }

  // Shot type & pose from the model.
  let shot = 8;
  if (ai?.shot_type) {
    shot = { close_up: 9.5, head_and_shoulders: 10, half_body: 9, full_body: 7, distant: 4 }[ai.shot_type];
    if (ai.shot_type === 'distant' || (ai.shot_type === 'full_body' && (m.main?.areaRatio ?? 0) < T.faceSmall)) {
      if (!f.issues.includes('too_far')) { f.bad.push('You are far from the camera.'); f.issues.push('too_far'); }
    }
    if (ai.shot_type === 'head_and_shoulders' || ai.shot_type === 'half_body') f.good.push('A natural head-and-shoulders style shot.');
  }
  let penalty = 0;
  if (ai?.camera_angle === 'high' || ai?.camera_angle === 'low') { penalty += 1; f.bad.push('Shot from a high or low angle.'); f.issues.push('angle'); }
  if (ai?.selfie_type === 'mirror_selfie') { penalty += 2; f.bad.push('Mirror selfie — the phone hides part of you.'); f.issues.push('mirror_selfie'); }
  if (ai?.selfie_type === 'arm_selfie') penalty += 0.5;

  f.score = clamp(0.25 * aspect + 0.35 * position + 0.4 * shot - penalty);
  return f;
}

// ---------------------------------------------------------------- background
function scoreBackground(m, ai, ctx) {
  const f = factor('background');
  f.source = ai ? 'measured + AI' : 'measured';
  const measured = 9.5 - 4.5 * ramp(m.bgBusyness, T.cleanEdges, T.busyEdges);

  let s = measured;
  if (ai?.background) {
    const fromAi = { clean: 9.5, pleasant_scene: 10, busy: 5, messy: 3.5, distracting_people: 4 }[ai.background];
    s = 0.7 * fromAi + 0.3 * measured;
    if (ai.background === 'messy') { f.bad.push('The background looks cluttered.'); f.issues.push('messy_bg'); }
    if (ai.background === 'distracting_people') { f.bad.push('Other people in the background draw attention.'); f.issues.push('distracting_people'); }
    if (ai.background === 'busy') { f.bad.push('The background is busy.'); f.issues.push('busy_bg'); }
    if (ai.background === 'pleasant_scene') f.good.push('A pleasant setting that adds context.');
    if (ai.background === 'clean') f.good.push('A clean background keeps focus on you.');
  } else if (m.bgBusyness > T.busyEdges) {
    f.bad.push('The background is busy.'); f.issues.push('busy_bg');
  } else if (m.bgBusyness < T.cleanEdges) {
    f.good.push('A clean background keeps focus on you.');
  }

  // Portrait-style blur: face sharper than the background (OkCupid found
  // shallow depth of field photos did best).
  if (m.sharpness.face != null && m.sharpness.background != null && m.sharpness.face > 2 * m.sharpness.background && m.sharpness.face > T.faceSharpBlurry * 2) {
    s += 0.8;
    f.good.push('The background is softly blurred, so you stand out.');
  }

  // Group photo: decided from measured face count, checked against AI.
  const mainArea = m.main?.areaRatio ?? 0;
  const others = m.faces.slice(1);
  const bigFaces = 1 + others.filter((x) => x.areaRatio >= mainArea * 0.4 && !x.atEdge).length;
  const bystanders = others.filter((x) => x.areaRatio >= mainArea * 0.1 && (x.areaRatio < mainArea * 0.4 || x.atEdge)).length;
  const aiCount = ai?.people_count ?? null;
  let group = m.main != null && bigFaces >= 2;
  if (!group && bystanders > 0 && !f.issues.includes('distracting_people')) {
    s -= 1.5;
    f.bad.push('Someone else is partly in the shot.');
    f.issues.push('distracting_people');
  }
  if (aiCount != null && aiCount >= 2 && !group) {
    ctx.checks.push(`Vision model counted ${aiCount} people; face detector found ${bigFaces} clear face(s). Treated as a group photo.`);
    group = true;
  } else if (aiCount === 1 && group) {
    ctx.checks.push(`Face detector found ${bigFaces} faces; vision model counted 1 person (maybe a poster or reflection). Kept the detector result.`);
  }
  if (aiCount === 1 && bystanders > 0) {
    ctx.checks.push('Face detector saw a partial face near the edge; vision model counted 1 person. Treated it as background, not a group photo.');
  }
  if (group) {
    s -= 2;
    f.bad.push('Group photo — it’s not obvious which one is you.');
    f.issues.push('group');
    ctx.caps.push({ id: 'group', why: 'it’s a group photo' });
  }

  f.score = clamp(s);
  return f;
}

// ---------------------------------------------------------------- authenticity & safety
function scoreAuthenticity(m, ai, ctx) {
  const f = factor('authenticity');
  f.source = ai ? 'measured + AI' : 'measured';
  let s = 10;

  const issues = ai?.authenticity_issues ?? [];
  const pen = { heavy_filter: 3, beauty_filter: 3, ai_generated_look: 4, screenshot: 4, text_overlay: 3, meme: 6, watermark: 2.5 };
  const words = {
    heavy_filter: 'A heavy filter changes how you look.',
    beauty_filter: 'Skin-smoothing or beauty filter detected.',
    ai_generated_look: 'It may look AI-generated or heavily edited.',
    screenshot: 'It looks like a screenshot, not an original photo.',
    text_overlay: 'There’s text or stickers on the photo.',
    meme: 'It looks like a meme rather than a photo of you.',
    watermark: 'There’s a watermark on the photo.',
  };
  for (const i of issues) {
    s -= pen[i];
    f.bad.push(words[i]);
    const id = ['screenshot', 'text_overlay', 'meme', 'watermark'].includes(i) ? 'overlay' : i;
    if (!f.issues.includes(id)) f.issues.push(id);
  }

  if (m.saturation > 0.62) {
    s -= 1.5;
    f.bad.push('Colours look heavily boosted.');
    f.issues.push('oversaturated');
  }
  if (ai && issues.length === 0 && m.saturation <= 0.62) f.good.push('Looks like a real, unedited photo.');
  if (!ai) f.source = 'measured (basic)';

  // Safety: from the model's fixed flag list.
  const flags = ai?.safety_flags ?? [];
  const severe = flags.filter((x) => ['nudity', 'weapon', 'drugs', 'violence'].includes(x));
  if (severe.length) {
    ctx.flags.push(...severe);
    ctx.caps.push({ id: 'severe_safety', why: `it may break photo rules (${severe.join(', ')})` });
    f.issues.push('severe_safety');
    f.bad.push('This photo may break dating app photo rules.');
  }
  for (const flag of ['suggestive', 'contact_info', 'child_present']) {
    if (flags.includes(flag)) {
      ctx.flags.push(flag);
      ctx.caps.push({ id: flag, why: { suggestive: 'it may read as too revealing', contact_info: 'it shows contact details', child_present: 'it includes a child' }[flag] });
      f.issues.push(flag);
    }
  }

  f.score = clamp(s);
  return f;
}

// ---------------------------------------------------------------- crop suggestion
// A 4:5 crop with your face filling ~38% of the width and eyes 1/3 down.
export function suggestCrop(m) {
  if (!m.main) return null;
  const W = m.width, H = m.height;
  const b = m.main.box;
  const faceW = b.w * W;
  let cw = faceW / 0.38;
  let ch = cw * 1.25;
  if (cw > W) { cw = W; ch = cw * 1.25; }
  if (ch > H) { ch = H; cw = ch / 1.25; }
  const cx = (b.x + b.w / 2) * W;
  const eyeY = m.main.eyeLineY * H;
  const x = clamp(cx - cw / 2, 0, W - cw);
  const y = clamp(eyeY - ch * 0.36, 0, H - ch);
  const area = (cw * ch) / (W * H);
  return {
    x: x / W, y: y / H, w: cw / W, h: ch / H,
    pixelWidth: Math.round(cw),
    usable: area < 0.8 && cw >= 500,
  };
}

// ---------------------------------------------------------------- combine
function combine(factors, caps) {
  const raw = factors.reduce((sum, f) => sum + (f.weight * f.score) / 100, 0);
  let cap = 10, capBy = null;
  for (const c of caps) {
    if (CAPS[c.id] < cap) { cap = CAPS[c.id]; capBy = c; }
  }
  return { raw, score: Math.min(raw, cap), cap: capBy ? { ...capBy, value: cap } : null };
}

function verdictFor(score, caps) {
  const ids = caps.map((c) => c.id);
  if (ids.includes('severe_safety') || ids.includes('no_face')) {
    return { id: 'dont_use', label: 'Don’t use this photo', suitable: false };
  }
  if (score >= BANDS.lead) return { id: 'lead', label: 'Use it — great as your first photo', suitable: true };
  if (score >= BANDS.use) return { id: 'use', label: 'Good to use', suitable: true };
  return { id: 'retake', label: 'Not yet — retake it', suitable: false };
}

/** Main entry point. */
export function analyze(metrics, ai = null) {
  const ctx = { caps: [], checks: [], flags: [] };
  if (!ai) ctx.caps.push({ id: 'unverified', why: 'expression, sunglasses and safety couldn’t be checked without the vision model' });
  if (ai?._dropped?.length) ctx.checks.push(`Ignored vision-model answers that weren’t on the allowed list: ${ai._dropped.join('; ')}.`);

  const factors = [
    scoreFace(metrics, ai, ctx),
    scoreExpression(metrics, ai, ctx),
    scoreFocus(metrics, ai, ctx),
    scoreLight(metrics, ai, ctx),
    scoreFraming(metrics, ai, ctx),
    scoreAuthenticity(metrics, ai, ctx),
    scoreBackground(metrics, ai, ctx),
  ];
  const { raw, score, cap } = combine(factors, ctx.caps);
  const crop = suggestCrop(metrics);
  const verdict = verdictFor(score, ctx.caps);

  // Where the points went: how much each factor cost vs a perfect 10.
  const losses = factors
    .map((f) => ({ id: f.id, label: f.label, lost: round1((f.weight * (10 - f.score)) / 100) }))
    .filter((l) => l.lost >= 0.2)
    .sort((a, b) => b.lost - a.lost);

  const result = {
    score: round1(score),
    rawScore: round1(raw),
    display: Math.max(1, Math.round(score - 0.01)), // 6.5 shows as 6, so a "held at 6.5" cap reads right
    verdict,
    cap,
    factors: factors.map((f) => ({ ...f, score: round1(f.score) })),
    strengths: factors.flatMap((f) => f.good),
    weaknesses: factors.flatMap((f) => f.bad),
    losses,
    checks: ctx.checks,
    flags: ctx.flags,
    crop,
    aiUsed: !!ai,
  };
  result.why = explain(result);
  result.fixes = planFixes(metrics, factors, ctx.caps, result);
  return result;
}

// Plain-English "why this score".
function explain(r) {
  const top = r.losses.slice(0, 2);
  const parts = [];
  if (r.cap && r.rawScore - r.cap.value >= 0.3) {
    const hard = ['no_face', 'severe_safety'].includes(r.cap.id);
    parts.push(`The score is held at ${r.cap.value}/10 because ${r.cap.why}.${hard ? '' : ` Without that it would be about ${r.rawScore}.`}`);
  }
  if (top.length === 0) {
    parts.push('Every factor scores highly — there’s very little left to gain.');
  } else {
    const names = top.map((t) => `${t.label.toLowerCase()} (−${t.lost})`).join(' and ');
    parts.push(`${r.display >= 9 ? 'Small deductions' : 'It loses the most points'} on ${names}.`);
  }
  return parts.join(' ');
}

// Work out the fixes, how many points each is worth, and the score you
// would reach by doing the top ones in order.
function planFixes(metrics, factors, caps, result) {
  const ids = [...new Set(factors.flatMap((f) => f.issues))].filter((id) => FIXES[id]);
  const current = factors.map((f) => ({ ...f }));
  const applied = new Set();

  const scoreWith = (fixSet) => {
    const fs = current.map((f) => {
      let s = f.score;
      for (const id of fixSet) if (FIXES[id].factor === f.id) s = Math.max(s, FIXES[id].target);
      return { ...f, score: s };
    });
    const lifted = new Set([...fixSet].map((id) => FIXES[id].lifts).filter(Boolean));
    // The "vision model off" cap isn't something the user can fix, so
    // it's left out when estimating what each fix is worth.
    return combine(fs, caps.filter((c) => !lifted.has(c.id) && c.id !== 'unverified')).score;
  };

  const base = scoreWith(new Set());
  const plan = [];
  let running = base;
  // Greedy: always do the fix that adds the most next.
  while (plan.length < 5) {
    let best = null;
    for (const id of ids) {
      if (applied.has(id)) continue;
      const next = scoreWith(new Set([...applied, id]));
      if (!best || next > best.next) best = { id, next };
    }
    if (!best || best.next - running < 0.05) break;
    applied.add(best.id);
    const fx = FIXES[best.id];
    plan.push({
      id: best.id,
      factor: fx.factor,
      title: fx.title,
      how: typeof fx.how === 'function' ? fx.how({ ...metrics, crop: result.crop }, result) : fx.how,
      gain: round1(best.next - running),
      scoreAfter: round1(best.next),
    });
    running = best.next;
  }
  return plan;
}

// ---------------------------------------------------------------- bonus: rank 3 photos
export function rankPhotos(items) {
  // items: [{ id, name, result }]
  const sorted = [...items].sort((a, b) => {
    if (b.result.score !== a.result.score) return b.result.score - a.result.score;
    const fa = (x) => x.result.factors.find((f) => f.id === 'face').score + x.result.factors.find((f) => f.id === 'expression').score;
    return fa(b) - fa(a);
  });

  const compare = (a, b) => {
    // Weighted factor differences: where did A earn its lead over B?
    const diffs = a.result.factors.map((fa) => {
      const fb = b.result.factors.find((f) => f.id === fa.id);
      return { label: fa.label.toLowerCase(), d: (fa.weight * (fa.score - fb.score)) / 100 };
    }).filter((x) => x.d > 0.15).sort((x, y) => y.d - x.d).slice(0, 2);
    return diffs;
  };

  return sorted.map((item, i) => {
    const r = item.result;
    let reason;
    if (i === 0) {
      const lead = sorted[1] ? compare(item, sorted[1]) : [];
      reason = lead.length
        ? `Your strongest photo. It beats the next one mainly on ${lead.map((x) => x.label).join(' and ')}.`
        : 'Your strongest photo, narrowly.';
    } else {
      const behind = compare(sorted[0], item);
      reason = behind.length
        ? `Ranks lower than the top photo mainly because of ${behind.map((x) => x.label).join(' and ')}.`
        : 'Very close to the photo above it.';
      if (r.cap) reason += ` Held back because ${r.cap.why}.`;
    }
    return { ...item, rank: i + 1, reason, topFix: r.fixes[0] ?? null };
  });
}
