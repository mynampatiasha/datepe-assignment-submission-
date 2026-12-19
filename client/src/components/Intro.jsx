import { motion } from 'framer-motion';
import Dropzone from './Dropzone.jsx';
import FilmFrame from './FilmFrame.jsx';
import { roughEllipse } from '../lib/sketch.js';

export default function Intro({ onFile, error, visionOn }) {
  return (
    <section className="intro">
      <div className="intro__copy">
        <h1 className="intro__title">Will this photo work on your profile?</h1>
        <p className="intro__lead">
          Upload one photo. You’ll get a clear verdict, a score out of 10, the reasons behind it, and exactly what to change to raise it.
        </p>
        <p className="intro__fair">
          We rate the <em>photo</em> — light, focus, framing, expression — never your looks, age, skin tone or who you are. No face recognition.
        </p>
        {!visionOn && (
          <p className="intro__mode">Vision model is off: expression and safety checks will be skipped. Add an API key in <code>.env</code> to turn it on.</p>
        )}
      </div>

      <Dropzone onFiles={(f) => onFile(f[0])} className="intro__drop" label="Choose a profile photo">
        <FilmFrame frame="1" tone="light">
          <div className="empty">
            <svg className="empty__mark" viewBox="0 0 200 160" aria-hidden="true">
              <motion.path
                d={roughEllipse(100, 72, 46, 54, 11)}
                initial={{ pathLength: 0 }}
                animate={{ pathLength: 1 }}
                transition={{ duration: 1.1, ease: 'easeInOut', delay: 0.3 }}
              />
            </svg>
            <p className="empty__title">Drop your photo here</p>
            <span className="btn btn--ink">Choose a photo</span>
            <p className="empty__hint">JPG, PNG or WebP, up to 20 MB. Not stored.</p>
          </div>
        </FilmFrame>
      </Dropzone>

      {error && <p className="alert" role="alert">{error}</p>}
    </section>
  );
}
