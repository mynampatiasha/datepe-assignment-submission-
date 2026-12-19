// Every problem the analyzer can find, and what to tell the user to do.
//   factor: which factor this problem belongs to
//   target: the score that factor should reach once it is fixed
//   lifts:  a hard cap that disappears once it is fixed (optional)
// `how` can be a function so the advice can use real numbers from the photo.

export const FIXES = {
  // ---- face ----
  no_face: {
    factor: 'face', target: 8.5, lifts: 'no_face',
    title: 'Use a photo that clearly shows your face',
    how: 'Your first photo is how matches recognise you. Pick a solo photo where you face the camera and your whole face is in view.',
  },
  face_angle: {
    factor: 'face', target: 9,
    title: 'Turn your face toward the camera',
    how: 'Your face is hard to read from this angle. A front or slight three-quarter view works best for a main photo.',
  },
  face_small: {
    factor: 'face', target: 9.5, lifts: 'tiny_face',
    title: 'Get closer, or crop in',
    how: (m) => `Your face fills only about ${pct(m.main?.areaRatio)} of the photo. Crop to head and shoulders so it fills around 15–30%${m.crop?.usable ? ' — the dashed crop marks show where.' : '. This photo is too small to crop well, so a closer retake is better.'}`,
  },
  face_too_close: {
    factor: 'face', target: 9.5,
    title: 'Step back a little',
    how: 'The crop is very tight. Show your shoulders too, so the photo feels relaxed rather than like an ID photo.',
  },
  face_cut: {
    factor: 'face', target: 9.5,
    title: 'Keep your whole face in the frame',
    how: 'Part of your face is cut off at the edge. Retake or choose a version with some space around your head.',
  },
  sunglasses: {
    factor: 'face', target: 9.5, lifts: 'sunglasses',
    title: 'Take off the sunglasses',
    how: 'People connect through your eyes. In a 60,000-rating study by Photofeeler, sunglasses lowered how likeable people seemed. Regular glasses are fine.',
  },
  mask: {
    factor: 'face', target: 9.5, lifts: 'face_covered',
    title: 'Show your full face',
    how: 'A mask hides most of your face. Use a photo without it for your main picture.',
  },
  hand_or_phone: {
    factor: 'face', target: 9.5, lifts: 'face_covered',
    title: 'Move the phone or hand away from your face',
    how: 'Something is blocking part of your face. Hold the phone lower, or ask a friend to take the photo.',
  },
  hair: {
    factor: 'face', target: 9.5,
    title: 'Clear your eyes',
    how: 'Hair is falling over your eyes. Push it back before you retake.',
  },
  hat_shadow: {
    factor: 'face', target: 9.5,
    title: 'Lift the hat or find open shade',
    how: 'The hat brim shades your eyes. Tilt it up, take it off, or step into even shade.',
  },

  // ---- expression ----
  no_smile: {
    factor: 'expression', target: 9,
    title: 'Try a relaxed, natural smile',
    how: 'A real smile is the biggest single boost to how friendly a photo feels — Photofeeler found a smile with teeth helped likeability most. Think of something funny, or laugh at a friend behind the camera.',
  },
  forced_smile: {
    factor: 'expression', target: 9,
    title: 'Loosen up the smile',
    how: 'The smile looks posed. Take a burst of photos while chatting or laughing, then pick the most natural one.',
  },
  eye_away: {
    factor: 'expression', target: 9,
    title: 'Look into the lens',
    how: 'Direct eye contact feels like a connection. Look at the lens itself, not at the screen.',
  },
  eyes_closed: {
    factor: 'expression', target: 9,
    title: 'Retake with your eyes open',
    how: 'Your eyes are closed or mid-blink. Use burst mode and pick a frame where they are open.',
  },

  // ---- focus ----
  blurry: {
    factor: 'focus', target: 9, lifts: 'very_blurry',
    title: 'Retake it sharper',
    how: 'Your face is soft or blurry. Hold the phone steady, tap your face on screen to focus, and shoot in good light so the camera uses a fast shutter.',
  },
  low_res: {
    factor: 'focus', target: 9, lifts: 'low_res',
    title: 'Upload the original, full-quality file',
    how: (m) => `This image is only ${m.width}×${m.height}px. Screenshots and forwarded photos lose detail — upload the original from your camera roll (at least 1080px wide).`,
  },

  // ---- light ----
  underexposed: {
    factor: 'light', target: 9, lifts: 'bad_exposure',
    title: 'Add light',
    how: 'The photo is too dark and shadow detail is lost. Face a window in daytime so light falls on you from the front.',
  },
  overexposed: {
    factor: 'light', target: 9, lifts: 'bad_exposure',
    title: 'Avoid blown-out highlights',
    how: 'Bright areas have turned pure white. Move out of direct sun into open shade, or tap your face to set exposure.',
  },
  backlit: {
    factor: 'light', target: 9,
    title: 'Put the light in front of you',
    how: 'The brightest light is behind you, so your face falls into shadow. Turn around so the window or sun is behind the camera.',
  },
  harsh_light: {
    factor: 'light', target: 9,
    title: 'Find softer light',
    how: 'Hard light is casting strong shadows. Open shade, a cloudy day or the hour before sunset gives even, flattering light.',
  },
  dim: {
    factor: 'light', target: 9,
    title: 'Shoot in brighter light',
    how: 'The scene is dim, which makes photos grainy and soft. Daylight near a window is the easiest fix.',
  },
  flash: {
    factor: 'light', target: 9,
    title: 'Skip the flash',
    how: 'Direct flash flattens faces and adds harsh shadows — OkCupid’s photo data found flash photos rated worse. Use natural light instead.',
  },
  flat: {
    factor: 'light', target: 8.5,
    title: 'Add a little contrast',
    how: 'The photo looks hazy. A small contrast bump in your phone’s editor helps, or retake with the light coming from one side.',
  },

  // ---- framing ----
  wide_aspect: {
    factor: 'framing', target: 9.5,
    title: 'Crop to a vertical 4:5 frame',
    how: 'Dating apps show photos as tall cards, so a wide photo gets cut off. Crop it vertical with you in the middle.',
  },
  low_in_frame: {
    factor: 'framing', target: 9.5,
    title: 'Trim the space above your head',
    how: 'There is a lot of empty space above you. Crop so your eyes sit about a third of the way down.',
  },
  too_high: {
    factor: 'framing', target: 9.5,
    title: 'Leave a little room above your head',
    how: 'Your head is pressed against the top edge. Tilt the camera down slightly or step back.',
  },
  tilt: {
    factor: 'framing', target: 9.5,
    title: 'Hold the camera level',
    how: (m) => `The photo is tilted about ${Math.round(Math.abs(m.main?.rollDeg ?? 0))}°. Straighten it in your editor or keep the phone level.`,
  },
  too_far: {
    factor: 'framing', target: 9.5,
    title: 'Use a closer shot as your main photo',
    how: 'You are small in the frame. Wide shots are great as a later photo, but the first one should show you up close.',
  },
  angle: {
    factor: 'framing', target: 9.5,
    title: 'Shoot at eye level',
    how: 'Shooting from far above or below distorts proportions. Hold the camera at eye height.',
  },
  mirror_selfie: {
    factor: 'framing', target: 9.5,
    title: 'Swap the mirror selfie for a photo from a friend',
    how: 'Mirror selfies hide part of your face behind the phone and tend to perform worse. Ask a friend to take one.',
  },

  // ---- background ----
  messy_bg: {
    factor: 'background', target: 9.5,
    title: 'Choose a tidier background',
    how: 'Clutter behind you pulls attention away. A plain wall, greenery or an outdoor view works better.',
  },
  busy_bg: {
    factor: 'background', target: 9,
    title: 'Simplify the background',
    how: 'The background is busy. Step closer to the camera and further from the background, or use portrait mode to blur it.',
  },
  distracting_people: {
    factor: 'background', target: 9.5,
    title: 'Crop out the people behind you',
    how: 'Other people in the background compete for attention. Crop tighter or retake somewhere quieter.',
  },
  group: {
    factor: 'background', target: 8.5, lifts: 'group',
    title: 'Use a solo photo as your main one',
    how: 'In a group shot, matches have to guess which person is you. Hinge users say a clearly visible face is what they look for most in a first photo. Keep group shots for later in your profile.',
  },

  // ---- authenticity ----
  heavy_filter: {
    factor: 'authenticity', target: 9.5,
    title: 'Drop the heavy filter',
    how: 'Strong filters make it hard to tell what you really look like. Use the unedited photo, or a light touch only.',
  },
  beauty_filter: {
    factor: 'authenticity', target: 9.5,
    title: 'Turn off skin-smoothing',
    how: 'Beauty filters can make you look different in person, which hurts trust on a first date. Show the real you.',
  },
  ai_generated_look: {
    factor: 'authenticity', target: 9.5,
    title: 'Use a real, recent photo',
    how: 'This photo may look AI-generated or heavily edited. Matches want to see who will turn up — use a real photo from the last year.',
  },
  overlay: {
    factor: 'authenticity', target: 9.5,
    title: 'Use a clean photo with no text or overlays',
    how: 'Text, stickers, watermarks or screenshot borders make a photo look reused. Upload the original.',
  },
  oversaturated: {
    factor: 'authenticity', target: 9,
    title: 'Tone down the colour edits',
    how: 'The colours look heavily boosted. Lower saturation so the photo looks natural.',
  },

  // ---- safety ----
  severe_safety: {
    factor: 'authenticity', target: 8, lifts: 'severe_safety',
    title: 'Choose a different photo',
    how: (m, r) => `This photo may break dating app photo rules (${r.flags.join(', ')}) and would likely be removed. Pick another photo.`,
  },
  suggestive: {
    factor: 'authenticity', target: 8.5, lifts: 'suggestive',
    title: 'Pick a more casual photo for your main one',
    how: 'Very revealing photos often get flagged or set the wrong tone for a first impression.',
  },
  contact_info: {
    factor: 'authenticity', target: 9, lifts: 'contact_info',
    title: 'Remove handles and contact details',
    how: 'Phone numbers or social handles in photos break most dating app rules. Crop them out or choose another photo.',
  },
  child_present: {
    factor: 'background', target: 8.5, lifts: 'child_present',
    title: 'Use a photo without children',
    how: 'For their privacy, dating apps discourage photos that include children. Keep this one off your profile.',
  },
};

export const pct = (x) => (x == null ? '—' : `${Math.max(1, Math.round(x * 100))}%`);
