import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Dropzone from './Dropzone.jsx';
import Report from './Report.jsx';
import { runCompare, STEPS } from '../lib/pipeline.js';
import { roughEllipse } from '../lib/sketch.js';

const ORD = ['1st', '2nd', '3rd'];
let nextId = 1;

export default function Compare({ visionOn }) {
  const [slots, setSlots] = useState([null, null, null]);
  const [phase, setPhase] = useState('idle'); // idle | working | done
  const [step, setStep] = useState(null);
  const [ranked, setRanked] = useState(null);
  const [selected, setSelected] = useState(null);
  const [error, setError] = useState(null);

  const filled = slots.filter(Boolean);

  const addFiles = (start, files) => {
    setError(null);
    setSlots((prev) => {
      const next = [...prev];
      let i = start;
      for (const file of files) {
        while (i < 3 && next[i]) i++;
        if (i >= 3) break;
        next[i] = { id: `p${nextId++}`, file, url: URL.createObjectURL(file) };
      }
      return next;
    });
  };

  const run = async () => {
    setPhase('working');
    setError(null);
    try {
      const r = await runCompare(filled, (s) => setStep(s));
      setRanked(r);
      setSelected(r[0].id);
      setPhase('done');
    } catch (e) {
      setError(e.message);
      setPhase('idle');
    }
  };

  const reset = () => { setSlots([null, null, null]); setRanked(null); setPhase('idle'); setSelected(null); };

  const stepLabel = STEPS.find((s) => s.id === step)?.label;

  return (
    <section className="compare">
      <div className="compare__head">
        <h1 className="compare__title">{phase === 'done' ? 'Your photos, ranked' : 'Which photo should lead your profile?'}</h1>
        <p className="compare__lead">
          {phase === 'done'
            ? 'Each photo is scored on its own, then ordered from most to least likeable. Tap a frame for its full report.'
            : 'Add 3 photos of yourself. Each one gets its own score out of 10, then we rank them and explain the order.'}
        </p>
      </div>

      {phase !== 'done' && (
        <>
          <div className="strip" aria-busy={phase === 'working'}>
            {slots.map((s, i) => (
              <div className="strip__frame" key={i}>
                <span className="strip__num" aria-hidden="true">{i + 1}</span>
                {s ? (
                  <div className={`strip__photo ${phase === 'working' ? 'is-developing' : ''}`}>
                    <img src={s.url} alt={`Photo ${i + 1}`} />
                    {phase === 'idle' && (
                      <button className="strip__remove" aria-label={`Remove photo ${i + 1}`} onClick={() => setSlots((p) => p.map((x, j) => (j === i ? null : x)))}>×</button>
                    )}
                  </div>
                ) : (
                  <Dropzone onFiles={(f) => addFiles(i, f)} multiple className="strip__empty" label={`Add photo ${i + 1}`}>
                    <span className="strip__plus" aria-hidden="true">+</span>
                    <span>Add photo</span>
                  </Dropzone>
                )}
              </div>
            ))}
          </div>

          <div className="compare__actions">
            {phase === 'working' ? (
              <p className="compare__status" aria-live="polite"><span className="dot" />{stepLabel || 'Starting'}…</p>
            ) : (
              <>
                <button className="btn btn--red" disabled={filled.length < 2} onClick={run}>
                  Rank my photos
                </button>
                <span className="compare__hint">
                  {filled.length < 2 ? 'Add at least 2 photos — you can select several at once.' : `${filled.length} photos ready.`}
                  {!visionOn && ' Vision model off: expression isn’t compared.'}
                </span>
              </>
            )}
          </div>
          {error && <p className="alert" role="alert">{error}</p>}
        </>
      )}

      {phase === 'done' && ranked && (
        <>
          <motion.ol className="sheet" layout>
            {ranked.map((r, i) => {
              const isTop = i === 0;
              const isSel = selected === r.id;
              return (
                <motion.li
                  key={r.id}
                  layout
                  className={`sheet__item ${isSel ? 'is-selected' : ''}`}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.15, type: 'spring', stiffness: 260, damping: 26 }}
                >
                  <button className="sheet__frame" onClick={() => setSelected(r.id)} aria-pressed={isSel} aria-label={`${ORD[i]} place, ${r.result.display} out of 10. Show full report`}>
                    <img src={r.url} alt="" />
                    <span className="sheet__score">{r.result.display}<small>/10</small></span>
                    {isTop && (
                      <svg className="sheet__circle" viewBox="0 0 100 125" preserveAspectRatio="none" aria-hidden="true">
                        <motion.path d={roughEllipse(50, 62.5, 46, 58, 4)} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ delay: 0.8, duration: 0.9 }} vectorEffect="non-scaling-stroke" />
                      </svg>
                    )}
                  </button>
                  <div className="sheet__meta">
                    <p className="sheet__rank">{ORD[i]}{isTop ? ' — lead with this' : ''}</p>
                    <p className="sheet__verdict">{r.result.verdict.label}</p>
                    <p className="sheet__reason">{r.reason}</p>
                    {r.topFix && <p className="sheet__fix"><b>Best fix:</b> {r.topFix.title} (+{r.topFix.gain})</p>}
                  </div>
                </motion.li>
              );
            })}
          </motion.ol>

          <AnimatePresence mode="wait">
            {ranked.filter((r) => r.id === selected).map((r) => (
              <motion.div key={r.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="compare__report">
                <h2 className="compare__subhead">Full report — {ORD[ranked.indexOf(r)]} place</h2>
                <Report data={{ url: r.url, metrics: r.metrics, result: r.result }} frame={String(ranked.indexOf(r) + 1)} embedded />
              </motion.div>
            ))}
          </AnimatePresence>

          <div className="report__again">
            <button className="btn btn--ink" onClick={reset}>Compare other photos</button>
          </div>
        </>
      )}
    </section>
  );
}
