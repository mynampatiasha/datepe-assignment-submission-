// Decides which grease-pencil marks to draw on the photo.
const SHORT = {
  sunglasses: 'lose the shades', face_small: 'too small', face_cut: 'cut off', mask: 'face covered',
  hand_or_phone: 'face blocked', hair: 'eyes covered', hat_shadow: 'eyes shaded', face_too_close: 'too tight',
  face_angle: 'turned away', blurry: 'soft focus', backlit: 'in shadow', eyes_closed: 'eyes closed',
};
const CROP_REASONS = ['face_small', 'low_in_frame', 'wide_aspect', 'too_far', 'distracting_people', 'busy_bg'];

export function buildMarks(metrics, result) {
  const marks = [];
  const issues = result.factors.flatMap((f) => f.issues);
  const main = metrics.main;

  if (main) {
    const faceScore = result.factors.find((f) => f.id === 'face').score;
    const first = issues.find((i) => SHORT[i]);
    const ok = faceScore >= 7.5 && !first;
    marks.push({ kind: 'face', box: main.box, tone: ok ? 'good' : 'bad', label: ok ? 'clear face' : SHORT[first] || 'check face' });
  } else {
    marks.push({ kind: 'missing', label: 'no clear face' });
  }

  if (issues.includes('group')) {
    metrics.faces.slice(1, 5).forEach((f) => marks.push({ kind: 'other', box: f.box }));
  }

  if (main && issues.includes('tilt')) {
    marks.push({ kind: 'tilt', box: main.box, roll: main.rollDeg, eyeY: main.eyeLineY });
  }

  if (result.crop?.usable && issues.some((i) => CROP_REASONS.includes(i))) {
    marks.push({ kind: 'crop', crop: result.crop });
  }
  return marks;
}
