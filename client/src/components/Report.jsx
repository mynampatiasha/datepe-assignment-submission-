import { useEffect, useState } from 'react';
import { motion, animate } from 'framer-motion';
import PhotoMarkup from './PhotoMarkup.jsx';
import { roughEllipse, underline } from '../lib/sketch.js';

const TONE = { lead: 'good', use: 'good', retake: 'warn', dont_use: 'bad' };

export default function Report({ data, onReset, frame = '1', embedded = false }) {
  const { url, metrics, result } = data;
  return (
    <section className={`report ${embedded ? 'report--embedded' : ''}`}>
      <div className="report__photo">
        <PhotoMarkup url={url} metrics={metrics} result={result} frame={frame} />
      </div>

      <div className="report__notes">
        <Verdict result={result} />
        <Why result={result} />
        <Fixes result={result} />
        <Factors result={result} />
        <Checks result={result} />
        <div className="report__again">
          <button className="btn btn--ghost" onClick={() => window.print()}>Save report as PDF</button>
          {!embedded && <button className="btn btn--ink" onClick={onReset}>Check another photo</button>}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------- verdict + score
function Verdict({ result }) {
  const tone = TONE[result.verdict.id];
  const [n, setN] = useState(0);
  useEffect(() => {
    const c = animate(0, result.display, { duration: 1.1, ease: 'easeOut', onUpdate: (v) => setN(Math.round(v)) });
    return () => c.stop();
  }, [result.display]);

  return (
    <div className={`verdict verdict--${tone}`}>
      <div className="verdict__score" aria-label={`Score ${result.display} out of 10`}>
        <svg viewBox="0 0 220 180" aria-hidden="true">
          <motion.path d={roughEllipse(110, 92, 92, 70, 21)} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.9, delay: 0.9, ease: 'easeInOut' }} />
        </svg>
        <span className="verdict__num">{n}</span>
        <span className="verdict__of">/10</span>
      </div>
      <div className="verdict__text">
        <motion.p className="verdict__label" initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 }}>
          {result.verdict.label}
        </motion.p>
        <svg className="verdict__line" viewBox="0 0 240 12" preserveAspectRatio="none" aria-hidden="true">
          <motion.path d={underline(240, result.display)} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.6, duration: 0.5 }} />
        </svg>
        <p className="verdict__sub">
          {result.verdict.suitable ? 'Suitable for your dating profile.' : 'Not suitable as it is.'} Exact score {result.score}.
        </p>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- why
function Why({ result }) {
  return (
    <div className="block">
      <h2 className="block__title">Why {result.display}/10</h2>
      <p className="why">{result.why}</p>
      {result.losses.length > 0 && <PointsBar result={result} />}
      <div className="pros">
        {result.strengths.length > 0 && (
          <div>
            <h3 className="pros__head pros__head--good">What works</h3>
            <ul>{result.strengths.slice(0, 5).map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        )}
        {result.weaknesses.length > 0 && (
          <div>
            <h3 className="pros__head pros__head--bad">What holds it back</h3>
            <ul>{result.weaknesses.slice(0, 5).map((s) => <li key={s}>{s}</li>)}</ul>
          </div>
        )}
      </div>
    </div>
  );
}

// A 0–10 ruler: dark = points earned, red hatched = points lost per factor.
function PointsBar({ result }) {
  const earned = Math.max(0, 10 - result.losses.reduce((a, l) => a + l.lost, 0));
  return (
    <div className="points" aria-label="Where the points went">
      <div className="points__bar">
        <motion.span className="points__earned" initial={{ width: 0 }} animate={{ width: `${earned * 10}%` }} transition={{ duration: 0.8, delay: 0.4 }} />
        {result.losses.map((l, i) => (
          <motion.span key={l.id} className="points__lost" title={`${l.label}: −${l.lost}`} initial={{ width: 0 }} animate={{ width: `${l.lost * 10}%` }} transition={{ duration: 0.4, delay: 1.1 + i * 0.12 }} />
        ))}
      </div>
      <ul className="points__legend">
        {result.losses.slice(0, 4).map((l) => <li key={l.id}><b>−{l.lost}</b> {l.label.toLowerCase()}</li>)}
        {result.cap && <li className="points__cap">Capped at {result.cap.value}</li>}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- fixes
function Fixes({ result }) {
  if (!result.fixes.length) {
    return (
      <div className="block">
        <h2 className="block__title">How to improve it</h2>
        <p className="why">Nothing important to fix. Use it as your first photo.</p>
      </div>
    );
  }
  const target = Math.round(result.fixes.at(-1).scoreAfter - 0.01);
  return (
    <div className="block">
      <h2 className="block__title">How to get from {result.display} to {target}</h2>
      <p className="block__sub">Do these in order — biggest gain first.</p>
      <ol className="fixes">
        {result.fixes.map((f, i) => (
          <motion.li key={f.id} className="fix" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.5 + i * 0.08 }}>
            <span className="fix__n" aria-hidden="true">{i + 1}</span>
            <div className="fix__body">
              <p className="fix__title">{f.title}</p>
              <p className="fix__how">{f.how}</p>
            </div>
            <div className="fix__gain" aria-label={`Adds about ${f.gain} points, to ${f.scoreAfter}`}>
              <b>+{f.gain}</b>
              <span>→ {f.scoreAfter}</span>
            </div>
          </motion.li>
        ))}
      </ol>
    </div>
  );
}

// ---------------------------------------------------------------- factors as step wedges
function Factors({ result }) {
  const [open, setOpen] = useState(null);
  return (
    <div className="block">
      <h2 className="block__title">Score by factor</h2>
      <p className="block__sub">Weight shows how much each factor counts. Tap one for details.</p>
      <ul className="wedges">
        {result.factors.map((f, i) => {
          const isOpen = open === f.id;
          return (
            <li key={f.id} className={`wedge ${isOpen ? 'is-open' : ''}`}>
              <button className="wedge__row" onClick={() => setOpen(isOpen ? null : f.id)} aria-expanded={isOpen}>
                <span className="wedge__label">{f.label}<small>{f.weight}%</small></span>
                <span className="wedge__cells" aria-hidden="true">
                  {Array.from({ length: 10 }, (_, c) => {
                    const fill = Math.max(0, Math.min(1, f.score - c));
                    return (
                      <motion.span
                        key={c}
                        className="wedge__cell"
                        style={{ '--fill': fill, '--step': c }}
                        initial={{ opacity: 0, scaleY: 0.3 }}
                        animate={{ opacity: 1, scaleY: 1 }}
                        transition={{ delay: 0.3 + i * 0.06 + c * 0.025 }}
                      />
                    );
                  })}
                </span>
                <span className={`wedge__score ${f.score < 6 ? 'is-low' : ''}`}>{f.score}</span>
              </button>
              {isOpen && (
                <motion.div className="wedge__detail" initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }}>
                  <p className="wedge__source">Source: {f.source}</p>
                  <ul>
                    {f.good.map((g) => <li key={g} className="is-good">{g}</li>)}
                    {f.bad.map((b) => <li key={b} className="is-bad">{b}</li>)}
                    {!f.good.length && !f.bad.length && <li>No notes.</li>}
                  </ul>
                </motion.div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- how it was checked
function Checks({ result }) {
  const v = result.vision || {};
  return (
    <details className="checks">
      <summary>How this was checked</summary>
      <ul>
        <li>Measured in your browser: resolution, exposure and clipping, sharpness, face position, background detail.</li>
        <li>
          {v.used
            ? `Vision model (${v.provider}) described expression, eye contact, obstructions, background, filters and safety using a fixed list of answers.`
            : v.note || 'Vision model was off, so expression and safety weren’t checked.'}
        </li>
        {result.checks.map((c) => <li key={c}>{c}</li>)}
        <li>Fairness: the score never uses how attractive someone is, their age, gender, skin tone or identity. Lighting is judged by lost detail (pure black or white pixels), not by how bright a face is.</li>
      </ul>
    </details>
  );
}
