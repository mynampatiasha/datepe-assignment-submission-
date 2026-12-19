import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import Header from './components/Header.jsx';
import Intro from './components/Intro.jsx';
import Developing from './components/Developing.jsx';
import Report from './components/Report.jsx';
import Compare from './components/Compare.jsx';
import { runSingle } from './lib/pipeline.js';
import { loadFaceModels } from './lib/measure.js';
import { health } from './lib/api.js';

const fade = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0 }, transition: { duration: 0.25 } };

export default function App() {
  const [mode, setMode] = useState('single');
  const [phase, setPhase] = useState('idle'); // idle | working | done
  const [step, setStep] = useState(null);
  const [preview, setPreview] = useState(null);
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [visionOn, setVisionOn] = useState(true);

  useEffect(() => {
    loadFaceModels(); // warm up while the user picks a photo
    health().then((h) => setVisionOn(!!h.provider));
  }, []);

const analyse = async (file) => {
  setError(null);
  setPhase('working');
  setStep('read');
  setPreview(URL.createObjectURL(file));

  // let the loading screen draw before the heavy work starts
  await new Promise((r) => setTimeout(r, 500));

  try {
    setData(await runSingle(file, setStep));
    setPhase('done');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  } catch (e) {
    setError(e.message || 'Something went wrong while reading this photo. Try another one.');
    setPhase('idle');
  }
};

  const reset = () => { setPhase('idle'); setData(null); setPreview(null); };

  return (
    <div className="app">
      <Header mode={mode} onMode={(m) => { setMode(m); reset(); }} />
      <main className="stage">
        <AnimatePresence mode="wait">
          {mode === 'compare' ? (
            <motion.div key="compare" {...fade}><Compare visionOn={visionOn} /></motion.div>
          ) : phase === 'idle' ? (
            <motion.div key="idle" {...fade}><Intro onFile={analyse} error={error} visionOn={visionOn} /></motion.div>
          ) : phase === 'working' ? (
            <motion.div key="working" {...fade}><Developing url={preview} step={step} visionOn={visionOn} /></motion.div>
          ) : (
            <motion.div key="done" {...fade}><Report data={data} onReset={reset} /></motion.div>
          )}
        </AnimatePresence>
      </main>
      <footer className="foot">DatePe photo check. We score the photo, not the person, and your photos aren’t stored.</footer>
    </div>
  );
}
