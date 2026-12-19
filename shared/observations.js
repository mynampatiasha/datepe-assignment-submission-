// The vision model is asked to describe the photo using ONLY these
// fixed options. Anything it returns that is not on these lists is
// thrown away. This is how we stop the model from inventing things
// (or from commenting on someone's looks).

export const OPTIONS = {
  eye_contact: ['direct', 'partial', 'away', 'eyes_not_visible'],
  expression: ['genuine_smile', 'soft_smile', 'neutral', 'serious', 'forced', 'eyes_closed'],
  shot_type: ['close_up', 'head_and_shoulders', 'half_body', 'full_body', 'distant'],
  selfie_type: ['not_selfie', 'arm_selfie', 'mirror_selfie'],
  camera_angle: ['eye_level', 'high', 'low'],
  lighting: ['soft_even', 'natural_daylight', 'harsh_shadows', 'backlit', 'dim', 'flash', 'mixed'],
  focus: ['sharp', 'slightly_soft', 'blurry'],
  background: ['clean', 'pleasant_scene', 'busy', 'messy', 'distracting_people'],
  face_obstructions: ['sunglasses', 'mask', 'hand_or_phone', 'hair', 'hat_shadow'],
  authenticity_issues: ['heavy_filter', 'beauty_filter', 'ai_generated_look', 'screenshot', 'text_overlay', 'meme', 'watermark'],
  safety_flags: ['nudity', 'suggestive', 'weapon', 'drugs', 'violence', 'contact_info', 'child_present'],
};

const pick = (value, allowed) => (allowed.includes(value) ? value : null);
const pickList = (value, allowed) =>
  Array.isArray(value) ? [...new Set(value.filter((v) => allowed.includes(v)))] : [];

/**
 * Clean whatever the model sent back. Returns null if it is unusable.
 * Also reports what was dropped, so the UI can show that we checked.
 */
export function sanitizeObservations(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const dropped = [];
  const out = {};

  for (const key of ['eye_contact', 'expression', 'shot_type', 'selfie_type', 'camera_angle', 'lighting', 'focus', 'background']) {
    out[key] = pick(raw[key], OPTIONS[key]);
    if (raw[key] != null && out[key] == null) dropped.push(`${key}: "${raw[key]}"`);
  }
  for (const key of ['face_obstructions', 'authenticity_issues', 'safety_flags']) {
    out[key] = pickList(raw[key], OPTIONS[key]);
    const bad = Array.isArray(raw[key]) ? raw[key].filter((v) => v !== 'none' && !OPTIONS[key].includes(v)) : [];
    if (bad.length) dropped.push(`${key}: ${bad.join(', ')}`);
  }

  const n = Number(raw.people_count);
  out.people_count = Number.isFinite(n) && n >= 0 && n < 50 ? Math.round(n) : null;
  out.main_face_visible = typeof raw.main_face_visible === 'boolean' ? raw.main_face_visible : null;

  // Too many missing answers = we don't trust this response at all.
  const answered = Object.values(out).filter((v) => v !== null).length;
  if (answered < 6) return null;

  return { ...out, _dropped: dropped };
}
