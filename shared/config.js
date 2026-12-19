// =====================================================================
//  SCORING CONFIG — every weight and threshold lives here.
//  If you want to change how strict the analyzer is, change it here.
// =====================================================================
// How much each factor counts toward the final score. Must add up to 100.
// Why these numbers: see RESEARCH_NOTES.md. In short, dating apps and
// photo studies agree that "can I clearly see this person's face?" matters
// most, then expression/eye contact, then the technical basics.
export const WEIGHTS = {
  face: 22,         // face visible, big enough, not covered
  expression: 16,   // smile and eye contact (needs the vision model)
  focus: 14,        // sharpness + resolution
  light: 14,        // exposure, clipping, light quality
  framing: 12,      // crop, aspect ratio, where the face sits, camera angle
  authenticity: 12, // real, recent-looking, no heavy filters or overlays
  background: 10,   // clean vs distracting
};

export const FACTOR_LABELS = {
  face: 'Face visibility',
  expression: 'Expression & eye contact',
  focus: 'Focus & resolution',
  light: 'Lighting',
  framing: 'Framing & pose',
  authenticity: 'Looks real & recent',
  background: 'Background',
};

// Measurement thresholds. Sharpness numbers are the variance of a
// Laplacian filter on a 512px greyscale copy of the photo
// (higher = more fine detail = sharper).
export const T = {
  // (measured after scaling contrast to a fixed level, so dark photos
  // aren't mistaken for blurry ones)
  faceSharpBlurry: 20,   // face below this = clearly blurry
  faceSharpGood: 110,    // face above this = crisp
  globalSharpBlurry: 15,
  globalSharpGood: 120,

  minShortSide: 400,     // below this the photo looks pixelated on a phone
  goodShortSide: 1000,

  // Exposure uses the whole image and "clipped" pixels (pure black or
  // pure white, where detail is lost). We never score how bright a
  // face is, because that would punish darker skin tones.
  meanLow: 70,
  meanHigh: 190,
  clipHighBad: 0.08,     // >8% blown-out white pixels
  clipLowBad: 0.18,      // >18% crushed black pixels
  flatContrast: 32,      // std-dev below this = hazy / flat

  // Face size = face box area / photo area.
  faceTiny: 0.03,
  faceSmall: 0.05,
  faceTooClose: 0.45,

  tiltDeg: 12,           // head/camera roll before we flag it

  busyEdges: 0.16,       // edge density outside the face
  cleanEdges: 0.06,
};

// Hard limits: some problems cap the score no matter how good the rest is.
export const CAPS = {
  no_face: 3,
  severe_safety: 2,
  face_covered: 4.5,
  low_res: 4.5,
  very_blurry: 4.5,
  contact_info: 4,
  group: 5.5,
  bad_exposure: 5,
  tiny_face: 5,      // you're a speck in the frame  // far too dark or blown out
  sunglasses: 6.5,   // fine as a later photo, not as your lead
  unverified: 8.5,   // vision model off: expression, sunglasses and safety unchecked
  child_present: 5,
  suggestive: 5,
};

// Verdict bands.
export const BANDS = { lead: 7.5, use: 6 };
