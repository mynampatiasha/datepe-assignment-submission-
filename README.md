# DatePe Photo Check

A profile photo analyzer for DatePe. Upload one photo and get:

1. **A verdict**: use it, or don't
2. **A score out of 10**
3. **Why it got that score**: what works, what holds it back, and where the points went
4. **How to improve it**: fixes in order of impact, each with the points it adds

**Bonus:** *Compare 3* mode scores 2–3 photos separately, ranks them and explains the order.

## Run it

You need Node 18 or newer.

```bash
npm install
cp .env.example .env      # optional: add a GEMINI_API_KEY (free tier) for the vision model
npm run dev               # opens the app on http://localhost:5173 (API on :8787)
```

Production-style run on one port:

```bash
npm run build && npm start   # http://localhost:8787
```

Run the scoring tests:

```bash
npm test
```

## Without an API key

The app still works. It measures the photo itself (face, size, focus, light, framing, background) and says clearly that expression, sunglasses and safety were not checked. Scores are capped at 8.5 in this mode, because those checks didn't run.

## Project layout

```
client/            React + Vite frontend
  src/lib/measure.js    pixel measurements + face detection (in the browser)
  src/lib/pipeline.js   upload → measure → API → report flow
  src/components/       UI (Intro, Developing, Report, PhotoMarkup, Compare)
server/
  index.js         Express API: /api/analyze, /api/compare, /api/health
  vision.js        vision model call (Gemini / OpenAI / Anthropic) + prompt
shared/            used by both server and browser
  config.js        ALL weights, thresholds and caps
  scoring.js       the scoring engine
  fixes.js         every problem → advice text
  observations.js  allowed vision-model answers + validation
  scoring.test.js  tests
```

See **GUIDE.md** for how it all works.
