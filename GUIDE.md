# How this app works (your interview prep guide)

Read this before the call. It explains every part in plain words so you can talk about it, and lists the changes you're most likely to be asked to make live.

> Reminder: the assignment says your **write-up must be in your own words, without AI**. Use this guide to understand the code, then write the write-up yourself.

---

## 1. The big idea in one paragraph

We **don't** just send the photo to an AI and print its answer. The browser first **measures** the photo from its pixels: face position and size, sharpness, exposure and background detail. Then a vision model **describes** things pixels can't easily show, such as smile, eye contact, sunglasses, clutter, filters and safety problems. It can only pick from fixed lists of answers. Finally, our own **scoring rules** combine both into a score, verdict, reasons and fixes. When the AI and the measurements disagree on something measurable, the measurement wins and we log the disagreement.

## 2. Flow

```
 Browser                                   Server                         
 ───────                                   ──────                         
 1. user picks photo                                                       
 2. measure.js                                                             
    - size, exposure, clipping                                             
    - sharpness (Laplacian)                                                
    - face detection + landmarks  ──►  POST /api/analyze {image, metrics}  
                                       3. vision.js → vision model         
                                          (describe only, fixed options)   
                                       4. observations.js → drop anything  
                                          not on the allowed lists         
                                       5. scoring.js → combine:            
                                          factors × weights, caps, fixes   
 6. Report UI  ◄──────────────────────  JSON report                         
```

If the server isn't running, the browser runs `scoring.js` itself, without the AI. That's why `shared/` is used by both sides.

## 3. The 7 factors and their weights (`shared/config.js`)

| Factor | Weight | Comes from |
|---|---|---|
| Face visibility | 22 | measured (face size, cut off) + AI (sunglasses, mask, hair) |
| Expression & eye contact | 16 | AI only |
| Focus & resolution | 14 | measured (sharpness, pixel size) |
| Lighting | 14 | measured (exposure, clipping, contrast) + AI (harsh, flash, backlit) |
| Framing & pose | 12 | measured (aspect ratio, eye line, tilt) + AI (shot type, angle, mirror selfie) |
| Looks real & recent | 12 | AI (filters, screenshot, AI-generated look) + measured (oversaturation) |
| Background | 10 | measured (edge detail) + AI (clean / busy / messy / people) |

Each factor gets a score from 0 to 10. **Final score = sum of (weight × factor score) / 100.** This is a weighted average, so the "where the points went" bar adds up exactly.

**Caps:** some problems limit the score however good everything else is. For example: no face caps it at 3, group photo at 5.5, sunglasses at 6.5, a safety flag at 2, and a very blurry face at 4.5. A great photo with sunglasses shouldn't be anyone's *first* photo.

**Verdict:** 7.5+ = "great as your first photo", 6+ = "good to use", below 6 = "retake", and no face or a safety problem = "don't use".

## 4. How the fixes work (`planFixes` in `scoring.js`)

Every problem has an entry in `fixes.js` with advice and a **target**: the score that factor should reach once it's fixed. We **simulate** each fix, recompute the final score, and pick the one that adds the most. Then we repeat (a greedy approach). That gives the ordered list with "+1.2 → 7.4" on each fix.

## 5. How we check the AI (an important talking point)

1. **Fixed answers only.** The prompt lists the exact allowed values. `observations.js` throws away anything else, including extra keys like an "attractiveness" score. You can show this test: `unknown AI values are dropped`.
2. **Incomplete answers are ignored.** If fewer than 6 fields are usable, the AI result is dropped and we fall back to measurements.
3. **Measurement beats AI on measurable things.** If the AI says "sharp" but the Laplacian says blurry, we keep the measurement. Face count works the same way. Each disagreement shows up under "How this was checked".
4. **Temperature 0** and JSON mode keep answers consistent.
5. **Timeout + fallback.** If the AI fails, the app still gives a report and says what wasn't checked.

## 6. Fairness (be ready for this question)

- The prompt forbids judging attractiveness, age, gender, race, skin tone or body, and doesn't ask for any of them.
- Only face **detection** and **landmark** models are shipped (`client/public/models`). The recognition, age/gender and expression models in the library are **not** included.
- **Lighting is judged by lost detail, not face brightness.** We count pure-black and pure-white pixels (clipping). If we used "how bright is the face", people with darker skin would lose points unfairly.
- **Sharpness is contrast-normalised**, so a darker or low-contrast photo isn't mislabelled as blurry.
- The 'child present' flag is about photo rules (dating apps discourage photos with kids), not about estimating the user's age.

## 7. Key measurement tricks (`client/src/lib/measure.js`)

- **Sharpness:** a Laplacian filter (`4×pixel − up − down − left − right`) responds to edges. Blurry images have few strong edges, so the *variance* is low. We measure it on the face region separately from the whole image.
- **Background busyness:** the share of strong-edge pixels outside the head-and-shoulders area.
- **Portrait blur bonus:** if the face is more than 2× sharper than the background, we add a small bonus (OkCupid found shallow depth of field did best).
- **Small faces:** if the fast detection pass finds nothing, it runs again at higher detail.
- **Tilt:** the angle of the line between the two eyes (from landmarks).

## 8. Likely live changes, and exactly where to make them

| They ask… | Change this |
|---|---|
| "Make lighting count more" | `WEIGHTS` in `shared/config.js` (keep the total at 100, and `npm test` checks this) |
| "Be stricter about blur" | `T.faceSharpBlurry` / `T.faceSharpGood` in `shared/config.js` |
| "Group photos should cap at 4" | `CAPS.group` in `shared/config.js` |
| "Change the 'great' threshold to 8" | `BANDS.lead` in `shared/config.js` |
| "Change the advice text" | `shared/fixes.js` |
| "Add a new problem, e.g. a hat" | 1) add `'hat'` to `face_obstructions` in `observations.js`, 2) add a penalty and wording in `scoreFace` in `scoring.js`, 3) add a `hat` entry in `fixes.js` |
| "Change the red colour" | `--red` at the top of `client/src/styles.css` |
| "Change the button text" | the component in `client/src/components/` |
| "Show the score with a decimal" | `result.display` → `result.score` in `Report.jsx` (`Verdict`) |
| "Use a different AI model" | `.env`: `GEMINI_MODEL=…` |

After changing `shared/` or `server/`, restart `npm run dev` if the server doesn't pick it up.

## 9. Design choices (the frontend)

- **Concept:** a photographer's light table. Your photo sits in a strip of film. While it's analysed, it "develops" from a negative into a print. The results are marked on it in red grease pencil, the way photographers mark contact sheets.
- **The memorable bits:** hand-drawn circles and labels drawn onto the photo, the developing animation, the step-wedge bars for each factor, the "crop here" marks, and the winning frame circled in Compare mode.
- **Real progress:** the loading steps are the actual pipeline stages, not a fake timer. There is a minimum of about 2 seconds so the animation stays readable.
- **Tools on the photo:** marks on/off, a rule-of-thirds grid, a crop preview, and a hover loupe to check focus.
- **Responsive:** two columns on desktop, stacked on mobile, and the compare results become rows. Keyboard focus is visible, and motion is reduced when the OS asks for it.
- **Save report as PDF** uses the browser's print with a print stylesheet. You can use this for your "sample report" submission.

## 10. Recording the demo video

1. Add a Gemini key to `.env` so expression and safety are checked. Then run `npm run dev`.
2. Use real photos: one decent photo, plus the same person in a few variations (one with sunglasses or dark light, one group shot).
3. Record: upload → the developing animation → the verdict and score → scroll the Why section → the fixes → toggle Crop preview and Thirds grid → hover the loupe.
4. Switch to *Compare 3*, add 3 photos, rank them, and click a frame to open its report.
5. Click **Save report as PDF** on the single-photo report for your sample report.
