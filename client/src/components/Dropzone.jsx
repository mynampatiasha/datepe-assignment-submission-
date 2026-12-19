import { useRef, useState } from 'react';

// Click, drag-and-drop or paste a photo.
export default function Dropzone({ onFiles, multiple = false, children, className = '', label = 'Choose a photo' }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);

  const take = (list) => {
    const files = [...(list || [])].filter((f) => f.type.startsWith('image/') || f.name);
    if (files.length) onFiles(multiple ? files : [files[0]]);
  };

  return (
    <div
      className={`drop ${over ? 'is-over' : ''} ${className}`}
      onDragOver={(e) => { e.preventDefault(); setOver(true); }}
      onDragLeave={() => setOver(false)}
      onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files); }}
      onClick={() => input.current?.click()}
      role="button"
      tabIndex={0}
      aria-label={label}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.current?.click())}
    >
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple={multiple} hidden onChange={(e) => { take(e.target.files); e.target.value = ''; }} />
      {children}
    </div>
  );
}
