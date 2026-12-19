import { motion } from 'framer-motion';

export default function Header({ mode, onMode }) {
  return (
    <header className="top">
      <a className="brand" href="./" aria-label="DatePe photo check, start over">
        <span className="brand__mark">DatePe</span>
        <span className="brand__sub">Photo check</span>
      </a>
      <nav className="modes" aria-label="Mode">
        {[['single', 'One photo'], ['compare', 'Compare 3']].map(([id, label]) => (
          <button key={id} className={`modes__btn ${mode === id ? 'is-on' : ''}`} onClick={() => onMode(id)} aria-pressed={mode === id}>
            {mode === id && <motion.span layoutId="mode-pill" className="modes__pill" transition={{ type: 'spring', stiffness: 400, damping: 32 }} />}
            <span className="modes__label">{label}</span>
          </button>
        ))}
      </nav>
    </header>
  );
}
