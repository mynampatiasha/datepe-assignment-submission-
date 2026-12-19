import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import FilmFrame from './FilmFrame.jsx';
import { STEPS } from '../lib/pipeline.js';
import { tick } from '../lib/sketch.js';

// Short tips shown while the analysis runs. They keep the person
// engaged and teach what makes a good dating photo.
const TIPS = [
  'Natural daylight near a window usually beats flash.',
  'A real smile and eye contact make a photo feel warm.',
  'Head and shoulders works well for a first photo.',
  'A solo photo is the best choice to lead your profile.',
  'Use photos that look like you today. It builds trust.',
  'A clean background keeps all the attention on you.',
  'Sunglasses are fine later in your profile, not as your lead.',
];

// The photo stays clearly visible while the real analysis steps tick off.
export default function Developing({ url, step, visionOn }) {
  const idx = Math.max(0, STEPS.findIndex((s) => s.id === step));
  const progress = (idx + 1) / STEPS.length;
  const percent = Math.round(progress * 100);

  const [tipIndex, setTipIndex] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTipIndex((i) => (i + 1) % TIPS.length), 3200);
    return () => clearInterval(t);
  }, []);

  return (
    <section className="developing" aria-live="polite">
      <FilmFrame frame="1" className="developing__frame">
        <motion.img
          src={url}
          alt="Your photo being analysed"
          className="developing__img"
          initial={{ filter: 'sepia(0.8) saturate(1.5) blur(4px) brightness(0.9)' }}
          animate={{ filter: `sepia(${0.8 * (1 - progress)}) saturate(${1 + 0.5 * (1 - progress)}) blur(${4 * (1 - progress)}px) brightness(${0.9 + 0.1 * progress})` }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
        />
        <motion.div className="developing__scan" animate={{ y: ['-10%', '110%'] }} transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }} />
      </FilmFrame>

      <div className="developing__steps">
        <p className="developing__kicker">Analysing your photo</p>
        <h2 className="developing__title">Developing your report</h2>

        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
          <motion.div className="progress__bar" animate={{ width: `${percent}%` }} transition={{ duration: 0.6, ease: 'easeOut' }} />
        </div>
        <p className="progress__label">{percent}% done</p>

        <ol className="steps">
          {STEPS.map((s, i) => {
            const state = i < idx ? 'done' : i === idx ? 'now' : 'next';
            const label = s.id === 'vision' && !visionOn ? 'Skipping vision checks (no API key)' : s.label;
            return (
              <li key={s.id} className={`steps__item is-${state}`}>
                <svg viewBox="0 0 24 24" className="steps__tick" aria-hidden="true">
                  {state === 'done' && <motion.path d={tick(4, 14, 16)} initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.35 }} />}
                  {state === 'now' && <motion.circle cx="12" cy="12" r="4" animate={{ scale: [1, 1.5, 1], opacity: [1, 0.4, 1] }} transition={{ duration: 0.9, repeat: Infinity }} />}
                </svg>
                <span>{label}</span>
              </li>
            );
          })}
        </ol>

        <div className="tip">
          <span className="tip__label">Photo tip</span>
          <AnimatePresence mode="wait">
            <motion.p key={tipIndex} className="tip__text" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }} transition={{ duration: 0.3 }}>
              {TIPS[tipIndex]}
            </motion.p>
          </AnimatePresence>
        </div>
        <p className="developing__note">We score the photo, not you. Your photo isn’t stored.</p>
      </div>
    </section>
  );
}
